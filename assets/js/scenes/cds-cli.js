import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ICONS = {
  terminal: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>',
  editor: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M3 11h26M9 16h8M9 20h12M9 24h5"/></svg>',
  folder: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  cloud: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 25h15a6 6 0 0 0 .8-11.95A8 8 0 0 0 9.3 12 6.5 6.5 0 0 0 9 25z"/></svg>',
  bell: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 22V14a8 8 0 0 1 16 0v8l2 3H6z"/><path d="M13 28a3 3 0 0 0 6 0"/></svg>',
};

// a table wider than its card scrolls sideways inside the card
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    if (t.parentElement.classList.contains('fl-scroll')) return;
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

// keep lit cells in view inside sideways-scrolling tables
function keepLit(host) {
  host.querySelectorAll('.fl-scroll').forEach((wrap) => {
    if (wrap.scrollWidth <= wrap.clientWidth + 2) return;
    const lit = [...wrap.querySelectorAll('td.is-hi, tr.is-fresh td, tr.is-hi td, tr.is-struck td')];
    if (!lit.length) return;
    const b = wrap.getBoundingClientRect();
    const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
    const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
    if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
    else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
  });
}

// a second table inside the database card, drawn like the first one; with `info` its name opens a detail panel
function addTable(host, actorId, t, flow) {
  const dbEl = host.querySelector(`.fl-actor[data-actor="${actorId}"]`);
  const el = document.createElement('div');
  el.className = 'fl-table fl-table2';
  const infoId = `${actorId}:table2`;
  if (t.info && flow) flow.info[infoId] = { title: t.name, sub: 'table', ...t.info };
  const name = t.info ? `<button type="button" class="fl-tap fl-table-btn" data-info="${infoId}" aria-haspopup="dialog" aria-label="Table ${esc(t.name)}: what it holds"><code>${esc(t.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>` : `<code>${esc(t.name)}</code>`;
  el.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
    <table><thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  dbEl.appendChild(el);
  return {
    render(ts = {}) {
      const rows = ts.rows ?? [];
      const key = t.key ?? t.columns[0];
      const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
      const cells = ts.cells || {};
      el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
        const k = String(r[key]);
        const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>${t.columns.map((c) => `<td${(cells[k] || []).includes(c) ? ' class="is-hi"' : ''}>${esc(r[c])}</td>`).join('')}</tr>`;
      }).join('') : `<tr class="fl-empty"><td colspan="${t.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
      const n = rows.filter((r) => !struck.includes(String(r[key]))).length;
      el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
    },
  };
}

/**
 * One stage: scenario buttons, an actor flow, the shared player, a code panel,
 * the lab (edit the input and run it) and the quick check.
 * cfg: { flow, code, choices, initial, label, name, hold, oneway,
 *        files: [{ id, label, lang, code }], actors(k), steps(k), second?(k) -> table def, setCode?(code, k),
 *        simple?: { k: [one plain sentence per step] },
 *        lab?: { mountLab options, run(values) -> { steps, outcome, scene, summary? }, labCode?(code, result, values) },
 *        quiz?: [questions], quizHref }
 * Each step is a flow state plus { file, code: [needles], cap, simple?, tables2? }.
 */
