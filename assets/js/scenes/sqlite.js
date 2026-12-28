// Scene: Using SQLite for Development. A developer sets up @cap-js/sqlite, starts cds watch
// against an in-memory database or deploys a persistent db.sqlite file, and (since @sap/cds 10.1.0)
// uses the sqlite:memory preset in production. Commands, log lines, config and the bookshop CSV
// files follow capire (guides/databases/sqlite). Node.js only.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const SQ = 'https://cap.cloud.sap/docs/guides/databases/sqlite';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 207, title: 'Jane Eyre', stock: 11 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 252, title: 'Eleonora', stock: 555 },
  { ID: 271, title: 'Catweazle', stock: 22 },
];
const CHANGED = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 11 } : b));
const ADDED = { ID: 272, title: 'New book', stock: 5 };

const CSV = ['sap.capire.bookshop-Authors.csv', 'sap.capire.bookshop-Books.csv', 'sap.capire.bookshop-Books.texts.csv', 'sap.capire.bookshop-Genres.csv'];

const TERM = `cds add sqlite
npm add @cap-js/sqlite -D
cds watch
cds deploy`;

const cfgFor = (db) => {
  if (db === 'file') return `{ "cds": { "requires": {
   "db": {
      "kind": "sqlite",
      "credentials": { "url": "db.sqlite" }
   }
}}}`;
  if (db === 'preset') return `{ "cds": { "requires": {
   "db": "sqlite:memory"
}}}`;
  return `{
  "devDependencies": {
    "@cap-js/sqlite": "..."
  }
}
// no cds.requires.db needed:
// the plugin configures an in-memory
// database for the development profile`;
};

const MEM_LOG = `[cds] - connect to db > sqlite { url: ':memory:' }
${CSV.map((f) => `  > init from db/data/${f}`).join('\n')}
/> successfully deployed to in-memory database.`;
const FILE_DEPLOY_LOG = `/> successfully deployed to db.sqlite`;
const FILE_WATCH_LOG = `[cds] - connect to db > sqlite { url: 'db.sqlite' }`;

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'your CAP Node.js project', outCaption: 'Runs a command', inCaption: 'Shows the result', grow: 1, min: 190,
    info: { what: 'You, in the project folder, running <code>cds</code> or <code>npm</code> commands.', like: 'Telling the workshop which bench to set up.',
      capire: 'We strongly recommend using this option as much as possible during development and testing.', href: SQ } },
  { id: 'cds', kind: 'service', title: 'cds', sub: '@cap-js/sqlite', grow: 2.6,
    info: { what: 'The CAP tooling and runtime, with the <code>@cap-js/sqlite</code> database package plugged in.', like: 'The workshop crew and the plug-in bench they use.',
      capire: 'CAP provides extensive support for SQLite, which allows projects to speed up development by magnitudes at minimized costs.', href: SQ },
    stations: [
      { id: 'pkg', title: 'setup', code: '@cap-js/sqlite', does: 'Adds the package, configures itself',
        info: { what: 'The database package. <code>cds add sqlite</code> or <code>npm add</code> puts it into your project; as a <code>cds-plugin</code> it then configures an in-memory database for development.', like: 'A plug-in bench: plug it in and it sets itself up.',
          capire: 'The <code>@cap-js/sqlite</code> package uses the <code>cds-plugin</code> technique to auto-configure your application for using an in-memory SQLite database by default for the development profile. No further configuration is necessary.', href: `${SQ}#manual-setup-for-nodejs` } },
      { id: 'cfg', title: 'cds.requires.db', code: 'url', does: 'Picks in-memory or a file',
        info: { what: 'Which database to connect to: <code>:memory:</code> by default in development, a file such as <code>db.sqlite</code> when you specify a filename, or the <code>sqlite:memory</code> preset.', like: 'The address on the delivery note: a whiteboard, or a filing cabinet.',
          capire: 'Specify a database filename in your <code>db</code> configuration as follows:', code: '"db": {\n  "kind": "sqlite",\n  "credentials": { "url": "db.sqlite" }\n}', href: `${SQ}#using-persistent-databases` } },
      { id: 'init', title: 'deploy', code: 'init from db/data', does: 'Creates tables, loads the CSV data',
        info: { what: 'Creates the tables from your model and fills them from the CSV files. For in-memory databases this happens on the fly at each start; for a file it is <code>cds deploy</code>.', like: 'Building the shelves and stocking them.',
          capire: 'Node.js projects don\'t require any build steps to prepare SQLite usage. Instead all necessary artifacts are created on-the-fly when running <code>cds watch</code>.', href: `${SQ}#in-cap-nodejs-projects` } },
      { id: 'log', title: 'log', code: '[cds] - connect to db', lane: 'out', does: 'Reports where the data went',
        info: { what: 'The log lines that tell you which database the app connected to and what was loaded.', like: 'The foreman calling out what was done.',
          capire: 'Instead all necessary artifacts are created on-the-fly when running <code>cds watch</code>, indicated by the log output like this:', href: `${SQ}#in-cap-nodejs-projects` } },
    ] },
  { id: 'db', kind: 'db', title: 'SQLite', sub: ':memory: or db.sqlite', grow: 1.6, min: 260, inCaption: 'Tables and data in', outCaption: 'Done',
    info: { what: 'The SQLite database: in memory, gone when the app stops, or a file on disk that keeps its data.', like: 'A whiteboard you wipe every morning, or a notebook you keep.',
      capire: 'They are fast, require no setup, are automatically reset on each application start, and minimize resource usage and costs.', href: `${SQ}#using-in-memory-databases` },
    table: { name: 'sap_capire_bookshop_Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: [],
      info: { what: 'The bookshop\'s Books table, filled from <code>db/data/sap.capire.bookshop-Books.csv</code>. Only three columns are shown.', like: 'One shelf of the shop.' } } },
];

