'use strict';

const $ = id => document.getElementById(id);
const colors = ['#a88567','#c7aa85','#8e6e56','#c2a789','#9b9e83','#b6a48b'];
const boardPhotos = ['pilates','skrif','vinna','bakstur','matcha'];
const boardPhoto = index => 'vision-images/'+boardPhotos[index]+'-small.webp';
// Almenna útgáfan byrjar tóm; markmið Díönu fylgja aðeins hennar útgáfu (sjá mitt.js).
const t = MITT.t;
// Sjálfgefnu markmiðin tekin út 18.12: allar útgáfur byrja tómar.
const defaults = ([]).map(([id,title,category,photo,steps],i)=>({id,title,category,photo:boardPhoto(photo),steps,color:colors[i]}));

const key = 'mitt-ar-journal-v1';
const dailyStepLimit = 2;
let state = {goals:defaults,days:{}};
let loadFailed = false;
try {
  const saved = localStorage.getItem(key);
  if (saved) {
    state = JSON.parse(saved);
    state.goals = state.goals.filter(goal=>goal.id!=='skopun').map(goal=>{
      const original = /^photo-([0-4])\.webp$/.exec(goal.photo);
      return original ? {...goal,photo:boardPhoto(Number(original[1]))} : goal;
    });
  }
} catch {
  loadFailed = true;
}

