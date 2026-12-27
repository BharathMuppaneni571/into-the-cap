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
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const DBG = 'https://cap.cloud.sap/docs/guides/databases/';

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
  let steps = S[start];
  flow.reserve(Object.values(S).flat());
  onChoose?.(start, { host, code });

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name });
  const load = (list) => {
    steps = list;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onChoose?.(b.dataset.sc, { host, code });
    load(S[b.dataset.sc]);
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
  return { flow, player, code, load, choices, host, S };
}

/* ---------- stage 1: from model to filled table ---------- */

const DEPLOY_ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'developer', outCaption: 'Runs a command', inCaption: 'Shows the log', grow: 1.05, min: 190,
    info: { what: 'Your terminal, where you start <code>cds watch</code> or run <code>cds deploy</code>, and where the log shows what happened.',
      like: 'The control panel of a machine: you press a button and read the little screen.' } },
  { id: 'cds', kind: 'service', title: 'cds deploy', sub: 'also run by cds watch', grow: 2.6,
    info: { what: 'The deployment: it turns your CDS model into database tables and fills them with the initial data from CSV files.',
      like: 'Moving into a new house: first build the shelves from the plan, then put the boxes on them.',
      capire: 'CAP application developers focus on their domain, while CAP takes care of all aspects of database integration.', href: DBG },
    stations: [
      { id: 'compile', title: 'compile', code: 'CDS to DDL', does: 'Compiles the CDS model to SQL DDL',
        info: { what: 'Compiles the CDS model to SQL DDL, the statements that create tables and views.', like: 'Turning a sketch of a shelf into a cutting list for the carpenter.',
          capire: 'CDS models are compiled to database-native SQL/DDL statements.', code: 'cds compile --to sql', href: 'https://cap.cloud.sap/docs/guides/databases/cdl-to-ddl' } },
      { id: 'ddl', title: 'DDL', code: 'for the dialect', does: 'Slugifies names; deploy adds DROP TABLE',
        info: { what: 'The DDL for the configured database. Entity names become table names, with dots replaced by underscores. <code>cds deploy</code> adds <code>DROP TABLE</code> statements first.',
          like: 'The cutting list, written in the carpenter\'s own units.',
          capire: 'These are converted to database-native names, by replacing dots with underscores – called \'slugification\':', href: 'https://cap.cloud.sap/docs/guides/databases/cdl-to-ddl#qualified-names-slugified' } },
      { id: 'csv', title: 'data', code: '.csv files', does: 'Reads initial data from .csv files',
        info: { what: 'Initial data from <code>.csv</code> files. The file name says which entity it fills, the header line names the elements, and each further line is one row.',
          like: 'Boxes labelled with the shelf they belong on.',
          capire: 'Each file contains a CSV header line reflecting the structure of the entity to which it corresponds.',
          code: 'ID,title,author_ID,stock\n201,Wuthering Heights,101,12', href: 'https://cap.cloud.sap/docs/guides/databases/initial-data' } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.9, min: 300, inCaption: 'Statements in', outCaption: 'Done',
    info: { what: 'SQLite, the database for development: in memory with <code>cds watch</code>, or a file such as <code>db.sqlite</code> after <code>cds deploy</code>.',
      like: 'A whiteboard (in memory, wiped at every start) or a notebook (a file, kept).',
      capire: 'In this case, the database is deployed and initialized by <code>cds deploy</code> and not by the CAP runtimes.', href: 'https://cap.cloud.sap/docs/guides/databases/sqlite#using-persistent-databases' },
    table: { name: TABLE, key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: [],
      info: { what: 'The table for <code>sap.capire.bookshop.Books</code>, with its slugified name. It starts empty and is filled from the CSV file.', like: 'An empty shelf, waiting for its boxes.' } } },
];

const CSV_COLS = ['ID', 'title', 'author_ID', 'stock'];
const FILE_OK = 'sap.capire.bookshop-Books.csv';

// a small CSV reader following capire's table: quotes around commas, doubled quotes inside
function parseCsv(text) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '');
  const cells = (line, n) => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    if (q) throw new LabError(`Line ${n}: a double quote is never closed.`);
    out.push(cur);
    return out;
  };
  return lines.map((l, i) => cells(l, i + 1));
}