function mountScene(stage, cfg) {
  const host = stage.querySelector(cfg.flow);
  const choices = stage.querySelector(cfg.choices);
  let k = cfg.initial, flow, S, player, second = null;
  const code = codePanel(stage.querySelector(cfg.code), cfg.files, { label: cfg.codeLabel || 'Code' });

  function build(scene, steps) {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const actors = cfg.actors(scene);
    flow = new Flow(host, { actors, label: cfg.label });
    host.classList.toggle('flow-oneway', !!cfg.oneway);
    host.classList.toggle('flow-noback', actors.some((a) => a.noBack));
    actors.forEach((a) => {
      if (a.icon && ICONS[a.icon]) host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`).innerHTML = ICONS[a.icon];
      if (a.plain) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-plainbox');
      if (a.noBack) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-noback');
    });
    const t2 = cfg.second?.(scene);
    second = t2 ? addTable(host, t2.actor, t2, flow) : null;
    wrapTables(host);
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      if (second) second.render(st.tables2);
      keepLit(host);
    };
    S = steps;
    flow.reserve(S);
  }

  // plain captions, one per step, from cfg.simple unless a step brings its own
  const withSimple = (scene, steps) => {
    const list = cfg.simple?.[scene] || [];
    steps.forEach((st, i) => { if (!st.simple && list[i]) st.simple = list[i]; });
    return steps;
  };

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap, simple: s.simple }));

  function setup(play) {
    cfg.setCode?.(code, k);
    build(k, withSimple(k, cfg.steps(k)));
    if (!player) player = new Player(stage, { steps: caps(), render, hold: cfg.hold ?? 2600, name: cfg.name });
    else player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    setup(true);
  });
  setup(false);

  // manual controls: edit the input, run it, and the flow plays the result
  if (cfg.lab) {
    const { labCode, ...opts } = cfg.lab;
    mountLab(stage, {
      ...opts,
      onRun(r, v) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        k = r.scene;
        cfg.setCode?.(code, k);
        labCode?.(code, r, v);
        build(r.scene, r.steps);
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { choices.querySelector(`[data-sc="${cfg.initial}"]`)?.click(); },
    });
  }
  if (cfg.quiz) mountQuiz(document.querySelector('article.doc'), cfg.quiz, { href: cfg.quizHref });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}

// Scene: the cds command line. The developer types a command in the terminal; cds from
// @sap/cds-dk does its work; the result lands as files in the project folder or as output in the
// terminal. Commands, file names and outputs from capire: tools/cds-cli, get-started and
// guides/databases/sqlite.

const SCHEMA = `using { Currency, managed, sap } from '@sap/cds/common';
namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title  : localized String;
  descr  : localized String;
  author : Association to Authors;
  genre  : Association to Genres;
  stock  : Integer;
  price  : Decimal;
  currency : Currency;
}

entity Authors : managed {
  key ID : Integer;
  name   : String;
  books  : Association to many Books on books.author = $self;
}

entity Genres : sap.common.CodeList {
  key ID : Integer;
  parent : Association to Genres;
}`;

const TINY = `service CatalogService {
  entity Books {
    key ID:Integer; title:String; author:String;
  }
}`;

const PKG = `{ "cds": { "requires": {
   "db": {
      "kind": "sqlite",
      "credentials": { "url": "db.sqlite" }
   }
}}}`;

const TREE = `bookshop/           # the project's root folder
├─ app/             # UI-related content
├─ srv/             # Service-related content
├─ db/              # Domain models and database-related content
└─ readme.md        # Project readme file`;

const C = {
  init: { term: 'cds init bookshop\ncd bookshop', side: ['project layout', 'text', TREE] },
  data: { term: 'cds add data', side: ['db/schema.cds', 'cds', SCHEMA] },
  compile: { term: 'cds compile db/schema.cds\ncds compile db/schema.cds --to json\ncds compile db/schema.cds --to yaml\ncds compile db/schema.cds --to sql', side: ['db/schema.cds', 'cds', SCHEMA] },
  watch: { term: 'cds watch\n\n# in a secondary terminal\ncds add tiny-sample', side: ['srv/cat-service.cds', 'cds', TINY] },
  tiny: { term: 'cds add tiny-sample', side: ['srv/cat-service.cds', 'cds', TINY] },
  deploy: { term: 'cds deploy', side: ['package.json', 'js', PKG] },
};

const CLI_HREF = 'https://cap.cloud.sap/docs/tools/cds-cli';
const FOLDER = { icon: 'folder', title: 'Project folder', sub: 'bookshop/' };
const TERMINAL = { icon: 'terminal', title: 'Terminal', sub: 'output' };
const END = { init: FOLDER, data: FOLDER, tiny: FOLDER, compile: TERMINAL, watch: TERMINAL, deploy: FOLDER };
const ST = {
  init: [{ id: 's1', title: 'init', code: 'jump-start a project', does: 'Creates the project folder and layout',
    info: { what: '<code>cds init</code> creates a new project folder with CAP\'s default layout. You can add facets right away with <code>--add</code>.', like: 'Unpacking a new ring binder that already has labelled tabs: app, srv, db.',
      capire: 'Use <code>cds init</code> to create new projects.', code: 'cds init --nodejs --add sample,hana', href: `${CLI_HREF}#cds-init` } }],
  data: [{ id: 's1', title: 'load model', code: 'all entities', does: 'Finds every entity in the model',
    info: { what: 'First it reads your CDS model to find every entity, including generated ones like <code>Books.texts</code> for localized elements.', like: 'Reading the table of contents before writing one page per chapter.', href: `${CLI_HREF}#data` } },
  { id: 's2', title: 'add data', code: 'CSV headers', does: 'Writes one data file per entity',
    info: { what: 'Then it writes one data file per entity: by default a CSV file with just the header line; <code>--records</code> adds sample rows, <code>--content-type json</code> writes JSON.', like: 'Printing empty forms with the column titles already filled in.',
      capire: 'Adds files to the project that carry initial data, in either JSON and CSV format.', href: `${CLI_HREF}#data` } }],
  tiny: [{ id: 's1', title: 'add', code: 'tiny-sample', does: 'Adds a minimal service definition',
    info: { what: '<code>cds add tiny-sample</code> adds a simple service definition to the project.', like: 'Dropping one ready-made recipe card into an empty recipe box.',
      capire: 'Creates a minimal CAP application without UI.', href: `${CLI_HREF}#tiny-sample` } }],
  compile: [{ id: 's1', title: 'parse', code: 'CDL to CSN', does: 'Parses the CDL source into CSN',
    info: { what: 'The compiler parses your <code>.cds</code> text (CDL) into CSN, a plain object form of the model that tools can read.', like: 'Turning a handwritten recipe into a neat ingredient list a machine can read.',
      capire: 'Compiles the specified models to CSN or other formats.', href: `${CLI_HREF}#cds-compile` } },
  { id: 's2', title: '--to', code: 'CSN to a format', does: 'Translates CSN to the target format',
    info: { what: 'With <code>--to</code>, the CSN is translated into another format, for example SQL DDL with <code>--to sql</code>, or serialized as JSON or YAML.', like: 'Translating the ingredient list into a shopping list for a specific shop.', href: `${CLI_HREF}#cds-compile` } }],
  watch: [{ id: 's1', title: 'watch', code: 'changed files', does: 'Restarts the server when files change',
    info: { what: '<code>cds watch</code> keeps an eye on your project folders. Whenever a file changes, it restarts the server.', like: 'A guard who rings a bell and reopens the shop each time you rearrange a shelf.',
      capire: 'Use <code>cds watch</code> to watch for changed files, restarting your Node.js server.', href: `${CLI_HREF}#cds-watch` } },
  { id: 's2', title: 'serve', code: 'all --with-mocks', does: 'Serves all services, in-memory database',
    info: { what: 'It serves all services of your model, with an in-memory database set up automatically.', like: 'Opening every counter of the shop, with a practice storeroom that empties each night.', href: `${CLI_HREF}#cds-watch` } }],
  deploy: [{ id: 's1', title: 'compile', code: 'models to DDL', does: 'Compiles the models to DDL',
    info: { what: 'Your models are compiled to DDL, the SQL that creates the tables.', like: 'Drawing the shelf plan before building the shelves.', href: 'https://cap.cloud.sap/docs/guides/databases/sqlite#using-persistent-databases' } },
  { id: 's2', title: 'deploy', code: 'to databases', does: 'Creates and fills the database',
    info: { what: 'The DDL and your initial data go into the database configured as <code>db</code>, here a SQLite file.', like: 'Building the shelves and stocking them.',
      capire: 'In this case, the database is deployed and initialized by <code>cds deploy</code> and not by the CAP runtimes.', href: 'https://cap.cloud.sap/docs/guides/databases/sqlite#using-persistent-databases' } }],
};

// a scene key is a scenario, or 'init:<name>' from the lab
function actors(k) {
  const [base, name] = k.split(':');
  const e = END[base];
  const folder = e === FOLDER;
  const root = `${name || 'bookshop'}/`;
  const tname = base === 'data' ? 'bookshop/db/data/' : base === 'tiny' ? 'bookshop/srv/' : root;
  return [
    { id: 'user', kind: 'app', icon: 'terminal', title: 'Developer', sub: 'terminal', outCaption: 'Types a command', inCaption: '', grow: 1, min: 190,
      info: { what: 'You, at a terminal, typing <code>cds</code> commands. The <code>cds</code> command comes with <code>@sap/cds-dk</code>, the CAP development kit.', like: 'Giving short spoken orders to a very fast assistant.', href: CLI_HREF } },
    { id: 'cli', kind: 'service', title: 'cds', sub: '@sap/cds-dk', grow: 1.9, stations: ST[base],
      info: { what: 'The CAP command line. Each subcommand (<code>init</code>, <code>add</code>, <code>compile</code>, <code>watch</code>, <code>deploy</code> …) does one job in your project.', like: 'A pocket knife: one handle, many tools.', href: CLI_HREF } },
    { id: 'out', kind: 'db', icon: e.icon, plain: true, title: folder ? 'Project folder' : e.title, sub: folder ? root : e.sub, inCaption: folder ? 'Files in' : 'Lines in', outCaption: '', grow: 2.1, min: 280,
      info: folder ? { what: 'Your project on disk. This command writes files here.', like: 'Your desk drawer, where the new papers land.' } : { what: 'The terminal\'s output. This command prints its result instead of writing files.', like: 'The assistant answering out loud.' },
      table: folder ? { name: tname, key: 'path', columns: ['path', 'holds'], rows: [], info: { what: 'The files and folders that are there after the command, the new ones lit up.', like: 'A list of what is in the drawer now.' } }
        : { name: base === 'watch' ? 'cds watch' : 'stdout', key: 'n', columns: ['output'], rows: [], info: { what: 'The lines the command printed, in order.', like: 'A transcript of what the assistant said.' } } },
  ];
}

const cmd = (line, meta = 'command') => ({ title: line, meta, pill: line.split(' ').slice(0, 2).join(' '), lines: [] });

function steps(k) {
  const S = [];
  if (k === 'init') {
    const rows = [
      { path: 'app/', holds: 'UI-related content' }, { path: 'srv/', holds: 'Service-related content' },
      { path: 'db/', holds: 'Domain models and database-related content' }, { path: 'readme.md', holds: 'Project readme file' },
    ];
    S.push({ at: 'user', token: { ...cmd('cds init bookshop'), lines: ['$ cds init bookshop'] }, tables: { out: { rows: [], empty: 'No project yet' } }, file: 'term', code: ['cds init bookshop'],
      cap: 'Use <code>cds init</code> to create new projects. The simplest form creates a minimal project.' });
    S.push({ at: 's1', token: { title: 'init', meta: 'bookshop', pill: 'init', lines: ['new project in', 'folder ./bookshop'] }, tables: { out: { rows: [], empty: 'No project yet' } }, file: 'side', code: ['bookshop/'],
      cap: '<code>cds init</code> initializes a new project in folder <code>./&lt;project&gt;</code>, with the current working directory as default.' });
    S.push({ at: 'out', token: { title: 'files', meta: '4 entries', pill: 'files', lines: ['app/', 'srv/', 'db/', 'readme.md'] }, tables: { out: { rows, fresh: rows.map((r) => r.path) } }, file: 'side', code: ['├─ app/', '├─ srv/', '├─ db/', '└─ readme.md'],
      cap: 'The project root folder gets a default layout. Convention over configuration: CAP uses defaults for many things you would configure in other frameworks.' });
    S.push({ at: 'out', token: { title: 'grow as you go', meta: 'facets', pill: 'add', lines: ['cds init --add sample,hana', 'adds facets right away'] }, tables: { out: { rows } }, file: 'term', code: ['cds init bookshop'],
      cap: 'You can add most of the project facets right when creating the project, for example <code>cds init --nodejs --add sample,hana</code>, or later with <code>cds add</code>.' });
    return S;
  }
  if (k === 'data') {
    const files = ['Authors', 'Books', 'Books.texts', 'Genres'].map((e) => ({ path: `sap.capire.bookshop-${e}.csv`, holds: 'a single header line' }));
    S.push({ at: 'user', token: { ...cmd('cds add data'), lines: ['$ cds add data'] }, tables: { out: { rows: [], empty: 'No data files yet' } }, file: 'term', code: ['cds add data'],
      cap: '<code>cds add data</code> adds files to the project that carry initial data, in CSV or JSON format.' });
    S.push({ at: 's1', token: { title: 'entities', meta: 'from the model', pill: 'model', lines: ['sap.capire.bookshop.Authors', 'sap.capire.bookshop.Books', 'sap.capire.bookshop.Books.texts', 'sap.capire.bookshop.Genres'] }, tables: { out: { rows: [], empty: 'No data files yet' } }, file: 'side', code: ['namespace sap.capire.bookshop', 'entity Books', 'entity Authors', 'entity Genres'],
      cap: 'It works for all entities of your model. <code>Books.texts</code> is there because <code>title</code> and <code>descr</code> are <code>localized</code>.' });
    S.push({ at: 's2', token: { title: 'CSV', meta: 'header only', pill: 'CSV', lines: ['ID,title,descr,author_ID,…'] }, tables: { out: { rows: [], empty: 'No data files yet' } }, file: 'side', code: ['key ID : Integer', 'title  : localized String'],
      cap: 'The simplest form writes CSV files with a single header line. Use <code>--records 2</code> for actual records, <code>--filter books</code> for some entities, and <code>--content-type json</code> for JSON.' });
    S.push({ at: 'out', token: { title: 'files', meta: 'db/data/', pill: 'files', lines: files.map((f) => f.path) }, tables: { out: { rows: files, fresh: files.map((f) => f.path) } }, file: 'term', code: ['cds add data'],
      cap: 'The files land in <code>db/data/</code>. Their names match the entities\' namespace and name, separated by <code>-</code>.' });
    return S;
  }
  if (k === 'compile') {
    const out = ['CREATE TABLE sap_capire_bookshop_Books (', '  ID INTEGER NOT NULL PRIMARY KEY,', '  title NVARCHAR(255),', '  descr NVARCHAR(2000),', '  stock INTEGER,', '  …'].map((output, n) => ({ n, output }));
    S.push({ at: 'user', token: { ...cmd('cds compile db/schema.cds --to sql'), pill: 'cds compile', lines: ['$ cds compile db/schema.cds', '    --to sql'] }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'term', code: ['--to sql'],
      cap: '<code>cds compile</code> compiles the specified models to CSN or other formats. Here, to SQL.' });
    S.push({ at: 's1', token: { title: 'CSN', meta: 'parsed model', pill: 'CSN', lines: ['{ definitions: {', "  'sap.capire.bookshop.Books':", "    { kind: 'entity', … }", '} }'] }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'side', code: ['entity Books : managed'],
      cap: 'CDL is the human-friendly textual notation; CSN, the Core Schema Notation, is the machine-readable object notation. Without <code>--to</code>, the parsed CSN is dumped to stdout; <code>--to json</code> and <code>--to yaml</code> serialize it.' });
    S.push({ at: 's2', token: { title: 'SQL DDL', meta: '--to sql', pill: 'DDL', lines: ['CREATE TABLE', '  sap_capire_bookshop_Books'] }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'side', code: ['key ID : Integer', 'stock  : Integer'],
      cap: 'CSN can be translated to other languages, such as SQL DDL or OData EDMX.' });
    S.push({ at: 'out', token: { title: 'stdout', meta: 'SQL', pill: 'output', lines: ['CREATE TABLE …'] }, tables: { out: { rows: out, fresh: out.map((r) => r.n) } }, file: 'side', code: ['key ID : Integer', 'title  : localized String', 'descr  : localized String', 'stock  : Integer'],
      cap: '<code>key ID : Integer</code> becomes a primary key column, and the table name joins namespace and entity name with underscores. Nothing is written to files.' });
    return S;
  }
  if (k === 'watch') {
    const wait = [{ n: 0, output: 'No models found in db/,srv/,app/,app/*.' }, { n: 1, output: 'Waiting for some to arrive...' }];
    const served = [
      { n: 2, output: '[cds] - loaded model from 1 file(s):' }, { n: 3, output: '  srv/cat-service.cds' },
      { n: 4, output: "[cds] - connect to db > sqlite { url: ':memory:' }" }, { n: 5, output: "[cds] - serving CatalogService { at: ['/odata/v4/catalog'] }" },
      { n: 6, output: "[cds] - server listening on { url: 'http://localhost:4004' }" },
    ];
    S.push({ at: 'user', token: { ...cmd('cds watch'), lines: ['$ cds watch'] }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'term', code: ['cds watch'],
      cap: 'Use <code>cds watch</code> to watch for changed files, restarting your Node.js server. It is a convenient shortcut for <code>cds serve all --with-mocks --in-memory?</code>.' });
    S.push({ at: 's1', token: { title: 'watch', meta: 'db/, srv/, app/', pill: 'watch', lines: ['no models yet'] }, notes: { s1: 'Waiting' }, tables: { out: { rows: wait, fresh: [0, 1] } }, file: 'term', code: ['cds watch'],
      cap: 'The new project has no models yet, so <code>cds watch</code> says so and waits for content to come.' });
    S.push({ at: 'user', route: 'direct', token: { ...cmd('cds add tiny-sample', 'secondary terminal'), lines: ['$ cds add tiny-sample'] }, notes: { s1: 'Waiting' }, tables: { out: { rows: wait } }, file: 'term', code: ['cds add tiny-sample'],
      cap: 'In a secondary terminal, <code>cds add tiny-sample</code> adds a simple service definition: a minimal CAP application without UI.' });
    S.push({ at: 's1', token: { title: 'changed', meta: 'srv/cat-service.cds', pill: 'changed', lines: ['srv/cat-service.cds'] }, notes: { s1: 'File arrived' }, tables: { out: { rows: wait } }, file: 'side', code: ['service CatalogService'],
      cap: '<code>cds watch</code> notices the new file and compiles and runs the server.' });
    S.push({ at: 's2', token: { title: 'serve', meta: 'all', pill: 'serve', lines: ['CatalogService', 'in-memory SQLite', 'port 4004'] }, notes: { s1: 'Watching' }, tables: { out: { rows: wait } }, file: 'side', code: ['entity Books'],
      cap: 'It serves all services, with an automatically bootstrapped in-memory database.' });
    S.push({ at: 'out', token: { title: 'output', meta: 'server up', pill: 'output', lines: ['serving CatalogService', 'http://localhost:4004'] }, notes: { s1: 'Watching' }, tables: { out: { rows: [...wait, ...served], fresh: served.map((r) => r.n) } }, file: 'side', code: ['service CatalogService'],
      cap: 'Your first CAP service is up and running: a full-fledged OData service at <code>/odata/v4/catalog</code>. <code>cds watch</code> keeps watching for further changes.' });
    return S;
  }
  // deploy
  const row = [{ path: 'db.sqlite', holds: 'deployed and initialized database' }];
  S.push({ at: 'user', token: { ...cmd('cds deploy'), lines: ['$ cds deploy'] }, tables: { out: { rows: [], empty: 'No database file yet' } }, file: 'side', code: ['"url": "db.sqlite"'],
    cap: 'For a persistent SQLite database, specify a database file name in your <code>db</code> configuration, then run <code>cds deploy</code>.' });
  S.push({ at: 's1', token: { title: 'DDL', meta: 'from your models', pill: 'DDL', lines: ['CREATE TABLE …', 'for all entities'] }, tables: { out: { rows: [], empty: 'No database file yet' } }, file: 'term', code: ['cds deploy'],
    cap: 'CAP handles all compilation to DDL automatically when you run <code>cds watch</code> or <code>cds deploy</code>.' });
  S.push({ at: 's2', token: { title: 'deploy', meta: 'sqlite', pill: 'deploy', lines: [['kind', "'sqlite'"], ['url', "'db.sqlite'"]] }, tables: { out: { rows: [], empty: 'No database file yet' } }, file: 'side', code: ['"kind": "sqlite"', '"url": "db.sqlite"'],
    cap: 'In this case, the database is deployed and initialized by <code>cds deploy</code>, not by the CAP runtimes.' });
  S.push({ at: 'out', token: { title: 'db.sqlite', meta: 'file', pill: 'db.sqlite', lines: ['deployed', 'initialized'] }, tables: { out: { rows: row, fresh: ['db.sqlite'] } }, file: 'term', code: ['cds deploy'],
    cap: 'The database file is ready. Remember to redeploy whenever you change your models or your data: just run <code>cds deploy</code> again.' });
  return S;
}

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  init: [
    'You ask cds to start a new project called bookshop.',
    'cds makes a new folder called bookshop.',
    'Inside, it puts the standard folders: app for screens, srv for services, db for data models, and a readme.',
    'You can ask for extra parts right away, like a sample app or SAP HANA settings, or add them later.',
  ],
  data: [
    'You ask cds to add files for starting data.',
    'cds reads your data model to find every kind of thing in it: authors, books, book texts and genres.',
    'For each one it writes a CSV file with just the column names. You can ask for sample rows or JSON instead.',
    'The files go into db/data, named after each entity.',
  ],
  compile: [
    'You ask cds to turn your model into SQL.',
    'First it reads your model text and turns it into CSN, a form computers read easily.',
    'Then it translates that into SQL, the language databases understand.',
    'The SQL that would create the Books table is printed. No files are written.',
  ],
  watch: [
    'You start cds watch, which runs your app and restarts it whenever a file changes.',
    'The project has no models yet, so it says so and waits.',
    'In a second terminal you add a tiny sample service.',
    'cds watch notices the new file.',
    'It starts the server with every service and a database that lives in memory.',
    'Your first service is running on your computer, and cds watch keeps watching.',
  ],
  deploy: [
    'Your settings name a database file, db.sqlite. You run cds deploy.',
    'cds turns your models into the SQL that creates the tables.',
    'It creates the tables in the database file and fills in your starting data.',
    'The database file is ready. Run cds deploy again whenever your models or data change.',
  ],
};

/* ----- the lab: type a cds command ----- */
const NODE_FACETS = ['tiny-sample', 'sample', 'mta', 'cf-manifest', 'helm', 'containerize', 'kyma', 'multitenancy', 'toggles', 'extensibility', 'xsuaa', 'ias', 'ams', 'hana', 'postgres', 'sqlite', 'local-messaging', 'file-based-messaging', 'enterprise-messaging', 'enterprise-messaging-shared', 'redis-messaging', 'kafka', 'approuter', 'connectivity', 'destination', 'html5-repo', 'portal', 'application-logging', 'audit-logging', 'notifications', 'attachments', 'data', 'http', 'lint', 'pipeline', 'esm', 'typer', 'typescript', 'completion', 'handler'];
const ENTITIES = ['Authors', 'Books', 'Books.texts', 'Genres'];
const NS = 'sap.capire.bookshop';

function tokenize(s) {
  const out = []; const re = /"([^"]*)"|'([^']*)'|(\S+)/g; let m;
  while ((m = re.exec(s))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}
function opts(args, allowed) {
  const pos = [], o = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('-')) { pos.push(a); continue; }
    const spec = allowed[a];
    if (!spec) throw new LabError(`${a} isn't modelled for this command. Allowed here: ${Object.keys(allowed).join(', ') || 'no options'}.`);
    if (spec === 'flag') o[a] = true;
    else { if (i + 1 >= args.length || args[i + 1].startsWith('-')) throw new LabError(`${a} needs a value.`); o[a] = args[++i]; }
  }
  return { pos, o };
}