const T = (rows, extra = {}) => ({ db: { rows, ...extra } });
const EMPTY = (txt = 'No database yet') => T([], { empty: txt });

function simulate(o) {
  const S = [];
  const cmd = o.command;
  const prod = o.profile === 'production';
  const code = (db = o.db) => cfgFor(db);

  // ----- setup commands
  if (cmd === 'cds add sqlite' || cmd === 'npm add @cap-js/sqlite -D') {
    const viaAdd = cmd === 'cds add sqlite';
    S.push({ at: 'term', token: { title: cmd, meta: 'command', pill: viaAdd ? 'cds add' : 'npm add', lines: [`$ ${cmd}`] }, tables: EMPTY(), file: 'term', code: [cmd],
      cap: viaAdd ? 'Run <code>cds add sqlite</code> to set up SQLite in your CAP project.' : 'Run <code>npm add @cap-js/sqlite -D</code> to set up SQLite manually for CAP Node.js projects, instead of using <code>cds add sqlite</code>.',
      simple: 'You ask for the SQLite database package.' });
    const lines = [viaAdd ? ['adds', '@cap-js/sqlite'] : ['adds', '@cap-js/sqlite (-D)']];
    if (viaAdd && o.mta) lines.push(['mta.yaml', 'adds an SQLite service']);
    S.push({ at: 'pkg', token: { title: 'package', meta: viaAdd ? 'cds add' : 'npm', pill: '@cap-js/sqlite', lines }, ghosts: { term: { title: cmd, meta: 'sent' } }, notes: { pkg: 'Package added' }, tables: EMPTY(), file: 'pkg', code: ['@cap-js/sqlite'],
      cap: viaAdd ? `For CAP Node.js projects, <code>cds add sqlite</code> adds the <code>@cap-js/sqlite</code> package.${o.mta ? ' If MTA deployment is used, it adds an SQLite service to the <code>mta.yaml</code> file.' : ''}`
        : `The package goes in as a dev dependency.${o.mta ? ' capire recommends <code>cds add sqlite</code> because it also covers requisite additions for MTA deployment; this command only adds the package.' : ''}`,
      simple: viaAdd && o.mta ? 'The package goes in, and the deployment file gets an SQLite entry.' : 'The package goes into your project.' });
    const out = viaAdd ? (o.mta ? 'added @cap-js/sqlite and an SQLite service in mta.yaml' : 'added @cap-js/sqlite') : 'added @cap-js/sqlite as a dev dependency';
    S.push({ at: 'term:back', route: 'direct', token: { title: 'done', meta: 'no config needed', pill: 'done', lines: ['@cap-js/sqlite installed', 'plug & play: in-memory', 'for development'] }, ghosts: { term: { title: cmd, meta: 'sent' } }, dim: ['cfg', 'init', 'log'], tables: EMPTY(), file: 'pkg', code: ['no cds.requires.db needed'],
      cap: 'The <code>@cap-js/sqlite</code> package uses the <code>cds-plugin</code> technique to auto-configure an in-memory SQLite database by default for the development profile. No further configuration is necessary.',
      simple: 'Done. Nothing else to set up.' });
    return { steps: S, outcome: out, tone: 'ok', code: code('default') };
  }

  if (prod && o.db !== 'preset') throw new LabError('capire\'s SQLite guide: the plugin auto-configures an in-memory database for the development profile, and SQLite is not fit for production as the primary database. For production edge cases it describes only the sqlite:memory preset. Pick that preset, or the development profile.');

  // ----- cds deploy
  if (cmd === 'cds deploy') {
    if (o.db !== 'file') throw new LabError('capire\'s SQLite guide uses cds deploy for persistent databases: specify a database filename first (db.sqlite). For in-memory databases the artifacts are created on the fly by cds watch.');
    S.push({ at: 'term', token: { title: 'cds deploy', meta: 'command', pill: 'cds deploy', lines: ['$ cds deploy'] }, tables: EMPTY('No db.sqlite yet'), file: 'term', code: ['cds deploy'],
      cap: 'For a persistent database, the database is deployed and initialized by <code>cds deploy</code> and not by the CAP runtimes.', simple: 'You ask to build the database file.' });
    S.push({ at: 'cfg', token: { title: 'db', meta: 'cds.requires.db', pill: 'db.sqlite', lines: [['kind', 'sqlite'], ['url', 'db.sqlite']] }, ghosts: { term: { title: 'cds deploy', meta: 'sent' } }, notes: { cfg: 'url: db.sqlite' }, tables: EMPTY('No db.sqlite yet'), file: 'pkg', code: ['"url": "db.sqlite"'],
      cap: 'The <code>db</code> configuration specifies a database filename, so the target is the file <code>db.sqlite</code>.', simple: 'It looks up where the file should go.' });
    const rows = o.csvChanged ? [...BOOKS, ADDED] : BOOKS;
    S.push({ at: 'init', token: { title: 'deploy', meta: 'model + CSV', pill: 'deploy', lines: ['create tables', ...CSV.slice(0, 2).map((f) => `init from ${f.replace('sap.capire.bookshop-', '…')}`), '…'] }, ghosts: { term: { title: 'cds deploy', meta: 'sent' } }, tables: EMPTY('No db.sqlite yet'), file: 'pkg', code: [],
      cap: 'The tables are created from the model and filled from the CSV files in <code>db/data</code>.', simple: 'It builds the shelves and stocks them.' });
    S.push({ at: 'db', token: { title: 'db.sqlite', meta: 'file', pill: 'tables', lines: [`${rows.length} books written`] }, ghosts: { term: { title: 'cds deploy', meta: 'sent' } }, active: ['init'], tables: T(rows, { fresh: rows.map((r) => r.ID) }), file: 'pkg', code: [],
      cap: 'The data lands in the file <code>db.sqlite</code>, where it stays after the command ends.', simple: 'The books are written into a file.' });
    S.push({ at: 'db:back', token: { title: 'deployed', meta: 'db.sqlite', pill: 'done', lines: ['tables and data in place'] }, ghosts: { term: { title: 'cds deploy', meta: 'sent' } }, active: ['init'], tables: T(rows), file: 'log', code: [], cap: 'Deployment is done.', simple: 'Done.' });
    S.push({ at: 'log', token: { title: 'log', meta: 'cds deploy', pill: 'log', lines: [FILE_DEPLOY_LOG] }, ghosts: { term: { title: 'cds deploy', meta: 'sent' } }, tables: T(rows), file: 'log', code: ['successfully deployed'],
      cap: 'The command reports where it deployed to. Remember to always redeploy your database whenever you change your models or your data.', simple: 'It tells you the file is ready.' });
    S.push({ at: 'term:back', token: { title: 'result', meta: 'db.sqlite', pill: 'deployed', lines: [FILE_DEPLOY_LOG] }, ghosts: { term: { title: 'cds deploy', meta: 'sent' } }, tables: T(rows), file: 'log', code: ['successfully deployed'],
      cap: 'Your terminal shows the result. Now <code>cds watch</code> connects to this file.', simple: 'Your database file is ready to use.' });
    return { steps: S, outcome: 'deployed to db.sqlite', tone: 'ok', code: code(), logs: FILE_DEPLOY_LOG };
  }

  // ----- cds watch
  const g = { term: { title: 'cds watch', meta: 'sent' } };
  if (o.db === 'file') {
    if (!o.deployed) throw new LabError('With a file-based database, the database is deployed and initialized by cds deploy and not by the CAP runtimes. capire doesn\'t say what cds watch shows before that, so run cds deploy first (tick "cds deploy already ran").');
    const before = o.changed ? CHANGED : BOOKS;
    S.push({ at: 'term', token: { title: 'cds watch', meta: o.changed ? 'restart' : 'command', pill: 'cds watch', lines: ['$ cds watch'] }, tables: T(before, o.changed ? { cells: { 201: ['stock'] } } : {}), file: 'term', code: ['cds watch'],
      cap: o.changed ? 'In an earlier run, the stock of book 201 changed from 12 to 11. Now the app starts again with <code>cds watch</code>.' : 'You start the app with <code>cds watch</code>. <code>db.sqlite</code> was deployed with <code>cds deploy</code> before.',
      simple: o.changed ? 'You start the app again after changing a book.' : 'You start the app.' });
    S.push({ at: 'pkg', token: { title: 'plugin', meta: '@cap-js/sqlite', pill: 'sqlite', lines: ['explicit db config', 'found'] }, ghosts: g, notes: { pkg: 'Uses your config' }, tables: T(before), file: 'pkg', code: ['"kind": "sqlite"'],
      cap: 'Your <code>db</code> configuration names a file, so the default in-memory database is not used.', simple: 'It sees you asked for a file.' });
    S.push({ at: 'cfg', token: { title: 'db', meta: 'cds.requires.db', pill: 'db.sqlite', lines: [['url', 'db.sqlite']] }, ghosts: g, notes: { cfg: 'url: db.sqlite' }, tables: T(before), file: 'pkg', code: ['"url": "db.sqlite"'],
      cap: 'The app connects to the file <code>db.sqlite</code>.', simple: 'It opens the file.' });
    const stale = !!o.csvChanged;
    S.push({ at: 'db', route: 'direct', token: { title: 'connect', meta: 'db.sqlite', pill: 'connect', lines: ['no init by the runtime', stale ? 'new CSV row not loaded' : 'existing data used'] }, ghosts: g, dim: ['init'], notes: { init: 'Not run: cds deploy does it' }, active: ['cfg'], tables: T(before, { hi: before.map((r) => r.ID) }), file: 'log', code: ['connect to db'],
      cap: `With persistent databases, the database is deployed and initialized by <code>cds deploy</code> and not by the CAP runtimes, so nothing is loaded at start${o.changed ? ' and the changed stock of 11 is still there' : ''}.${stale ? ' The CSV file changed since the last deploy, but the new row is not in the file.' : ''}`,
      simple: stale ? 'The file still has the old data: the new CSV row is missing.' : o.changed ? 'The file still has your change.' : 'The data from the file is used as it is.' });
    S.push({ at: 'db:back', token: { title: 'connected', meta: 'db.sqlite', pill: 'ok', lines: [`${before.length} books in the file`] }, ghosts: g, active: ['cfg'], tables: T(before), file: 'log', code: [], cap: 'The connection is up.', simple: 'Connected.' });
    S.push({ at: 'log', token: { title: 'log', meta: 'cds watch', pill: 'log', lines: [FILE_WATCH_LOG] }, ghosts: g, tables: T(before), file: 'log', code: ['connect to db'],
      cap: stale ? 'Remember to always redeploy your database whenever you change your models or your data. Just run <code>cds deploy</code> again to do so.' : 'The log names the file the app connected to.',
      simple: stale ? 'Run cds deploy again to bring in the new data.' : 'The log says which file is used.' });
    S.push({ at: 'term:back', token: { title: 'log', meta: 'db.sqlite', pill: stale ? 'redeploy' : 'kept', lines: [FILE_WATCH_LOG] }, ghosts: g, tables: T(before), file: 'log', code: ['connect to db'],
      cap: stale ? 'The app runs on the old data until you redeploy.' : `A persistent database keeps its data between starts${o.changed ? ': stock is still 11' : ''}.`, simple: stale ? 'Old data until you redeploy.' : 'Your data is kept.' });
    return { steps: S, outcome: stale ? 'db.sqlite: redeploy needed' : 'db.sqlite: data kept', tone: stale ? 'fail' : 'ok', code: code(), logs: FILE_WATCH_LOG, stock: before[0].stock };
  }

  if (o.db === 'preset') {
    S.push({ at: 'term', token: { title: 'cds watch', meta: prod ? 'production profile' : 'command', pill: 'cds watch', lines: ['$ cds watch', ...(prod ? ['profile: production'] : [])] }, tables: EMPTY(), file: 'term', code: ['cds watch'],
      cap: `The app starts${prod ? ' in the production profile' : ''}. The configuration sets <code>"db": "sqlite:memory"</code>.`, simple: 'You start the app.' });
    S.push({ at: 'pkg', token: { title: 'preset', meta: '@sap/cds 10.1.0', pill: 'sqlite:memory', lines: [['db', '"sqlite:memory"']] }, ghosts: g, notes: { pkg: 'Preset' }, tables: EMPTY(), file: 'pkg', code: ['"sqlite:memory"'],
      cap: 'Since <code>@sap/cds</code> 10.1.0, the <code>sqlite:memory</code> preset runs an in-memory SQLite database in all profiles, including production.', simple: 'A ready-made setting picks an in-memory database, even in production.' });
    S.push({ at: 'cfg', token: { title: 'db', meta: 'all profiles', pill: ':memory:', lines: ['in-memory SQLite', prod ? 'also in production' : 'in every profile'] }, ghosts: g, notes: { cfg: 'In memory' }, tables: EMPTY('In memory'), file: 'pkg', code: ['"sqlite:memory"'],
      cap: 'capire names edge cases such as using SQLite as in-memory caches, not as the primary database of a business application.', simple: 'Good for a cache, not for your main data.' });
    S.push({ at: 'term:back', route: 'direct', token: { title: 'running', meta: 'in-memory', pill: 'in memory', lines: ['in-memory SQLite', prod ? 'in production' : ''] }, ghosts: g, dim: ['init', 'log'], tables: EMPTY('In memory'), file: 'pkg', code: [],
      cap: 'The app runs with an in-memory SQLite database. capire doesn\'t describe the log or data loading for the preset, so the picture leaves them out.', simple: 'The app runs with a database in memory.' });
    return { steps: S, outcome: prod ? 'in-memory in production' : 'in-memory (sqlite:memory preset)', tone: 'ok', code: code() };
  }

  // default: plug & play in-memory, development profile
  if (o.csvChanged && !o.changed) { /* a changed CSV is simply loaded at the next start */ }
  const startRows = o.changed ? CHANGED : [];
  S.push({ at: 'term', token: { title: 'cds watch', meta: o.changed ? 'restart' : 'command', pill: 'cds watch', lines: ['$ cds watch'] }, tables: o.changed ? T(CHANGED, { cells: { 201: ['stock'] } }) : EMPTY(), file: 'term', code: ['cds watch'],
    cap: o.changed ? 'In the running app, the stock of book 201 changed from 12 to 11. Now <code>cds watch</code> restarts the app.' : 'You start the app with <code>cds watch</code>. There is no <code>db</code> configuration in <code>package.json</code>.',
    simple: o.changed ? 'You changed a book, and the app restarts.' : 'You start the app.' });
  S.push({ at: 'pkg', token: { title: 'plugin', meta: 'cds-plugin', pill: 'plug & play', lines: ['development profile:', 'in-memory SQLite'] }, ghosts: g, notes: { pkg: 'Auto-configures' }, tables: o.changed ? EMPTY('Gone with the old process') : EMPTY(), file: 'pkg', code: ['the plugin configures an in-memory'],
    cap: `The <code>@cap-js/sqlite</code> package uses the <code>cds-plugin</code> technique to auto-configure an in-memory SQLite database by default for the development profile.${o.changed ? ' The old in-memory database went away with the old process.' : ''}`,
    simple: o.changed ? 'The old database in memory is gone. A new one is set up.' : 'The plugin sets up a database in memory by itself.' });
  S.push({ at: 'cfg', token: { title: 'db', meta: 'default', pill: ':memory:', lines: [['kind', 'sqlite'], ['url', "':memory:'"]] }, ghosts: g, notes: { cfg: "url: ':memory:'" }, tables: EMPTY('Empty, in memory'), file: 'log', code: ["url: ':memory:'"],
    cap: 'It connects to an in-memory database: the log shows <code>connect to db > sqlite { url: \':memory:\' }</code>.', simple: 'It connects to the database in memory.' });
  S.push({ at: 'init', token: { title: 'init', meta: 'on the fly', pill: 'init', lines: CSV.map((f) => `> ${f.replace('sap.capire.bookshop-', '…')}`) }, ghosts: g, notes: { init: 'No build step' }, tables: EMPTY('Empty, in memory'), file: 'log', code: CSV.map((f) => f),
    cap: 'Node.js projects don\'t require any build steps to prepare SQLite usage. Instead all necessary artifacts are created on-the-fly when running <code>cds watch</code>.', simple: 'The shelves are built and filled from the CSV files.' });
  const rows = o.csvChanged ? [...BOOKS, ADDED] : BOOKS;
  S.push({ at: 'db', token: { title: 'tables', meta: ':memory:', pill: 'Books', lines: [`${rows.length} books from the CSV`] }, ghosts: g, active: ['init'], tables: T(rows, o.changed ? { fresh: rows.map((r) => r.ID), cells: { 201: ['stock'] }, old: { 201: { stock: 11 } } } : { fresh: rows.map((r) => r.ID) }), file: 'log', code: ['sap.capire.bookshop-Books.csv'],
    cap: o.changed ? 'In-memory databases are automatically reset on each application start: book 201 is back to its stock of 12 from the CSV file.' : `The Books table is filled from <code>db/data/sap.capire.bookshop-Books.csv</code>${o.csvChanged ? ', including the row you just added to the CSV file' : ''}.`,
    simple: o.changed ? 'Your change is gone: the book is back to 12.' : 'The books appear in the table.' });
  S.push({ at: 'db:back', token: { title: 'deployed', meta: ':memory:', pill: 'done', lines: ['tables and data in place'] }, ghosts: g, active: ['init'], tables: T(rows), file: 'log', code: [], cap: 'Deployment to the in-memory database is done.', simple: 'Done.' });
  S.push({ at: 'log', token: { title: 'log', meta: 'cds watch', pill: 'log', lines: ['/> successfully deployed', '   to in-memory database.'] }, ghosts: g, tables: T(rows), file: 'log', code: ['successfully deployed'],
    cap: 'The log ends with <code>/> successfully deployed to in-memory database.</code>', simple: 'The log says it worked.' });
  S.push({ at: 'term:back', token: { title: 'log', meta: 'in-memory', pill: o.changed ? 'reset' : 'ready', lines: ["connect to db > sqlite", "  { url: ':memory:' }", `> init from ${CSV.length} CSV files`, '/> successfully deployed'] }, ghosts: g, tables: T(rows), file: 'log', code: ['connect to db'],
    cap: 'Using in-memory databases is the most recommended option for local inner-loop development as well as for test pipelines.', simple: 'Your app is ready, with fresh data.' });
  return { steps: S, outcome: o.changed ? 'in-memory: reset to CSV data' : 'in-memory: deployed from CSV', tone: 'ok', code: code(), logs: MEM_LOG, stock: 12 };
}