function simulateDeploy(v) {
  const cmd = v.command;
  if (!['watch', 'deploy', 'dry'].includes(cmd)) throw new LabError('Pick one of the commands offered.');
  const prod = v.profile === 'production';
  if (cmd === 'watch' && prod) throw new LabError('cds watch runs in the development profile here. Pick cds deploy to try the production profile.');
  const watch = cmd === 'watch', dry = cmd === 'dry';
  const folder = v.folder;
  if (!['db/data', 'test/data'].includes(folder)) throw new LabError('Pick db/data or test/data.');
  const file = String(v.file ?? '').trim();
  let rows = [];
  if (!dry) {
    if (file === 'sap.capire.bookshop-Authors.csv' || file === 'sap.capire.bookshop-Genres.csv') throw new LabError(`${file} would fill ${file.slice(20, -4)}, which this picture doesn't draw. Use ${FILE_OK}.`);
    if (file !== FILE_OK) throw new LabError(`The file name has to match the entity's fully qualified name, with a dash before the entity: ${FILE_OK}. What CAP does with other names isn't modelled here.`);
    const grid = parseCsv(v.csv);
    if (!grid.length) throw new LabError('The CSV is empty. Start with a header line, like ID,title,author_ID,stock.');
    const head = grid[0].map((h) => h.trim());
    const unknown = head.filter((h) => !CSV_COLS.includes(h));
    if (unknown.length) throw new LabError(`Books has no element ${unknown.join(', ')}. The header line names elements: ID, title, author_ID, stock.`);
    if (new Set(head).size !== head.length) throw new LabError('Each column may appear once in the header line.');
    if (!head.includes('ID')) throw new LabError('Include the key ID in the header line.');
    if (grid.length - 1 > 8) throw new LabError('Keep it to 8 rows or fewer, so the table fits.');
    const seen = new Set();
    rows = grid.slice(1).map((r, i) => {
      const n = i + 2;
      if (r.length !== head.length) throw new LabError(`Line ${n} has ${r.length} values, but the header has ${head.length}. Put text with commas in double quotes.`);
      const o = {};
      head.forEach((h, k) => {
        const x = r[k];
        if (x === '') throw new LabError(`Line ${n}: ${h} is empty. Empty values aren't modelled here; leave the column out instead.`);
        if (h === 'title') { o.title = x; return; }
        if (!/^-?\d+$/.test(x.trim())) throw new LabError(`Line ${n}: ${h} must be a whole number, not "${x}".`);
        o[h] = Number(x);
      });
      if (seen.has(o.ID)) throw new LabError(`Line ${n}: ID ${o.ID} appears twice. Keys must be unique; what the database does then isn't modelled.`);
      seen.add(o.ID);
      return { ID: o.ID, title: o.title ?? '', author_ID: o.author_ID ?? '', stock: o.stock ?? '' };
    });
  }
  const skip = !dry && folder === 'test/data' && prod;
  const command = watch ? 'cds watch' : dry ? 'cds deploy --dry' : prod ? 'cds deploy --profile production' : 'cds deploy';
  const target = watch ? 'in-memory database' : 'db.sqlite';
  const empty = (t) => ({ db: { rows: [], empty: t } });
  const noDb = watch ? 'No database yet' : dry ? 'Not touched by --dry' : 'No tables yet';
  const g = { term: { title: 'Ran', meta: 'terminal', lines: [command] } };
  const ddlLines = [...(watch ? [] : ['DROP TABLE IF EXISTS …;']), 'CREATE TABLE', `  ${TABLE} (`, '  ID INTEGER NOT NULL,', '  title NVARCHAR(5000),', '  …, PRIMARY KEY(ID) );'];
  const ddl = { title: 'DDL', meta: 'sqlite dialect', pill: watch ? 'CREATE TABLE' : 'DROP, CREATE', lines: ddlLines };
  const csvTxt = String(v.csv ?? '').replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const path = `${folder}/${file}`;
  const log = watch ? ['cds watch', '', "[cds] - connect to db > sqlite { url: ':memory:' }", '  > init from db/data/sap.capire.bookshop-Authors.csv', `  > init from ${path}`,
    '  > init from db/data/sap.capire.bookshop-Books.texts.csv', '  > init from db/data/sap.capire.bookshop-Genres.csv', '/> successfully deployed to in-memory database.'].join('\n')
    : dry ? `${command}\n\nDROP TABLE IF EXISTS ${TABLE};\nCREATE TABLE ${TABLE} ( … );`
      : `${command}\n\n  > init from ${skip ? '(db/data only in production)' : path}\n/> successfully deployed to db.sqlite`;
  const S = [];
  const out = (outcome, summary) => ({ steps: S, outcome, summary, log, csv: v.csv, cfg: watch ? CFG_WATCH : CFG_FILE, file: path });

  S.push({ at: 'term', token: { title: 'Command', meta: 'terminal', pill: command.replace(' --profile production', ''), lines: command.split(' --').map((x, i) => (i ? `  --${x}` : x)) }, tables: empty(noDb), file: 'log', code: [1],
    cap: watch ? 'The developer runs <code>cds watch</code>. Node.js projects need no build step for SQLite: all necessary artifacts are created on the fly.'
      : dry ? 'With <code>--dry</code>, <code>cds deploy</code> prints the ultimate DDL statements to the console instead of executing them against the database.'
        : `With a database file configured, the developer runs <code>cds deploy</code>${prod ? ' in the production profile' : ''}. Persistent databases are deployed and initialized by <code>cds deploy</code>, not by the CAP runtimes.`,
    simple: watch ? 'You start the app for development.' : dry ? 'You ask CAP to only show what it would do, without doing it.' : 'You ask CAP to set up the database file.' });
  S.push({ at: 'compile', token: { title: 'CDS model', meta: 'db/schema.cds', pill: 'Books', lines: ['entity Books {', '  key ID : Integer;', '  title  : String;', '  …', '}'] },
    ghosts: g, tables: empty(noDb), file: 'cds', code: ['entity Books', 'key ID'], notes: { compile: 'cds compile --to sql' },
    cap: 'CDS models are compiled to database-native SQL/DDL statements. <code>cds deploy</code> calls <code>cds compile --to sql</code> under the hood.',
    simple: 'CAP reads your model and turns it into instructions for building tables.' });
  S.push({ at: 'ddl', token: ddl, ghosts: g, tables: empty(noDb), file: 'cds', code: ['namespace sap.capire.bookshop'], notes: { ddl: watch ? 'Entity becomes a table' : 'Adds DROP TABLE' },
    cap: watch ? `The declared entity becomes a table. Its qualified name is slugified: dots are replaced with underscores, so <code>sap.capire.bookshop.Books</code> becomes <code>${TABLE}</code>.`
      : '<code>cds deploy</code> goes a step further than <code>cds compile</code>: it adds <code>DROP TABLE</code> statements, a schema evolution strategy most suitable for development.',
    simple: watch ? 'The Books entity becomes a table; the dots in its name become underscores.' : 'The instructions say: throw away the old table, then build a new one.' });
  if (dry) {
    S.push({ at: 'term:back', route: 'direct', token: { title: 'Console', meta: 'printed', pill: 'DDL printed', lines: ['DROP TABLE IF EXISTS …;', 'CREATE TABLE', `  ${TABLE}`, '  (…);'] },
      ghosts: g, dim: ['csv'], notes: { csv: 'Not deployed' }, tables: empty('Not touched by --dry'), file: 'log', code: [1],
      cap: 'The DDL for the database configured for the current profile is printed. Nothing is deployed: the database stays as it was. Add <code>-o</code> to write it to a file instead.',
      simple: 'The instructions are only shown on screen. Nothing is built, and no data is loaded.' });
    return out('Done: DDL printed, nothing deployed');
  }
  const csvTok = { title: 'CSV', meta: file, pill: file.replace('sap.capire.bookshop-', ''), lines: csvTxt.slice(0, 9), em: [0] };
  S.push({ at: 'csv', token: csvTok, ghosts: g, tables: empty(noDb), file: 'csv', code: csvTxt.map((_, i) => i + 1), notes: { csv: skip ? 'test/data: skipped' : folder },
    cap: skip ? `The file is in <code>test/data</code>. By default, the production profile reads data from <code>db/data</code> only: <code>test/data</code> holds test data, deployed in development only.`
      : `Initial data comes from <code>.csv</code> files in <code>db/data</code>${prod ? '' : ' (and <code>test/data</code> in development)'}. The file name matches the entity's fully qualified name, and the header line names its elements: ${csvTxt[0].split(',').map((h) => `<code>${h.trim()}</code>`).join(', ')}.`,
    simple: skip ? 'The data file sits in the test folder, and test data is left out in production.' : `CAP finds the data file for Books in ${folder}.` });
  S.push({ at: 'db', token: { ...ddl, em: [watch ? 0 : 1] }, ghosts: g, active: ['ddl'], tables: empty('Table created, no rows yet'), file: 'log', code: [watch ? 3 : 1],
    cap: watch ? 'The statements are deployed: <code>[cds] - connect to db &gt; sqlite { url: \':memory:\' }</code>. The table now exists in the in-memory database, still empty.'
      : 'The statements run against <code>db.sqlite</code>: any old table is dropped and a fresh one is created, still empty.',
    simple: 'The empty table is built.' });
  if (skip) {
    S.push({ at: 'db:back', token: { title: 'Deployed', meta: 'db.sqlite', pill: 'deployed', lines: ['tables created', 'no data from test/data'] }, ghosts: g, tables: empty('No rows: test/data not loaded'), file: 'log', code: [1],
      cap: 'The table is deployed but stays empty: the production profile\'s data folders are <code>[ "db/data" ]</code>.', simple: 'The table stays empty.' });
    S.push({ at: 'term:back', token: { title: 'Done', meta: command, pill: 'done', lines: ['db.sqlite is deployed', '0 rows in Books'] }, ghosts: g, tables: empty('No rows: test/data not loaded'), file: 'cfg', code: [1],
      cap: 'Move real initial data to <code>db/data</code>; keep test data in <code>test/data</code>, deployed in development only.', simple: 'Done, but Books has no rows. Real starting data belongs in db/data.' });
    return out('Done: 0 rows deployed (test/data skipped)');
  }
  const keys = rows.map((r) => r.ID);
  S.push({ at: 'db', token: { title: 'Rows', meta: `from ${file.replace('sap.capire.bookshop-', '')}`, pill: `${rows.length} row${rows.length === 1 ? '' : 's'}`, lines: ['INSERT INTO', `  ${TABLE}`, `${rows.length} row${rows.length === 1 ? '' : 's'} from the CSV`] },
    ghosts: g, active: ['csv'], tables: { db: { rows, fresh: keys, empty: 'The CSV has no data rows' } }, file: watch ? 'log' : 'csv', code: watch ? [5] : csvTxt.map((_, i) => i + 1).slice(1),
    cap: watch ? `Initial data from the CSV file is loaded into the table: <code>&gt; init from ${path}</code>. ${rows.length} row${rows.length === 1 ? ' slides' : 's slide'} in.` : `Initial data from the CSV file is loaded into the table. ${rows.length} row${rows.length === 1 ? ' slides' : 's slide'} in, now stored in the file.`,
    simple: `The ${rows.length} line${rows.length === 1 ? '' : 's'} of data ${rows.length === 1 ? 'goes' : 'go'} into the table.` });
  S.push({ at: 'db:back', token: watch ? { title: 'Log', meta: '[cds]', pill: 'deployed', lines: ['/> successfully deployed', '   to in-memory database.'] } : { title: 'Deployed', meta: 'db.sqlite', pill: 'deployed', lines: ['tables and data', 'are in db.sqlite'] },
    ghosts: g, tables: { db: { rows, empty: 'The CSV has no data rows' } }, file: 'log', code: [watch ? 8 : 4],
    cap: watch ? 'In-memory databases are fast, need no setup and are automatically reset on each application start: the next <code>cds watch</code> deploys again.'
      : 'The file keeps the data between server starts. Remember to redeploy whenever you change your models or your data: just run <code>cds deploy</code> again.',
    simple: watch ? 'This table lives in memory and is rebuilt at every start.' : 'This table is saved in a file and stays there.' });
  S.push({ at: 'term:back', token: watch ? { title: 'Log', meta: 'cds watch', pill: 'ready', lines: ['successfully deployed', 'to in-memory database.', 'The server keeps running.'] } : { title: 'Done', meta: 'cds deploy', pill: 'done', lines: ['db.sqlite is deployed', 'start the server to', 'query it'] },
    ghosts: g, tables: { db: { rows, empty: 'The CSV has no data rows' } }, file: 'log', code: [watch ? 8 : 4],
    cap: watch ? 'The database is ready and CQL queries from CAP services are served automatically. Try the second stage below to watch one.' : 'Done. The CAP runtime now connects to <code>db.sqlite</code> instead of an in-memory database.',
    simple: 'The database is ready to answer questions.' });
  return out(`Done: ${rows.length} row${rows.length === 1 ? '' : 's'} deployed`);
}

