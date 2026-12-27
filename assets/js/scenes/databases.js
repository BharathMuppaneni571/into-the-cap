// Scene: Databases guide. Two actor flows.
// 1. From model to filled table: the developer's terminal runs cds watch / cds deploy;
//    the CDS model is compiled to DDL, initial data is read from CSV, both are deployed to
//    SQLite and the Books table fills up. Commands, log output, CSV content and config are
//    capire's (guides/databases: index, sqlite, initial-data, cdl-to-ddl).
// 2. A query running: the browser reads Books through CatalogService; the database service of
//    the chosen database (SQLite, PostgreSQL, SAP HANA) runs it against the deployed view.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const TERMINAL = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>';

const SCHEMA = `namespace sap.capire.bookshop;

entity Books {
  key ID : Integer;
  title  : String;
  author : Association to Authors;
  stock  : Integer;
}

entity Authors {
  key ID : Integer;
  name   : String;
}`;

const CSV = `ID,title,author_ID,stock
201,Wuthering Heights,101,12
207,Jane Eyre,107,11
251,The Raven,150,333
252,Eleonora,150,555
271,Catweazle,170,22`;

const LOG_WATCH = `cds watch

[cds] - connect to db > sqlite { url: ':memory:' }
  > init from db/data/sap.capire.bookshop-Authors.csv
  > init from db/data/sap.capire.bookshop-Books.csv
  > init from db/data/sap.capire.bookshop-Books.texts.csv
  > init from db/data/sap.capire.bookshop-Genres.csv
/> successfully deployed to in-memory database.`;

const LOG_DEPLOY = `cds deploy`;
const LOG_DRY = `cds deploy --dry`;

const CFG_WATCH = `// package.json: nothing to configure.
// @cap-js/sqlite auto-configures an in-memory
// SQLite database for the development profile.
npm add @cap-js/sqlite -D`;

const CFG_FILE = `{ "cds": { "requires": {
   "db": {
      "kind": "sqlite",
      "credentials": { "url": "db.sqlite" }
   }
}}}`;

const ROWS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101, stock: 12 },
  { ID: 207, title: 'Jane Eyre', author_ID: 107, stock: 11 },
  { ID: 251, title: 'The Raven', author_ID: 150, stock: 333 },
  { ID: 252, title: 'Eleonora', author_ID: 150, stock: 555 },
  { ID: 271, title: 'Catweazle', author_ID: 170, stock: 22 },
];
const KEYS = ROWS.map((r) => r.ID);
const TABLE = 'sap_capire_bookshop_Books';

/* ---------- shared helpers ---------- */

// let a table wider than its card scroll sideways inside the card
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

function mountStage(stage, { flowSel, choicesSel, codeSel, actors, label, files, codeLabel, S, start, name, onChoose, after }) {
  const host = stage.querySelector(flowSel);
  const choices = stage.querySelector(choicesSel);
  const flow = new Flow(host, { actors, label });
  wrapTables(host);
  after?.(host, flow);
  const code = codePanel(stage.querySelector(codeSel), files, { label: codeLabel });
  let k = start;
  flow.reserve(Object.values(S).flat());
  onChoose?.(k, { host, code });

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    onChoose?.(k, { host, code });
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
  return { flow, player, code };
}

/* ---------- stage 1: from model to filled table ---------- */

