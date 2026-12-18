'use strict';

// Vefútgáfa Kafla: stillir útgáfu og tungumál áður en mitt.js les þau, og skráir
// service worker svo síðan sé uppsetjanleg og virki án nets.
//
// Tungumál: það sem notandinn valdi síðast (?mal=is|en|da í slóðinni vistar valið),
// annars tungumál vafrans: íslenska, danska, og enska fyrir alla aðra.
(() => {
  window.MITT_UTGAFA = 'almenn';
  const leyfd = ['is', 'en', 'da'];
  let mal = null;
  try {
    const ur = new URLSearchParams(location.search).get('mal');
    if (leyfd.includes(ur)) localStorage.setItem('mitt-ar-lang', ur);
    mal = localStorage.getItem('mitt-ar-lang');
  } catch {}
  if (!leyfd.includes(mal)) {
    const vafri = (navigator.language || 'en').slice(0, 2).toLowerCase();
    mal = leyfd.includes(vafri) ? vafri : 'en';
  }
  window.MITT_MAL = mal;
  document.documentElement.lang = mal;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