const DEP_DEFAULTS = { command: 'watch', profile: 'development', folder: 'db/data', file: FILE_OK, csv: CSV };
const DEP_PRESETS = [
  { label: 'cds watch', values: {}, expect: 'Done: 5 rows deployed', note: 'The in-memory database is created and filled from the CSV at every start.' },
  { label: 'cds deploy --dry', values: { command: 'dry' }, expect: 'Done: DDL printed, nothing deployed', note: '<code>--dry</code> prints the DDL instead of executing it.' },
  { label: 'Title with a comma', values: { command: 'deploy', csv: 'ID,title,stock\n201,"Wuthering Heights, a novel",12\n207,"She said ""yes""",11' }, expect: 'Done: 2 rows deployed', note: 'Texts with commas are enclosed in double quotes; double quotes inside are escaped by doubling them.' },
  { label: 'test/data in production', values: { command: 'deploy', profile: 'production', folder: 'test/data' }, expect: 'Done: 0 rows deployed (test/data skipped)', note: 'By default, production reads data from db/data only.' },
  { label: 'test/data in development', values: { folder: 'test/data' }, expect: 'Done: 5 rows deployed', note: 'In development, both db/data and test/data are loaded.' },
  { label: 'Header only', values: { command: 'deploy', csv: 'ID,title,author_ID,stock' }, expect: 'Done: 0 rows deployed', note: 'Like a file from <code>cds add data</code>: a header line and no rows yet.' },
];