const DEPLOY_ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'developer', outCaption: 'Runs a command', inCaption: 'Shows the log', grow: 1.05, min: 190 },
  { id: 'cds', kind: 'service', title: 'cds deploy', sub: 'also run by cds watch', grow: 2.6, stations: [
    { id: 'compile', title: 'compile', code: 'CDS to DDL' },
    { id: 'ddl', title: 'DDL', code: 'for the dialect' },
    { id: 'csv', title: 'data', code: '.csv files' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.9, min: 300, inCaption: 'Statements in', outCaption: 'Done',
    table: { name: TABLE, key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: [] } },
];

function deploySteps(k) {
  const S = [];
  const watch = k === 'watch', dry = k === 'dry';
  const cmd = watch ? 'cds watch' : dry ? 'cds deploy --dry' : 'cds deploy';
  const logFile = 'log';
  const target = watch ? "sqlite { url: ':memory:' }" : "sqlite, db.sqlite";
  const empty = (t) => ({ db: { rows: [], empty: t } });
  const g = { term: { title: 'Ran', meta: 'terminal', lines: [cmd] } };
  const ddlLines = [
    ...(watch ? [] : ['DROP TABLE IF EXISTS …;']),
    'CREATE TABLE', `  ${TABLE} (`, '  ID INTEGER NOT NULL,', '  title NVARCHAR(5000),', '  …, PRIMARY KEY(ID) );',
  ];
  const ddl = { title: 'DDL', meta: 'sqlite dialect', pill: watch ? 'CREATE TABLE' : 'DROP, CREATE', lines: ddlLines };

  S.push({ at: 'term', token: { title: 'Command', meta: 'terminal', pill: cmd, lines: [cmd] }, tables: empty(watch ? 'No database yet' : dry ? 'Not touched by --dry' : 'No tables yet'), file: logFile, code: [1],
    cap: watch ? 'The developer runs <code>cds watch</code>. Node.js projects need no build step for SQLite: all necessary artifacts are created on the fly.'
      : dry ? 'With <code>--dry</code>, <code>cds deploy</code> prints the ultimate DDL statements to the console instead of executing them against the database.'
        : 'With a database file configured, the developer runs <code>cds deploy</code>. Persistent databases are deployed and initialized by <code>cds deploy</code>, not by the CAP runtimes.' });
  S.push({ at: 'compile', token: { title: 'CDS model', meta: 'db/schema.cds', pill: 'Books', lines: ['entity Books {', '  key ID : Integer;', '  title  : String;', '  …', '}'] },
    ghosts: g, tables: empty(watch ? 'No database yet' : dry ? 'Not touched by --dry' : 'No tables yet'), file: 'cds', code: ['entity Books', 'key ID'], notes: { compile: 'cds compile --to sql' },
    cap: 'CDS models are compiled to database-native SQL/DDL statements. <code>cds deploy</code> calls <code>cds compile --to sql</code> under the hood.' });
  S.push({ at: 'ddl', token: ddl, ghosts: g, tables: empty(watch ? 'No database yet' : dry ? 'Not touched by --dry' : 'No tables yet'), file: 'cds', code: ['namespace sap.capire.bookshop'],
    notes: { ddl: watch ? 'Entity becomes a table' : 'Adds DROP TABLE' },
    cap: watch ? 'The declared entity becomes a table. Its qualified name is slugified: dots are replaced with underscores, so <code>sap.capire.bookshop.Books</code> becomes <code>' + TABLE + '</code>.'
      : '<code>cds deploy</code> goes a step further than <code>cds compile</code>: it adds <code>DROP TABLE</code> statements, a schema evolution strategy most suitable for development.' });

  if (dry) {
    S.push({ at: 'term:back', route: 'direct', token: { title: 'Console', meta: 'printed', pill: 'DDL printed', lines: ['DROP TABLE IF EXISTS …;', 'CREATE TABLE', `  ${TABLE}`, '  (…);'] },
      ghosts: g, dim: ['csv'], notes: { csv: 'Not deployed' }, tables: empty('Not touched by --dry'), file: logFile, code: [1],
      cap: 'The DDL for the database configured for the current profile is printed. Nothing is deployed: the database stays as it was. Add <code>-o</code> to write it to a file instead.' });
    return S;
  }

  const csvTok = { title: 'CSV', meta: 'sap.capire.bookshop-Books.csv', pill: 'Books.csv', lines: CSV.split('\n'), em: [0] };
  S.push({ at: 'csv', token: csvTok, ghosts: g, tables: empty(watch ? 'No database yet' : 'No tables yet'), file: 'csv', code: [1, 2, 3, 4, 5, 6], notes: { csv: 'db/data, test/data' },
    cap: 'Initial data comes from <code>.csv</code> files in <code>db/data</code> (and <code>test/data</code> in development). The file name matches the entity\'s fully qualified name, and the header line names its elements.' });
  S.push({ at: 'db', token: { ...ddl, em: [watch ? 0 : 1] }, ghosts: g, active: ['ddl'], tables: empty('Table created, no rows yet'), file: logFile, code: watch ? [3] : [1],
    cap: watch ? 'The statements are deployed: <code>[cds] - connect to db &gt; sqlite { url: \':memory:\' }</code>. The table now exists in the in-memory database, still empty.'
      : 'The statements run against <code>db.sqlite</code>: any old table is dropped and a fresh one is created, still empty.' });
  S.push({ at: 'db', token: { title: 'Rows', meta: 'from Books.csv', pill: '5 rows', lines: ['INSERT INTO', `  ${TABLE}`, '5 rows from the CSV'] },
    ghosts: g, active: ['csv'], tables: { db: { rows: ROWS, fresh: KEYS } }, file: watch ? logFile : 'csv', code: watch ? [5] : [2, 3, 4, 5, 6],
    cap: watch ? 'Initial data from the CSV file is loaded into the table: <code>&gt; init from db/data/sap.capire.bookshop-Books.csv</code>. Five rows slide in.'
      : 'Initial data from the CSV file is loaded into the table. Five rows slide in, now stored in the file.' });
  S.push({ at: 'db:back', token: watch ? { title: 'Log', meta: '[cds]', pill: 'deployed', lines: ['/> successfully deployed', '   to in-memory database.'] } : { title: 'Deployed', meta: 'db.sqlite', pill: 'deployed', lines: ['tables and data', 'are in db.sqlite'] },
    ghosts: g, tables: { db: { rows: ROWS } }, file: logFile, code: watch ? [8] : [1],
    cap: watch ? 'In-memory databases are fast, need no setup and are automatically reset on each application start: the next <code>cds watch</code> deploys again.'
      : 'The file keeps the data between server starts. Remember to always redeploy your database whenever you change your models or your data: just run <code>cds deploy</code> again.' });
  S.push({ at: 'term:back', token: watch ? { title: 'Log', meta: 'cds watch', pill: 'ready', lines: ['successfully deployed', 'to in-memory database.', 'The server keeps running.'] } : { title: 'Done', meta: 'cds deploy', pill: 'done', lines: ['db.sqlite is deployed', 'start the server to', 'query it'] },
    ghosts: g, tables: { db: { rows: ROWS } }, file: logFile, code: watch ? [8] : [1],
    cap: watch ? 'The database is ready and CQL queries from CAP services are served automatically. Try the second stage below to watch one.'
      : 'Done. The CAP runtime now connects to <code>db.sqlite</code> instead of an in-memory database.' });
  return S;
}

/* ---------- stage 2: a query running ---------- */

const DBS = {
  sqlite: { sub: '@cap-js/sqlite', title: 'SQLite' },
  postgres: { sub: '@cap-js/postgres', title: 'PostgreSQL' },
  hana: { sub: '@cap-js/hana', title: 'SAP HANA' },
};

const QUERY_ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 180 },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'CatalogService, cds.db', grow: 2.1, stations: [
    { id: 'generic', title: 'on', code: 'generic handler' },
    { id: 'dbs', title: 'cds.db', code: 'database service' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: '@cap-js/sqlite', grow: 1.9, min: 300, inCaption: 'SQL in', outCaption: 'Rows out',
    table: { name: TABLE, key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: ROWS } },
];