function simulateCli(v) {
  const words = tokenize(String(v.cmd).trim());
  if (words[0] !== 'cds') throw new LabError('Start the command with cds, for example: cds add data --records 2');
  const [sub, ...rest] = words.slice(1);
  const S = [];
  const proj = v.project;
  const noModels = (what) => { throw new LabError(`${what} needs a model. Pick "db/schema.cds (bookshop)" under "Project contains".`); };
  if (sub === 'init') {
    const { pos, o } = opts(rest, { '--add': 'value', '--nodejs': 'flag', '--java': 'flag' });
    if (o['--java']) throw new LabError('This site covers Node.js only. Use --nodejs, or leave it out.');
    if (pos.length > 1) throw new LabError('cds init takes one project name, like cds init bookshop.');
    const name = pos[0];
    if (name && !/^[\w.-]+$/.test(name)) throw new LabError('Use a simple folder name, like bookshop.');
    const facets = o['--add'] ? o['--add'].split(',').map((x) => x.trim()).filter(Boolean) : [];
    const bad = facets.filter((f) => !NODE_FACETS.includes(f));
    if (bad.length) throw new LabError(`${bad.join(', ')} isn't one of the Node.js facets capire lists for cds add, like sample, hana or xsuaa.`);
    const root = name || '.';
    const rows = [
      { path: 'app/', holds: 'UI-related content' }, { path: 'srv/', holds: 'Service-related content' },
      { path: 'db/', holds: 'Domain models and database-related content' }, { path: 'readme.md', holds: 'Project readme file' },
      ...facets.map((f) => ({ path: `+ ${f}`, holds: 'facet added with --add (its files aren\'t shown)' })),
    ];
    S.push({ at: 'user', token: { ...cmd(String(v.cmd).trim()), pill: 'cds init', lines: [`$ ${String(v.cmd).trim()}`] }, tables: { out: { rows: [], empty: 'No project yet' } }, file: 'term', code: ['cds init'],
      cap: 'Use <code>cds init</code> to create new projects.', simple: 'You ask cds to start a new project.' });
    S.push({ at: 's1', token: { title: 'init', meta: name || 'current folder', pill: 'init', lines: name ? ['new project in', `folder ./${name}`] : ['new project in', 'the current folder'] }, tables: { out: { rows: [], empty: 'No project yet' } }, file: 'side', code: [],
      cap: name ? `It initializes a new project in folder <code>./${name}</code>.` : 'Without a name, the project is initialized in the current working directory.', simple: name ? `cds makes a new folder called ${name}.` : 'Without a name, cds uses the folder you are in.' });
    S.push({ at: 'out', token: { title: 'files', meta: `${rows.length} entries`, pill: 'files', lines: rows.map((r) => r.path) }, tables: { out: { rows, fresh: rows.map((r) => r.path) } }, file: 'side', code: ['├─ app/', '├─ srv/', '├─ db/', '└─ readme.md'],
      cap: `The project gets the default layout${facets.length ? `, plus the facets ${facets.map((f) => `<code>${f}</code>`).join(', ')}, added right when creating the project` : ''}.`,
      simple: `Inside are the standard folders${facets.length ? `, and the extra parts you asked for: ${facets.join(', ')}` : ''}.` });
    return { steps: S, outcome: `Done: project created in ${name ? `./${name}` : 'the current folder'}`, scene: `init:${name || 'bookshop'}` };
  }
  if (sub === 'add' && rest[0] === 'tiny-sample') {
    opts(rest.slice(1), {});
    const rows = [{ path: 'cat-service.cds', holds: 'service CatalogService' }];
    S.push({ at: 'user', token: { ...cmd('cds add tiny-sample'), lines: ['$ cds add tiny-sample'] }, tables: { out: { rows: [], empty: 'No service yet' } }, file: 'term', code: ['cds add tiny-sample'],
      cap: '<code>cds add</code> adds a facet to the project, here <code>tiny-sample</code>.', simple: 'You ask cds to add a tiny sample service.' });
    S.push({ at: 's1', token: { title: 'tiny-sample', meta: 'facet', pill: 'add', lines: ['a minimal CAP application', 'without UI'] }, tables: { out: { rows: [], empty: 'No service yet' } }, file: 'side', code: ['service CatalogService'],
      cap: '<code>tiny-sample</code> creates a minimal CAP application without UI.', simple: 'It is the smallest possible app: one service, no screens.' });
    S.push({ at: 'out', token: { title: 'file', meta: 'srv/', pill: 'file', lines: ['srv/cat-service.cds'] }, tables: { out: { rows, fresh: ['cat-service.cds'] } }, file: 'side', code: ['entity Books'],
      cap: 'The service definition lands in <code>srv/</code>.', simple: 'The service file lands in the srv folder.' });
    return { steps: S, outcome: 'Done: srv/cat-service.cds added', scene: 'tiny' };
  }
  if (sub === 'add' && rest[0] === 'data') {
    const { pos, o } = opts(rest.slice(1), { '--records': 'value', '--content-type': 'value', '--filter': 'value' });
    if (pos.length) throw new LabError(`Unexpected "${pos[0]}". Use options like --records 2.`);
    if (proj !== 'bookshop') noModels('cds add data');
    let n = 0;
    if (o['--records'] !== undefined) { n = Number(o['--records']); if (!Number.isInteger(n) || n < 1 || n > 1000) throw new LabError('--records takes a whole number of records, like 2.'); }
    const ct = (o['--content-type'] ?? 'csv').toLowerCase();
    if (!['csv', 'json'].includes(ct)) throw new LabError('--content-type is csv (the default) or json.');
    if (ct === 'json' && !n) throw new LabError('capire shows JSON data files with records in them. Add --records 2 to see JSON; what an empty JSON file holds isn\'t stated.');
    let list = ENTITIES;
    if (o['--filter'] !== undefined) {
      let re; try { re = new RegExp(o['--filter'], 'i'); } catch { throw new LabError('--filter takes a word or a regular expression, like books$.'); }
      const short = ENTITIES.filter((e) => re.test(e));
      const full = ENTITIES.filter((e) => re.test(`${NS}.${e}`));
      if (short.join() !== full.join()) throw new LabError(`capire says --filter matches entity names, but not whether that's the full name (${NS}.Authors) or the short one. "${o['--filter']}" gives a different result for each (bookshop contains "books"), so try books$ or authors.`);
      if (!short.length) throw new LabError(`No entity name matches "${o['--filter']}". What cds prints then isn't modelled.`);
      list = short;
    }
    const files = list.map((e) => ({ path: `${NS}-${e}.${ct}`, holds: n ? (ct === 'json' ? `${n} records` : `header line + ${n} records`) : (ct === 'json' ? 'no records' : 'a single header line') }));
    const line = String(v.cmd).trim();
    S.push({ at: 'user', token: { ...cmd(line), pill: 'cds add data', lines: [`$ ${line}`] }, tables: { out: { rows: [], empty: 'No data files yet' } }, file: 'term', code: ['cds add data'],
      cap: '<code>cds add data</code> adds files that carry initial data, in CSV or JSON format.', simple: 'You ask cds to add files for starting data.' });
    S.push({ at: 's1', token: { title: 'entities', meta: o['--filter'] ? `--filter ${o['--filter']}` : 'all', pill: 'model', lines: list.map((e) => `${NS}.${e}`) }, tables: { out: { rows: [], empty: 'No data files yet' } }, file: 'side', code: ['entity Books', 'entity Authors', 'entity Genres'],
      cap: o['--filter'] ? `<code>--filter</code> keeps the entity names that match <code>${o['--filter']}</code>, case insensitive.` : 'It works for all entities of your model, including <code>Books.texts</code> for the localized elements.',
      simple: o['--filter'] ? `Only the entities whose names match ${o['--filter']} are kept: ${list.join(', ')}.` : 'cds finds every entity in your model.' });
    S.push({ at: 's2', token: { title: ct.toUpperCase(), meta: n ? `${n} records` : 'header only', pill: ct.toUpperCase(), lines: ct === 'json' ? (n ? ['[ { "ID": …, … } ]'] : ['[ ]']) : [n ? `header + ${n} rows` : 'ID,title,…'] }, tables: { out: { rows: [], empty: 'No data files yet' } }, file: 'side', code: [],
      cap: `${ct === 'json' ? '<code>--content-type json</code> writes JSON instead of CSV.' : 'The default format is CSV.'} ${n ? `<code>--records ${n}</code> creates actual data, ${n} record${n === 1 ? '' : 's'} per entity, with a random unique number added to each string property.` : 'Without <code>--records</code>, CSV files get a single header line.'}`,
      simple: `${ct === 'json' ? 'It writes JSON files.' : 'It writes CSV files.'} ${n ? `Each gets ${n} made-up sample row${n === 1 ? '' : 's'}.` : 'They only have the column names.'}` });
    S.push({ at: 'out', token: { title: 'files', meta: 'db/data/', pill: 'files', lines: files.map((f) => f.path) }, tables: { out: { rows: files, fresh: files.map((f) => f.path) } }, file: 'term', code: ['cds add data'],
      cap: 'The files land in <code>db/data/</code>, named after the entities\' namespace and name, separated by <code>-</code>.', simple: 'The files go into db/data, named after each entity.' });
    return { steps: S, outcome: `Done: ${files.length} ${ct.toUpperCase()} file${files.length === 1 ? '' : 's'}`, scene: 'data' };
  }
  if (sub === 'add') throw new LabError('This lab models cds add data and cds add tiny-sample. Other facets add files that aren\'t drawn here.');
  if (sub === 'compile') {
    const { pos, o } = opts(rest, { '--to': 'value' });
    if (pos.length !== 1) throw new LabError('Name one model file, like cds compile db/schema.cds --to sql.');
    const file = pos[0];
    const to = o['--to'];
    if (to !== undefined && !['json', 'yaml', 'sql'].includes(to)) throw new LabError('This lab models --to json, --to yaml and --to sql, or no --to (CSN).');
    let defs, lines;
    if (file === 'db/schema.cds') {
      if (proj !== 'bookshop') noModels('Compiling db/schema.cds');
      defs = [`'${NS}.Books': { kind: 'entity', … }`, `'${NS}.Authors': { kind: 'entity', … }`, `'${NS}.Genres': { kind: 'entity', … }`];
      lines = ['CREATE TABLE sap_capire_bookshop_Books (', '  ID INTEGER NOT NULL PRIMARY KEY,', '  title NVARCHAR(255),', '  descr NVARCHAR(2000),', '  stock INTEGER,', '  …'];
    } else if (file === 'srv/cat-service.cds') {
      if (proj !== 'tiny') throw new LabError('srv/cat-service.cds comes from cds add tiny-sample. Pick that under "Project contains".');
      if (to === 'sql') throw new LabError('capire shows SQL output only for the bookshop schema. Try db/schema.cds --to sql, or --to json here.');
      defs = ["CatalogService: { kind: 'service' }", "'CatalogService.Books': { kind: 'entity', … }"];
    } else throw new LabError('This project has db/schema.cds (bookshop) or srv/cat-service.cds (tiny-sample).');
    const csnLines = to === 'yaml' ? ['definitions:', ...defs.map((d) => `  ${d.split(':')[0].replace(/'/g, '')}:`), '    kind: …'] : ['{ definitions: {', ...defs.map((d) => `  ${d},`), '} }'];
    const outLines = to === 'sql' ? lines : csnLines;
    const rows = outLines.map((output, n) => ({ n, output }));
    const line = String(v.cmd).trim();
    S.push({ at: 'user', token: { ...cmd(line), pill: 'cds compile', lines: [`$ ${line}`] }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'term', code: [],
      cap: '<code>cds compile</code> compiles the specified models to CSN or other formats.', simple: `You ask cds to translate ${file}.` });
    S.push({ at: 's1', token: { title: 'CSN', meta: 'parsed model', pill: 'CSN', lines: csnLines.slice(0, 4) }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'side', code: [],
      cap: 'The CDL source is parsed into CSN, the Core Schema Notation.', simple: 'First it reads the model and turns it into CSN, a form computers read easily.' });
    S.push({ at: 's2', token: { title: to ? `--to ${to}` : 'no --to', meta: to === 'sql' ? 'SQL DDL' : 'CSN', pill: to || 'CSN', lines: [to === 'sql' ? 'CREATE TABLE …' : to ? `CSN as ${to.toUpperCase()}` : 'CSN as it is'] }, notes: to ? {} : { s2: 'Not needed' }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'side', code: [],
      cap: to === 'sql' ? 'CSN is translated to SQL DDL.' : to ? `<code>--to ${to}</code> serializes the CSN as ${to.toUpperCase()}.` : 'Without <code>--to</code>, the parsed CSN is dumped as it is.',
      simple: to === 'sql' ? 'Then it translates that into SQL, the language databases understand.' : to ? `Then it writes the CSN out as ${to.toUpperCase()}.` : 'Without a target format, it just shows the CSN.' });
    S.push({ at: 'out', token: { title: 'stdout', meta: to === 'sql' ? 'SQL' : 'CSN', pill: 'output', lines: outLines.slice(0, 2) }, tables: { out: { rows, fresh: rows.map((r) => r.n) } }, file: 'side', code: [],
      cap: 'The result is printed to the terminal. Nothing is written to files.', simple: 'The result is printed. No files are written.' });
    return { steps: S, outcome: `Done: ${to === 'sql' ? 'SQL' : to ? to.toUpperCase() : 'CSN'} printed`, scene: 'compile' };
  }
  if (sub === 'watch') {
    opts(rest, {});
    if (proj === 'bookshop') throw new LabError('capire shows cds watch output for an empty project and for the tiny-sample. Pick one of those under "Project contains".');
    const wait = [{ n: 0, output: 'No models found in db/,srv/,app/,app/*.' }, { n: 1, output: 'Waiting for some to arrive...' }];
    const served = [
      { n: 2, output: '[cds] - loaded model from 1 file(s):' }, { n: 3, output: '  srv/cat-service.cds' },
      { n: 4, output: "[cds] - connect to db > sqlite { url: ':memory:' }" }, { n: 5, output: "[cds] - serving CatalogService { at: ['/odata/v4/catalog'] }" },
      { n: 6, output: "[cds] - server listening on { url: 'http://localhost:4004' }" },
    ];
    S.push({ at: 'user', token: { ...cmd('cds watch'), lines: ['$ cds watch'] }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'term', code: ['cds watch'],
      cap: 'Use <code>cds watch</code> to watch for changed files, restarting your Node.js server.', simple: 'You start cds watch.' });
    if (proj === 'empty') {
      S.push({ at: 's1', token: { title: 'watch', meta: 'db/, srv/, app/', pill: 'watch', lines: ['no models yet'] }, notes: { s1: 'Waiting' }, tables: { out: { rows: wait, fresh: [0, 1] } }, file: 'term', code: ['cds watch'],
        cap: 'There are no models yet, so <code>cds watch</code> says so and waits for some to arrive.', simple: 'There is nothing to run yet, so it waits.' });
      return { steps: S, outcome: 'Done: watching, no models yet', scene: 'watch' };
    }
    S.push({ at: 's1', token: { title: 'models', meta: 'srv/cat-service.cds', pill: 'load', lines: ['srv/cat-service.cds'] }, notes: { s1: 'Watching' }, tables: { out: { rows: [] , empty: 'No output yet' } }, file: 'side', code: ['service CatalogService'],
      cap: '<code>cds watch</code> finds the model and compiles it.', simple: 'It finds the service file.' });
    S.push({ at: 's2', token: { title: 'serve', meta: 'all', pill: 'serve', lines: ['CatalogService', 'in-memory SQLite', 'port 4004'] }, notes: { s1: 'Watching' }, tables: { out: { rows: [], empty: 'No output yet' } }, file: 'side', code: ['entity Books'],
      cap: 'It serves all services, with an automatically bootstrapped in-memory database.', simple: 'It starts the server with a database in memory.' });
    S.push({ at: 'out', token: { title: 'output', meta: 'server up', pill: 'output', lines: ['serving CatalogService', 'http://localhost:4004'] }, notes: { s1: 'Watching' }, tables: { out: { rows: served, fresh: served.map((r) => r.n) } }, file: 'side', code: ['service CatalogService'],
      cap: '<code>CatalogService</code> is served at <code>/odata/v4/catalog</code>, and <code>cds watch</code> keeps watching for changes.', simple: 'The service is running, and cds watch keeps watching.' });
    return { steps: S, outcome: 'Done: serving CatalogService', scene: 'watch' };
  }
  if (sub === 'deploy') {
    opts(rest, {});
    if (proj !== 'bookshop') noModels('cds deploy');
    if (!v.dbFile) throw new LabError('Without a database file name, SQLite runs in memory. capire describes cds deploy for the persistent case: switch on the db.sqlite configuration.');
    const row = [{ path: 'db.sqlite', holds: 'deployed and initialized database' }];
    S.push({ at: 'user', token: { ...cmd('cds deploy'), lines: ['$ cds deploy'] }, tables: { out: { rows: [], empty: 'No database file yet' } }, file: 'side', code: ['"url": "db.sqlite"'],
      cap: 'Your <code>db</code> configuration names a database file, so <code>cds deploy</code> targets a persistent SQLite database.', simple: 'Your settings name a database file. You run cds deploy.' });
    S.push({ at: 's1', token: { title: 'DDL', meta: 'from your models', pill: 'DDL', lines: ['CREATE TABLE …'] }, tables: { out: { rows: [], empty: 'No database file yet' } }, file: 'term', code: ['cds deploy'],
      cap: 'CAP handles the compilation to DDL automatically.', simple: 'cds turns your models into the SQL that creates tables.' });
    S.push({ at: 's2', token: { title: 'deploy', meta: 'sqlite', pill: 'deploy', lines: [['kind', "'sqlite'"], ['url', "'db.sqlite'"]] }, tables: { out: { rows: [], empty: 'No database file yet' } }, file: 'side', code: ['"kind": "sqlite"'],
      cap: 'The database is deployed and initialized by <code>cds deploy</code>, not by the CAP runtimes.', simple: 'It creates the tables in the file and fills in your starting data.' });
    S.push({ at: 'out', token: { title: 'db.sqlite', meta: 'file', pill: 'db.sqlite', lines: ['deployed', 'initialized'] }, tables: { out: { rows: row, fresh: ['db.sqlite'] } }, file: 'term', code: ['cds deploy'],
      cap: 'The database file is ready. Redeploy whenever you change your models or your data.', simple: 'The database file is ready.' });
    return { steps: S, outcome: 'Done: db.sqlite deployed', scene: 'deploy' };
  }
  throw new LabError('This lab models cds init, cds add data, cds add tiny-sample, cds compile, cds watch and cds deploy.');
}