/* ---------- stage 2: a query running ---------- */

const DBS = {
  sqlite: { sub: '@cap-js/sqlite', title: 'SQLite' },
  postgres: { sub: '@cap-js/postgres', title: 'PostgreSQL' },
  hana: { sub: '@cap-js/hana', title: 'SAP HANA' },
};

const QUERY_ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 180,
    info: { what: 'A browser asking CatalogService for books. It never knows which database is behind the service.', like: 'A customer at a counter, who doesn\'t see the storeroom.' } },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'CatalogService, cds.db', grow: 2.1,
    info: { what: 'One CAP server running CatalogService and the database service <code>cds.db</code>. Swapping the database doesn\'t change the service.',
      like: 'A shop whose counter staff stay the same, whichever warehouse supplies it.',
      capire: 'CQL queries from CAP services are served automatically.', href: DBG },
    stations: [
      { id: 'generic', title: 'on', code: 'generic handler', does: 'Turns the request into a CQL query',
        info: { what: 'CAP\'s built-in handler. It turns the request into a CQL query that doesn\'t depend on any database.', like: 'A clerk who writes your request on a standard order form.' } },
      { id: 'dbs', title: 'cds.db', code: 'database service', does: 'Translates CQL into native SQL',
        info: { what: 'The database service for the configured database, such as <code>@cap-js/sqlite</code>, <code>@cap-js/postgres</code> or <code>@cap-js/hana</code>. It translates CQL into that database\'s own SQL.',
          like: 'An interpreter who speaks the warehouse\'s language.',
          capire: 'Provide database-agnostic interfaces to applications.', href: DBG } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: '@cap-js/sqlite', grow: 1.9, min: 300, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database the app is configured for: SQLite in development, PostgreSQL or SAP HANA in production.', like: 'The warehouse, which can be swapped for another one.',
      capire: 'These statements are deployed to the configured database.', href: DBG },
    table: { name: TABLE, key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: ROWS,
      info: { what: 'The deployed Books table, with the same five rows on every database.', like: 'The same five boxes, whichever warehouse holds them.' } } },
];

