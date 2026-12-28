import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Shared wiring for this page: scenario buttons, the flow, the code panel, the player, the lab and the quiz.
function runStage(stage, { ns, actors, label, files, S, first, name, lab, quiz, quizHref, decorate, scFiles = {} }) {
  const choices = stage.querySelector(`#${ns}-choices`);
  const flow = new Flow(stage.querySelector(`#${ns}-flow`), { actors, label });
  if (decorate) decorate(flow, stage);
  const code = codePanel(stage.querySelector(`#${ns}-code`), files, { label: 'Code' });
  const original = Object.fromEntries(files.map((f) => [f.id, f.code]));
  Object.entries(scFiles[first] || {}).forEach(([id, c]) => code.setCode(id, c));
  let steps = S[first];
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    Object.entries(original).forEach(([id, c]) => code.setCode(id, scFiles[b.dataset.sc]?.[id] ?? c));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  if (lab) {
    mountLab(stage, {
      ...lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        Object.entries(original).forEach(([id, c]) => code.setCode(id, (r.files && r.files[id]) ?? c));
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { Object.entries(original).forEach(([id, c]) => code.setCode(id, c)); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (quiz) mountQuiz(document.querySelector('article.doc'), quiz, { href: quizHref });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${ns}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}

// A second table in the database card, drawn with the flow's own table look.
// States carry its rows in tables.extra: { rows, hi, fresh, struck }.
function addExtraTable(host, flow, spec) {
  const db = host.querySelector('.fl-db');
  const el = document.createElement('div');
  el.className = 'fl-table as-extra';
  const key = `db:${spec.name}:table`;
  const name = spec.info
    ? `<button type="button" class="fl-tap fl-table-btn" data-info="${key}" aria-haspopup="dialog" aria-label="Table ${esc(spec.name)}: what it holds"><code>${esc(spec.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>`
    : `<code>${esc(spec.name)}</code>`;
  if (spec.info) flow.info[key] = { title: spec.name, sub: 'table', ...spec.info };
  el.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
    <div class="fl-scroll" tabindex="0" role="region" aria-label="Table ${esc(spec.name)}, scrolls sideways"><table><thead><tr>${spec.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  db.appendChild(el);
  const render = (ts = {}) => {
    const rows = ts.rows ?? spec.rows;
    const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
    el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
      const k = String(spec.keyOf ? spec.keyOf(r) : r[spec.key]);
      const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
      return `<tr${cls ? ` class="${cls}"` : ''}>${spec.columns.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`;
    }).join('') : `<tr class="fl-empty"><td colspan="${spec.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
    const n = rows.filter((r) => !struck.includes(String(spec.keyOf ? spec.keyOf(r) : r[spec.key]))).length;
    el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
  };
  const set = flow.set.bind(flow);
  flow.set = (st) => { set(st); render(st.tables?.extra); };
  render();
}

// Let a table scroll sideways inside its card, while the table name stays put.
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

// Scene: Localized Data. A read in the user's locale is redirected to a localized view,
// which joins Books.texts on $user.locale and falls back to the original texts with coalesce.
// Source: capire guides/uis/localized-data. Data: capire's Books.csv and Books_texts.csv (titles only).

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/uis/localized-data`;

const SCHEMA = `entity Books {
  key ID       : UUID;
      title    : localized String;
      descr    : localized String;
      price    : Decimal;
      currency : Currency;
}`;
const UNFOLDED = `entity Books.texts {
  key locale : sap.common.Locale;
  key ID : UUID; //= source's primary key
  title : String;
  descr : String;
}

extend entity Books with {
  texts : Composition of many Books.texts on texts.ID=ID;
  localized : Association to Books.texts on localized.ID=ID
    and localized.locale = $user.locale;
}

entity localized.Books as select from Books {*,
  coalesce (localized.title, title) as title,
  coalesce (localized.descr, descr) as descr
};`;
const SRV = `using { Books } from './books';
service CatalogService {
  entity BooksList as projection on Books { ID, title, price };
  @cds.localized: false //> direct access to base entity; all fields are non-localized defaults
  entity BooksDetails as projection on Books;
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights' }, { ID: 207, title: 'Jane Eyre' }, { ID: 251, title: 'The Raven' },
  { ID: 252, title: 'Eleonora' }, { ID: 271, title: 'Catweazle' },
];
const TEXTS0 = `ID,locale,title
201,de,Sturmhöhe
201,fr,Les Hauts de Hurlevent
207,de,Jane Eyre
252,de,Eleonora`;
const tkey = (r) => `${r.ID}-${r.locale}`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'A browser reading books. Its <code>Accept-Language</code> header says which language the user prefers.', like: 'A reader asking a library for the catalogue in their own language.' } },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'generic handlers', grow: 2.4,
    info: { what: 'The service exposing <code>Books</code>. Its generic handlers serve read requests from <code>localized</code> views, so users see texts in their language or the fallback.',
      like: 'A librarian who hands you the translated edition if the library has one, and the original otherwise.',
      capire: 'The generic handlers of the service runtimes automatically serve read requests from <code>localized</code> views. Users see all texts in their preferred language or the fallback language.', href: `${G}#serving-localized-data` },
    stations: [
      { id: 'generic', title: 'on', code: 'generic READ', does: 'Redirects the read to a localized view',
        info: { what: 'CAP\'s generic READ handler. With a user locale, it reads from the <code>localized_</code> helper view instead of the table, unless the entity is annotated <code>@cds.localized: false</code> or in Fiori draft mode.',
          like: 'The librarian walking to the shelf of translated editions instead of the originals.',
          capire: 'The generic handlers in the service framework will automatically redirect all incoming read requests to the <code>localized_</code> helper views in the SQL database, unless in SAP Fiori draft mode.', href: `${G}#read-operations` } },
      { id: 'view', title: 'localized view', code: 'coalesce', does: 'Picks the translation, else the original',
        info: { what: 'A view the compiler generates in SQL. It joins the matching <code>Books.texts</code> row for the user\'s locale and uses <code>coalesce</code>: the translated title if there is one, the original otherwise. That is the per-row fallback.',
          like: 'A sticker with the translated title on top of the book, where one exists.',
          capire: 'Third, views are generated in SQL DDL to easily read localized texts with an equivalent fallback', href: `${G}#behind-the-scenes` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SAP HANA', grow: 1.7, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database with the <code>Books</code> table and the generated <code>Books_texts</code> table. The user\'s locale is passed to it as a session variable.',
      like: 'The shelves: originals on one, translations on the other.',
      capire: 'Finally, the normalized locale is <strong>propagated</strong> to underlying databases using session variables, that is, <code>$user.locale</code> translates to <code>session_context(\'locale\')</code> in native SQL of SAP HANA and most databases.', href: `${G}#propagating-of-user-locale` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title'], rows: BOOKS,
      info: { what: 'The base entity. It keeps the original texts: they aren\'t moved out to the texts table.', like: 'The original editions, still on their shelf.',
        capire: 'In contrast to similar strategies, all texts aren\'t externalized but the original texts are kept in the source entity. This saves one join when reading localized texts with fallback to the original ones.', href: `${G}#base-entities-stay-intact` } } },
];
const EXTRA = { name: 'Books_texts', key: 'k', keyOf: tkey, columns: ['ID', 'locale', 'title'], rows: [],
  info: { what: 'The generated <code>Books.texts</code> entity: one row per book and locale, with the translated texts.', like: 'A box of translation stickers, labelled by book and language.',
    capire: 'First, a separate <em>Books.texts</em> entity is added to hold translated texts', href: `${G}#behind-the-scenes` } };

function parseTexts(csv) {
  const lines = String(csv).split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length || lines[0].replace(/\s/g, '') !== 'ID,locale,title') throw new LabError('Start Books_texts.csv with the header line ID,locale,title.');
  const rows = [];
  lines.slice(1).forEach((l, i) => {
    const p = l.split(',');
    if (p.length !== 3) throw new LabError(`Row ${i + 1}: give exactly ID, locale and title, like 251,de,Der Rabe. Commas inside a title aren't modelled here.`);
    const [id, loc, title] = p.map((x) => x.trim());
    if (!BOOKS.some((b) => String(b.ID) === id)) throw new LabError(`Row ${i + 1}: there is no book ${id}. Use 201, 207, 251, 252 or 271.`);
    if (loc.includes('-')) throw new LabError(`Row ${i + 1}: locale codes use an underscore, not a hyphen, for example en_GB.`);
    if (!/^[a-z]{2,3}(_[A-Za-z0-9]+)*$/.test(loc)) throw new LabError(`Row ${i + 1}: "${loc}" isn't a locale code like de or fr.`);
    if (rows.some((r) => String(r.ID) === id && r.locale === loc)) throw new LabError(`Row ${i + 1}: book ${id} already has a ${loc} text. The key is locale and ID together.`);
    rows.push({ ID: Number(id), locale: loc, title });
  });
  return rows;
}
function locOf(accept) {
  const first = String(accept).split(',')[0].split(';')[0].trim();
  if (!/^[A-Za-z]{2,3}([-_][A-Za-z0-9]+)*$/.test(first)) throw new LabError('Give an Accept-Language like de, fr or de-CH.');
  return first.split(/[-_]/)[0].toLowerCase(); // preserved locales aren't modelled here
}

function simulate(o) {
  const texts = parseTexts(o.texts);
  const loc = locOf(o.accept);
  if (['zh', 'pt', 'es'].includes(loc) && /[-_]/.test(o.accept.split(',')[0])) throw new LabError('Preserved locales like zh_TW or pt_PT aren\'t modelled on this page. See the i18n topic.');
  const sqlite = o.db === 'sqlite';
  const forSqlite = String(o.forSqlite).split(',').map((s) => s.trim()).filter(Boolean);
  const mode = o.mode;
  if (mode === 'localized' && sqlite && loc !== 'en' && !forSqlite.includes(loc)) throw new LabError(`On SQLite, views are generated only for the configured locales (${forSqlite.join(', ') || 'none'}), and the default locale is handled as 'en'. What a request in '${loc}' gets otherwise isn't shown on capire. Add ${loc} to i18n.for_sqlite.`);
  const tLoc = mode === 'translation' ? String(o.tLocale).trim() : loc;
  if (mode === 'translation' && !/^[a-z]{2,3}(_[A-Za-z0-9]+)*$/.test(tLoc)) throw new LabError('Give the translation locale as a code like fr.');
  const match = (b) => texts.find((t) => t.ID === b.ID && t.locale === tLoc);
  const out = BOOKS.map((b) => {
    const t = match(b);
    if (mode === 'original') return { ID: b.ID, title: b.title, from: 'original' };
    if (mode === 'translation') return { ID: b.ID, title: t ? t.title : 'null', from: t ? tLoc : 'none' };
    return { ID: b.ID, title: t ? t.title : b.title, from: t ? tLoc : 'original' };
  });
  const nT = out.filter((r) => r.from !== 'original' && r.from !== 'none').length;
  const entity = mode === 'original' ? 'BooksDetails' : 'BooksList';
  const req = { title: 'HTTP request', meta: 'GET', pill: `GET ${entity}`, lines: [`GET /odata/v4/catalog/${entity}`, `Accept-Language: ${String(o.accept).trim()}`] };
  if (mode === 'translation') { req.pill = 'translation UI'; req.lines = [`SELECT ID, texts[locale='${tLoc}'].title`, 'from Books']; req.title = 'Query'; req.meta = 'translation UI'; }
  const g = { user: { ...req, title: 'Sent' } };
  const hitT = out.filter((r) => r.from === tLoc).map((r) => `${r.ID}-${tLoc}`);
  const base = { db: { rows: BOOKS }, extra: { rows: texts } };
  const steps = [];
  steps.push({ at: 'user', token: req, tables: base, file: 'srv', code: mode === 'original' ? ['@cds.localized: false'] : mode === 'localized' ? ['entity BooksList'] : [],
    cap: mode === 'translation' ? `A translation UI reads texts in <code>${esc(tLoc)}</code>, independent of the user's own locale.` : `The browser reads <code>${entity}</code> with <code>Accept-Language: ${esc(String(o.accept).trim())}</code>.`,
    simple: mode === 'translation' ? `A translator's screen asks for every book's ${tLoc} title.` : `The browser asks for the list of books in ${loc}.` });
  if (mode === 'translation') {
    steps.push({ at: 'generic', token: { title: 'texts association', meta: 'to-many', pill: 'texts', lines: [['path', `texts[locale='${tLoc}']`], ['uses $user.locale', 'no']] }, ghosts: g, notes: { generic: 'Uses texts, not localized', view: 'Not used' }, dim: ['view'], tables: base, file: 'unfolded', code: ['texts : Composition of many Books.texts'],
      cap: 'Translation UIs use the to-many <code>texts</code> association, which is independent from <code>$user.locale</code>. The localized view isn\'t involved.', simple: 'This screen goes straight to the box of translations, whatever language the translator speaks.' });
  } else if (mode === 'original') {
    steps.push({ at: 'generic', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['locale', `'${loc}'`], ['target', 'BooksDetails']] }, ghosts: g, notes: { generic: 'Reads the base entity', view: 'Switched off' }, dim: ['view'], tables: base, file: 'srv', code: ['@cds.localized: false'],
      cap: '<code>BooksDetails</code> is annotated <code>@cds.localized: false</code>, so the request directly accesses the base entity: all fields are non-localized defaults.', simple: 'This list is marked "no translations", so it reads the originals.' });
  } else {
    steps.push({ at: 'generic', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['locale', `'${loc}'`], ['reads', `localized_CatalogService_${entity}`]], em: [1] }, ghosts: g, notes: { generic: 'Redirects to the view' }, tables: base, file: 'srv', code: ['entity BooksList'],
      cap: `<code>req.locale</code> is <code>'${esc(loc)}'</code>. The generic handler redirects the read to the <code>localized_</code> helper view for <code>${entity}</code>${sqlite ? `, on SQLite one of the stand-in views generated per language` : ''}.`,
      simple: 'The service knows the user wants ' + loc + ', so it reads from the translated view.' });
    steps.push({ at: 'view', token: { title: 'localized view', meta: loc, pill: 'coalesce', lines: ['coalesce (localized.title, title)', ['localized.locale', sqlite ? `'${loc}' (view per language)` : '$user.locale']], em: [0] }, ghosts: g, notes: { generic: 'Redirected', view: 'Joins texts for ' + loc }, tables: base, file: 'unfolded', code: ['coalesce (localized.title, title)'],
      cap: `The view joins <code>Books.texts</code> on <code>localized.locale = $user.locale</code> and takes <code>coalesce (localized.title, title)</code>: the ${esc(loc)} title where one exists, else the original.`,
      simple: 'For each book: use the translated title if there is one, otherwise keep the original.' });
  }
  const sql = mode === 'original' ? ['SELECT ID, title', 'FROM Books']
    : mode === 'translation' ? ['SELECT ID, texts.title', 'FROM Books LEFT JOIN Books_texts', `  AS texts ON texts.ID = ID`, `  AND texts.locale = '${tLoc}'`]
      : ['SELECT ID,', ' coalesce(localized.title, title)', 'FROM Books LEFT JOIN Books_texts', '  AS localized ON localized.ID = ID', sqlite ? `  AND localized.locale = '${loc}'` : "  AND localized.locale = session_context('$user.locale')"];
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: sql, em: mode === 'original' ? [] : [sql.length - 1] }, ghosts: g, active: [mode === 'localized' ? 'view' : 'generic'],
    tables: { db: { rows: BOOKS, hi: mode === 'translation' ? [] : out.filter((r) => r.from === 'original').map((r) => r.ID) }, extra: { rows: texts, hi: mode === 'original' ? [] : hitT } }, code: [],
    cap: mode === 'original' ? 'The query reads the original titles straight from <code>Books</code>.' : `${nT} ${nT === 1 ? 'book has' : 'books have'} a <code>${esc(tLoc)}</code> row in <code>Books_texts</code>${mode === 'localized' ? `; the other ${5 - nT} keep the original title from <code>Books</code>` : ''}.`,
    simple: mode === 'original' ? 'The database reads the originals.' : `The database finds ${nT} ${tLoc} translation${nT === 1 ? '' : 's'}${mode === 'localized' ? ' and uses originals for the rest' : ''}.` });
  const lines = out.map((r) => `${r.ID}  ${r.title}`);
  steps.push({ at: 'db:back', token: { title: 'rows', meta: '5 rows', pill: '5 rows', lines, em: out.map((r, i) => (r.from === tLoc ? i : -1)).filter((i) => i >= 0) }, ghosts: { ...g, db: { title: 'SQL', meta: 'ran', lines: sql.slice(0, 2) } }, active: [mode === 'localized' ? 'view' : 'generic'], tables: base, code: [],
    cap: mode === 'translation' ? 'Books without a text in that locale come back with <code>null</code>: there is no fallback on the <code>texts</code> path.' : 'The rows come back with one title each.',
    simple: 'The list of titles comes back.' });
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines, em: out.map((r, i) => (r.from === tLoc ? i : -1)).filter((i) => i >= 0) }, ghosts: g, tables: base, code: [],
    cap: mode === 'original' ? 'The user gets the original titles, whatever the locale.' : mode === 'translation' ? `The translation UI gets every book's <code>${esc(tLoc)}</code> title, or nothing.` : `The user sees titles in <code>${esc(loc)}</code> where translated, the original elsewhere: per-row fallback.`,
    simple: mode === 'localized' ? 'The reader sees translated titles where they exist, originals everywhere else.' : 'The answer comes back.' });
  const outcome = mode === 'translation' ? `200 OK: ${nT} of 5 have a ${tLoc} text` : mode === 'original' ? '200 OK: 0 of 5 translated' : `200 OK: ${nT} of 5 translated`;
  return { steps, outcome, out };
}