const CLI_DEFAULTS = { cmd: 'cds add data --records 2', project: 'bookshop', dbFile: true };
const CLI_PRESETS = [
  { label: 'cds init with facets', values: { cmd: 'cds init bookshop --add sample,hana', project: 'empty' }, expect: 'Done: project created in ./bookshop', note: 'Facets can be added right when creating the project.' },
  { label: 'cds add data', values: { cmd: 'cds add data' }, expect: 'Done: 4 CSV files', note: 'One CSV file with a single header line per entity.' },
  { label: 'Only Books, as JSON', values: { cmd: 'cds add data --filter "books$" --content-type json --records 2' }, expect: 'Done: 1 JSON file', note: '<code>books$</code> matches Books but not Books.texts.' },
  { label: 'Compile to SQL', values: { cmd: 'cds compile db/schema.cds --to sql' }, expect: 'Done: SQL printed', note: 'Printed to the terminal; nothing is written.' },
  { label: 'Watch an empty project', values: { cmd: 'cds watch', project: 'empty' }, expect: 'Done: watching, no models yet', note: 'It waits for models to arrive.' },
  { label: 'Watch the tiny-sample', values: { cmd: 'cds watch', project: 'tiny' }, expect: 'Done: serving CatalogService', note: 'All services, with an in-memory database.' },
  { label: 'cds deploy', values: { cmd: 'cds deploy' }, expect: 'Done: db.sqlite deployed', note: 'The <code>db</code> configuration names <code>db.sqlite</code>.' },
];

