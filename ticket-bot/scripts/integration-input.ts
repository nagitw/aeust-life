import { createInterface } from 'node:readline/promises';
import { Writable, type Readable } from 'node:stream';
import { requireSafe, SafetyError } from './integration-support.ts';

export interface HiddenInputOptions {
  input?: Readable & { isTTY?: boolean; isRaw?: boolean; setRawMode?: (mode: boolean) => unknown };
  output?: Writable & { isTTY?: boolean };
  required?: boolean;
}

interface HiddenPrompt { prompt: string; validate?: (value: string) => void }

export function hiddenInput(prompt: string, options: HiddenInputOptions = {}): Promise<string> {
  return readHiddenPrompts([{ prompt }], options);
}

export async function hiddenConfirmations(
  prompts: readonly { prompt: string; expected: string; mismatch: string }[],
  options: HiddenInputOptions = {},
): Promise<void> {
  await readHiddenPrompts(prompts.map(({ prompt, expected, mismatch }) => ({
    prompt, validate: value => requireSafe(value === expected, mismatch),
  })), { ...options, required: false });
}

async function readHiddenPrompts(prompts: readonly HiddenPrompt[], options: HiddenInputOptions): Promise<string> {
  requireSafe(prompts.length > 0, 'confirmation_required');
  const stdin = options.input ?? process.stdin;
  const stdout = options.output ?? process.stdout;
  requireSafe(stdin.isTTY && stdout.isTTY && typeof stdin.setRawMode === 'function', 'interactive_terminal_required');
  requireSafe(!stdin.destroyed && !stdin.readableEnded, 'hidden_input_closed');
  const wasRaw = stdin.isRaw ?? false;
  const sink = new Writable({ write(_chunk, _encoding, done) { done(); } });
  // Keep one reader across retries: CRLF and pasted chunks must not cross a
  // close/reopen gap. Never retain hidden lines in readline history.
  const input = createInterface({ input: stdin, output: sink, terminal: true, historySize: 0, crlfDelay: Infinity });
  try {
    return await new Promise<string>((resolve, reject) => {
      let settled = false;
      let index = 0;
      const finish = (value?: string, error?: SafetyError) => {
        if (settled) return;
        settled = true;
        input.close();
        if (error) reject(error); else resolve(value!);
      };
      input.on('line', value => {
        if (settled) return;
        // readline emits an unterminated partial line at EOF; it is not Enter.
        if (stdin.readableEnded) return finish(undefined, new SafetyError('hidden_input_closed'));
        if (options.required && !value.trim()) {
          stdout.write('\nInput is empty; please try again (Ctrl+C to cancel).\n');
          stdout.write(prompts[index]!.prompt);
          return;
        }
        try { prompts[index]!.validate?.(value); }
        catch (error) { finish(undefined, error as SafetyError); return; }
        index++;
        if (index === prompts.length) finish(value);
        else {
          // Advance synchronously without replacing readline. Its CRLF state
          // survives even when the LF or next pasted line arrives later.
          stdout.write('\n');
          stdout.write(prompts[index]!.prompt);
        }
      });
      input.once('SIGINT', () => finish(undefined, new SafetyError('hidden_input_cancelled')));
      input.once('close', () => finish(undefined, new SafetyError('hidden_input_closed')));
      input.once('error', () => finish(undefined, new SafetyError('hidden_input_failed')));
      // Raw mode and all handlers are installed before inviting a paste.
      stdout.write(prompts[0]!.prompt);
    });
  } finally {
    input.close();
    stdin.setRawMode!(wasRaw);
    // The Launcher hands this terminal to a child; leave no active reader.
    stdin.pause();
    // emitKeypressEvents can retain its decoder's data listener after close.
    // Leave that shared decoder installed for future readline instances;
    // pausing stdin stops reads, and close removes this reader's keypress handler.
    input.removeAllListeners();
    sink.destroy();
    stdout.write('\n');
  }
}