function writeSteps() {
  const texts = parseTexts(TEXTS0);
  const NEW = { ID: 251, locale: 'de', title: 'Der Rabe' };
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST texts', lines: ['POST /Books(251)/texts', '{ "title": "Der Rabe",', '  "locale": "de" }'] };
  const g = { user: { ...req, title: 'Sent' } };
  const base = { db: { rows: BOOKS }, extra: { rows: texts } };
  return [
    { at: 'user', token: req, tables: base, file: 'unfolded', code: [], cap: 'To add a language-specific text to an existing book, the client posts to the book\'s <code>texts</code> through navigation. <code>Der Rabe</code> is a sample translation.', simple: 'Someone adds a German title for The Raven.' },
    { at: 'generic', token: { title: 'req', meta: 'CREATE', pill: 'req', lines: [['event', "'CREATE'"], ['target', 'Books.texts'], ['data', "{ ID: 251, locale: 'de', … }"]] }, ghosts: g, notes: { generic: 'Serves CREATE on texts', view: 'Only for reads' }, dim: ['view'], tables: base, file: 'unfolded', code: ['texts : Composition of many Books.texts'],
      cap: 'The text table is linked through composition, so the generic handler inserts into <code>Books.texts</code>, with the parent\'s key <code>ID</code>.', simple: 'Translations belong to their book, so the new one is filed under book 251.' },
    { at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books_texts', '(ID, locale, title)', "VALUES (251, 'de', 'Der Rabe')"], em: [2] }, ghosts: g, active: ['generic'], tables: { db: { rows: BOOKS }, extra: { rows: [...texts, NEW], fresh: ['251-de'] } }, code: [],
      cap: 'A new row lands in <code>Books_texts</code>. The original title in <code>Books</code> stays as it is.', simple: 'The German title is stored next to the other translations; the original is untouched.' },
    { at: 'db:back', token: { title: 'created', meta: '1 row', pill: 'created', lines: ['251  de  Der Rabe'] }, ghosts: g, active: ['generic'], tables: { db: { rows: BOOKS }, extra: { rows: [...texts, NEW] } }, code: [], cap: 'The created text comes back.', simple: 'The saved row comes back.' },
    { at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201', lines: ['{ "ID": 251, "locale": "de",', '  "title": "Der Rabe" }'] }, ghosts: g, tables: { db: { rows: BOOKS }, extra: { rows: [...texts, NEW] } }, code: [],
      cap: 'From now on, German readers see <code>Der Rabe</code> for book 251. Locale codes follow BCP 47 but with an underscore, like <code>en_GB</code>.', simple: 'German readers now see "Der Rabe".' },
  ];
}