export function mountCli(stage) {
  mountScene(stage, {
    flow: '#cli-flow', code: '#cli-code', choices: '#cli-choices', initial: 'init', oneway: true,
    label: 'A cds command travelling from the terminal to files or output', name: 'cds command',
    codeLabel: 'Commands and the files they use',
    files: [
      { id: 'term', label: 'terminal', lang: 'text', code: C.init.term },
      { id: 'side', label: C.init.side[0], lang: 'cds', code: C.init.side[2] },
    ],
    setCode(code, k) {
      const c = C[k.split(':')[0]];
      code.setCode('term', c.term);
      code.setCode('side', c.side[2]);
      const tab = document.querySelectorAll('#cli-code [role="tab"]')[1];
      if (tab) tab.textContent = c.side[0];
    },
    actors, steps, simple: SIMPLE,
    lab: {
      summary: 'Type a cds command and run it',
      intro: 'Type a command, pick what the project already contains, then run it. The flow shows what <code>cds</code> does and where the result lands.',
      fields: [
        { id: 'cmd', label: 'Command', type: 'text', wide: true, hint: 'cds init, cds add data, cds add tiny-sample, cds compile, cds watch, cds deploy' },
        { id: 'project', label: 'Project contains', type: 'select', options: [['empty', 'nothing yet'], ['tiny', 'srv/cat-service.cds (tiny-sample)'], ['bookshop', 'db/schema.cds (bookshop)']] },
        { id: 'dbFile', label: '<code>package.json</code>: db url <code>db.sqlite</code>', type: 'toggle' },
      ],
      defaults: CLI_DEFAULTS,
      presets: CLI_PRESETS,
      run: simulateCli,
      labCode(code, r, v) { code.setCode('term', String(v.cmd).trim()); },
      challenges: [
        { id: 'cli-books-json', title: 'Sample Books as JSON',
          task: 'Write one data file for <code>Books</code> only, not for <code>Books.texts</code>, in JSON, with 3 sample records.',
          start: { cmd: 'cds add data', project: 'bookshop' }, outcome: 'Done: 1 JSON file',
          check: (v, r) => (!/--records\s+3(\s|$)/.test(String(v.cmd)) ? 'Ask for 3 records.' : !r.steps.at(-1).token.lines.includes(`${NS}-Books.json`) ? 'The file should be the one for Books.' : true),
          hint: '<code>--filter</code> takes a regular expression; <code>$</code> marks the end of the name.',
          solution: { cmd: 'cds add data --filter "books$" --content-type json --records 3' },
          done: '<code>--filter</code> matches entity names case insensitive, and <code>books$</code> matches Books but not Books.texts. <code>--content-type json</code> changes the format, and <code>--records 3</code> creates actual data.' },
        { id: 'cli-init-facets', title: 'New project with facets',
          task: 'In one command, create a project called <code>travels</code> that comes with the sample and SAP HANA facets.',
          start: { cmd: 'cds init', project: 'empty' }, outcome: 'Done: project created in ./travels',
          check: (v) => { const m = String(v.cmd).match(/--add\s+(\S+)/); const f = m ? m[1].split(',') : []; return f.includes('sample') && f.includes('hana') ? true : 'Add both facets, sample and hana.'; },
          hint: '<code>cds init</code> takes the project name and <code>--add</code> with a comma-separated list.',
          solution: { cmd: 'cds init travels --add sample,hana' },
          done: 'You can add most of the project facets right when creating the project, like <code>cds init --nodejs --add sample,hana</code>.' },
        { id: 'cli-deploy', title: 'Make cds deploy work',
          task: '<code>cds deploy</code> can\'t run here. Change the setup so that it deploys and initializes a database.',
          start: { cmd: 'cds deploy', project: 'bookshop', dbFile: false }, outcome: 'Done: db.sqlite deployed',
          hint: 'Without a database file name, SQLite runs in memory.',
          solution: { dbFile: true },
          done: 'For a persistent SQLite database, specify a database file name in your <code>db</code> configuration. Then the database is deployed and initialized by <code>cds deploy</code>, not by the CAP runtimes.' },
      ],
    },
    quiz: [
      { q: 'What does plain <code>cds add data</code> write?', options: ['CSV files with sample records', 'CSV files with a single header line', 'One JSON file for the whole model'], answer: 1,
        why: 'capire: the simplest form adds CSV files with a single header line for all entities to db/data/. <code>--records</code> adds actual data.' },
      { q: 'You run <code>cds compile db/schema.cds --to sql</code>. Where does the SQL go?', options: ['To the terminal', 'Into a new .sql file'], answer: 0,
        why: '<code>cds compile</code> compiles the specified models to CSN or other formats; the output is printed (stdout), nothing is deployed.' },
      { q: 'What does <code>cds watch</code> do when you save a changed .cds file?', options: ['Nothing until you restart it', 'Restarts your Node.js server'], answer: 1,
        why: 'capire: use <code>cds watch</code> to watch for changed files, restarting your Node.js server.' },
      { q: 'With <code>"url": "db.sqlite"</code> configured, who creates the tables?', options: ['cds deploy', 'The CAP runtime at server start'], answer: 0,
        why: 'For a persistent SQLite database, the database is deployed and initialized by <code>cds deploy</code>, not by the CAP runtimes.' },
    ],
    quizHref: CLI_HREF,
  });
}