const {months,weekdays} = MITT;
// Föstu kennslutímarnir eru farnir; kennslan er skráð sem vikuleg verkefni.
const teachingSchedule = {};
// Dagurinn fylgir tímabelti tölvunnar (áður fastur danskur tími), svo síðan virki hvar sem er.
const dayFormat = new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'});
function today() {
  const parts = Object.fromEntries(dayFormat.formatToParts(new Date()).map(({type,value})=>[type,value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}
let date = today();
let editingId = null;
let editingTodoId = null;

function commit(next) {
  const text = JSON.stringify(next);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      localStorage.setItem(key,text);
      state = next;
      try {exportWidget();} catch {}
      $('saveNote').textContent = t('Vistað.');
      return true;
    } catch {
      // Geymslan full: sjálfvirku afritin víkja fyrst, svo dagbókin sjálf vistist.
      try {localStorage.removeItem('mitt-ar-snapshots');} catch {}
    }
  }
  $('saveNote').textContent = t('Vistun tókst ekki. Athugaðu geymslu vafrans.');
  return false;
}
function dayIndex(value) {
  return Math.round(Date.parse(value+'T00:00:00Z')/86400000);
}
function pickSteps() {
  const available = state.goals.filter(goal=>goal.steps.length);
  if (!available.length) return [];
  const offset = dayIndex(date);
  const position = (n,length) => ((n%length)+length)%length;
  const count = Math.min(dailyStepLimit,available.reduce((total,goal)=>total+goal.steps.length,0));
  return Array.from({length:count},(_,i)=>{
    const goal = available[position(offset+i,available.length)];
    const step = position(Math.floor(offset/available.length)+Math.floor(i/available.length),goal.steps.length);
    return {goalId:goal.id,category:goal.category||goal.title,text:goal.steps[step],done:false};
  });
}
function getDay() {
  const saved = state.days[date] || {};
  if (!saved.steps) return {...saved,steps:pickSteps()};
  if (date < today()) return saved;

  // Keep recorded progress and replace pending suggestions from the retired goal.
  const steps = saved.steps.filter(step=>step.goalId!=='skopun' || step.done);
  while (steps.length > dailyStepLimit) {
    const lastPending = steps.findLastIndex(step=>!step.done);
    steps.splice(lastPending,1);
  }
  const target = Math.min(dailyStepLimit,saved.steps.length);
  for (const candidate of steps.length < target ? pickSteps() : []) {
    if (steps.length >= target) break;
    if (!steps.some(step=>step.goalId===candidate.goalId && step.text===candidate.text)) {
      steps.push(candidate);
    }
  }
  return {...saved,steps};
}
function saveDay(day) {
  return commit({...state,days:{...state.days,[date]:day}});
}
function create(tag, className, value) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value !== undefined) el.textContent = value;
  return el;
}
function renderBoard() {
  $('goals').replaceChildren();
  for (const goal of state.goals) {
    const row = create('button','goal-row');
    row.type = 'button';
    const dot = create('span','dot');
    dot.style.backgroundColor = goal.color;
    const name = create('span','goal-name');
    name.append(create('strong','',goal.title));
    const progress = Math.max(0,Math.min(100,Number(goal.progress)||0));
    if (progress) {
      const bar = create('span','goal-bar');
      bar.setAttribute('aria-label',t('Framvinda {p}%',{p:progress}));
      const fill = create('span');
      fill.style.width = progress+'%';
      fill.style.backgroundColor = goal.color;
      bar.append(fill);
      name.append(bar);
    }
    const done = goalStepsDone(goal.id);
    const side = create('small','',goal.category);
    if (progress || done) side.title = [progress ? progress+'%' : '',done ? t('{n} skref kláruð',{n:done}) : ''].filter(Boolean).join(' · ');
    row.append(dot,name,side);
    row.onclick = () => openEditor(goal);
    const item = create('li');
    item.append(row);
    $('goals').append(item);
  }
  if (!state.goals.length) $('goals').append(create('li','empty',t('Bættu við fyrsta markmiðinu þínu.')));
}
function goalStepsDone(id) {
  let count = 0;
  for (const day of Object.values(state.days || {})) {
    for (const step of day.steps || []) if (step.goalId===id && step.done) count++;
  }
  return count;
}
function paintProgress(steps) {
  const done = steps.filter(step=>step.done).length;
  $('stepsHeading').textContent = steps.length===dailyStepLimit ? t('Tvö lítil skref') : t('Lítil skref');
  $('progress').textContent = steps.length ? t('{a} af {b} lokið',{a:done,b:steps.length}) : '';
  $('meterFill').style.width = (steps.length ? done/steps.length*100 : 0)+'%';
}
function renderTeaching(weekday) {
  const teaching = settings.showTeaching ? teachingSchedule[weekday] : null;
  $('teachingSchedule').hidden = !teaching;
  $('teachingClasses').replaceChildren();
  $('scheduleHeading').textContent = teaching ? t('Kenna í {s}',{s:teaching.studio}) : '';
  if (!teaching) return;

  for (const [start,end,className] of teaching.classes) {
    const row = create('li');
    const startTime = create('time','',start);
    const endTime = create('time','',end);
    startTime.dateTime = start;
    endTime.dateTime = end;
    const time = create('span','class-time');
    time.append(startTime,'–',endTime);
    row.append(time,create('span','',className));
    $('teachingClasses').append(row);
  }
}
function weekdayOf(value) {
  return new Date(value+'T00:00:00Z').getUTCDay();
}
// Endurtekning: days = vikudagar (0 = sunnudagur), every = 1 (vikulega) eða 2 (aðra hverja viku).
// Eldri verkefni hafa hvorugt og endurtakast vikulega á upphafsdeginum, eins og áður.
function repeatsOn(todo, value) {
  if (value < todo.start || (todo.end && value >= todo.end)) return false;
  const days = Array.isArray(todo.days) && todo.days.length ? todo.days : [weekdayOf(todo.start)];
  if (!days.includes(weekdayOf(value))) return false;
  if ((todo.every || 1) === 1) return true;
  const startMonday = dayIndex(todo.start) - (weekdayOf(todo.start)+6) % 7;
  return Math.floor((dayIndex(value)-startMonday)/7) % todo.every === 0;
}
function getTodos() {
  const day = state.days[date] || {};
  const weekly = (state.weeklyTodos || []).filter(todo=>repeatsOn(todo,date))
    .map(todo=>({...todo,done:day.weeklyDone?.includes(todo.id) || false}));
  return [...(day.todos || []),...weekly];
}
function describeRepeat(todo) {
  if (!todo.start) return '';
  const days = Array.isArray(todo.days) && todo.days.length ? [...todo.days].sort((a,b)=>((a+6)%7)-((b+6)%7)) : [weekdayOf(todo.start)];
  let text;
  if (days.join()==='1,2,3,4,5') text = t('Virka daga');
  else if (days.length===1) text = (todo.every||1)===2 ? t('Aðra hverja viku') : t('Vikulega');
  else text = days.map(d=>MITT.weekdays[d].slice(0,3)).join(', ') + ((todo.every||1)===2 ? ' · '+t('aðra hverja viku') : '');
  if (todo.end) {
    const last = new Date((dayIndex(todo.end)-1)*86400000);
    text += ' · '+t('til {d}',{d:last.getUTCDate()+'. '+MITT.months[last.getUTCMonth()].slice(0,3)});
  }
  return text;
}
function markTodo(todo, done) {
  const day = state.days[date] || {};
  if (!todo.start) {
    return saveDay({...day,todos:day.todos.map(item=>item.id===todo.id ? {...item,done} : item)});
  }
  const weeklyDone = (day.weeklyDone || []).filter(id=>id!==todo.id);
  if (done) weeklyDone.push(todo.id);
  return saveDay({...day,weeklyDone});
}
function endWeeklyTodo(todo) {
  return (state.weeklyTodos || []).flatMap(item=>{
    if (item.id!==todo.id || item.start!==todo.start) return [item];
    return item.start < date ? [{...item,end:date}] : [];
  });
}
function storeTodo(todo, title, time, repeat) {
  const repeats = !!repeat;
  const day = state.days[date] || {};
  const original = todo || {id:crypto.randomUUID(),done:false};
  const {id,done} = original;
  const todos = [...(day.todos || [])];
  const singleIndex = todos.findIndex(item=>item.id===id);
  const weeklyDone = (day.weeklyDone || []).filter(item=>item!==id);
  const weeklyTodos = original.start ? endWeeklyTodo(original) : [...(state.weeklyTodos || [])];
  if (repeats) {
    if (singleIndex>=0) todos.splice(singleIndex,1);
    const item = {id,title,time,start:date};
    const end = repeat.until ? new Date((dayIndex(repeat.until)+1)*86400000).toISOString().slice(0,10) : undefined;
    if (end && end > date) item.end = end;
    if (repeat.days?.length && !(repeat.days.length===1 && repeat.days[0]===weekdayOf(date))) item.days = repeat.days;
    if (repeat.every===2) item.every = 2;
    weeklyTodos.push(item);
    if (done) weeklyDone.push(id);
  } else if (singleIndex>=0) {
    todos[singleIndex] = {id,title,time,done};
  } else {
    todos.push({id,title,time,done});
  }
  return commit({...state,weeklyTodos,days:{...state.days,[date]:{...day,todos,weeklyDone}}});
}
function repeatKind(todo) {
  if (!todo?.start) return 'once';
  const days = Array.isArray(todo.days) && todo.days.length ? todo.days : [weekdayOf(todo.start)];
  if ((todo.every||1)===2 && days.length===1) return 'biweekly';
  if (days.slice().sort().join()==='1,2,3,4,5') return 'weekdays';
  if (days.length===1 && days[0]===weekdayOf(date)) return 'weekly';
  return 'custom';
}
function showRepeatFields() {
  const kind = $('todoRepeat').value;
  $('todoDays').hidden = kind!=='custom';
  $('todoUntilLabel').hidden = kind==='once';
}
function readRepeat() {
  const kind = $('todoRepeat').value;
  if (kind==='once') return null;
  const until = $('todoUntil').value || '';
  const today0 = weekdayOf(date);
  if (kind==='weekly') return {days:[today0],every:1,until};
  if (kind==='biweekly') return {days:[today0],every:2,until};
  if (kind==='weekdays') return {days:[1,2,3,4,5],every:1,until};
  const days = Array.from($('todoDays').querySelectorAll('input:checked'),box=>Number(box.value));
  return {days:days.length ? days : [today0],every:1,until};
}
function resetTodoForm() {
  editingTodoId = null;
  $('todoForm').reset();
  showRepeatFields();
  $('todoForm').hidden = true;
  $('todoAdd').setAttribute('aria-expanded','false');
  $('todoSubmit').textContent = t('Vista');
  $('todoDelete').hidden = true;
}
function openTodoForm() {
  $('todoForm').hidden = false;
  $('todoAdd').setAttribute('aria-expanded','true');
  $('todoTitle').focus();
}
function closeTodoForm() {
  resetTodoForm();
  $('todoAdd').focus();
}
function editTodo(todo) {
  editingTodoId = todo.id;
  $('todoTitle').value = todo.title;
  $('todoTime').value = todo.time;
  $('todoRepeat').value = repeatKind(todo);
  const days = Array.isArray(todo.days) && todo.days.length ? todo.days : (todo.start ? [weekdayOf(todo.start)] : [weekdayOf(date)]);
  for (const box of $('todoDays').querySelectorAll('input')) box.checked = days.includes(Number(box.value));
  $('todoUntil').value = todo.end ? new Date((dayIndex(todo.end)-1)*86400000).toISOString().slice(0,10) : '';
  showRepeatFields();
  $('todoSubmit').textContent = todo.start ? t('Vista héðan í frá') : t('Vista breytingu');
  $('todoDelete').textContent = todo.start ? t('Stöðva endurtekningu') : t('Eyða');
  $('todoDelete').hidden = false;
  openTodoForm();
}
function renderTodos() {
  const list = $('todoList');
  list.replaceChildren();
  for (const todo of getTodos()) {
    const row = create('li','todo');
    const box = create('input');
    box.type = 'checkbox';
    box.id = 'todo-'+todo.id;
    box.checked = todo.done;
    box.onchange = () => {
      if (!markTodo(todo,box.checked)) box.checked = !box.checked;
    };
    const label = create('label');
    label.htmlFor = box.id;
    label.append(create('span','todo-title',todo.title));
    const details = [todo.time,describeRepeat(todo)].filter(Boolean).join(' · ');
    if (details) label.append(create('span','class-time',details));
    const edit = create('button','pill todo-edit',t('Breyta'));
    edit.type = 'button';
    edit.setAttribute('aria-label',t('Breyta verkefni: {t}',{t:todo.title}));
    edit.onclick = () => editTodo(todo);
    row.append(box,label,edit);
    list.append(row);
  }
}
$('todoAdd').onclick = () => {
  if ($('todoForm').hidden) openTodoForm();
  else closeTodoForm();
};
$('todoForm').onkeydown = event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  closeTodoForm();
};
$('todoForm').onsubmit = event => {
  event.preventDefault();
  const title = $('todoTitle').value.trim();
  if (!title) {
    $('todoTitle').focus();
    return;
  }
  const time = $('todoTime').value.trim();
  const todo = getTodos().find(item=>item.id===editingTodoId);
  if (!storeTodo(todo,title,time,readRepeat())) return;
  closeTodoForm();
  renderTodos();
};
$('todoCancel').onclick = closeTodoForm;
$('todoRepeat').onchange = () => {
  if ($('todoRepeat').value==='custom' && !$('todoDays').querySelector('input:checked')) {
    const box = $('todoDays').querySelector('input[value="'+weekdayOf(date)+'"]');
    if (box) box.checked = true;
  }
  showRepeatFields();
};
$('todoDelete').onclick = () => {
  const todo = getTodos().find(item=>item.id===editingTodoId);
  if (!todo) return;
  const day = state.days[date] || {};
  const saved = todo.start
    ? commit({...state,weeklyTodos:endWeeklyTodo(todo)})
    : saveDay({...day,todos:day.todos.filter(item=>item.id!==todo.id)});
  if (!saved) return;
  closeTodoForm();
  renderTodos();
};
function renderDay({keepText=false}={}) {
  const object = new Date(date+'T00:00:00Z');
  $('dayHeading').replaceChildren(
    create('span','date-word',weekdays[object.getUTCDay()]),
    create('span','day-number',String(object.getUTCDate()).padStart(2,'0')),
    create('span','date-word',months[object.getUTCMonth()]+' '+object.getUTCFullYear())
  );
  $('date').value = date;
  $('todoRepeat').options[1].textContent = MITT.weeklyOn[object.getUTCDay()];
  $('todoRepeat').options[2].textContent = t('Aðra hverja viku á {d}',{d:MITT.weeklyOn[object.getUTCDay()].replace(/^Vikulega á /,'')});
  renderTeaching(object.getUTCDay());
  renderCalendar();
  const day = getDay();
  if (!keepText) {
    resetTodoForm();
    $('previousEntry').open = false;
  }
  $('previousEntry').hidden = !day.entry?.trim();
  $('entry').textContent = day.entry || '';
  $('saveNote').textContent = '';
  renderTodos();
  $('steps').replaceChildren();
  day.steps.forEach((step,i)=>{
    const row = create('div','step');
    const box = create('input');
    box.type = 'checkbox';
    box.id = 'step-'+i;
    box.checked = step.done;
    box.onchange = () => {
      const current = getDay();
      const steps = day.steps.map((item,index)=>index===i ? {...item,done:box.checked} : (current.steps[index]||item));
      if (saveDay({...current,steps})) paintProgress(steps);
      else box.checked = !box.checked;
    };
    const label = create('label');
    label.htmlFor = box.id;
    label.append(create('small','',step.category),create('span','step-text',step.text));
    row.append(box,label);
    const photo = state.goals.find(goal=>goal.id===step.goalId)?.photo;
    if (photo) {
      const img = create('img');
      img.alt='';
      img.src=photo;
      row.append(img);
    }
    $('steps').append(row);
  });
  if (!day.steps.length) $('steps').append(create('p','empty',t('Skráðu lítil skref við markmiðin þín til að fá tillögur hér.')));
  paintProgress(day.steps);
  if (typeof window.afterRenderDay === 'function') window.afterRenderDay({keepText});
}
function moveDate(days) {
  const newDate = new Date((dayIndex(date)+days)*86400000).toISOString().slice(0,10);
  date = newDate;
  renderDay();
}
$('prev').onclick = () => moveDate(-1);
$('next').onclick = () => moveDate(1);
$('today').onclick = () => {date=today();renderDay();};
$('date').onchange = () => {
  if ($('date').value && Number.isFinite(dayIndex($('date').value))) {
    date=$('date').value;
    renderDay();
  }
};
for (const [button,page] of [['showVision','vision'],['showDay','day']]) {
  $(button).onclick = () => {
    document.querySelector('.spread').dataset.page = page;
    $('showVision').setAttribute('aria-pressed',String(page==='vision'));
    $('showDay').setAttribute('aria-pressed',String(page==='day'));
  };
}
function openEditor(goal) {
  $('goalForm').reset();
  editingId = goal?.id ?? null;
  $('editorHeading').textContent = goal ? t('Breyta markmiði') : t('Nýtt markmið');
  $('goalTitle').value = goal?.title ?? '';
  $('goalCategory').value = goal?.category ?? '';
  $('goalSteps').value = goal?.steps.join('\n') ?? '';
  $('goalProgress').value = String(Number(goal?.progress)||0);
  $('goalProgressValue').textContent = $('goalProgress').value+'%';
  const done = goal ? goalStepsDone(goal.id) : 0;
  $('goalDoneCount').textContent = done ? t('{n} lítil skref kláruð hingað til.',{n:done}) : '';
  $('photoState').textContent = goal?.photo ? t('Veldu nýja mynd ef þú vilt skipta um hana.') : '';
  $('deleteGoal').hidden = !goal;
  $('formError').textContent = '';
  $('editor').showModal();
}
async function resizeImage(file) {
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const scale = Math.min(1,760/Math.max(image.width,image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(image.width*scale));
    canvas.height = Math.max(1,Math.round(image.height*scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return MITT.encodeCanvas(canvas,.76);
  } finally {URL.revokeObjectURL(url);}
}
$('addGoal').onclick = () => openEditor();
$('goalProgress').oninput = () => {$('goalProgressValue').textContent = $('goalProgress').value+'%';};
$('cancel').onclick = () => $('editor').close();
$('deleteGoal').onclick = async () => {
  if (!(await window.mittAsk(t('Á að eyða þessu markmiði af vision boardinu?'),t('Eyða')))) return;
  if (commit({...state,goals:state.goals.filter(goal=>goal.id!==editingId)})) {
    $('editor').close();
    renderBoard();
    renderDay({keepText:true});
  } else $('formError').textContent = t('Ekki tókst að vista breytinguna.');
};
$('goalForm').onsubmit = async event => {
  event.preventDefault();
  const title = $('goalTitle').value.trim();
  if (!title) {
    $('formError').textContent = t('Skrifaðu heiti á markmiðið.');
    return;
  }
  const button = $('saveGoal');
  const current = state.goals.find(goal=>goal.id===editingId);
  const category = $('goalCategory').value.trim();
  const steps = $('goalSteps').value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const file = $('goalPhoto').files[0];
  button.disabled = true;
  $('formError').textContent = '';
  try {
    const photo = file ? await resizeImage(file) : current?.photo || '';
    if (!$('editor').open) return;
    const progress = Math.max(0,Math.min(100,Number($('goalProgress').value)||0));
    const goal = {...(current||{}),id:current?.id||crypto.randomUUID(),title,category,steps,photo,progress,color:current?.color||colors[state.goals.length%colors.length]};
    const goals = current ? state.goals.map(item=>item.id===current.id ? goal : item) : [...state.goals,goal];
    if (!commit({...state,goals})) {
      $('formError').textContent = t('Ekki tókst að vista markmiðið. Prófaðu minni mynd.');
      return;
    }
    $('editor').close();
    renderBoard();
    renderDay({keepText:true});
  } catch {
    $('formError').textContent = t('Ekki tókst að opna myndina. Prófaðu JPG eða PNG.');
  } finally {button.disabled = false;}
};

// Dagatal. Mac-forritið sendir viðburði úr Dagatali macOS með window.__mittDagatal
// (iCloud, Google, Microsoft: allt sem tölvan er skráð inn á). Í venjulegum vafra
// berst ekkert og þessi hluti er falinn.
const settingsKey = 'mitt-ar-settings';
let settings = {showTeaching:true};
try {settings = {...settings,...JSON.parse(localStorage.getItem(settingsKey) || '{}')};} catch {}
let calendar = {status:'none',calendars:[],events:{}};
function askCalendar(message) {
  try {window.webkit.messageHandlers.dagatal.postMessage(message);} catch {}
}
function calendarDot(color) {
  const dot = create('span','cal-dot');
  if (/^#[0-9a-f]{6}$/i.test(color || '')) dot.style.backgroundColor = color;
  return dot;
}
function renderCalendar() {
  const events = calendar.status==='granted' ? calendar.events[date] || [] : [];
  $('calendarEvents').hidden = !events.length;
  $('calendarList').replaceChildren();
  for (const event of events) {
    const row = create('li');
    const time = event.allDay ? t('Allan daginn') : [event.start,event.end].filter(Boolean).join('–');
    row.append(calendarDot(event.color),create('span','class-time',time),create('span','',event.title));
    $('calendarList').append(row);
  }
  $('calendarButton').hidden = calendar.status==='none';
  $('calendarButton').textContent = calendar.status==='granted' ? t('Dagatöl') : t('Tengja dagatal');
}
function renderCalendarDialog() {
  const granted = calendar.status==='granted';
  $('calendarNote').textContent = granted
    ? t('Veldu hvaða dagatöl sjást í dagbókinni og græjunum. Þau koma úr Dagatali á tölvunni.')
    : t('Kafli hefur ekki aðgang að dagatalinu. Leyfðu hann undir Privacy & Security > Calendars í System Settings.');
  $('calendarSettings').hidden = granted;
  const list = $('calendarChoices');
  list.replaceChildren();
  let account = null;
  (granted ? calendar.calendars : []).forEach((item,i)=>{
    if (item.account!==account) {
      account = item.account;
      list.append(create('li','cal-account',account || t('Á þessari tölvu')));
    }
    const box = create('input');
    box.type = 'checkbox';
    box.id = 'calendar-'+i;
    box.value = item.id;
    box.checked = item.selected;
    box.onchange = () => askCalendar({action:'select',ids:Array.from(list.querySelectorAll('input:checked'),input=>input.value)});
    const label = create('label','',item.title);
    label.htmlFor = box.id;
    const row = create('li');
    row.append(box,calendarDot(item.color),label);
    list.append(row);
  });
  $('showTeaching').checked = settings.showTeaching;
}
window.__mittDagatal = update => {
  const statusChanged = update.status!==calendar.status;
  calendar = {...calendar,...update};
  renderCalendar();
  // Listinn er ekki endurteiknaður við hvert hak, svo fókusinn haldist.
  if ($('calendarDialog').open && statusChanged) renderCalendarDialog();
};
$('calendarButton').onclick = () => {
  if (calendar.status==='unknown') {
    askCalendar({action:'connect'});
    return;
  }
  renderCalendarDialog();
  $('calendarDialog').showModal();
};
$('calendarClose').onclick = () => $('calendarDialog').close();
$('calendarSettings').onclick = () => askCalendar({action:'settings'});
$('showTeaching').closest('label').hidden = true;
$('showTeaching').onchange = () => {
  settings = {...settings,showTeaching:$('showTeaching').checked};
  try {localStorage.setItem(settingsKey,JSON.stringify(settings));} catch {}
  renderDay({keepText:true});
};

// Almenna útgáfan: eigin myndir notandans í stað myndanna sem fylgja síðu Díönu.
function renderCollage() {
  if (!MITT.general) return;
  const collage = document.querySelector('.collage');
  const photos = MITT.board.get();
  collage.replaceChildren(...photos.map(photo=>{
    const img = create('img');
    img.alt = '';
    img.src = photo;
    return img;
  }));
  if (!photos.length) collage.append(create('span','collage-empty',t('Bættu myndum á vision boardið þitt.')));
  collage.setAttribute('aria-label',t('Opna allar tíu myndirnar á vision boardinu'));
  $('showTeaching').closest('label').hidden = true;
}
window.addEventListener('storage',event=>{
  if (event.key==='mitt-ar-board-v1') renderCollage();
});

// Widget: næstu 7 dagar (verkefni og tvö lítil skref) vistast sér, svo áætlað verk geti sent þá í widgetið.
function exportWidget() {
  const keep = date, out = [];
  try {
    for (let i = 0; i < 7; i++) {
      date = new Date((dayIndex(today())+i)*86400000).toISOString().slice(0,10);
      out.push({d:date,
        tasks:getTodos().map(x=>({t:String(x.title||''),time:String(x.time||''),done:!!x.done})),
        steps:(getDay().steps||[]).map(x=>({cat:String(x.category||''),text:String(x.text||''),done:!!x.done}))});
    }
  } finally {date = keep;}
  const body = JSON.stringify(out);
  let old = null;
  try {old = JSON.parse(localStorage.getItem('mitt-ar-widget')||'null');} catch {}
  if (old && JSON.stringify(old.days)===body) return;
  try {localStorage.setItem('mitt-ar-widget',JSON.stringify({made:new Date().toISOString(),days:out}));} catch {}
}

renderCollage();
renderBoard();
renderDay();
try {exportWidget();} catch {}
askCalendar({action:'state'});
if (loadFailed) $('saveNote').textContent = t('Ekki tókst að lesa vistuð gögn úr vafranum.');