const DEF = { accept: 'de', mode: 'localized', tLocale: 'fr', db: 'hana', forSqlite: 'de, fr', texts: TEXTS0 };
const S = {
  de: simulate(DEF).steps,
  fr: simulate({ ...DEF, accept: 'fr' }).steps,
  off: simulate({ ...DEF, mode: 'original' }).steps,
  tr: simulate({ ...DEF, mode: 'translation' }).steps,
  write: writeSteps(),
};

const PRESETS = [
  { label: 'German reader', values: {}, expect: '200 OK: 3 of 5 translated', note: '201, 207 and 252 have German rows; 251 and 271 fall back.' },
  { label: 'French reader', values: { accept: 'fr' }, expect: '200 OK: 1 of 5 translated' },
  { label: 'Swiss German de-CH', values: { accept: 'de-CH' }, expect: '200 OK: 3 of 5 translated', note: '<code>de_CH</code> is normalized to <code>de</code>.' },
  { label: 'English reader', values: { accept: 'en' }, expect: '200 OK: 0 of 5 translated', note: 'There are no <code>en</code> rows: the English texts live in <code>Books</code> itself.' },
  { label: '@cds.localized: false', values: { mode: 'original' }, expect: '200 OK: 0 of 5 translated' },
  { label: 'Translation UI, fr', values: { mode: 'translation', tLocale: 'fr' }, expect: '200 OK: 1 of 5 have a fr text' },
  { label: 'SQLite, French', values: { db: 'sqlite', accept: 'fr' }, expect: '200 OK: 1 of 5 translated', note: 'On SQLite, views are generated for <code>de</code> and <code>fr</code>.' },
];
const CHALLENGES = [
  { id: 'ld-raven', title: 'Translate The Raven for German readers',
    task: 'German readers see <code>The Raven</code> for book 251. Make them see a German title, without changing the request.',
    start: {}, outcome: '200 OK: 4 of 5 translated',
    check: (v, r) => (locOf(v.accept) === 'de' && v.mode === 'localized' && r.out.find((x) => x.ID === 251).from === 'de' ? true : 'Book 251 should come from a de row, for a German reader.'),
    hint: 'Translations live in Books_texts, one row per book and locale.', solution: { texts: `${TEXTS0}\n251,de,Der Rabe` },
    done: 'The view\'s <code>coalesce</code> now finds a German row for 251. The original in <code>Books</code> is unchanged.' },
  { id: 'ld-originals', title: 'Show a German reader the originals',
    task: 'A German reader should get the original titles of all five books, without deleting any texts and without changing the language.',
    start: {}, outcome: '200 OK: 0 of 5 translated',
    check: (v) => (locOf(v.accept) === 'de' && parseTexts(v.texts).length >= 4 ? true : 'Keep Accept-Language de and all the texts rows.'),
    hint: 'One annotation switches off the redirection to localized views.', solution: { mode: 'original' },
    done: '<code>@cds.localized: false</code> gives direct access to the base entity; all fields are non-localized defaults.' },
  { id: 'ld-sqlite-it', title: 'Italian on SQLite',
    task: 'On SQLite, an Italian reader can\'t be served. Make it work so that book 201 shows an Italian title.',
    start: { db: 'sqlite', accept: 'it' }, outcome: '200 OK: 1 of 5 translated',
    check: (v, r) => (v.db === 'sqlite' && locOf(v.accept) === 'it' && r.out.find((x) => x.ID === 201).from === 'it' ? true : 'Stay on SQLite with an Italian reader, and give 201 an it row.'),
    hint: 'Two things: SQLite needs a view per language, and 201 needs an it row.', solution: { db: 'sqlite', accept: 'it', forSqlite: 'de, fr, it', texts: `${TEXTS0}\n201,it,Cime tempestose` },
    done: 'SQLite doesn\'t support locales like SAP HANA does, so CAP generates views per language. <code>"i18n": { "for_sqlite": [...] }</code> in the <code>cds</code> block of <em>package.json</em> sets the list.' },
];

