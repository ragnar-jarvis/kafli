'use strict';

(() => {
  const key = 'mitt-ar-palette';
  const themeColors = {beige:'#e6e2d6',blue:'#d5e0ed',pink:'#f3dbe2'};
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function applyTheme(palette) {
    const theme = Object.hasOwn(themeColors,palette) ? palette : 'beige';
    root.dataset.theme = theme;
    themeColor.content = themeColors[theme];
    for (const swatch of document.querySelectorAll('.theme-swatch')) {
      swatch.setAttribute('aria-pressed',String(swatch.dataset.palette===theme));
    }
  }

  let saved;
  try {saved = localStorage.getItem(key);} catch {}
  applyTheme(saved);

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(root.dataset.theme);
    for (const swatch of document.querySelectorAll('.theme-swatch')) {
      swatch.addEventListener('click', () => {
        const palette = swatch.dataset.palette;
        applyTheme(palette);
        try {localStorage.setItem(key,palette);} catch {}
      });
    }
  });
  window.addEventListener('storage', event => {
    if (event.key===key || event.key===null) applyTheme(event.newValue);
  });
})();
