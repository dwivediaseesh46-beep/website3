(function () {
  try {
    var stored = localStorage.getItem('savior-theme');
    var dark = false;
    if (stored === 'dark') {
      dark = true;
    } else if (stored === 'system' || stored === null) {
      dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    if (dark) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();