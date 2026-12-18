'use strict';

// Viðbætur við dagbókina (desember 2026): afrit, vikuyfirlit, bókin, árekstrar,
// dagbókarreitur, áminningar og sunnudags check-in.
// Notar sömu gögn og app.js (state, date, commit, getTodos o.fl.), svo græjurnar
// fá allt sjálfkrafa í gegnum getTodos.
(() => {
  const t = MITT.t;
  const iso = n => new Date(n*86400000).toISOString().slice(0,10);
  const weekday = value => new Date(value+'T00:00:00Z').getUTCDay();
  const mondayOf = value => iso(dayIndex(value)-(weekday(value)+6)%7);
  const shortDate = value => {
    const d = new Date(value+'T00:00:00Z');
    return d.getUTCDate()+'. '+MITT.months[d.getUTCMonth()];
  };
  const moods = ['😔','😕','🙂','😊','🥰'];

  function saveDayPatch(patch) {
    const day = state.days[date] || {};
    return commit({...state,days:{...state.days,[date]:{...day,...patch}}});
  }

  // ---------- Tímar og árekstrar ----------
  function parseRange(text) {
    const m = /(\d{1,2})[:.](\d{2})\s*(?:[-–—]|til)\s*(\d{1,2})[:.](\d{2})/.exec(text || '');
    if (!m) {
      const single = /(\d{1,2})[:.](\d{2})/.exec(text || '');
      if (!single) return null;
      const start = Number(single[1])*60+Number(single[2]);
      return {start,end:start};
    }
    const start = Number(m[1])*60+Number(m[2]);
    let end = Number(m[3])*60+Number(m[4]);
    if (end < start) end = start;
    return {start,end};
  }
  function itemsFor(value) {
    const items = [];
    const shown = typeof settings !== 'object' || settings.showTeaching !== false;
    const teaching = shown ? teachingSchedule[weekday(value)] : null;
    for (const [start,end,name] of teaching?.classes || []) {
      items.push({kind:'teach',title:name,time:start+'–'+end,range:parseRange(start+'–'+end)});
    }
    const events = calendar.status==='granted' ? calendar.events[value] || [] : [];
    for (const ev of events) {
      const time = ev.allDay ? '' : [ev.start,ev.end].filter(Boolean).join('–');
      items.push({kind:'cal',title:ev.title,time,allDay:!!ev.allDay,color:ev.color,range:ev.allDay ? null : parseRange(time)});
    }
    const saved = date;
    let todos = [];
    try {date = value; todos = getTodos();} finally {date = saved;}
    for (const todo of todos) items.push({kind:'todo',title:todo.title,time:todo.time||'',done:todo.done,repeat:!!todo.start,range:parseRange(todo.time)});
    return items;
  }
  function renderOverlaps() {
    const box = $('overlaps');
    box.replaceChildren();
    const day = state.days[date] || {};
    const ok = day.okOverlaps || [];
    const timed = itemsFor(date).filter(item=>item.range && item.range.end > item.range.start && !item.done);
    const found = [];
    for (let i = 0; i < timed.length; i++) {
      for (let j = i+1; j < timed.length; j++) {
        const a = timed[i], b = timed[j];
        if (a.range.start < b.range.end && b.range.start < a.range.end) {
          const id = [a.title,b.title].sort().join('|');
          if (!ok.includes(id) && !found.some(f=>f.id===id)) found.push({id,a,b});
        }
      }
    }
    box.hidden = !found.length;
    for (const {id,a,b} of found) {
      const row = document.createElement('div');
      row.className = 'overlap';
      const text = document.createElement('span');
      text.textContent = '⚠︎ '+t('Skarast')+': '+a.title+' ('+a.time+') '+t('og')+' '+b.title+' ('+b.time+')';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pill compact-add';
      button.textContent = t('Í lagi');
      button.title = t('Fela þessa viðvörun fyrir þennan dag');
      button.onclick = () => {
        if (saveDayPatch({okOverlaps:[...ok,id]})) renderOverlaps();
      };
      row.append(text,button);
      box.append(row);
    }
  }

  // ---------- Dagbókarreitur ----------
  let entryTimer = null;
  let entryDate = null;
  function flushEntry() {
    if (!entryTimer) return;
    clearTimeout(entryTimer);
    entryTimer = null;
    const saved = date;
    try {
      date = entryDate;
      if (saveDayPatch({entry:$('entryText').value})) $('entrySaved').textContent = t('Vistað');
    } finally {date = saved;}
  }
  function renderMood(container, value, onPick) {
    container.replaceChildren();
    moods.forEach((emoji,i)=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mood-btn';
      b.textContent = emoji;
      b.setAttribute('aria-pressed',String(value===i+1));
      b.setAttribute('aria-label',t('Líðan {n} af 5',{n:i+1}));
      b.onclick = () => onPick(value===i+1 ? 0 : i+1);
      container.append(b);
    });
  }
  function renderEntry(keepText) {
    $('previousEntry').hidden = true;
    const day = state.days[date] || {};
    if (!keepText || entryDate!==date) {
      flushEntry();
      $('entryText').value = day.entry || '';
      $('entrySaved').textContent = '';
      entryDate = date;
    }
    renderMood($('mood'),day.mood||0,value=>{
      if (saveDayPatch({mood:value})) renderEntry(true);
    });
  }
  $('entryText').addEventListener('input',()=>{
    entryDate = date;
    $('entrySaved').textContent = '…';
    clearTimeout(entryTimer);
    entryTimer = setTimeout(()=>{entryTimer = 1; flushEntry();},700);
  });
  $('entryText').addEventListener('blur',flushEntry);
  window.addEventListener('beforeunload',flushEntry);

  // ---------- Bókin ----------
  const bookDefaults = MITT.general
    ? {title:'',words:0,min:60000,max:70000,chapters:30,deadline:'',done:[],log:{}}
    : {title:'Eftir fyrsta snjóinn',words:0,min:60000,max:70000,chapters:31,deadline:'2027-02-01',done:[],log:{}};
  const book = () => ({...bookDefaults,...(state.book||{})});
  function renderBook() {
    const b = book();
    $('bookTitle').textContent = b.title;
    const max = Math.max(1,b.max||b.min||1);
    $('bookFill').style.width = Math.min(100,b.words/max*100)+'%';
    $('bookMin').style.left = Math.min(100,(b.min||0)/max*100)+'%';
    $('bookMin').hidden = !b.min || b.min>=max;
    const fmt = n => Number(n||0).toLocaleString('de-DE');
    $('bookWords').textContent = b.words
      ? t('{w} orð af {a}–{b}',{w:fmt(b.words),a:fmt(b.min),b:fmt(b.max)})
      : t('Skráðu orðafjöldann með „Uppfæra“.');
    if (b.deadline) {
      const left = dayIndex(b.deadline)-dayIndex(today());
      const missing = Math.max(0,(b.min||0)-b.words);
      let text = left>0 ? t('{d} dagar til {date}',{d:left,date:shortDate(b.deadline)}) : left===0 ? t('Skiladagur í dag') : t('Skiladagur liðinn ({date})',{date:shortDate(b.deadline)});
      if (left>0 && missing>0 && b.words) text += ' · '+t('um {n} orð á viku',{n:fmt(Math.ceil(missing/Math.max(1,left/7)))});
      if (b.words && !missing) text += ' · '+t('lágmarkinu náð! 🎉');
      $('bookDeadline').textContent = text;
    } else $('bookDeadline').textContent = '';
    const done = new Set(b.done||[]);
    $('bookChapterCount').textContent = t('{a} af {b} búnir',{a:[...done].filter(n=>n<=b.chapters).length,b:b.chapters});
    const wrap = $('bookChapters');
    wrap.style.setProperty('--cols',Math.ceil(b.chapters/2));
    wrap.replaceChildren();
    for (let n = 1; n <= b.chapters; n++) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chapter';
      chip.textContent = n;
      chip.setAttribute('aria-pressed',String(done.has(n)));
      chip.setAttribute('aria-label',t('Kafli {n}',{n}));
      chip.onclick = () => {
        const next = new Set(book().done||[]);
        next.has(n) ? next.delete(n) : next.add(n);
        if (commit({...state,book:{...book(),done:[...next].sort((x,y)=>x-y)}})) renderBook();
      };
      wrap.append(chip);
    }
  }
  $('bookEdit').onclick = () => {
    const b = book();
    $('bkTitle').value = b.title;
    $('bkWords').value = b.words || '';
    $('bkMin').value = b.min || '';
    $('bkMax').value = b.max || '';
    $('bkChapters').value = b.chapters;
    $('bkDeadline').value = b.deadline || '';
    $('bookDialog').showModal();
    $('bkWords').focus();
  };
  $('bookClose').onclick = () => $('bookDialog').close();
  $('bookForm').onsubmit = event => {
    event.preventDefault();
    const b = book();
    const words = Math.max(0,Math.round(Number($('bkWords').value)||0));
    const log = {...(b.log||{})};
    if (words !== b.words) log[today()] = words;
    const next = {...b,title:$('bkTitle').value.trim(),words,
      min:Math.max(0,Number($('bkMin').value)||0),max:Math.max(0,Number($('bkMax').value)||0),
      chapters:Math.min(80,Math.max(1,Math.round(Number($('bkChapters').value)||b.chapters))),
      deadline:$('bkDeadline').value||'',log};
    if (next.max && next.min > next.max) [next.min,next.max] = [next.max,next.min];
    if (commit({...state,book:next})) {
      $('bookDialog').close();
      renderBook();
    }
  };
  function wordsAt(value) {
    // Síðasti skráði orðafjöldi á eða fyrir þennan dag.
    const log = book().log || {};
    let best = null;
    for (const [day,words] of Object.entries(log)) if (day <= value && (!best || day > best)) best = day;
    return best ? log[best] : 0;
  }

  // ---------- Vikuyfirlit ----------
  let weekStart = null;
  function renderWeek() {
    const end = iso(dayIndex(weekStart)+6);
    $('weekHeading').textContent = shortDate(weekStart)+' – '+shortDate(end);
    const grid = $('weekGrid');
    grid.replaceChildren();
    for (let i = 0; i < 7; i++) {
      const value = iso(dayIndex(weekStart)+i);
      const col = document.createElement('section');
      col.className = 'week-day' + (value===today() ? ' is-today' : '') + (value===date ? ' is-selected' : '');
      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'week-day-head';
      const wd = document.createElement('span');
      wd.textContent = MITT.weekdays[weekday(value)];
      const num = document.createElement('strong');
      num.textContent = new Date(value+'T00:00:00Z').getUTCDate();
      head.append(wd,num);
      head.title = t('Opna þennan dag');
      head.onclick = () => {
        $('weekDialog').close();
        date = value;
        renderDay();
      };
      col.append(head);
      const list = document.createElement('ul');
      const items = itemsFor(value).sort((a,b)=>(a.allDay?-1:0)-(b.allDay?-1:0) || (a.range?.start ?? 9999)-(b.range?.start ?? 9999));
      for (const item of items) {
        const li = document.createElement('li');
        li.className = 'wk-'+item.kind + (item.done ? ' is-done' : '');
        const time = document.createElement('span');
        time.className = 'class-time';
        time.textContent = item.allDay ? t('Allan daginn') : (item.time || '');
        const title = document.createElement('span');
        title.textContent = (item.kind==='teach' ? '✷ ' : '') + item.title;
        li.append(time,title);
        list.append(li);
      }
      if (!items.length) {
        const li = document.createElement('li');
        li.className = 'wk-empty';
        li.textContent = '—';
        list.append(li);
      }
      col.append(list);
      const saved = state.days[value];
      const extra = [];
      if (saved?.mood) extra.push(moods[saved.mood-1]);
      if (saved?.entry?.trim()) extra.push('✎');
      if (state.checkins?.[value]) extra.push('✓ check-in');
      if (extra.length) {
        const foot = document.createElement('p');
        foot.className = 'week-foot';
        foot.textContent = extra.join('  ');
        col.append(foot);
      }
      grid.append(col);
    }
  }
  $('weekOpen').onclick = () => {
    weekStart = mondayOf(date);
    renderWeek();
    $('weekDialog').showModal();
  };
  $('weekPrev').onclick = () => {weekStart = iso(dayIndex(weekStart)-7); renderWeek();};
  $('weekNext').onclick = () => {weekStart = iso(dayIndex(weekStart)+7); renderWeek();};
  $('weekClose').onclick = () => $('weekDialog').close();

  // ---------- Sunnudags check-in ----------
  let checkinSunday = null;
  let checkinMood = 0;
  const sundayFor = value => iso(dayIndex(value)+(7-weekday(value))%7);
  function weekStats(sunday) {
    const start = iso(dayIndex(sunday)-6);
    let steps = 0, stepsDone = 0, todos = 0, todosDone = 0, writing = 0, writingDone = 0, moodSum = 0, moodDays = 0;
    const saved = date;
    try {
      for (let i = 0; i < 7; i++) {
        date = iso(dayIndex(start)+i);
        const day = state.days[date] || {};
        for (const step of day.steps || []) {steps++; if (step.done) stepsDone++;}
        for (const todo of getTodos()) {
          todos++; if (todo.done) todosDone++;
          if (/skrif/i.test(todo.title)) {writing++; if (todo.done) writingDone++;}
        }
        if (day.mood) {moodSum += day.mood; moodDays++;}
      }
    } finally {date = saved;}
    const before = wordsAt(iso(dayIndex(start)-1));
    const hasBefore = Object.keys(book().log||{}).some(day=>day<start);
    const words = hasBefore ? Math.max(0,wordsAt(sunday)-before) : null;
    return {start,steps,stepsDone,todos,todosDone,writing,writingDone,words,mood:moodDays ? Math.round(moodSum/moodDays) : 0};
  }
  function stat(label, value) {
    const el = document.createElement('div');
    el.className = 'week-stat';
    const v = document.createElement('strong');
    v.textContent = value;
    const l = document.createElement('span');
    l.textContent = label;
    el.append(v,l);
    return el;
  }
  function openCheckin(sunday) {
    checkinSunday = sunday;
    const s = weekStats(sunday);
    $('checkinRange').textContent = shortDate(s.start)+' – '+shortDate(sunday);
    $('checkinStats').replaceChildren(
      stat(t('lítil skref'),s.stepsDone+'/'+s.steps),
      stat(t('verkefni kláruð'),s.todosDone+'/'+s.todos),
      stat(t('skriftímar'),s.writingDone+'/'+s.writing),
      stat(t('ný orð'),s.words===null ? '–' : s.words.toLocaleString('de-DE')),
      stat(t('meðallíðan'),s.mood ? moods[s.mood-1] : '–')
    );
    const c = state.checkins?.[sunday] || {};
    checkinMood = c.mood || 0;
    const pick = value => {checkinMood = value; renderMood($('checkinMood'),checkinMood,pick);};
    renderMood($('checkinMood'),checkinMood,pick);
    $('ciGood').value = c.good || '';
    $('ciHard').value = c.hard || '';
    $('ciGrateful').value = c.grateful || '';
    $('ciSelf').value = c.self || '';
    const p = c.priorities || [];
    $('ciP1').value = p[0] || ''; $('ciP2').value = p[1] || ''; $('ciP3').value = p[2] || '';
    $('ciAddMonday').checked = false;
    $('ciAddMonday').closest('label').hidden = !!c.addedToMonday;
    $('checkinStatus').textContent = c.saved ? t('Vistað {d}',{d:shortDate(c.saved)}) : '';
    // Fyrri check-in
    const past = Object.keys(state.checkins || {}).filter(day=>day<sunday).sort().reverse().slice(0,6);
    $('checkinHistory').hidden = !past.length;
    $('checkinPast').replaceChildren(...past.map(day=>{
      const entry = state.checkins[day];
      const el = document.createElement('div');
      el.className = 'past-checkin';
      const h = document.createElement('strong');
      h.textContent = shortDate(day)+(entry.mood ? '  '+moods[entry.mood-1] : '');
      el.append(h);
      for (const [label,text] of [[t('Gekk vel'),entry.good],[t('Erfitt'),entry.hard],[t('Þakklát'),entry.grateful],[t('Forgangur'),(entry.priorities||[]).filter(Boolean).join(' · ')]]) {
        if (!text) continue;
        const p2 = document.createElement('p');
        p2.textContent = label+': '+text;
        el.append(p2);
      }
      return el;
    }));
    $('checkinDialog').showModal();
  }
  $('checkinOpen').onclick = () => openCheckin(sundayFor(date));
  $('checkinClose').onclick = () => $('checkinDialog').close();
  $('checkinForm').onsubmit = event => {
    event.preventDefault();
    const priorities = [$('ciP1').value,$('ciP2').value,$('ciP3').value].map(v=>v.trim());
    const previous = state.checkins?.[checkinSunday] || {};
    const entry = {...previous,mood:checkinMood,good:$('ciGood').value.trim(),hard:$('ciHard').value.trim(),
      grateful:$('ciGrateful').value.trim(),self:$('ciSelf').value.trim(),priorities,saved:today()};
    let days = state.days;
    if ($('ciAddMonday').checked && priorities.some(Boolean)) {
      const monday = iso(dayIndex(checkinSunday)+1);
      const day = days[monday] || {};
      const todos = [...(day.todos || []),...priorities.filter(Boolean).map(title=>({id:crypto.randomUUID(),title:'⭐ '+title,time:'',done:false}))];
      days = {...days,[monday]:{...day,todos}};
      entry.addedToMonday = true;
    }
    if (commit({...state,days,checkins:{...(state.checkins||{}),[checkinSunday]:entry}})) {
      $('checkinStatus').textContent = t('Vistað');
      $('checkinDialog').close();
      renderDay({keepText:true});
    }
  };
  function renderCheckinCard() {
    const sunday = weekday(date)===0;
    const done = state.checkins?.[date];
    $('checkinCard').hidden = !sunday;
    $('checkinLead').textContent = done ? t('Check-in vikunnar er komið. Opnaðu til að skoða eða bæta við.') : t('Taktu 10 mínútur og líttu yfir vikuna.');
    $('checkinOpen').textContent = done ? t('Skoða') : t('Byrja');
  }

  // ---------- Afrit ----------
  const snapKey = 'mitt-ar-snapshots';
  function collect() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('mitt-ar') && k!==snapKey) data[k] = localStorage.getItem(k);
    }
    return data;
  }
  function backupText() {
    return JSON.stringify({app:'Mitt 2027',version:1,saved:new Date().toISOString(),data:collect()});
  }
  function readSnapshots() {
    try {
      const list = JSON.parse(localStorage.getItem(snapKey) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {return [];}
  }
  function autoSnapshot() {
    try {
      const list = readSnapshots();
      const day = today();
      if (list.some(s=>s.day===day && !s.label)) return;
      const data = collect();
      const size = JSON.stringify(data).length;
      if (size > 900000) return; // of stórt (margar myndir): sleppa frekar en fylla geymsluna
      const next = [{day,data},...list.filter(s=>!(s.day===day && !s.label))].slice(0,4);
      localStorage.setItem(snapKey,JSON.stringify(next));
    } catch {
      try {localStorage.removeItem(snapKey);} catch {}
    }
  }
  function renderSnapshots() {
    const list = $('snapshotList');
    list.replaceChildren();
    const snaps = readSnapshots();
    if (!snaps.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = t('Ekkert sjálfvirkt afrit enn.');
      list.append(li);
    }
    for (const snap of snaps) {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = shortDate(snap.day)+(snap.label ? ' · '+t('rétt fyrir endurheimt') : '');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill compact-add';
      b.textContent = t('Fara aftur til þessa dags');
      b.onclick = () => restore(snap.data,t('Allt fer aftur eins og það var {d}. Breytingar síðan þá tapast. Halda áfram?',{d:shortDate(snap.day)}));
      li.append(label,b);
      list.append(li);
    }
    const last = localStorage.getItem('mitt-ar-last-backup');
    $('backupLast').textContent = last ? t('Síðasta afrit sem þú tókst: {d}',{d:shortDate(last)}) : t('Þú hefur ekki tekið afrit enn.');
  }
  async function restore(data, question) {
    if (!data || typeof data !== 'object' || !data['mitt-ar-journal-v1']) {
      $('restoreStatus').textContent = t('Þetta lítur ekki út eins og afrit úr Mitt 2027.');
      return;
    }
    try {JSON.parse(data['mitt-ar-journal-v1']);} catch {
      $('restoreStatus').textContent = t('Afritið er skemmt og var ekki notað.');
      return;
    }
    if (!(await window.mittAsk(question))) return;
    // Taka fyrst afrit af stöðunni núna, svo hægt sé að snúa við.
    try {
      const now = collect();
      const snaps = readSnapshots().filter(s=>s.label!=='fyrir-endurheimt');
      localStorage.setItem(snapKey,JSON.stringify([{day:today(),label:'fyrir-endurheimt',data:now},...snaps].slice(0,4)));
    } catch {}
    for (const [k,v] of Object.entries(data)) {
      if (k.startsWith('mitt-ar') && k!==snapKey && typeof v === 'string') localStorage.setItem(k,v);
    }
    location.reload();
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = $('backupText');
      const previous = area.value;
      area.value = text;
      area.select();
      let ok = false;
      try {ok = document.execCommand('copy');} catch {}
      area.value = previous;
      return ok;
    }
  }
  $('backupOpen').onclick = () => {
    $('backupStatus').textContent = '';
    $('restoreStatus').textContent = '';
    $('backupText').value = '';
    $('backupFile').value = '';
    renderSnapshots();
    $('backupDialog').showModal();
  };
  $('backupClose').onclick = () => $('backupDialog').close();
  $('backupCopy').onclick = async () => {
    flushEntry();
    const ok = await copyText(backupText());
    if (ok) {
      try {localStorage.setItem('mitt-ar-last-backup',today());} catch {}
      $('backupStatus').textContent = t('Afritað! Límdu það t.d. í nýja glósu í Notes.');
      renderSnapshots();
    } else $('backupStatus').textContent = t('Tókst ekki að afrita.');
  };
  $('backupRestore').onclick = async () => {
    let text = $('backupText').value.trim();
    const file = $('backupFile').files[0];
    if (!text && file) text = (await file.text()).trim();
    if (!text) {$('restoreStatus').textContent = t('Límdu inn afrit eða veldu skrá fyrst.'); return;}
    let parsed;
    try {parsed = JSON.parse(text);} catch {$('restoreStatus').textContent = t('Þetta lítur ekki út eins og afrit úr Mitt 2027.'); return;}
    restore(parsed?.data,t('Endurheimta afritið frá {d}? Það kemur í staðinn fyrir allt sem er í forritinu núna.',{d:parsed?.saved ? shortDate(parsed.saved.slice(0,10)) : '?'}));
  };

  // ---------- Áminningar ----------
  const reminded = new Set();
  function checkReminders() {
    const now = new Date();
    const nowMin = now.getHours()*60+now.getMinutes();
    const day = today();
    for (const item of itemsFor(day)) {
      if (item.kind==='cal' || item.done || !item.range) continue;
      const until = item.range.start-nowMin;
      const id = day+'|'+item.title+'|'+item.range.start;
      if (until>0 && until<=10 && !reminded.has(id)) {
        reminded.add(id);
        const text = t('Eftir {n} mín: {title}',{n:until,title:item.title});
        showToast(text);
        try {
          if (window.Notification && Notification.permission==='granted') new Notification('Mitt 2027',{body:text});
        } catch {}
      }
    }
  }
  let toastTimer = null;
  function showToast(text) {
    const el = $('toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>{el.hidden = true;},60000);
    el.onclick = () => {el.hidden = true;};
  }

  // ---------- Tenging við app.js ----------
  window.afterRenderDay = ({keepText}={}) => {
    renderEntry(keepText);
    renderOverlaps();
    renderCheckinCard();
  };
  const baseCalendar = window.__mittDagatal;
  if (typeof baseCalendar === 'function') {
    window.__mittDagatal = update => {
      baseCalendar(update);
      renderOverlaps();
      if ($('weekDialog').open) renderWeek();
    };
  }
  autoSnapshot();
  renderBook();
  window.afterRenderDay({});
  checkReminders();
  setInterval(checkReminders,30000);
})();