export function mountLocalizedData(stage) {
  return runStage(stage, {
    ns: 'ld', actors: ACTORS, label: 'A localized read with per-row fallback', name: 'Localized data flow', first: 'de', S,
    files: [
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: SCHEMA },
      { id: 'unfolded', label: 'unfolded by the compiler', lang: 'cds', code: UNFOLDED },
      { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: SRV },
    ],
    decorate: (flow, st) => { const h = st.querySelector('#ld-flow'); addExtraTable(h, flow, EXTRA); },
    lab: {
      summary: 'Change the language, the texts and the database',
      intro: 'Pick who reads and how, edit the translations in <code>Books_texts.csv</code>, then run it. The table rows that answer light up.',
      fields: [
        { id: 'accept', label: 'Accept-Language', type: 'text', hint: 'de, fr, en, de-CH …' },
        { id: 'mode', label: 'How the books are read', type: 'select', options: [['localized', 'BooksList: for end users (localized)'], ['original', 'BooksDetails: @cds.localized: false'], ['translation', "Translation UI: texts[locale=…]"]] },
        { id: 'tLocale', label: 'Translation UI locale', type: 'text', hint: 'Only for the translation UI' },
        { id: 'db', label: 'Database', type: 'select', options: [['hana', 'SAP HANA'], ['sqlite', 'SQLite']] },
        { id: 'forSqlite', label: 'i18n.for_sqlite', type: 'text', hint: 'Languages that get SQLite views' },
        { id: 'texts', label: 'db/data/Books_texts.csv', type: 'textarea', rows: 7, wide: true, hint: 'ID,locale,title. Books: 201, 207, 251, 252, 271' },
      ],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Where do the original (default language) titles live?', options: ['In Books_texts, locale en', 'In the Books table itself'], answer: 1,
        why: 'The original texts are kept in the source entity. This saves one join when reading localized texts with fallback to the original ones.' },
      { q: 'A German reader asks for a book that has no German text. What do they see?', options: ['An empty title', 'An error', 'The original title'], answer: 2,
        why: 'The localized view uses <code>coalesce (localized.title, title)</code>: per-row fallback to the original text.' },
      { q: 'What does <code>@cds.localized: false</code> do?', options: ['Deletes the texts table', 'Reads the base entity directly, without translations', 'Translates every field'], answer: 1,
        why: 'It switches off the automatic redirection to localized views; all fields are non-localized defaults.' },
      { q: 'Which association do translation UIs use to read all languages?', options: ['localized', 'texts'], answer: 1,
        why: '<code>texts</code> points to all translated texts and is independent from <code>$user.locale</code>; <code>localized</code> is narrowed to the request\'s locale.' },
      { q: 'Where do Node.js event handlers find the user\'s normalized locale?', options: ['req.locale', 'process.env.LANG', 'cds.env.i18n.default_language'], answer: 0,
        why: 'capire: the resulting normalized locale is available programmatically in your event handlers; in Node.js as <code>req.locale</code>.' },
    ],
    quizHref: G,
  });
}
