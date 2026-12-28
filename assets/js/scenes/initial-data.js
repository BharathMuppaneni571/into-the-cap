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

// Scene: Adding Initial Data. On deploy, CAP finds .csv files in the folders configured for the
// current profile (and data folders next to .cds sources), matches each file to an entity by name,
// parses it and inserts the rows. Source: capire guides/databases/initial-data.

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/databases/initial-data`;
const FILE = 'sap.capire.bookshop-Books.csv';
const CSV0 = `ID,title,author_ID,stock
201,Wuthering Heights,101,12
207,Jane Eyre,107,11
251,The Raven,150,333
252,Eleonora,150,555
271,Catweazle,170,22`;
const CSVQ = `ID,title,author_ID,stock
201,"Wuthering Heights, a novel",101,12
207,"Jane ""Eyre""",107,11
251,The Raven,150,333`;
const COLS = ['ID', 'title', 'author_ID', 'stock'];
const NUMS = ['ID', 'author_ID', 'stock'];
const CDS_DIRS = ['db', 'srv']; // folders holding .cds sources in this project

const pkg = (dev, prod) => `"cds": {
  "requires": {
    "db": {
      "[development]": { "data": [ ${dev.map((x) => `"${x}"`).join(', ')} ] },
      "[production]": { "data": [ ${prod.map((x) => `"${x}"`).join(', ')} ] }
    }
  }
}`;

const ACTORS = [
  { id: 'user', kind: 'app', title: 'Developer', sub: 'terminal', outCaption: 'Runs a command', inCaption: 'Reads the log', grow: 1.1, min: 200,
    info: { what: 'You, starting the app with <code>cds watch</code> in development, or deploying with <code>cds deploy</code>. Both load <code>.csv</code> files into the database.', like: 'Opening a new shop and stocking the shelves from delivery lists.',
      capire: 'The runtime automatically loads these files whenever you bootstrap a database, run <code>cds watch</code> in development, or deploy and upgrade for production.', href: G } },
  { id: 'srv', kind: 'service', title: 'cds deploy', sub: 'initial data', grow: 2.6,
    info: { what: 'The deployment step that fills the database. It decides which folders to read, which entity each file is for, and turns each line into a row.', like: 'The stock clerk who reads the delivery lists.', href: G },
    stations: [
      { id: 'folders', title: 'folders', code: 'cds.requires.db.data', does: 'Picks the folders for this profile',
        info: { what: 'Which folders are read depends on the profile: <code>db/data</code> and <code>test/data</code> in development, only <code>db/data</code> in production. On top, <code>data</code> folders next to <code>.cds</code> sources are read.',
          like: 'Using the real delivery lists in the shop, and the practice lists only in training.',
          capire: 'You can also configure other folders to read data from in different profiles. Use config option <code>cds.requires.db.data</code> to do so.', href: `${G}#custom-folders` } },
      { id: 'match', title: 'match', code: 'file name → entity', does: 'Finds the entity for each file',
        info: { what: 'Each file is named after the fully qualified name of its entity: <code>sap.capire.bookshop-Books.csv</code> fills <code>sap.capire.bookshop.Books</code>. CAP accepts either separator between namespace and entity, a dot, or a dash. The header line names the columns.',
          like: 'A label on each delivery list saying which shelf it is for.',
          capire: 'Their filenames are expected to match fully qualified names of respective entity definitions in your CDS models and their content is standard CSV content with the column titles corresponding to declared element names.', href: `${CAP}tools/cds-lint/rules/valid-csv-header/` } },
      { id: 'parse', title: 'parse', code: 'CSV rows', does: 'Reads each line as a row',
        info: { what: 'Each line after the header becomes one row. Texts with commas, line breaks or trailing whitespace are enclosed in double quotes, and double quotes inside them are doubled.',
          like: 'Reading each line of the list, careful with items that have commas in their name.',
          capire: 'If texts contain commas, or line breaks, or trailing whitespaces -> enclose in double quotes', href: `${G}#editing-csv-files` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.8, min: 290, inCaption: 'Rows in', outCaption: 'Done',
    info: { what: 'The database being deployed. In development with <code>cds watch</code>, an in-memory SQLite database.', like: 'The empty shelves.' },
    table: { name: 'sap_capire_bookshop_Books', key: 'ID', columns: COLS, rows: [], info: { what: 'The table for <code>sap.capire.bookshop.Books</code>, empty before the data is loaded.', like: 'The shelf the books go onto.' } } },
];

