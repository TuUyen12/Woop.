// Apply the saved appearance before CSS loads to avoid a theme flash.
(() => {
  let theme = 'light';
  try {
    const saved = localStorage.getItem('woop-theme');
    if (saved === 'light' || saved === 'dark') theme = saved;
  } catch {
    // The appearance switch still works when browser storage is unavailable.
  }
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'light'
    ? '#f9e9dc' : '#16121d';
})();
