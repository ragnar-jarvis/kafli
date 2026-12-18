'use strict';

const t = MITT.t;
const mosaic = document.querySelector('.vision-mosaic');
const viewer = document.querySelector('.photo-viewer');
const largePhoto = document.getElementById('largePhoto');
const count = document.getElementById('photoCount');
const close = document.getElementById('closePhoto');
const removeButton = document.getElementById('removePhoto');
const fileInput = document.getElementById('boardFiles');
const hint = document.getElementById('visionHint');
let photos = [];
let current = 0;
let trigger;

function showPhoto(index) {
  current = (index + photos.length) % photos.length;
  const tile = photos[current];
  largePhoto.alt = tile.querySelector('img').alt;
  largePhoto.src = tile.dataset.full;
  count.textContent = t('{a} af {b}', {a: current + 1, b: photos.length});
}

// Tengir myndirnar í mósaíkinni við stækkunargluggann.
function bindPhotos() {
  photos = Array.from(mosaic.querySelectorAll('.vision-photo:not(.vision-add)'));
  photos.forEach((photo, index) => {
    photo.onclick = () => {
      trigger = photo;
      showPhoto(index);
      viewer.showModal();
    };
  });
}

// Almenna útgáfan: mósaíkin er byggð úr eigin myndum notandans (sjá mitt.js).
function renderOwnBoard() {
  const list = MITT.board.get();
  const tiles = list.map((source, index) => {
    // Sama taktur og í upphaflegu mósaíkinni: fyrsta og sjötta myndin eru breiðar.
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'vision-photo' + (index % 5 === 0 ? ' feature' : '');
    tile.dataset.full = source;
    tile.setAttribute('aria-label', t('Stækka mynd'));
    const img = document.createElement('img');
    img.alt = '';
    img.src = source;
    img.decoding = 'async';
    tile.append(img);
    return tile;
  });
  if (list.length < MITT.board.limit) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'vision-photo vision-add';
    add.textContent = t('+ Bæta við myndum');
    add.onclick = () => fileInput.click();
    tiles.push(add);
  }
  mosaic.replaceChildren(...tiles);
  hint.hidden = list.length > 0;
  bindPhotos();
}

if (MITT.general) {
  hint.textContent = t('Veldu allt að tíu myndir sem minna þig á það sem þú stefnir að.');
  removeButton.hidden = false;
  renderOwnBoard();
  fileInput.onchange = async () => {
    const list = MITT.board.get();
    let failed = false;
    for (const file of Array.from(fileInput.files).slice(0, MITT.board.limit - list.length)) {
      try {
        list.push(await MITT.resizeImage(file));
      } catch {failed = true;}
    }
    fileInput.value = '';
    if (!MITT.board.set(list) || failed) window.mittTell(t('Ekki tókst að vista myndina. Geymslan gæti verið full.'));
    renderOwnBoard();
  };
  removeButton.onclick = async () => {
    if (!(await window.mittAsk(t('Á að fjarlægja þessa mynd af vision boardinu?'),t('Fjarlægja')))) return;
    const list = MITT.board.get();
    list.splice(current, 1);
    MITT.board.set(list);
    trigger = null;
    viewer.close();
    renderOwnBoard();
  };
} else {
  bindPhotos();
}

document.getElementById('previousPhoto').addEventListener('click', () => showPhoto(current - 1));
document.getElementById('nextPhoto').addEventListener('click', () => showPhoto(current + 1));
close.addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => trigger?.focus());
viewer.addEventListener('click', event => {
  if (event.target !== viewer) return;
  const {left, right, top, bottom} = viewer.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) viewer.close();
});
viewer.addEventListener('keydown', event => {
  const offset = {'ArrowLeft': -1, 'ArrowRight': 1}[event.key];
  if (!offset) return;
  event.preventDefault();
  showPhoto(current + offset);
});
