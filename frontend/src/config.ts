export const site = {
  name: 'AEUST Life',
  githubUser: 'seraphforge',
  // Set only after the repository exists. Never infer it from the project name.
  repositoryUrl: '',
  disclaimer: 'AEUST Life 為學生自主發起的非官方專案，與學校官方行政系統無隸屬關係。',
};
// Public Discord entry only; never accept executable URLs or embedded credentials.
export function discordEntryUrl(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return undefined;
    const invite = url.hostname === 'discord.gg' && /^\/[A-Za-z0-9-]+\/?$/.test(url.pathname);
    const discord = url.hostname === 'discord.com' && (/^\/invite\/[A-Za-z0-9-]+\/?$/.test(url.pathname) || /^\/channels\/\d+\/\d+\/?$/.test(url.pathname));
    return invite || discord ? url.href : undefined;
  } catch {
    return undefined;
  }
}