function parseCsv(text) {
  const lines = String(text).split('\n').filter((l) => l.trim());
  const split = (line, n) => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    if (q) throw new LabError(`Line ${n}: a double quote is never closed. Line breaks inside quotes aren't modelled here.`);
    out.push(cur); return out;
  };
  if (!lines.length) throw new LabError('The file is empty. Start with the header line ID,title,author_ID,stock.');
  const head = split(lines[0].trim(), 1).map((h) => h.trim());
  head.forEach((h) => { if (!COLS.includes(h)) throw new LabError(`Header "${h}": Books has ${COLS.join(', ')} in this example. What CAP does with other columns isn't shown here.`); });
  if (!head.includes('ID')) throw new LabError('Include the key column ID in the header.');
  const rows = lines.slice(1).map((l, i) => {
    const v = split(l, i + 2);
    if (v.length !== head.length) throw new LabError(`Line ${i + 2} has ${v.length} values but the header has ${head.length}. A text with a comma must be enclosed in double quotes.`);
    const r = {};
    head.forEach((h, j) => { const x = v[j]; if (NUMS.includes(h)) { if (!/^\s*-?\d+\s*$/.test(x)) throw new LabError(`Line ${i + 2}: ${h} should be a number, not "${x}".`); r[h] = Number(x); } else r[h] = x; });
    return r;
  });
  const ids = rows.map((r) => r.ID);
  if (new Set(ids).size !== ids.length) throw new LabError('Two lines have the same ID. Duplicate keys aren\'t modelled here.');
  return { head, rows };
}

