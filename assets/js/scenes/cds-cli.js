import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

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

// a second table inside the database card, drawn like the first one
function addTable(host, actorId, t) {
  const dbEl = host.querySelector(`.fl-actor[data-actor="${actorId}"]`);
  const el = document.createElement('div');
  el.className = 'fl-table fl-table2';
  el.innerHTML = `<div class="fl-table-name"><code>${esc(t.name)}</code><span class="fl-table-count"></span></div>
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
 * One stage: scenario buttons, an actor flow, the shared player and a code panel.
 * cfg: { flow, code, choices, initial, label, name, hold, oneway,
 *        files: [{ id, label, lang, code }], actors(k), steps(k), second?(k) -> table def, setCode?(code, k) }
 * Each step is a flow state plus { file, code: [needles], cap, tables2? }.
 */
function mountScene(stage, cfg) {
  const host = stage.querySelector(cfg.flow);
  const choices = stage.querySelector(cfg.choices);
  let k = cfg.initial, flow, S, player, second = null;
  const code = codePanel(stage.querySelector(cfg.code), cfg.files, { label: cfg.codeLabel || 'Code' });

  function build() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const actors = cfg.actors(k);
    flow = new Flow(host, { actors, label: cfg.label });
    host.classList.toggle('flow-oneway', !!cfg.oneway);
    host.classList.toggle('flow-noback', actors.some((a) => a.noBack));
    actors.forEach((a) => {
      if (a.icon && ICONS[a.icon]) host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`).innerHTML = ICONS[a.icon];
      if (a.plain) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-plainbox');
      if (a.noBack) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-noback');
    });
    const t2 = cfg.second?.(k);
    second = t2 ? addTable(host, t2.actor, t2) : null;
    wrapTables(host);
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      if (second) second.render(st.tables2);
      keepLit(host);
    };
    S = cfg.steps(k);
    flow.reserve(S);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap }));

  function setup(play) {
    cfg.setCode?.(code, k);
    build();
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
  deploy: { term: 'cds deploy', side: ['package.json', 'js', PKG] },
};

const FOLDER = { icon: 'folder', title: 'Project folder', sub: 'bookshop/' };
const TERMINAL = { icon: 'terminal', title: 'Terminal', sub: 'output' };
const END = { init: FOLDER, data: FOLDER, compile: TERMINAL, watch: TERMINAL, deploy: FOLDER };
const ST = {
  init: [{ id: 's1', title: 'init', code: 'jump-start a project' }],
  data: [{ id: 's1', title: 'load model', code: 'all entities' }, { id: 's2', title: 'add data', code: 'CSV headers' }],
  compile: [{ id: 's1', title: 'parse', code: 'CDL to CSN' }, { id: 's2', title: '--to sql', code: 'CSN to SQL DDL' }],
  watch: [{ id: 's1', title: 'watch', code: 'changed files' }, { id: 's2', title: 'serve', code: 'all --with-mocks' }],
  deploy: [{ id: 's1', title: 'compile', code: 'models to DDL' }, { id: 's2', title: 'deploy', code: 'to databases' }],
};

function actors(k) {
  const e = END[k];
  const folder = e === FOLDER;
  return [
    { id: 'user', kind: 'app', icon: 'terminal', title: 'Developer', sub: 'terminal', outCaption: 'Types a command', inCaption: '', grow: 1, min: 190 },
    { id: 'cli', kind: 'service', title: 'cds', sub: '@sap/cds-dk', grow: 1.9, stations: ST[k] },
    { id: 'out', kind: 'db', icon: e.icon, plain: true, title: e.title, sub: e.sub, inCaption: folder ? 'Files in' : 'Lines in', outCaption: '', grow: 2.1, min: 280,
      table: folder ? { name: k === 'deploy' ? 'bookshop/' : k === 'init' ? 'bookshop/' : 'bookshop/db/data/', key: 'path', columns: ['path', 'holds'], rows: [] }
        : { name: k === 'watch' ? 'cds watch' : 'stdout', key: 'n', columns: ['output'], rows: [] } },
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
      code.setCode('term', C[k].term);
      code.setCode('side', C[k].side[2]);
      const tab = document.querySelectorAll('#cli-code [role="tab"]')[1];
      if (tab) tab.textContent = C[k].side[0];
    },
    actors, steps,
  });
}
