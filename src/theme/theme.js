const colors = { light: '#f9e9dc', dark: '#16121d' };

export function initThemeToggle() {
  const root = document.documentElement;
  const button = document.querySelector('#themeToggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    root.dataset.theme = theme;
    const isDark = theme === 'dark';
    const label = isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(isDark));
    button.title = label;
    themeColor.content = colors[theme];
  }

  applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
  button.addEventListener('click', () => {
    const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(theme);
    try {
      localStorage.setItem('woop-theme', theme);
    } catch {
      // Storage restrictions must not prevent switching the visible theme.
    }
  });
}