function simulate(o) {
  const prof = o.profile;
  const folders = (prof === 'production' ? o.prodData : o.devData).split(',').map((s) => s.trim()).filter(Boolean);
  const name = String(o.name).trim();
  const loc = o.loc;
  const near = CDS_DIRS.map((d) => `${d}/data`);
  const configured = folders.includes(loc), neighbour = near.includes(loc);
  const used = configured || neighbour;
  const files = { pkg: pkg(o.devData.split(',').map((s) => s.trim()).filter(Boolean), o.prodData.split(',').map((s) => s.trim()).filter(Boolean)), csv: o.csv };
  const cmd = prof === 'production' ? 'cds deploy --profile production' : 'cds watch';
  const tok = { title: 'command', meta: prof, pill: cmd.split(' ').slice(0, 2).join(' '), lines: [`$ ${cmd}`, ['file', `${loc}/${name}`]] };
  const g = { user: { ...tok, title: 'Ran' } };
  const empty = { db: { rows: [], empty: 'No rows yet' } };
  const S = [];
  S.push({ at: 'user', token: tok, tables: empty, file: 'pkg', code: [], cap: prof === 'production' ? 'You deploy with the production profile.' : 'You run <code>cds watch</code> in development, which deploys to an in-memory SQLite database.', simple: prof === 'production' ? 'You set up the real, live database.' : 'You start the app for development.' });
  S.push({ at: 'folders', token: { title: 'data folders', meta: prof, pill: 'folders', lines: [['configured', folders.join(', ') || 'none'], ['next to .cds', near.join(', ')], ['your file', used ? `${loc}: read` : `${loc}: not read`]], em: [2] }, ghosts: g, notes: { folders: used ? `${loc} is read` : `${loc} isn't read` }, tables: empty, file: 'pkg', code: [`"[${prof}]"`],
    cap: configured ? `In the <code>${prof}</code> profile, <code>cds.requires.db.data</code> includes <code>${esc(loc)}</code>.` : neighbour ? `<code>${esc(loc)}</code> isn't configured, but it is a <code>data</code> folder next to <code>.cds</code> sources, which the runtime loads automatically.` : `In the <code>${prof}</code> profile, <code>cds.requires.db.data</code> is <code>[${folders.map((f) => `"${esc(f)}"`).join(', ')}]</code>, and <code>${esc(loc)}</code> isn't next to any <code>.cds</code> sources, so it is not read.`,
    simple: used ? `The ${loc} folder is on the list for ${prof}.` : `The ${loc} folder isn't used in ${prof}, so the file is ignored.` });
  if (!used) {
    S.push({ at: 'user:back', route: 'direct', token: { title: 'log', meta: 'no data', pill: 'no rows', lines: [`(${loc}/${name} not loaded)`] }, ghosts: g, dim: ['match', 'parse'], notes: { folders: `${loc} isn't read`, match: 'Skipped', parse: 'Skipped' }, tables: empty, file: 'pkg', code: [],
      cap: loc === 'test/data' && prof === 'production' ? '<code>test/data</code> holds test data, deployed in development only. The table stays empty in production.' : 'The file is never read, so the table stays empty.',
      simple: loc === 'test/data' ? 'Practice data stays out of the real database.' : 'Nothing is loaded.' });
    return { steps: S, outcome: `Not loaded: ${loc} isn't read in ${prof}`, tone: 'ok', files };
  }
  const m = name.match(/^(.+)-(\w+)\.csv$/) || name.match(/^(.+)\.(\w+)\.csv$/);
  if (!m) throw new LabError(`"${name}": name the file after the entity's fully qualified name, with a dash or a dot before the entity name, like ${FILE}.`);
  if (m[1] !== 'sap.capire.bookshop' || m[2] !== 'Books') throw new LabError(`"${name}" would be for ${m[1]}.${m[2]}. This example only has sap.capire.bookshop.Books; what CAP does with files for unknown entities isn't shown here.`);
  const { head, rows } = parseCsv(o.csv);
  S.push({ at: 'match', token: { title: 'file → entity', meta: 'by name', pill: 'Books', lines: [name, '→ sap.capire.bookshop.Books', `header: ${head.join(',')}`] }, ghosts: g, notes: { folders: `${loc} is read`, match: 'Matched Books' }, tables: empty, file: 'csv', code: [1],
    cap: `<code>${esc(name)}</code> is for <code>sap.capire.bookshop.Books</code>. Its header line names the columns.`, simple: 'The file name says which table it fills.' });
  const quoted = /"/.test(o.csv);
  S.push({ at: 'parse', token: { title: 'rows', meta: `${rows.length} lines`, pill: `${rows.length} rows`, lines: rows.slice(0, 5).map((r) => head.map((h) => r[h]).join(' | ')).concat(rows.length > 5 ? [`… ${rows.length - 5} more`] : []) }, ghosts: g, notes: { folders: `${loc} is read`, match: 'Matched Books', parse: `${rows.length} rows` }, tables: empty, file: 'csv', code: [2],
    cap: quoted ? 'Texts in double quotes keep their commas, and doubled double quotes become one.' : `Each of the ${rows.length} lines after the header becomes a row.`, simple: 'Each line of the file becomes one row.' });
  const full = rows.map((r) => Object.fromEntries(COLS.map((c) => [c, r[c] ?? ''])));
  S.push({ at: 'db', token: { title: 'INSERT', meta: `${rows.length} rows`, pill: 'INSERT', lines: [`INSERT INTO sap_capire_bookshop_Books`, `(${head.join(', ')})`, `… ${rows.length} rows`] }, ghosts: g, active: ['parse'], tables: { db: { rows: full, fresh: full.map((r) => r.ID) } }, code: [],
    cap: `The rows slide into <code>sap_capire_bookshop_Books</code>.`, simple: 'The books are now on the shelf.' });
  const log = prof === 'production' ? [`> init from ${loc}/${name}`] : ["[cds] - connect to db > sqlite { url: ':memory:' }", `  > init from ${loc}/${name}`, '/> successfully deployed to in-memory database.'];
  S.push({ at: 'user:back', token: { title: 'log', meta: 'terminal', pill: 'deployed', lines: log, em: [prof === 'production' ? 0 : 1] }, ghosts: g, tables: { db: { rows: full } }, code: [],
    cap: 'The log names each file it loaded.', simple: 'The terminal lists what was loaded.' });
  return { steps: S, outcome: `${rows.length} row${rows.length === 1 ? '' : 's'} loaded`, tone: 'ok', files };
}

const DEF = { profile: 'development', loc: 'db/data', name: FILE, csv: CSV0, devData: 'db/data, test/data', prodData: 'db/data' };
const SC = { dev: {}, test: { loc: 'test/data' }, prod: { loc: 'test/data', profile: 'production' }, quotes: { csv: CSVQ } };
const RES = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate({ ...DEF, ...v })]));
const S = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.steps]));
const scFiles = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.files]));

