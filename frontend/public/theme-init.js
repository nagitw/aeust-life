(() => {
  const key = 'aeust-life-theme';
  const allowed = ['system', 'light', 'dark'];
  let preference = 'system';
  try {
    const saved = localStorage.getItem(key);
    if (allowed.includes(saved)) preference = saved;
  } catch {
    // Keep the OS preference when browser storage is unavailable.
  }
  const dark = preference === 'dark' || (preference === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.themePreference = preference;
  const meta = document.querySelector('#theme-color');
  if (meta) meta.content = dark ? '#171c17' : '#f6f4ec';
})();
