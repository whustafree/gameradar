(function () {
  try {
    var THEMES = ['dark', 'amoled', 'light'];
    var theme = localStorage.getItem('fgh_theme_v1');
    if (THEMES.indexOf(theme) === -1) theme = 'dark';
    var accent = localStorage.getItem('fgh_accent_v1') || 'violet';
    var root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-accent', accent);
    root.style.colorScheme = theme === 'light' ? 'light' : 'dark';
  } catch (e) {
    /* localStorage bloqueado: quedan los valores por defecto del HTML */
  }
})();
