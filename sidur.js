'use strict';

// Kaflinn minn (desember 2026): hver og einn velur síður og lit kaflans.
// Valið og listinn yfir venjur eru í 'mitt-ar-sidur' (samstillist eins og allt 'mitt-ar…').
// Hök venja og æfing dagsins eru geymd í dögum dagbókarinnar (state.days), svo þau fylgja afritum.
(() => {
  const $ = id => document.getElementById(id);
  const t = MITT.t;
  const KEY = 'mitt-ar-sidur';

  const PAGES = [
    {id: 'vision', name: 'Myndir', desc: 'Vision board með myndunum þínum'},
    {id: 'markmid', name: 'Markmið og tvö lítil skref', desc: 'Markmið ársins og tvö lítil skref á dag'},
    {id: 'bok', name: 'Bókin mín', desc: 'Orð, kaflar og skiladagur'},
    {id: 'verkefni', name: 'Verkefni dagsins', desc: 'Verkefni, endurtekningar og dagatal'},
    {id: 'todo', name: 'To do listi', desc: 'Listi sem fylgir þér á milli daga', isNew: true},
    {id: 'venjur', name: 'Venjur', desc: 'Hakaðu við daglegar venjur, viku fyrir viku', isNew: true},
    {id: 'fimm', name: 'Fimm mínútur', desc: 'Þakklæti að morgni, það besta að kvöldi', isNew: true},
    {id: 'skap', name: 'Líðan dagsins', desc: 'Hvernig þér líður í dag, með einum smelli'},
    {id: 'notur', name: 'Nótur', desc: 'Frjáls skrif fyrir daginn'},
    {id: 'checkin', name: 'Sunnudags check-in', desc: 'Tíu mínútur til að líta yfir vikuna'}
  ];
  const SHORT_DAYS = {is: ['M', 'Þ', 'M', 'F', 'F', 'L', 'S'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], da: ['M', 'T', 'O', 'T', 'F', 'L', 'S']}[MITT.lang] || ['M', 'Þ', 'M', 'F', 'F', 'L', 'S'];
  const LONG_DAYS = [1, 2, 3, 4, 5, 6, 0].map(i => MITT.weekdays[i]); // mánudagur fyrst

  let cfg = null;
  try {cfg = JSON.parse(localStorage.getItem(KEY) || 'null');} catch {}
  const firstTime = !cfg || !Array.isArray(cfg.sel);
  if (firstTime) {
    // Sá sem á dagbók nú þegar heldur öllu sem hann notar; ný dagbók byrjar með fáum síðum.
    const hasJournal = !!localStorage.getItem('mitt-ar-journal-v1');
    cfg = {sel: hasJournal || !MITT.general ? ['vision', 'markmid', 'bok', 'verkefni', 'checkin'] : ['markmid', 'verkefni', 'venjur', 'fimm'], habits: [], chosen: false};
  }
  if (!Array.isArray(cfg.habits)) cfg.habits = [];
  // Nótur og skapið urðu valkvæð í desember 2026; þau haldast inni hjá þeim sem voru komnir af stað.
  let migrated = false;
  if (!cfg.notesChoice) {cfg.sel = [...new Set([...cfg.sel, 'skap', 'notur'])]; cfg.notesChoice = true; migrated = true;}
  cfg.sel = cfg.sel.filter(id => id !== 'aefing' && id !== 'punktar'); // Síður sem voru teknar út (gögnin haldast í dögunum)
  const saveCfg = () => {try {localStorage.setItem(KEY, JSON.stringify(cfg));} catch {}};
  const on = id => cfg.sel.includes(id);

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const iso = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const dayNo = v => Math.round(Date.parse(v + 'T00:00:00Z') / 86400000);
  const monIndex = v => (new Date(v + 'T00:00:00Z').getUTCDay() + 6) % 7;

  function patchDay(d, patch) {
    const day = state.days[d] || {};
    return commit({...state, days: {...state.days, [d]: {...day, ...patch}}});
  }

  // ---------- Hlutar síðunnar sem fylgja vali ----------
  const daily = document.querySelector('.page.daily');
  const entry = document.querySelector('.journal-entry');
  const goalsBar = $('addGoal')?.closest('.section-bar');
  const parts = {
    vision: [document.querySelector('.collage')],
    markmid: [goalsBar, $('goals'), document.querySelector('.daily-steps')],
    bok: [$('book')],
    verkefni: [document.querySelector('.day-plan')],
    checkin: [$('checkinCard')]
  };

  // ---------- Venjur ----------
  const habits = el('section', 'habits');
  habits.setAttribute('aria-labelledby', 'habitsHeading');
  habits.innerHTML = '<div class="section-bar"><h3 id="habitsHeading">' + t('Venjur') + '</h3><button class="pill compact-add text-add" id="habitAdd" type="button" aria-expanded="false">' + t('+ Venja') + '</button></div>' +
    '<form class="habit-form" id="habitForm" hidden><label for="habitName">' + t('Ný venja') + '</label><div class="habit-form-row"><input id="habitName" maxlength="40" placeholder="' + t('T.d. Drekka vatn') + '" required><button class="pill primary compact-add" type="submit">' + t('Vista') + '</button></div></form>' +
    '<div class="habit-grid" id="habitGrid"></div>';
  // ---------- To do listi (fylgir ekki dögunum; geymdur í 'mitt-ar-todo') ----------
  const TODO_KEY = 'mitt-ar-todo';
  let todos = [];
  try {todos = JSON.parse(localStorage.getItem(TODO_KEY) || '[]');} catch {}
  if (!Array.isArray(todos)) todos = [];
  const saveTodos = () => {try {localStorage.setItem(TODO_KEY, JSON.stringify(todos));} catch {}};
  const todoBox = el('section', 'todo-box');
  todoBox.setAttribute('aria-labelledby', 'todoBoxHeading');
  todoBox.innerHTML = '<div class="section-bar"><h3 id="todoBoxHeading">' + t('To do') + '</h3><span class="todo-box-actions"><button class="pill compact-add text-add" id="todoBoxClear" type="button" hidden>' + t('Hreinsa kláruð') + '</button><button class="pill compact-add text-add" id="todoBoxAdd" type="button" aria-expanded="false">' + t('+ Bæta við') + '</button></span></div>' +
    '<form class="habit-form" id="todoBoxForm" hidden><label for="todoBoxText">' + t('Nýtt á listann') + '</label><div class="habit-form-row"><input id="todoBoxText" maxlength="160" placeholder="' + t('T.d. Panta tíma hjá tannlækni') + '" required><button class="pill primary compact-add" type="submit">' + t('Vista') + '</button></div></form>' +
    '<ul class="todo-list" id="todoBoxList"></ul>';
  const tq = id => todoBox.querySelector('#' + id);
  function renderTodos() {
    const list = tq('todoBoxList');
    list.replaceChildren();
    if (!todos.length) list.append(el('li', 'empty', t('Listinn er tómur. Bættu við því sem þú vilt muna.')));
    for (const item of todos) {
      const li = el('li', 'todo');
      const box = el('input');
      box.type = 'checkbox'; box.id = 'tb-' + item.id; box.checked = !!item.done;
      box.onchange = () => {item.done = box.checked; saveTodos(); renderTodos();};
      const label = el('label');
      label.htmlFor = box.id;
      label.append(el('span', 'todo-title', item.text));
      const del = el('button', 'round todo-del', '×');
      del.type = 'button';
      del.setAttribute('aria-label', t('Fjarlægja „{n}“', {n: item.text}));
      del.onclick = () => {todos = todos.filter(x => x.id !== item.id); saveTodos(); renderTodos();};
      li.append(box, label, del);
      list.append(li);
    }
    tq('todoBoxClear').hidden = !todos.some(x => x.done);
  }
  tq('todoBoxAdd').onclick = () => {
    const f = tq('todoBoxForm'), open = f.hidden;
    f.hidden = !open;
    tq('todoBoxAdd').setAttribute('aria-expanded', String(open));
    if (open) tq('todoBoxText').focus();
  };
  tq('todoBoxForm').onsubmit = e => {
    e.preventDefault();
    const text = tq('todoBoxText').value.trim();
    if (!text) return;
    todos = [...todos, {id: Date.now().toString(36), text, done: false}].slice(-100);
    saveTodos();
    tq('todoBoxText').value = '';
    tq('todoBoxForm').hidden = true;
    tq('todoBoxAdd').setAttribute('aria-expanded', 'false');
    renderTodos();
  };
  // Reitur lokast þegar farið er úr honum; það sem var skrifað vistast fyrst.
  function closeOnLeave(form, input, addBtn) {
    form.addEventListener('focusout', e => {
      if (form.contains(e.relatedTarget)) return;
      setTimeout(() => {
        if (form.hidden || form.contains(document.activeElement)) return;
        if (input.value.trim()) form.requestSubmit();
        else {form.hidden = true; addBtn.setAttribute('aria-expanded', 'false');}
      }, 120);
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') {input.value = ''; form.hidden = true; addBtn.setAttribute('aria-expanded', 'false'); addBtn.focus();}
    });
  }
  closeOnLeave(tq('todoBoxForm'), tq('todoBoxText'), tq('todoBoxAdd'));
  tq('todoBoxClear').onclick = () => {todos = todos.filter(x => !x.done); saveTodos(); renderTodos();};
  // Ef listinn breytist í öðru tæki (samstilling) birtist það næst þegar síðan er teiknuð.
  window.addEventListener('storage', e => {if (e.key === TODO_KEY) {try {todos = JSON.parse(e.newValue || '[]');} catch {} renderTodos();}});

  // ---------- Fimm mínútur ----------
  const fimm = el('section', 'fimm');
  fimm.setAttribute('aria-labelledby', 'fimmHeading');
  const list3 = (id, raw) => {const label = t(raw); return '<fieldset class="fimm-field"><legend>' + label + '</legend><ol class="fimm-lines">' +
    [0, 1, 2].map(i => '<li><input id="' + id + i + '" data-k="' + id + '" data-i="' + i + '" maxlength="140" aria-label="' + label + ', ' + (i + 1) + '"></li>').join('') + '</ol></fieldset>';};
  fimm.innerHTML = '<div class="section-bar"><h3 id="fimmHeading">' + t('Fimm mínútur') + '</h3><span class="progress-label" id="fimmNote" aria-live="polite"></span></div>' +
    '<p class="fimm-time">' + t('Að morgni') + '</p>' + list3('takk', 'Ég er þakklát fyrir…') + list3('frabaer', 'Hvað myndi gera daginn í dag frábæran?') +
    '<label class="fimm-field fimm-one" for="stadh">' + t('Staðhæfing dagsins') + '<input id="stadh" data-k="stadh" maxlength="160" placeholder="' + t('Ég er…') + '"></label>' +
    '<p class="fimm-time">' + t('Að kvöldi') + '</p>' + list3('gott', 'Þrennt gott sem gerðist í dag') +
    '<label class="fimm-field fimm-one" for="betra">' + t('Hvernig hefði dagurinn getað orðið enn betri?') + '<input id="betra" data-k="betra" maxlength="160"></label>';
  const dayPlan = document.querySelector('.day-plan');
  if (dayPlan) dayPlan.after(todoBox); else daily.insertBefore(todoBox, entry);
  daily.insertBefore(habits, entry);
  daily.insertBefore(fimm, entry);

  function renderHabits() {
    const grid = $('habitGrid');
    grid.replaceChildren();
    const mon = dayNo(date) - monIndex(date);
    const todayIso = (window.today ? today() : date);
    const head = el('div', 'habit-row habit-head');
    head.append(el('span'));
    for (let i = 0; i < 7; i++) {
      const s = el('span', iso(mon + i) === todayIso ? 'is-today' : '', SHORT_DAYS[i]);
      s.title = LONG_DAYS[i];
      head.append(s);
    }
    grid.append(head);
    if (!cfg.habits.length) {
      grid.append(el('p', 'empty', t('Bættu við fyrstu venjunni, t.d. að drekka vatn eða lesa í 10 mínútur.')));
      return;
    }
    for (const h of cfg.habits) {
      const row = el('div', 'habit-row');
      const name = el('button', 'habit-name', h.name);
      name.type = 'button';
      name.title = t('Eyða venju');
      name.onclick = async () => {
        if (!await window.mittAsk(t('Eyða venjunni „{n}“? Hökin sem þegar eru skráð haldast í dagbókinni.', {n: h.name}), t('Eyða'))) return;
        cfg.habits = cfg.habits.filter(x => x.id !== h.id); saveCfg(); renderHabits();
      };
      row.append(name);
      for (let i = 0; i < 7; i++) {
        const d = iso(mon + i), done = !!state.days[d]?.venjur?.[h.id];
        const b = el('button', 'habit-dot' + (d === todayIso ? ' is-today' : ''));
        b.type = 'button';
        b.setAttribute('aria-pressed', String(done));
        b.setAttribute('aria-label', h.name + ', ' + LONG_DAYS[i] + (done ? t(', búið') : t(', ekki búið')));
        b.onclick = () => {
          const cur = {...(state.days[d]?.venjur || {})};
          if (cur[h.id]) delete cur[h.id]; else cur[h.id] = true;
          if (patchDay(d, {venjur: cur})) renderHabits();
        };
        row.append(b);
      }
      grid.append(row);
    }
  }
  $('habitAdd').onclick = () => {
    const f = $('habitForm'), open = f.hidden;
    f.hidden = !open;
    $('habitAdd').setAttribute('aria-expanded', String(open));
    if (open) $('habitName').focus();
  };
  $('habitForm').onsubmit = e => {
    e.preventDefault();
    const name = $('habitName').value.trim();
    if (!name) return;
    cfg.habits = [...cfg.habits, {id: 'h' + Date.now().toString(36), name}].slice(0, 12);
    saveCfg();
    $('habitName').value = '';
    $('habitForm').hidden = true;
    $('habitAdd').setAttribute('aria-expanded', 'false');
    renderHabits();
  };
  closeOnLeave($('habitForm'), $('habitName'), $('habitAdd'));

  function renderFimm() {
    const f = state.days[date]?.fimm || {};
    for (const inp of fimm.querySelectorAll('input')) {
      if (document.activeElement === inp) continue;
      const k = inp.dataset.k, i = inp.dataset.i;
      inp.value = i === undefined ? (f[k] || '') : (Array.isArray(f[k]) ? f[k][+i] || '' : '');
    }
    const filled = [...fimm.querySelectorAll('input')].filter(x => x.value.trim()).length;
    $('fimmNote').textContent = filled ? t('{a} af {b}', {a: filled, b: 11}) : '';
  }
  let fimmTimer = null, fimmDate = null;
  function saveFimm() {
    clearTimeout(fimmTimer);
    const d = fimmDate || date, f = {...(state.days[d]?.fimm || {})};
    for (const inp of fimm.querySelectorAll('input')) {
      const k = inp.dataset.k, i = inp.dataset.i, v = inp.value.trim();
      if (i === undefined) f[k] = v;
      else {const arr = Array.isArray(f[k]) ? [...f[k]] : ['', '', '']; arr[+i] = v; f[k] = arr;}
    }
    fimmDate = null;
    patchDay(d, {fimm: f});
    const filled = [...fimm.querySelectorAll('input')].filter(x => x.value.trim()).length;
    $('fimmNote').textContent = filled ? t('{a} af {b}', {a: filled, b: 11}) : '';
  }
  fimm.addEventListener('input', () => {fimmDate = fimmDate || date; clearTimeout(fimmTimer); fimmTimer = setTimeout(saveFimm, 600);});
  fimm.addEventListener('focusout', () => {if (fimmTimer) saveFimm();});

  // ---------- Sýna og fela ----------
  function apply() {
    for (const [id, nodes] of Object.entries(parts)) for (const n of nodes) n?.classList.toggle('sidur-off', !on(id));
    habits.classList.toggle('sidur-off', !on('venjur'));
    todoBox.classList.toggle('sidur-off', !on('todo'));
    $('mood')?.classList.toggle('sidur-off', !on('skap'));
    $('entryText')?.classList.toggle('sidur-off', !on('notur'));
    entry?.classList.toggle('sidur-off', !on('skap') && !on('notur'));
    const eh = $('entryHeading');
    if (eh) eh.textContent = t(on('notur') ? 'Nótur' : 'Líðan dagsins');
    fimm.classList.toggle('sidur-off', !on('fimm'));
    // Engin síða á markmiðshliðinni: síðan sýnir bara dagbókina.
    const leftEmpty = !on('vision') && !on('markmid') && !on('bok');
    document.body.classList.toggle('sidur-no-vision', leftEmpty);
    if (leftEmpty) {
      const spread = document.querySelector('.spread');
      if (spread) spread.dataset.page = 'day';
      $('showDay')?.setAttribute('aria-pressed', 'true');
      $('showVision')?.setAttribute('aria-pressed', 'false');
    }
  }

  // ---------- Kaflinn minn: síður, litur og afrit ----------
  const PALETTES = [
    {id: 'beige', name: 'Sandur', a: '#e6e2d6', b: '#3d3630'},
    {id: 'blue', name: 'Blár og vínrauður', a: '#9fb9d7', b: '#742941'},
    {id: 'pink', name: 'Bleikur og vínrauður', a: '#efbdcd', b: '#772840'}
  ];
  const GROUND = {beige: '#e6e2d6', blue: '#d5e0ed', pink: '#f3dbe2'};
  const currentPalette = () => GROUND[document.documentElement.dataset.theme] ? document.documentElement.dataset.theme : 'beige';
  function setPalette(id) {
    if (!GROUND[id]) return;
    document.documentElement.dataset.theme = id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', GROUND[id]);
    try {localStorage.setItem('mitt-ar-palette', id);} catch {}
  }

  const dlg = el('dialog', 'sidur-dialog');
  dlg.id = 'sidurDialog';
  dlg.setAttribute('aria-labelledby', 'sidurHeading');
  dlg.innerHTML = '<form id="sidurForm">' +
    '<header class="section-bar"><p class="eyebrow">' + t('KAFLINN MINN') + '</p><button class="round" id="sidurClose" type="button" aria-label="' + t('Loka') + '">×</button></header>' +
    '<div class="sidur-step" id="stepPages"><h2 id="sidurHeading">' + t('Hvað á að vera í kaflanum þínum?') + '</h2>' +
    '<p class="dialog-note">' + t('Veldu þær síður sem þú vilt hafa í kaflanum.') + '</p>' +
    '<div class="sidur-list" id="sidurList"></div></div>' +
    '<div class="sidur-step" id="stepColor"><h2 class="sidur-h2" id="colorHeading">' + t('Litur kaflans') + '</h2>' +
    '<p class="dialog-note">' + t('Þú getur skipt um lit hvenær sem er.') + '</p>' +
    '<div class="sidur-list" id="colorList" role="radiogroup" aria-labelledby="colorHeading"></div></div>' +
    '<div class="sidur-more" id="sidurMore"><button class="pill text-add" id="sidurBackup" type="button">' + t('Afrit og endurheimt') + '</button></div>' +
    '<div class="section-bar dialog-foot"><span class="progress-label" id="sidurCount" aria-live="polite"></span>' +
    '<span class="sidur-actions"><button class="pill" id="sidurBack" type="button">' + t('Til baka') + '</button><button class="pill primary" id="sidurNext" type="submit">' + t('Vista') + '</button></span></div>' +
    '</form>';
  document.body.append(dlg);

  let mode = 'all'; // 'pages' og 'color' í fyrsta sinn, annars 'all'
  function showMode(m) {
    mode = m;
    $('stepPages').hidden = m === 'color';
    $('stepColor').hidden = m === 'pages';
    $('sidurMore').hidden = m !== 'all';
    $('sidurBack').hidden = m !== 'color';
    $('sidurCount').hidden = m === 'color';
    $('sidurNext').textContent = t(m === 'pages' ? 'Áfram' : m === 'color' ? 'Byrja' : 'Vista');
    $('colorHeading').textContent = t(m === 'color' ? 'Veldu lit kaflans' : 'Litur kaflans');
    $('colorHeading').classList.toggle('as-title', m === 'color');
  }
  function renderList() {
    const list = $('sidurList');
    list.replaceChildren();
    for (const p of PAGES) {
      const row = el('label', 'sidur-row');
      const box = el('input');
      box.type = 'checkbox'; box.value = p.id; box.checked = on(p.id);
      box.onchange = count;
      const text = el('span', 'sidur-text');
      const name = el('strong', '', t(p.name));
      if (p.isNew) name.append(el('span', 'sidur-new', t('Nýtt')));
      text.append(name, el('small', '', t(p.desc)));
      row.append(box, text);
      list.append(row);
    }
    count();
  }
  function renderColors() {
    const list = $('colorList'), cur = currentPalette();
    list.replaceChildren();
    for (const c of PALETTES) {
      const row = el('label', 'sidur-row');
      const r = el('input');
      r.type = 'radio'; r.name = 'palette'; r.value = c.id; r.checked = c.id === cur;
      r.onchange = () => setPalette(c.id);
      const sw = el('span', 'sidur-swatch');
      sw.style.setProperty('--sa', c.a); sw.style.setProperty('--sb', c.b);
      const text = el('span', 'sidur-text');
      text.append(el('strong', '', t(c.name)));
      row.append(r, sw, text);
      list.append(row);
    }
  }
  function count() {
    const n = [...$('sidurList').querySelectorAll('input:checked')].length;
    $('sidurCount').textContent = n === 1 ? t('1 síða valin') : t('{n} síður valdar', {n});
  }
  function savePages() {
    cfg.sel = [...$('sidurList').querySelectorAll('input:checked')].map(b => b.value);
    saveCfg(); apply(); renderHabits(); renderFimm();
  }
  function finish() {
    if (!cfg.chosen) {cfg.chosen = true; saveCfg();}
    dlg.close();
  }
  function openPicker(first) {
    renderList(); renderColors();
    showMode(first ? 'pages' : 'all');
    dlg.showModal();
  }
  $('sidurClose').onclick = () => {if (mode === 'pages') savePages(); finish();};
  $('sidurBack').onclick = () => showMode('pages');
  $('sidurBackup').onclick = () => {dlg.close(); $('backupOpen')?.click();};
  $('sidurForm').onsubmit = e => {
    e.preventDefault();
    if (mode === 'pages') {savePages(); showMode('color'); return;}
    if (mode === 'all') savePages();
    finish();
  };
  dlg.addEventListener('cancel', () => {if (!cfg.chosen) {cfg.chosen = true; saveCfg();}});

  // Hnappur undir dagbókinni.
  const foot = el('div', 'sidur-foot');
  const btn = el('button', 'pill', t('Kaflinn minn'));
  btn.type = 'button'; btn.id = 'sidurOpen';
  btn.onclick = () => openPicker(false);
  foot.append(btn);
  document.querySelector('main.spread')?.after(foot);

  // ---------- Tenging við dagbókina ----------
  const prev = window.afterRenderDay;
  window.afterRenderDay = arg => {
    if (typeof prev === 'function') prev(arg);
    renderHabits(); renderFimm();
  };
  if (migrated && !firstTime) saveCfg();
  apply(); renderHabits(); renderFimm(); renderTodos();
  if (!cfg.chosen) {
    if (firstTime) saveCfg();
    setTimeout(() => openPicker(true), 400);
  }
})();