const DEF = { command: 'cds watch', db: 'default', profile: 'development', mta: false, deployed: false, changed: false, csvChanged: false };
const PRESETS = [
  { label: 'cds add sqlite', values: { command: 'cds add sqlite' }, expect: 'added @cap-js/sqlite', note: 'For CAP Node.js projects, it adds the <code>@cap-js/sqlite</code> package.' },
  { label: 'cds add sqlite, MTA project', values: { command: 'cds add sqlite', mta: true }, expect: 'added @cap-js/sqlite and an SQLite service in mta.yaml', note: 'If MTA deployment is used, it adds an SQLite service to the <code>mta.yaml</code> file.' },
  { label: 'Manual setup with npm', values: { command: 'npm add @cap-js/sqlite -D' }, expect: 'added @cap-js/sqlite as a dev dependency', note: 'No further configuration is necessary.' },
  { label: 'cds watch, in memory', values: {}, expect: 'in-memory: deployed from CSV', note: 'Artifacts are created on the fly.' },
  { label: 'Restart after changing data', values: { changed: true }, expect: 'in-memory: reset to CSV data', note: 'In-memory databases are automatically reset on each application start.' },
  { label: 'cds deploy to db.sqlite', values: { command: 'cds deploy', db: 'file' }, expect: 'deployed to db.sqlite', note: 'The database is deployed and initialized by <code>cds deploy</code>.' },
  { label: 'cds watch on db.sqlite', values: { db: 'file', deployed: true, changed: true }, expect: 'db.sqlite: data kept', note: 'A persistent database keeps its data.' },
  { label: 'CSV changed, not redeployed', values: { db: 'file', deployed: true, csvChanged: true }, expect: 'db.sqlite: redeploy needed', note: 'Redeploy whenever you change your models or your data.' },
  { label: 'sqlite:memory in production', values: { db: 'preset', profile: 'production' }, expect: 'in-memory in production', note: 'Since @sap/cds 10.1.0.' },
];