const QUERY_SIMPLE = (d) => [
  'The browser asks for books with more than 100 in stock.',
  'CAP\'s built-in handler writes the question down in its own standard form.',
  `The ${d} helper translates the question into ${d}'s own language.`,
  'The database finds two books that match.',
  'The two books come back out.',
  `The browser gets the same two books, whichever database answered. Here it was ${d}.`,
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
  ].map((st, i) => ({ ...st, simple: QUERY_SIMPLE(d.title)[i] }));
}

export function mountDatabases(stage1, stage2) {
  const S1 = { watch: simulateDeploy(DEP_DEFAULTS), deploy: simulateDeploy({ ...DEP_DEFAULTS, command: 'deploy' }), dry: simulateDeploy({ ...DEP_DEFAULTS, command: 'dry' }) };
  const st1 = mountStage(stage1, {
    flowSel: '#dbd-flow', choicesSel: '#dbd-choices', codeSel: '#dbd-code', actors: DEPLOY_ACTORS, S: Object.fromEntries(Object.entries(S1).map(([k, r]) => [k, r.steps])), start: 'watch',
    label: 'A CDS model and a CSV file deployed into a SQLite table', name: 'Deploy flow', codeLabel: 'Command, model, data and configuration',
    files: [
      { id: 'log', label: 'terminal', lang: 'text', code: S1.watch.log },
      { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: SCHEMA },
      { id: 'csv', label: 'db/data/…-Books.csv', lang: 'text', code: CSV },
      { id: 'cfg', label: 'package.json', lang: 'js', code: CFG_WATCH },
    ],
    after: (host) => { host.querySelector('.fl-app .fl-icon').innerHTML = TERMINAL; },
    onChoose: (k, { code }) => {
      code.setCode('log', S1[k].log);
      code.setCode('csv', CSV);
      code.setCode('cfg', k === 'watch' ? CFG_WATCH : CFG_FILE);
    },
  });

  mountLab(stage1, {
    summary: 'Edit the CSV, the file name and the command',
    intro: 'Edit the initial data, its file name and folder, and pick the command and profile. Watch which rows end up in the table.',
    fields: [
      { id: 'command', label: 'Command', type: 'select', options: [['watch', 'cds watch'], ['deploy', 'cds deploy (db.sqlite)'], ['dry', 'cds deploy --dry']] },
      { id: 'profile', label: 'Profile', type: 'select', options: ['development', 'production'] },
      { id: 'folder', label: 'Folder', type: 'select', options: ['db/data', 'test/data'] },
      { id: 'file', label: 'File name', type: 'text', hint: 'namespace.Entity with a dash: sap.capire.bookshop-Books.csv' },
      { id: 'csv', label: 'CSV content', type: 'textarea', rows: 6, wide: true, hint: 'Header line first. Books has ID, title, author_ID, stock.' },
    ],
    defaults: DEP_DEFAULTS,
    presets: DEP_PRESETS,
    challenges: [
      { id: 'dbs-prod-data', title: 'Real initial data in production',
        task: 'The production deploy leaves <code>Books</code> empty. Make <code>cds deploy --profile production</code> load the five rows, without changing the command or profile.',
        start: { command: 'deploy', profile: 'production', folder: 'test/data' },
        outcome: 'Done: 5 rows deployed',
        check: (v) => (v.command === 'deploy' && v.profile === 'production' ? true : 'Keep cds deploy and the production profile.'),
        hint: 'Which folder is deployed always, in dev and prod?',
        solution: { folder: 'db/data' },
        done: 'capire: <code>db/data</code> holds (real) initial data, deployed always, dev and prod; <code>test/data</code> holds test data, deployed in development only.' },
      { id: 'dbs-name', title: 'Get the file picked up',
        task: 'The data file is called <code>Books.csv</code> and isn\'t loaded. Rename it so <code>cds watch</code> fills the table.',
        start: { file: 'Books.csv' },
        outcome: 'Done: 5 rows deployed',
        check: (v) => (v.command === 'watch' ? true : 'Keep cds watch.'),
        hint: 'Look at the names <code>cds add data</code> creates: namespace, a dash, the entity.',
        solution: { file: FILE_OK },
        done: '<code>cds add data</code> creates files like <code>db/data/sap.capire.bookshop-Books.csv</code>: the fully qualified name of the entity, with a dash before the entity name.' },
      { id: 'dbs-comma', title: 'A title with a comma',
        task: 'Deploy exactly one book: ID 301, title <code>Poems, Collected</code>, author 150, stock 7.',
        start: { command: 'deploy', csv: 'ID,title,author_ID,stock' },
        outcome: 'Done: 1 row deployed',
        check: (v) => {
          const g = parseCsv(v.csv);
          const h = g[0].map((x) => x.trim()), r = g[1] || [];
          const o = Object.fromEntries(h.map((k, i) => [k, r[i]]));
          return o.ID === '301' && o.title === 'Poems, Collected' && o.author_ID === '150' && o.stock === '7' ? true : 'The row must be 301, "Poems, Collected", 150, 7.';
        },
        hint: 'Texts with commas need one thing around them.',
        solution: { csv: 'ID,title,author_ID,stock\n301,"Poems, Collected",150,7' },
        done: 'capire: if texts contain commas, or line breaks, or trailing whitespaces, enclose them in double quotes.' },
    ],
    run: (v) => simulateDeploy(v),
    onRun(r, v) {
      st1.choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      st1.code.setCode('log', r.log);
      st1.code.setCode('csv', String(v.csv ?? ''));
      st1.code.setCode('cfg', r.cfg);
      st1.flow.reserve([...Object.values(S1).flatMap((x) => x.steps), ...r.steps]);
      st1.load(r.steps);
    },
    onReset() { st1.choices.querySelector('[data-sc="watch"]').click(); },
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

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which file fills the table for the entity <code>sap.capire.bookshop.Books</code>?', options: ['db/data/Books.csv', 'db/data/sap.capire.bookshop-Books.csv', 'db/books.json'], answer: 1,
      why: 'CSV files in <code>db/data</code> are named after the entity\'s fully qualified name, with a dash before the entity name, like <code>sap.capire.bookshop-Books.csv</code>.' },
    { q: 'A CSV file lies in <code>test/data</code>. Is it deployed in production?', options: ['Yes, always', 'No, in development only'], answer: 1,
      why: '<code>db/data</code> holds (real) initial data, deployed always; <code>test/data</code> holds test data, deployed in development only.' },
    { q: 'What does <code>cds deploy --dry</code> do?', options: ['Deploys without data', 'Prints the DDL without executing it', 'Deletes the database'], answer: 1,
      why: 'With <code>--dry</code>, <code>cds deploy</code> prints the ultimate DDL statements to the console instead of executing them against the database.' },
    { q: 'A title contains a comma, like <code>Wuthering Heights, a novel</code>. How do you write it in the CSV?', options: ['Escape the comma with \\', 'Enclose the text in double quotes', 'It can\'t contain commas'], answer: 1,
      why: 'If texts contain commas, line breaks or trailing whitespaces, enclose them in double quotes; double quotes inside are escaped by doubling them.' },
  ], { href: 'https://cap.cloud.sap/docs/guides/databases/initial-data' });
}
