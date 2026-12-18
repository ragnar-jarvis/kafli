'use strict';

// Sameiginlegt fyrir dagbókina og vision boardið: útgáfa, tungumál og eigin myndir.
//
// Útgáfa: 'eigin' (upphaflega síðan) eða 'almenn' (tóm í byrjun,
// notandinn setur inn eigin markmið og myndir). Mac-forritið setur window.MITT_UTGAFA
// og window.MITT_MAL áður en síðan hleðst. Í venjulegum vafra má prófa með
// localStorage: 'mitt-ar-utgafa' = 'almenn' og 'mitt-ar-lang' = 'is' | 'en' | 'da'.
(() => {
  const stored = key => {
    try {return localStorage.getItem(key);} catch {return null;}
  };
  const general = (window.MITT_UTGAFA || stored('mitt-ar-utgafa')) === 'almenn';
  const wanted = window.MITT_MAL || stored('mitt-ar-lang');
  const lang = ['is','en','da'].includes(wanted) ? wanted : 'is';

  // Íslenski textinn er lykillinn: [enska, danska].
  const dictionary = {
    "Þetta lítur ekki út eins og afrit úr Kafla.": ["This doesn't look like a Kafli backup.", "Det ligner ikke en sikkerhedskopi fra Kafli."],
    // Nótur og skapið sem val (sidur.js)
    "Líðan dagsins": ["Today's mood", "Dagens humør"],
    "Hvernig þér líður í dag, með einum smelli": ["How you feel today, in one tap", "Hvordan du har det i dag, med ét tryk"],
    "Frjáls skrif fyrir daginn": ["Free writing for the day", "Fri skrivning til dagen"],
    "Veldu þær síður sem þú vilt hafa í kaflanum.": ["Choose the pages you want in your chapter.", "Vælg de sider, du vil have i dit kapitel."],
    // To do listi (sidur.js)
    "To do listi": ["To-do list", "To do-liste"],
    "Listi sem fylgir þér á milli daga": ["A list that stays with you from day to day", "En liste, der følger dig fra dag til dag"],
    "To do": ["To do", "To do"],
    "Hreinsa kláruð": ["Clear done", "Ryd færdige"],
    "Nýtt á listann": ["Add to the list", "Tilføj til listen"],
    "T.d. Panta tíma hjá tannlækni": ["E.g. Book a dentist appointment", "F.eks. Bestil tid hos tandlægen"],
    "Listinn er tómur. Bættu við því sem þú vilt muna.": ["The list is empty. Add what you want to remember.", "Listen er tom. Tilføj det, du vil huske."],
    "Fjarlægja „{n}“": ["Remove “{n}”", "Fjern “{n}”"],
    // Kaflinn minn, Venjur og Fimm mínútur (sidur.js)
    "Venjur": ["Habits", "Vaner"],
    "+ Venja": ["+ Habit", "+ Vane"],
    "Ný venja": ["New habit", "Ny vane"],
    "T.d. Drekka vatn": ["E.g. Drink water", "F.eks. Drik vand"],
    "Fimm mínútur": ["Five minutes", "Fem minutter"],
    "Að morgni": ["Morning", "Morgen"],
    "Að kvöldi": ["Evening", "Aften"],
    "Ég er þakklát fyrir…": ["I am grateful for…", "Jeg er taknemmelig for…"],
    "Hvað myndi gera daginn í dag frábæran?": ["What would make today great?", "Hvad ville gøre i dag fantastisk?"],
    "Staðhæfing dagsins": ["Today's affirmation", "Dagens bekræftelse"],
    "Ég er…": ["I am…", "Jeg er…"],
    "Þrennt gott sem gerðist í dag": ["Three good things that happened today", "Tre gode ting, der skete i dag"],
    "Hvernig hefði dagurinn getað orðið enn betri?": ["How could today have been even better?", "Hvordan kunne dagen have været endnu bedre?"],
    ", búið": [", done", ", fuldført"],
    ", ekki búið": [", not done", ", ikke fuldført"],
    "Bættu við fyrstu venjunni, t.d. að drekka vatn eða lesa í 10 mínútur.": ["Add your first habit, like drinking water or reading for 10 minutes.", "Tilføj din første vane, f.eks. at drikke vand eller læse i 10 minutter."],
    "Eyða venju": ["Delete habit", "Slet vane"],
    "Eyða venjunni „{n}“? Hökin sem þegar eru skráð haldast í dagbókinni.": ["Delete the habit “{n}”? Ticks already saved stay in the journal.", "Slet vanen “{n}”? Flueben, der allerede er gemt, bliver i dagbogen."],
    "KAFLINN MINN": ["MY CHAPTER", "MIT KAPITEL"],
    "Kaflinn minn": ["My chapter", "Mit kapitel"],
    "Hvað á að vera í kaflanum þínum?": ["What goes in your chapter?", "Hvad skal være i dit kapitel?"],
    "Veldu þær síður sem þú vilt hafa. Nótur og líðan dagsins eru alltaf með.": ["Choose the pages you want. Notes and today's mood are always included.", "Vælg de sider, du vil have. Noter og dagens humør er altid med."],
    "Litur kaflans": ["Chapter colour", "Kapitlets farve"],
    "Veldu lit kaflans": ["Choose your colour", "Vælg din farve"],
    "Þú getur skipt um lit hvenær sem er.": ["You can change colour any time.", "Du kan skifte farve når som helst."],
    "Afrit og endurheimt": ["Backup and restore", "Backup og gendannelse"],
    "Til baka": ["Back", "Tilbage"],
    "Áfram": ["Next", "Videre"],
    "Byrja": ["Start", "Start"],
    "Nýtt": ["New", "Ny"],
    "1 síða valin": ["1 page selected", "1 side valgt"],
    "{n} síður valdar": ["{n} pages selected", "{n} sider valgt"],
    "Myndir": ["Photos", "Billeder"],
    "Vision board með myndunum þínum": ["A vision board with your own photos", "Et vision board med dine egne billeder"],
    "Markmið og tvö lítil skref": ["Goals and two small steps", "Mål og to små skridt"],
    "Markmið ársins og tvö lítil skref á dag": ["The year's goals and two small steps a day", "Årets mål og to små skridt om dagen"],
    "Bókin mín": ["My book", "Min bog"],
    "Orð, kaflar og skiladagur": ["Words, chapters and deadline", "Ord, kapitler og deadline"],
    "Verkefni, endurtekningar og dagatal": ["Tasks, repeats and calendar", "Opgaver, gentagelser og kalender"],
    "Hakaðu við daglegar venjur, viku fyrir viku": ["Tick off daily habits, week by week", "Sæt flueben ved daglige vaner, uge for uge"],
    "Þakklæti að morgni, það besta að kvöldi": ["Gratitude in the morning, the best bits at night", "Taknemmelighed om morgenen, det bedste om aftenen"],
    "Sunnudags check-in": ["Sunday check-in", "Søndags check-in"],
    "Tíu mínútur til að líta yfir vikuna": ["Ten minutes to look back on the week", "Ti minutter til at se tilbage på ugen"],
    "Sandur": ["Sand", "Sand"],
    "Blár og vínrauður": ["Blue and burgundy", "Blå og bordeaux"],
    "Bleikur og vínrauður": ["Pink and burgundy", "Lyserød og bordeaux"],
    "Vikan": ["Week", "Uge"],
    "Nótur": ["Notes", "Noter"],
    "Skrifaðu hvað sem er…": ["Write anything…", "Skriv hvad som helst…"],
    // Hausar og leiðsögn
    'Mitt ár · Vision & dagbók': ['My Year · Vision & journal','Mit år · Vision & dagbog'],
    'Vision board 2027 · Mitt ár': ['Vision board 2027 · My Year','Vision board 2027 · Mit år'],
    'Mitt ár': ['My Year','Mit år'],
    'Mitt': ['My','Mit'],
    'Litapalletta': ['Colour palette','Farvepalet'],
    'Síður dagbókarinnar': ['Journal pages','Dagbogens sider'],
    'Markmið': ['Goals','Mål'],
    'Dagbók': ['Journal','Dagbog'],
    'Dagbók og markmið': ['Journal and goals','Dagbog og mål'],
    'MYNDIR & MARKMIÐ': ['PHOTOS & GOALS','BILLEDER & MÅL'],
    'Opna allar tíu myndirnar á vision boardinu': ['Open the vision board','Åbn vision boardet'],
    'Markmið 2027': ['Goals 2027','Mål 2027'],
    '+ Markmið': ['+ Goal','+ Mål'],
    // Dagurinn
    'DAGBÓKIN MÍN': ['MY JOURNAL','MIN DAGBOG'],
    'Í dag': ['Today','I dag'],
    'Fyrri dagur': ['Previous day','Forrige dag'],
    'Næsti dagur': ['Next day','Næste dag'],
    'Velja dag': ['Choose day','Vælg dag'],
    'Verkefni dagsins': ['Today’s tasks','Dagens opgaver'],
    'Tengja dagatal': ['Connect calendar','Tilknyt kalender'],
    'Dagatöl': ['Calendars','Kalendere'],
    'Dagatal': ['Calendar','Kalender'],
    '+ Bæta við': ['+ Add','+ Tilføj'],
    'Verkefni': ['Task','Opgave'],
    'T.d. Kenna Pilates': ['E.g. Call the dentist','F.eks. Ring til tandlægen'],
    'Tími (valfrjálst)': ['Time (optional)','Tid (valgfrit)'],
    'T.d. 14:00–15:00': ['E.g. 14:00–15:00','F.eks. 14:00–15:00'],
    'Endurtekning': ['Repeat','Gentagelse'],
    'Eitt skipti': ['Once','Én gang'],
    'Vikulega': ['Weekly','Ugentligt'],
    'Vista': ['Save','Gem'],
    'Vista héðan í frá': ['Save from now on','Gem fremover'],
    'Vista breytingu': ['Save change','Gem ændring'],
    'Hætta við': ['Cancel','Annuller'],
    'Eyða': ['Delete','Slet'],
    'Stöðva endurtekningu': ['Stop repeating','Stop gentagelse'],
    'Breyta': ['Edit','Rediger'],
    'Breyta verkefni: {t}': ['Edit task: {t}','Rediger opgave: {t}'],
    'Eldri dagbókarfærsla': ['Earlier journal entry','Tidligere dagbogsnotat'],
    'Vistað í þessum vafra.': ['Saved.','Gemt.'],
    'Vistun tókst ekki. Athugaðu geymslu vafrans.': ['Could not save. Storage may be full.','Kunne ikke gemme. Lageret kan være fuldt.'],
    'Ekki tókst að lesa vistuð gögn úr vafranum.': ['Could not read your saved data.','Dine gemte data kunne ikke læses.'],
    'Kenna í {s}': ['Teaching at {s}','Underviser i {s}'],
    'Sýna fasta kennslutíma': ['Show fixed class times','Vis faste undervisningstider'],
    // Litlu skrefin
    'Tvö lítil skref': ['Two small steps','To små skridt'],
    'Lítil skref': ['Small steps','Små skridt'],
    '{a} af {b} lokið': ['{a} of {b} done','{a} af {b} klaret'],
    'Skráðu lítil skref við markmiðin þín til að fá tillögur hér.': ['Add small steps to your goals to get suggestions here.','Tilføj små skridt til dine mål for at få forslag her.'],
    // Markmið
    'Bættu við fyrsta markmiðinu þínu.': ['Add your first goal.','Tilføj dit første mål.'],
    'Breyta markmiði': ['Edit goal','Rediger mål'],
    'Nýtt markmið': ['New goal','Nyt mål'],
    'Markmið (eitt)': ['Goal','Mål'],
    'T.d. Klára fyrstu drögin': ['E.g. Finish the first draft','F.eks. Gør det første udkast færdigt'],
    'Flokkur': ['Category','Kategori'],
    'T.d. Skrif': ['E.g. Writing','F.eks. Skrivning'],
    'Skrifa í 10 mínútur\nLesa yfir eina blaðsíðu': ['Write for 10 minutes\nRead through one page','Skriv i 10 minutter\nLæs én side igennem'],
    'Eitt skref á hverri línu. Dagbókin velur úr þeim.': ['One step per line. The journal picks from them.','Ét skridt pr. linje. Dagbogen vælger blandt dem.'],
    'Mynd': ['Photo','Billede'],
    'Veldu nýja mynd ef þú vilt skipta um hana.': ['Choose a new photo if you want to replace it.','Vælg et nyt billede, hvis du vil skifte det ud.'],
    'Vista markmið': ['Save goal','Gem mål'],
    'Loka': ['Close','Luk'],
    'Á að eyða þessu markmiði af vision boardinu?': ['Delete this goal?','Vil du slette dette mål?'],
    'Ekki tókst að vista breytinguna.': ['Could not save the change.','Ændringen kunne ikke gemmes.'],
    'Skrifaðu heiti á markmiðið.': ['Give the goal a name.','Giv målet et navn.'],
    'Ekki tókst að vista markmiðið. Prófaðu minni mynd.': ['Could not save the goal. Try a smaller photo.','Målet kunne ikke gemmes. Prøv et mindre billede.'],
    'Ekki tókst að opna myndina. Prófaðu JPG eða PNG.': ['Could not open the photo. Try JPG or PNG.','Billedet kunne ikke åbnes. Prøv JPG eller PNG.'],
    // Dagatal
    'Allan daginn': ['All day','Hele dagen'],
    'Opna stillingar': ['Open Settings','Åbn Indstillinger'],
    'Á þessari tölvu': ['On this Mac','På denne Mac'],
    'Veldu hvaða dagatöl sjást í dagbókinni og græjunum. Þau koma úr Dagatali á tölvunni.': ['Choose which calendars appear in the journal and the widgets. They come from Calendar on this Mac.','Vælg, hvilke kalendere der vises i dagbogen og i widgets. De kommer fra Kalender på denne Mac.'],
    'Kafli hefur ekki aðgang að dagatalinu. Leyfðu hann undir Privacy & Security > Calendars í System Settings.': ['Kafli does not have access to your calendar. Allow it under Privacy & Security > Calendars in System Settings.','Kafli har ikke adgang til kalenderen. Giv adgang under Anonymitet & sikkerhed > Kalendere i Systemindstillinger.'],
    // Vision board
    'Myndir á vision boardinu': ['Vision board photos','Billeder på vision boardet'],
    'Fyrri mynd': ['Previous photo','Forrige billede'],
    'Næsta mynd': ['Next photo','Næste billede'],
    'Loka mynd': ['Close photo','Luk billede'],
    'Stækka mynd': ['Enlarge photo','Forstør billede'],
    '{a} af {b}': ['{a} of {b}','{a} af {b}'],
    'Bættu myndum á vision boardið þitt.': ['Add photos to your vision board.','Tilføj billeder til dit vision board.'],
    '+ Bæta við myndum': ['+ Add photos','+ Tilføj billeder'],
    'Veldu allt að tíu myndir sem minna þig á það sem þú stefnir að.': ['Choose up to ten photos that remind you of what you are working towards.','Vælg op til ti billeder, der minder dig om det, du arbejder hen imod.'],
    'Fjarlægja mynd': ['Remove photo','Fjern billede'],
    'Á að fjarlægja þessa mynd af vision boardinu?': ['Remove this photo from the vision board?','Vil du fjerne dette billede fra vision boardet?'],
    'Ekki tókst að vista myndina. Geymslan gæti verið full.': ['Could not save the photo. Storage may be full.','Billedet kunne ikke gemmes. Lageret kan være fuldt.']
  };

  function t(text, values) {
    let out = lang === 'is' ? text : (dictionary[text]?.[lang === 'en' ? 0 : 1] ?? text);
    if (lang === 'is' && text === 'Markmið (eitt)') out = 'Markmið';
    for (const [name, value] of Object.entries(values || {})) out = out.replaceAll('{'+name+'}', String(value));
    return out;
  }

  const calendarWords = {
    is: {
      months: ['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'],
      weekdays: ['sunnudagur','mánudagur','þriðjudagur','miðvikudagur','fimmtudagur','föstudagur','laugardagur'],
      weeklyOn: ['sunnudögum','mánudögum','þriðjudögum','miðvikudögum','fimmtudögum','föstudögum','laugardögum'].map(day => 'Vikulega á '+day)
    },
    en: {
      months: ['January','February','March','April','May','June','July','August','September','October','November','December'],
      weekdays: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
      weeklyOn: ['Sundays','Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays'].map(day => 'Weekly on '+day)
    },
    da: {
      months: ['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december'],
      weekdays: ['søndag','mandag','tirsdag','onsdag','torsdag','fredag','lørdag'],
      weeklyOn: ['søndagen','mandagen','tirsdagen','onsdagen','torsdagen','fredagen','lørdagen'].map(day => 'Ugentligt om '+day)
    }
  }[lang];

  // Eigin myndir á vision boardinu (almenna útgáfan). Geymdar eins og markmiðin, í vafranum.
  const boardKey = 'mitt-ar-board-v1';
  const board = {
    limit: 10,
    get() {
      try {
        const list = JSON.parse(localStorage.getItem(boardKey) || '[]');
        return Array.isArray(list) ? list.filter(item => typeof item === 'string' && item.startsWith('data:image/')).slice(0, 10) : [];
      } catch {return [];}
    },
    set(list) {
      try {
        localStorage.setItem(boardKey, JSON.stringify(list.slice(0, 10)));
        return true;
      } catch {return false;}
    }
  };

  // Minnkar mynd áður en hún er geymd. WebKit (og þar með Mac-forritið) getur ekki
  // alltaf skrifað WebP úr canvas og skilar þá PNG, sem er margfalt stærra: þá er notað JPEG.
  function encodeCanvas(canvas, quality) {
    const webp = canvas.toDataURL('image/webp', quality);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality + .06);
  }
  async function resizeImage(file, longest = 760, quality = .76) {
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      image.src = url;
      await image.decode();
      const scale = Math.min(1, longest / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return encodeCanvas(canvas, quality);
    } finally {URL.revokeObjectURL(url);}
  }

  window.MITT = {general, lang, t, ...calendarWords, board, resizeImage, encodeCanvas};

  // Fasti textinn í HTML-inu er á íslensku; hér er honum skipt út á ensku og dönsku.
  document.documentElement.lang = lang;
  if (lang === 'is') return;
  document.title = t(document.title);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue.trim();
    if (!text) continue;
    const translated = t(node.parentElement?.dataset.t || text);
    if (translated !== text) node.nodeValue = node.nodeValue.replace(text, translated);
  }
  for (const element of document.querySelectorAll('[aria-label],[placeholder],[title]')) {
    for (const name of ['aria-label','placeholder','title']) {
      if (element.hasAttribute(name)) element.setAttribute(name, t(element.getAttribute(name)));
    }
  }
})();
