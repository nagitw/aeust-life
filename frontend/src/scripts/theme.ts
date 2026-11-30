type ThemePreference = 'system' | 'light' | 'dark';

const storageKey = 'aeust-life-theme';
const validPreferences: ThemePreference[] = ['system', 'light', 'dark'];

function isThemePreference(value: string | null): value is ThemePreference {
  return value !== null && validPreferences.includes(value as ThemePreference);
}

export function setupThemeControl() {
  const control = document.querySelector<HTMLSelectElement>('#theme-select');
  const status = document.querySelector<HTMLElement>('#theme-status');
  if (!control) return;

  const root = document.documentElement;
  const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
  const initialPreference = root.dataset.themePreference ?? null;
  let preference: ThemePreference = isThemePreference(initialPreference) ? initialPreference : 'system';

  const apply = (next: ThemePreference, persist: boolean) => {
    preference = next;
    const theme = next === 'system' ? (colorScheme.matches ? 'dark' : 'light') : next;
    root.dataset.theme = theme;
    root.dataset.themePreference = next;
    control.value = next;

    const meta = document.querySelector<HTMLMetaElement>('#theme-color');
    if (meta) meta.content = theme === 'dark' ? '#171c17' : '#f6f4ec';

    if (persist) {
      try {
        localStorage.setItem(storageKey, next);
        if (status) status.textContent = '';
      } catch {
        if (status) status.textContent = '主題已切換，但瀏覽器目前不允許儲存偏好設定。';
      }
    }

    window.dispatchEvent(new CustomEvent('aeust-theme-change', { detail: { theme, preference: next } }));
  };

  control.addEventListener('change', () => {
    if (isThemePreference(control.value)) apply(control.value, true);
  });
  colorScheme.addEventListener('change', () => {
    if (preference === 'system') apply('system', false);
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey) apply(isThemePreference(event.newValue) ? event.newValue : 'system', false);
  });

  control.value = preference;
}
