import { validateFeedback } from '../../../shared/feedback.ts';
import type { FeedbackInput } from '../../../shared/feedback.ts';
import { submitFeedback } from './submit-feedback.ts';

export function setupFeedbackForm() {
  const form = document.querySelector<HTMLFormElement>('#feedback-form');
  const content = document.querySelector<HTMLTextAreaElement>('#content');
  const count = document.querySelector<HTMLElement>('#content-count');
  const status = document.querySelector<HTMLElement>('#feedback-status');
  const button = document.querySelector<HTMLButtonElement>('#feedback-submit');
  if (!form || !content || !count || !status || !button) return;
  let pending = false;
  let challengeToken = '';
  let widgetId: string | undefined;
  type ChallengeApi = {
    render: (container: string, options: Record<string, unknown>) => string;
    reset: (id: string) => void;
    remove: (id: string) => void;
  };
  const sitekey = form.dataset.turnstileSitekey;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  let challengeReady = !sitekey && local;
  let api: ChallengeApi | undefined;
  let renderedTheme: 'light' | 'dark' | undefined;
  let themeChangedWhilePending = false;
  let challengeGeneration = 0;
  const updateSubmit = () => { button.disabled = pending || !challengeReady; };
  const unavailable = () => {
    challengeReady = false; challengeToken = ''; updateSubmit();
    status.textContent = '安全驗證尚未完成或已過期，請重新驗證。你的內容已保留。';
    status.className = 'form-status error';
  };
  const currentTheme = (): 'light' | 'dark' => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const renderChallenge = () => {
    if (!api || !sitekey) return;
    const generation = ++challengeGeneration;
    try {
      if (widgetId !== undefined) api.remove(widgetId);
      challengeToken = '';
      challengeReady = false;
      updateSubmit();
      renderedTheme = currentTheme();
      widgetId = api.render('#feedback-challenge', {
        sitekey,
        action: 'feedback',
        size: (document.querySelector('#feedback-challenge')?.clientWidth ?? 0) < 300 ? 'compact' : 'flexible',
        theme: renderedTheme,
        callback: (token: string) => {
          if (generation !== challengeGeneration) return;
          challengeToken = token; challengeReady = true; updateSubmit();
        },
        'expired-callback': () => { if (generation === challengeGeneration) unavailable(); },
        'error-callback': () => { if (generation === challengeGeneration) unavailable(); },
      });
    } catch {
      unavailable();
    }
  };
  window.addEventListener('aeust-theme-change', () => {
    if (!api || !sitekey || renderedTheme === currentTheme()) return;
    if (pending) {
      themeChangedWhilePending = true;
      challengeToken = '';
      challengeReady = false;
      updateSubmit();
      return;
    }
    renderChallenge();
  });
  if (sitekey) {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true; script.defer = true;
    script.addEventListener('error', unavailable);
    script.addEventListener('load', () => {
      api = (window as Window & { turnstile?: ChallengeApi }).turnstile;
      if (!api) { unavailable(); return; }
      renderChallenge();
    });
    document.head.append(script);
  } else if (!local) { unavailable(); }
  function updateCount() {
    if (count && content) count.textContent = `${[...content.value.trim()].length} / 2000 字`;
  }
  content.addEventListener('input', () => {
    updateCount();
    content.removeAttribute('aria-invalid');
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    if (!challengeReady) { unavailable(); return; }
    const fields = new FormData(form);
    const input = { type: fields.get('type'), content: fields.get('content'), website: fields.get('website') };
    if (form.dataset.demoMode === 'true' && !String(input.content ?? '').trim().startsWith('[DEMO-SYNTHETIC]')) {
      status.textContent = 'Staging 僅接受以 [DEMO-SYNTHETIC] 開頭的合成內容，請勿填入真實個資。';
      status.className = 'form-status error'; return;
    }
    const validation = validateFeedback(input);
    if (!validation.ok) {
      status.textContent = validation.message;
      status.className = 'form-status error';
      content.setAttribute('aria-invalid', 'true');
      content.focus();
      return;
    }
    pending = true;
    button.disabled = true;
    button.textContent = '正在送出⋯';
    form.setAttribute('aria-busy', 'true');
    // Freeze the snapshot so success cannot erase text typed during the request.
    content.readOnly = true;
    form.querySelectorAll<HTMLInputElement>('input').forEach(input => { input.disabled = true; });
    status.className = 'form-status';
    status.textContent = '正在確認儲存結果⋯';
    try {
      const result = await submitFeedback(validation.value as FeedbackInput, fetch, challengeToken);
      status.textContent = result.message;
      status.className = result.ok ? 'form-status success' : 'form-status error';
      if (result.ok) { form.reset(); updateCount(); }
      status.focus();
    } finally {
      pending = false;
      if (sitekey) {
        if (themeChangedWhilePending || renderedTheme !== currentTheme()) {
          themeChangedWhilePending = false;
          renderChallenge();
        } else {
          challengeReady = false; challengeToken = '';
          try { if (widgetId !== undefined) api?.reset(widgetId); }
          catch { unavailable(); }
        }
      }
      updateSubmit();
      button.textContent = '送出我的想法 ↗';
      content.readOnly = false;
      form.querySelectorAll<HTMLInputElement>('input').forEach(input => { input.disabled = false; });
      form.removeAttribute('aria-busy');
    }
  });
  // The HTML button starts disabled so failed/disabled JavaScript cannot submit natively.
  updateSubmit();
}