const PRESETS = [
  { label: 'db/data in development', values: {}, expect: '5 rows loaded' },
  { label: 'db/data in production', values: { profile: 'production' }, expect: '5 rows loaded', note: '<code>db/data</code> is deployed always, dev and prod.' },
  { label: 'test/data in development', values: SC.test, expect: '5 rows loaded' },
  { label: 'test/data in production', values: SC.prod, expect: "Not loaded: test/data isn't read in production" },
  { label: 'srv/data next to .cds', values: { loc: 'srv/data', profile: 'production' }, expect: '5 rows loaded', note: 'A <code>data</code> folder next to <code>.cds</code> sources is loaded automatically.' },
  { label: 'Quoted texts', values: SC.quotes, expect: '3 rows loaded' },
];
const BROKEN = CSV0.replace('201,Wuthering Heights,101,12', '201,Wuthering Heights, a novel,101,12');
const CHALLENGES = [
  { id: 'id-test', title: 'Keep sample data out of production',
    task: 'These books are sample data, but they end up in the production database. Keep the file and the production deploy, and make sure production gets none of them.',
    start: { profile: 'production' }, outcome: "Not loaded: test/data isn't read in production", check: (v) => (v.profile === 'production' ? true : 'Keep the production profile.'),
    hint: 'One of the two standard folders is deployed in development only.', solution: { profile: 'production', loc: 'test/data' },
    done: '<code>test/data</code> is for test data, deployed in development only; <code>db/data</code> is for real initial data, deployed always.' },
  { id: 'id-quote', title: 'Fix the broken line',
    task: 'A title with a comma breaks the file. Fix the CSV so that all five books load, keeping the title <code>Wuthering Heights, a novel</code>.',
    start: { csv: BROKEN }, outcome: '5 rows loaded', check: (v, r) => (/Wuthering Heights, a novel/.test(v.csv) ? true : 'Keep the comma in the title.'),
    hint: 'Texts containing commas are enclosed in double quotes.', solution: { csv: CSV0.replace('201,Wuthering Heights,101,12', '201,"Wuthering Heights, a novel",101,12') },
    done: 'Enclosed in double quotes, the comma is part of the text instead of a separator.' },
  { id: 'id-config', title: 'Add a folder for production',
    task: 'Keep the file in <code>test/data</code> and the production profile, but make production load it by changing configuration only.',
    start: SC.prod, outcome: '5 rows loaded', check: (v) => (v.loc === 'test/data' && v.profile === 'production' ? true : 'Keep test/data and production.'),
    hint: 'Look at the <code>[production]</code> entry of <code>cds.requires.db.data</code>.', solution: { ...SC.prod, prodData: 'db/data, test/data' },
    done: '<code>cds.requires.db.data</code> sets the folders per profile. Normally test data stays out of production; this just shows the switch.' },
];

export function mountInitialData(stage) {
  return runStage(stage, {
    ns: 'id', actors: ACTORS, label: 'CSV files loaded into the database', name: 'Initial data flow', first: 'dev', S, scFiles,
    files: [
      { id: 'pkg', label: 'package.json', lang: 'text', code: RES.dev.files.pkg },
      { id: 'csv', label: FILE, lang: 'text', code: CSV0 },
    ],
    lab: {
      summary: 'Edit the CSV, the folder and the profile',
      intro: 'Put the file somewhere, pick a profile, edit its content and the configured folders, then run it.',
      fields: [
        { id: 'profile', label: 'Profile', type: 'select', options: [['development', 'development (cds watch)'], ['production', 'production (cds deploy)']] },
        { id: 'loc', label: 'Folder', type: 'select', options: ['db/data', 'test/data', 'srv/data', 'misc/data'] },
        { id: 'name', label: 'File name', type: 'text', hint: '<namespace>-<Entity>.csv or <namespace>.<Entity>.csv' },
        { id: 'csv', label: 'File content', type: 'textarea', rows: 7, wide: true, hint: 'Books has ID, title, author_ID, stock' },
        { id: 'devData', label: '[development] data folders', type: 'text' },
        { id: 'prodData', label: '[production] data folders', type: 'text' },
      ],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Where do CSV files with test data belong?', options: ['db/data', 'test/data'], answer: 1, why: '<code>test/data</code> is for test data, deployed in development only; <code>db/data</code> is for (real) initial data, deployed always.' },
      { q: 'How do you write a text with a comma in a CSV cell?', options: ['Escape it with a backslash', 'Enclose it in double quotes'], answer: 1, why: 'Texts with commas, line breaks or trailing whitespace are enclosed in double quotes; double quotes inside are doubled.' },
      { q: 'What does <code>cds add data</code> create?', options: ['Files with sample rows', 'Empty .csv files with column headers'], answer: 1, why: 'It generates empty <code>.csv</code> files with column headers based on your entities; <code>--records</code> adds generic data.' },
      { q: 'Which file name loads data into <code>sap.capire.bookshop.Books</code>?', options: ['Books.csv', 'sap.capire.bookshop-Books.csv'], answer: 1, why: 'CSV file names are expected to match fully qualified names of the entity definitions; CAP accepts either separator between namespace and entity, a dot, or a dash.' },
      { q: 'A reuse package has a data folder next to its index.cds. What happens on cds watch?', options: ['Nothing, unless configured', 'Its CSV files are loaded too'], answer: 1, why: 'The runtime discovers and loads CSV files from the data folder next to reuse models: plug-and-play.' },
    ],
    quizHref: G,
  });
}