function scenarios() {
  return {
    add: simulate({ ...DEF, command: 'cds add sqlite', mta: true }).steps,
    memory: simulate(DEF).steps,
    restart: simulate({ ...DEF, changed: true }).steps,
    deploy: simulate({ ...DEF, command: 'cds deploy', db: 'file' }).steps,
    file: simulate({ ...DEF, db: 'file', deployed: true, changed: true }).steps,
    prod: simulate({ ...DEF, db: 'preset', profile: 'production' }).steps,
  };
}
const SC_DEF = {
  add: { ...DEF, command: 'cds add sqlite', mta: true }, memory: DEF, restart: { ...DEF, changed: true },
  deploy: { ...DEF, command: 'cds deploy', db: 'file' }, file: { ...DEF, db: 'file', deployed: true, changed: true }, prod: { ...DEF, db: 'preset', profile: 'production' },
};

export function mountSqlite(stage) {
  const choices = stage.querySelector('#sq-choices');
  const flow = new Flow(stage.querySelector('#sq-flow'), { actors: ACTORS, label: 'Setting up and starting SQLite in a CAP Node.js project' });
  const code = codePanel(stage.querySelector('#sq-code'), [
    { id: 'term', label: 'terminal', lang: 'text', code: TERM },
    { id: 'pkg', label: 'package.json', lang: 'js', code: cfgFor('default') },
    { id: 'log', label: 'log', lang: 'text', code: MEM_LOG },
  ], { label: 'Commands, configuration and log' });
  const S = scenarios();
  let steps = S.memory;
  flow.reserve(Object.values(S).flat());
  const logFor = (v) => (v.command === 'cds deploy' ? FILE_DEPLOY_LOG : v.db === 'file' ? FILE_WATCH_LOG : MEM_LOG);
  function load(v) { code.setCode('pkg', cfgFor(v.command.includes('add') ? 'default' : v.db)); code.setCode('log', logFor(v)); }
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'term', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'SQLite flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    load(SC_DEF[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the command, the db configuration and the profile',
    intro: 'Pick a command and a <code>db</code> configuration, then run it and watch where the data goes.',
    fields: [
      { id: 'command', label: 'Command', type: 'select', options: ['cds add sqlite', 'npm add @cap-js/sqlite -D', 'cds watch', 'cds deploy'] },
      { id: 'db', label: 'cds.requires.db', type: 'select', options: [['default', 'none (plug & play default)'], ['file', 'kind sqlite, url db.sqlite'], ['preset', '"sqlite:memory" preset']] },
      { id: 'profile', label: 'Profile', type: 'select', options: ['development', 'production'] },
      { id: 'mta', label: 'Project uses MTA deployment', type: 'toggle' },
      { id: 'deployed', label: '<code>cds deploy</code> already ran', type: 'toggle' },
      { id: 'changed', label: 'Book 201\'s stock changed to 11 in an earlier run', type: 'toggle' },
      { id: 'csvChanged', label: 'Added a row to the Books CSV file since', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'sq-keep', title: 'Keep your changes',
        task: 'Book 201\'s stock changed to 11 in an earlier run. Start <code>cds watch</code> so that the 11 is still there.',
        start: { changed: true }, outcome: 'db.sqlite: data kept',
        check: (v) => (v.changed ? true : 'Keep the earlier change ticked.'),
        hint: 'In-memory databases reset on every start. Which database keeps its data?', solution: { changed: true, db: 'file', deployed: true },
        done: 'A file-based SQLite database is deployed by <code>cds deploy</code> and keeps its data between starts.' },
      { id: 'sq-prod', title: 'SQLite in production',
        task: 'Start the app in the <code>production</code> profile with an in-memory SQLite database, for example as a cache.',
        start: { profile: 'production' }, outcome: 'in-memory in production',
        hint: 'Since @sap/cds 10.1.0 there is a preset for this.', solution: { profile: 'production', db: 'preset' },
        done: 'The <code>sqlite:memory</code> preset runs an in-memory SQLite database in all profiles, including production.' },
      { id: 'sq-mta', title: 'One step for an MTA project',
        task: 'This project uses MTA deployment. Set up SQLite so that <code>mta.yaml</code> gets its SQLite service too.',
        start: { command: 'npm add @cap-js/sqlite -D', mta: true }, outcome: 'added @cap-js/sqlite and an SQLite service in mta.yaml',
        hint: 'Which command does capire recommend?', solution: { command: 'cds add sqlite', mta: true },
        done: '<code>cds add sqlite</code> covers requisite additions for MTA deployment, if applicable.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(v);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="memory"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>cds add sqlite</code> add to a CAP Node.js project?', options: ['A Maven dependency', 'The <code>@cap-js/sqlite</code> package', 'A db.sqlite file'], answer: 1,
      why: 'For CAP Node.js projects, it adds the <code>@cap-js/sqlite</code> package. The Maven dependency is for CAP Java projects.' },
    { q: 'After <code>npm add @cap-js/sqlite -D</code>, what else do you configure for development?', options: ['Nothing', 'cds.requires.db with a URL', 'A build step'], answer: 0,
      why: 'The package uses the <code>cds-plugin</code> technique to auto-configure an in-memory SQLite database by default for the development profile. No further configuration is necessary.' },
    { q: 'You change data in the app, then restart <code>cds watch</code> with the in-memory default. What happens?', options: ['The change is kept', 'The database is reset and loaded from the CSV files again', 'The app fails to start'], answer: 1,
      why: 'In-memory databases are automatically reset on each application start.' },
    { q: 'Who deploys and initializes a persistent <code>db.sqlite</code>?', options: ['The CAP runtime at each start', '<code>cds deploy</code>', 'The SQLite plugin, on first query'], answer: 1,
      why: 'In this case, the database is deployed and initialized by <code>cds deploy</code> and not by the CAP runtimes. Redeploy whenever you change your models or your data.' },
    { q: 'Why is SQLite not fit as the primary database in production?', options: ['Lack of support', 'Server clusters share one database, and SQLite has limited support for concurrent access', 'It can\'t store strings'], answer: 1,
      why: 'Cloud applications are usually served by server clusters connected to a shared database, and SQLite only has limited support for concurrent database access due to its very coarse lock granularity.' },
  ], { href: SQ });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#sq-flow'));
  }
  return { flow, player };
}