const SERVICE = `using { sap.capire.bookshop as my } from '../db/schema';

service CatalogService {
  entity Books as projection on my.Books;
}`;

const QCFG = {
  sqlite: `// development profile, auto-wired by @cap-js/sqlite
npm add @cap-js/sqlite -D

[cds] - connect to db > sqlite { url: ':memory:' }`,
  postgres: `npm add @cap-js/postgres

cds env requires.db --for production
{
  impl: '@cap-js/postgres',
  dialect: 'postgres',
  kind: 'postgres'
}`,
  hana: `npm add @cap-js/hana

// ad-hoc deployment of just the database parts
cds deploy --to hana`,
};

function querySteps(k) {
  const d = DBS[k];
  const T = (x = {}) => ({ db: { rows: ROWS, ...x } });
  const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /Books', lines: ['/odata/v4/\u200bcatalog', '/Books?$filter=', '  stock gt 100'] };
  const g = { user: { ...req, title: 'Sent' } };
  const cql = { title: 'req.query', meta: 'CQL', pill: 'CQL', lines: ['SELECT from', '  CatalogService.Books', 'where stock > 100'] };
  const sql = { title: 'SQL', meta: `${k} dialect`, pill: 'SELECT', lines: ['SELECT ID, title,', '  author_ID, stock', 'FROM CatalogService_Books', 'WHERE stock > ?', '[100]'] };
  const g2 = { ...g, db: { ...sql, em: [] } };
  const res = ['251  The Raven  333', '252  Eleonora   555'];
  return [
    { at: 'user', token: req, tables: T(), file: 'srv', code: [],
      cap: 'The user\'s browser asks <code>CatalogService</code> for books with more than 100 in stock. The service code is the same, whatever the database.' },
    { at: 'generic', token: cql, ghosts: g, notes: { generic: 'Serves READ for you' }, tables: T(), file: 'srv', code: ['entity Books as projection'],
      cap: 'The generic handler turns the request into a database-agnostic CQL query on <code>CatalogService.Books</code>.' },
    { at: 'dbs', token: sql, ghosts: g, notes: { dbs: `${d.sub}` }, tables: T(), file: 'cfg', code: [1],
      cap: k === 'sqlite' ? 'The database service is <code>@cap-js/sqlite</code>, used in-memory in inner-loop development. It translates the CQL query to SQLite\'s native SQL.'
        : k === 'postgres' ? 'The database service is <code>@cap-js/postgres</code>, auto-configured for production by its <code>cds-plugin</code>. It translates the same CQL query to PostgreSQL\'s native SQL.'
          : 'The database service is <code>@cap-js/hana</code>, the default for production. It translates the same CQL query to native SQL for SAP HANA.' },
    { at: 'db', token: sql, ghosts: g, active: ['dbs'], tables: T({ hi: [251, 252] }), file: 'srv', code: ['entity Books as projection'],
      cap: 'The projection was deployed as a view, <code>CatalogService_Books</code>, on the table <code>' + TABLE + '</code>. Two rows match.' },
    { at: 'db:back', token: { title: 'Rows', meta: '2 rows', pill: '2 rows', lines: res }, ghosts: g2, active: ['dbs'], tables: T(), file: 'srv', code: [],
      cap: 'The matching rows come back out of the table, through the database service.' },
    { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: 2 books', ...res] }, ghosts: g2, tables: T(), file: 'srv', code: [],
      cap: `The browser gets the same two books it would get from any of the databases. Only the database service changed: here, ${d.title}.` },
  ];
}

export function mountDatabases(stage1, stage2) {
  const S1 = { watch: deploySteps('watch'), deploy: deploySteps('deploy'), dry: deploySteps('dry') };
  mountStage(stage1, {
    flowSel: '#dbd-flow', choicesSel: '#dbd-choices', codeSel: '#dbd-code', actors: DEPLOY_ACTORS, S: S1, start: 'watch',
    label: 'A CDS model and a CSV file deployed into a SQLite table', name: 'Deploy flow', codeLabel: 'Command, model, data and configuration',
    files: [
      { id: 'log', label: 'terminal', lang: 'text', code: LOG_WATCH },
      { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: SCHEMA },
      { id: 'csv', label: 'db/data/…-Books.csv', lang: 'text', code: CSV },
      { id: 'cfg', label: 'package.json', lang: 'js', code: CFG_WATCH },
    ],
    after: (host) => { host.querySelector('.fl-app .fl-icon').innerHTML = TERMINAL; },
    onChoose: (k, { code }) => {
      code.setCode('log', k === 'watch' ? LOG_WATCH : k === 'dry' ? LOG_DRY : LOG_DEPLOY);
      code.setCode('cfg', k === 'watch' ? CFG_WATCH : CFG_FILE);
    },
  });

  const S2 = { sqlite: querySteps('sqlite'), postgres: querySteps('postgres'), hana: querySteps('hana') };
  mountStage(stage2, {
    flowSel: '#dbq-flow', choicesSel: '#dbq-choices', codeSel: '#dbq-code', actors: QUERY_ACTORS, S: S2, start: 'sqlite',
    label: 'A read request through CatalogService to the deployed table', name: 'Query flow', codeLabel: 'Service and database configuration',
    files: [
      { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: SERVICE },
      { id: 'cfg', label: 'database setup', lang: 'text', code: QCFG.sqlite },
    ],
    onChoose: (k, { host, code }) => {
      const small = host.querySelector('.fl-db .fl-name small');
      if (small) small.textContent = DBS[k].sub;
      code.setCode('cfg', QCFG[k]);
    },
  });
}
