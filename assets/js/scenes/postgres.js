// Scene: Using PostgreSQL as an actor flow. cds deploy with the [pg] profile resolves
// @cap-js/postgres and its credentials, reads the formerly deployed model from cds_model,
// calculates the delta to the current model, runs CREATE/ALTER statements, fills in CSV data
// and stores the new model. Allowed and disallowed changes follow capire's Limitations; --dry,
// --script and --model-only follow their sections.
// Source: guides/databases/postgres (Setup, Service Bindings in Node.js, Deployment, Schema
// Evolution, Dry-Run Offline, Generate Scripts, Migration from cds-pg).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const PG = 'https://cap.cloud.sap/docs/guides/databases/postgres';
const TB = 'sap_capire_bookshop_Books';

const START = [
  { column: 'ID', type: 'INTEGER' },
  { column: 'title', type: 'VARCHAR(111)' },
  { column: 'stock', type: 'INTEGER' },
  { column: 'price', type: 'DECIMAL(9,2)' },
];

const CREDS = `// cds env requires.db --profile pg
{
  impl: '@cap-js/postgres',
  dialect: 'postgres',
  kind: 'postgres',
  credentials: {
    host: 'localhost', port: 5432,
    user: 'postgres', password: 'postgres',
    database: 'postgres'
  }
}`;

function modelFor(v) {
  const L = ['entity Books { ...', `   title : localized String(${v.titleLen});${v.titleLen !== 111 ? `  //> from 111` : ''}`, `   stock : ${v.stockType};${v.stockType !== 'Integer' ? '  //> from Integer' : ''}`];
  if (!v.removePrice) L.push('   price : Decimal(9,2);');
  else L.push('   // price removed');
  if (v.addFoo) L.push('   foo : Association to Foo;      //> add a new relationship');
  if (v.addBar) L.push('   bar : String;                  //> add a new element');
  L.push('}');
  if (v.addFoo) L.push('entity Foo { key ID: UUID }       //> add a new entity');
  return L.join('\n');
}
function cmdFor(mode) {
  return { deploy: 'cds deploy --profile pg', dry: 'cds deploy --dry --delta-from cds-model.csn --out delta.sql', script: 'cds deploy --script --delta-from cds-model.csn --out delta_script.sql', model: 'cds deploy --model-only --profile pg' }[mode];
}

const ACTORS = [
  { id: 'dev', kind: 'user', title: 'Developer', sub: 'terminal', outCaption: 'Runs', inCaption: 'Done', grow: 0.8, min: 150,
    info: { what: 'You, with <code>@cap-js/postgres</code> installed and PostgreSQL running locally in Docker (<code>docker-compose -f pg.yml up -d</code>).',
      like: 'A shopkeeper rearranging the shelves after the stock list changed.',
      capire: 'The <code>@cap-js/postgres</code> package uses <code>cds-plugin</code> technique to auto-configure your application and use a PostgreSQL database for production.', href: `${PG}#auto-wired-configuration-in-nodejs` } },
  { id: 'env', kind: 'service', title: 'cds.env', sub: '[pg] profile', grow: 1.05,
    info: { what: 'The effective configuration. The <code>[pg]</code> profile of <code>@cap-js/postgres</code> comes with default credentials that match capire\'s Docker setup.', like: 'The address book: which shop, which key.',
      capire: 'The <code>@cds-js/postgres</code> comes with default credentials under profile <code>[pg]</code> that match the defaults used in the docker setup.', href: `${PG}#using-defaults-with-pg-profile-1` },
    stations: [
      { id: 'profile', title: 'requires.db', code: "kind: 'postgres'", does: 'Picks Postgres and its credentials',
        info: { what: '<code>cds.requires.db</code> resolves to the PostgreSQL service and its credentials, from the profile, a private <code>~/.cdsrc.json</code>, or a project <code>.env</code> file.',
          like: 'Looking up the address before you drive there.',
          capire: 'For local development provide the credentials using a suitable <code>cds env</code> technique.', code: CREDS, href: `${PG}#configure-service-bindings-in-nodejs` } },
    ] },
  { id: 'dep', kind: 'service', title: 'cds deploy', sub: 'schema evolution', grow: 1.9,
    info: { what: 'Deploys the model. When you redeploy after changing your CDS models, automatic schema evolution is applied.', like: 'Rearranging the shelves without throwing away the goods.',
      capire: 'When redeploying after you changed your CDS models, like adding fields, automatic schema evolution is applied.', href: `${PG}#schema-evolution` },
    stations: [
      { id: 'read', title: 'read', code: 'cds_model', does: 'Reads the formerly deployed model',
        info: { what: 'Reads a CSN of a former deployment from table <code>cds_model</code>. With <code>--delta-from</code>, it reads a CSN file instead.', like: 'Looking at last month\'s shelf plan.', href: `${PG}#schema-evolution` } },
      { id: 'delta', title: 'delta', code: 'former vs current', does: 'Works out what changed',
        info: { what: 'Calculates the delta to the current model. Automatic schema evolution only allows changes without potential data loss.',
          like: 'Comparing the old plan with the new one, and refusing to bin anything.',
          capire: 'Automatic schema evolution only allows changes without potential data loss.', href: `${PG}#limitations` } },
      { id: 'ddl', title: 'DDL', code: 'CREATE, ALTER', does: 'Runs statements, stores the model',
        info: { what: 'Generates and runs DDL: CREATE TABLE for new entities, ALTER TABLE for new or changed elements, DROP and CREATE VIEW for affected views. Then UPSERTs CSV data and stores the current model in <code>cds_model</code>.',
          like: 'Moving the shelves, restocking, and filing the new plan.', href: `${PG}#schema-evolution` } },
    ] },
  { id: 'db', kind: 'db', title: 'PostgreSQL', sub: 'localhost:5432', grow: 1.5, min: 260, inCaption: 'DDL in', outCaption: 'Done',
    info: { what: 'Your PostgreSQL database, here the Docker container from capire\'s <code>pg.yml</code>.', like: 'The shop floor.',
      capire: 'Manually altering the database will most likely break automatic schema evolution!', href: `${PG}#using-docker` },
    table: { name: TB, key: 'column', columns: ['column', 'type'], rows: START,
      info: { what: 'Some columns of the Books table, with their PostgreSQL types.', like: 'The labels on the shelves.' } } },
];

/* ---------- the simulation ---------- */

function simulate(v) {
  const n = Number(v.titleLen);
  if (!Number.isInteger(n) || n < 1 || n > 5000) throw new LabError('Give the title length as a whole number from 1 to 5000.');
  if (!['deploy', 'dry', 'script', 'model'].includes(v.mode) || !['Integer', 'Int64', 'String'].includes(v.stockType)) throw new LabError('Pick one of the options offered.');
  v = { ...v, titleLen: n };
  if (v.mode === 'script' && v.stockType === 'String') throw new LabError('capire\'s --script example shows lossy statements for a removed element and a reduced length. A type change to String isn\'t shown, so the picture doesn\'t guess its statement.');
  const changes = [];
  if (n > 111) changes.push({ ok: true, what: `title: String(111) to String(${n})`, sql: [`ALTER TABLE ${TB} ALTER title TYPE VARCHAR(${n});`, `ALTER TABLE ${TB}_texts ALTER title TYPE VARCHAR(${n});`], col: 'title', type: `VARCHAR(${n})` });
  if (n < 111) changes.push({ ok: false, what: `title: length 111 to ${n}`, sql: ['-- [WARNING] this statement could be lossy: length reduction of element "title"', `ALTER TABLE ${TB} ALTER title TYPE VARCHAR(${n});`], col: 'title', type: `VARCHAR(${n})` });
  if (v.stockType === 'Int64') changes.push({ ok: true, what: 'stock: Integer to Int64', sql: [`ALTER TABLE ${TB} ALTER stock TYPE BIGINT;`], col: 'stock', type: 'BIGINT' });
  if (v.stockType === 'String') changes.push({ ok: false, what: 'stock: Integer to String', sql: ['-- [WARNING] this statement could be lossy', `ALTER TABLE ${TB} ALTER stock TYPE VARCHAR(255);`], col: 'stock', type: 'VARCHAR(255)' });
  if (v.addFoo) changes.push({ ok: true, what: 'new association foo, new entity Foo', sql: [`ALTER TABLE ${TB} ADD foo_ID VARCHAR(36);`, 'CREATE TABLE sap_capire_bookshop_Foo (', '  ID VARCHAR(36) NOT NULL,', '  PRIMARY KEY(ID)', ');'], add: { column: 'foo_ID', type: 'VARCHAR(36)' } });
  if (v.addBar) changes.push({ ok: true, what: 'new element bar', sql: [`ALTER TABLE ${TB} ADD bar VARCHAR(255);`], add: { column: 'bar', type: 'VARCHAR(255)' } });
  if (v.removePrice) changes.push({ ok: false, what: 'price removed', sql: ['-- [WARNING] this statement is lossy', `ALTER TABLE ${TB} DROP price;`], drop: 'price' });
  const bad = changes.filter((c) => !c.ok);
  if (v.mode === 'model' && changes.length) throw new LabError('capire runs --model-only once, to prepare a former cds-pg database whose .cds models reflect the deployed state. Undo the model changes for this mode.');

  const code = { model: modelFor(v), out: '' };
  const cmd = cmdFor(v.mode);
  const S = [];
  const T = (rows = START, x = {}) => ({ db: { rows, ...x } });
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code, mode: v.mode });
  const g0 = { dev: { title: 'Ran', meta: 'terminal', lines: [cmd.length > 34 ? `${cmd.slice(0, 33)}…` : cmd] } };
  const offline = v.mode === 'dry' || v.mode === 'script';

  S.push({ at: 'dev', token: { title: 'Command', meta: offline ? 'offline' : 'profile pg', pill: offline ? `--${v.mode}` : v.mode === 'model' ? '--model-only' : 'cds deploy', lines: cmd.split(' --').map((p, i) => (i ? `  --${p}` : p)) }, tables: T(), file: 'model', code: [],
    cap: {
      deploy: 'You changed the model and run <code>cds deploy --profile pg</code>, which deploys your database as usual, with the <code>[pg]</code> profile.',
      dry: 'You captured the former model with <code>cds deploy --dry --model-only --out cds-model.csn</code>, changed your models, and now let <code>cds deploy --dry</code> generate the delta DDL statements to inspect, without touching the database.',
      script: 'You run <code>cds deploy --script</code>: essentially the same as <code>--dry</code>, but it also allows changes that could lead to data loss, as a starting point for a manual migration.',
      model: 'You migrate a database from the former <code>cds-pg</code>: <code>cds deploy --model-only</code> prepares it for schema evolution.',
    }[v.mode],
    simple: offline ? 'You ask CAP to write down the changes it would make, without making them.' : v.mode === 'model' ? 'You ask CAP to note down the current plan, without moving anything.' : 'You ask CAP to bring the database up to date with your changed model.' });

  S.push({ at: 'profile', token: { title: 'requires.db', meta: '[pg]', pill: 'cds.env', lines: [['impl', "'@cap-js/postgres'"], ['kind', "'postgres'"], ['host', "'localhost', port: 5432"]] }, ghosts: g0,
    notes: { profile: offline ? 'Dialect postgres' : 'Docker defaults' }, tables: T(), file: 'env', code: ["impl: '@cap-js/postgres'", "host: 'localhost'"],
    cap: offline ? 'The PostgreSQL service provides the dialect for the generated statements.' : 'The <code>[pg]</code> profile brings default credentials that match the Docker setup: <code>localhost:5432</code>, user and password <code>postgres</code>.',
    simple: 'CAP looks up which database to use and how to log in.' });

  if (v.mode === 'model') {
    S.push({ at: 'read', token: { title: 'cds_model', meta: 'created', pill: 'cds_model', lines: ['CREATE TABLE cds_model', "fill with cds compile '*'"] }, ghosts: g0,
      dim: ['delta', 'ddl'], notes: { read: 'Creates cds_model', delta: 'No delta', ddl: 'No DDL' }, tables: T(), file: 'model', code: [],
      cap: 'It creates the <code>cds_model</code> table in your database and fills it with the current model obtained through <code>cds compile \'*\'</code>. Important: your <code>.cds</code> models are expected to reflect the deployed state of your database.',
      simple: 'CAP writes down the current plan in the database, so next time it knows what changed.' });
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'Ready', meta: 'schema evolution', pill: 'done', lines: ['next cds deploy', 'calculates deltas'] }, ghosts: g0, tables: T(), file: 'model', code: [],
      cap: 'From now on, every <code>cds deploy</code> calculates the delta against <code>cds_model</code>. For SaaS apps, run the deployer app once with <code>--model-only</code> in its start script, then remove the option again.',
      simple: 'Done: the database is ready for future changes.' });
    return out('Done: cds_model filled, no DDL');
  }

  S.push({ at: 'read', token: { title: offline ? 'cds-model.csn' : 'cds_model', meta: 'former model', pill: 'former CSN', lines: ['entity Books { ...', '  title : localized String(111);', '  stock : Integer;', '  price : Decimal(9,2);'] }, ghosts: g0,
    notes: { read: offline ? 'From the CSN file' : 'From table cds_model' }, tables: T(), file: 'model', code: [],
    cap: offline ? 'It reads the former model from <code>cds-model.csn</code>, the file captured before the change.' : 'It reads a CSN of the former deployment from table <code>cds_model</code>.',
    simple: 'CAP looks at the old plan.' });

  const dlines = changes.length ? changes.map((c) => `${c.ok ? 'allowed' : 'lossy'}: ${c.what}`) : ['no changes'];
  S.push({ at: 'delta', token: { title: 'Delta', meta: `${changes.length} change${changes.length === 1 ? '' : 's'}`, pill: 'delta', lines: dlines, em: changes.map((c, i) => (c.ok ? -1 : i)).filter((i) => i >= 0) }, ghosts: g0,
    notes: { delta: bad.length ? `${bad.length} would lose data` : changes.length ? 'All without data loss' : 'Nothing changed' }, tables: T(), file: 'model', code: changes.length ? changes.map((c) => (c.col ? `${c.col} :` : c.add ? (c.add.column === 'bar' ? 'bar : String' : 'foo : Association') : 'price removed')) : [],
    cap: changes.length
      ? `It calculates the delta to the current model. ${changes.filter((c) => c.ok).length ? `Allowed: ${changes.filter((c) => c.ok).map((c) => c.what).join('; ')}. ` : ''}${bad.length ? `Disallowed, as they could lose data: ${bad.map((c) => c.what).join('; ')}. capire allows adding entities and elements, increasing the length of Strings and the size of Integers; it disallows removing entities or elements, changes to primary keys and all other type changes.` : ''}`
      : 'The current model is the same as the former one: there is no delta.',
    simple: bad.length ? 'Some of the changes would throw goods away.' : changes.length ? 'CAP lists the changes; none of them throws anything away.' : 'Nothing changed.' });

  if (bad.length && v.mode !== 'script') {
    S.push({ at: 'delta', token: { title: v.mode === 'dry' ? 'Not with --dry' : 'Not applied', meta: 'possible data loss', pill: 'stop', lines: bad.map((c) => c.what), em: bad.map((_, i) => i) }, ghosts: g0,
      dim: ['ddl'], notes: { delta: 'Stops here', ddl: 'Nothing run' }, tables: T(), file: 'model', code: [],
      cap: `Automatic schema evolution only allows changes without potential data loss, so these changes aren't applied${v.mode === 'dry' ? ' by <code>--dry</code> either: <code>--script</code> is the option that also allows them' : ''}. capire doesn't show the resulting message, so the picture stops. During development, capire suggests to just drop and re-create your database, for example in Docker; otherwise generate a script with <code>--script</code> and adapt it.`,
      simple: 'CAP refuses, because the change could lose data. You can ask it for a script to check and run yourself.' });
    return out(v.mode === 'dry' ? 'Not with --dry: use --script' : 'Not applied: change could lose data');
  }

  const sql = [];
  if (changes.some((c) => c.col || c.add || c.drop)) sql.push('-- Drop Affected Views', 'DROP VIEW CatalogService_Books; ...', '', '-- Alter Tables for New or Altered Columns');
  changes.forEach((c) => { sql.push(...c.sql); });
  if (changes.length) sql.push('', '-- Re-Create Affected Views', 'CREATE VIEW CatalogService_Books AS SELECT ...');
  code.out = sql.length ? sql.join('\n') : '-- no changes';

  if (offline) {
    S.push({ at: 'ddl', token: { title: v.mode === 'dry' ? 'delta.sql' : 'delta_script.sql', meta: 'written, not run', pill: 'file', lines: changes.length ? changes.flatMap((c) => c.sql).filter((l) => !l.startsWith(' ') && l !== ');').slice(0, 5) : ['-- no changes'], em: [] }, ghosts: g0,
      notes: { ddl: 'Written to a file' }, tables: T(), file: 'out', code: changes.length ? [changes[0].sql[0]] : [],
      cap: v.mode === 'dry'
        ? 'It writes the delta DDL statements to <code>delta.sql</code> for you to inspect: affected views are dropped and re-created, tables altered, new tables created. The database isn\'t touched.'
        : `It writes <code>delta_script.sql</code>.${bad.length ? ' Dangerous statements get a <code>-- [WARNING]</code> comment.' : ''} capire: always check and, if necessary, adapt the generated script before you apply it to your database!`,
      simple: 'CAP writes the changes into a file. The database stays as it was.' });
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'File ready', meta: v.mode === 'dry' ? 'delta.sql' : 'delta_script.sql', pill: 'done', lines: [`${sql.filter((l) => /^(ALTER|CREATE TABLE)/.test(l)).length} statements`, 'database unchanged'] }, ghosts: g0, tables: T(), file: 'out', code: [],
      cap: 'The database still has its former columns: nothing was run.',
      simple: 'You can now read the file before anything happens.' });
    return out(v.mode === 'dry' ? 'Written: delta.sql' : 'Written: delta_script.sql');
  }

  if (!changes.length) {
    S.push({ at: 'ddl', token: { title: 'No DDL', meta: 'UPSERT, store', pill: 'UPSERT', lines: ['no statements to run', 'UPSERT .csv data', 'store CSN in cds_model'] }, ghosts: g0,
      notes: { ddl: 'Data and model only' }, tables: T(), file: 'model', code: [],
      cap: 'With no delta, there are no DDL statements. It still fills in initial data from the <code>.csv</code> files using <code>UPSERT</code> commands and stores the current model in <code>cds_model</code>.',
      simple: 'Nothing to move. CAP only refreshes the sample data and files the plan.' });
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'Deployed', meta: 'no changes', pill: 'done', lines: ['schema unchanged'] }, ghosts: g0, tables: T(), file: 'model', code: [],
      cap: 'The deployment is done; the schema is unchanged.', simple: 'Done.' });
    return out('Done: no schema changes');
  }

  const rows = START.map((r) => ({ ...r }));
  const cells = {}, old = {}, fresh = [];
  changes.forEach((c) => {
    if (c.col) { const r = rows.find((x) => x.column === c.col); old[c.col] = { type: r.type }; r.type = c.type; cells[c.col] = ['type']; }
    if (c.add) { rows.push({ ...c.add }); fresh.push(c.add.column); }
  });
  S.push({ at: 'db', token: { title: 'DDL', meta: 'run', pill: 'ALTER', lines: changes.flatMap((c) => c.sql).filter((l) => /^(ALTER|CREATE TABLE)/.test(l)).map((l) => l.replace(`${TB} `, 'Books ')) }, ghosts: g0, active: ['ddl'],
    tables: T(rows, { cells, old, fresh }), file: 'out', code: [changes[0].sql[0]],
    cap: `It generates and runs the DDL: affected views are dropped, ${changes.some((c) => c.col) ? '<code>ALTER TABLE … ALTER … TYPE</code> widens the changed columns, ' : ''}${fresh.length ? `<code>ALTER TABLE … ADD</code> adds ${fresh.map((x) => `<code>${x}</code>`).join(' and ')}, ` : ''}${v.addFoo ? '<code>CREATE TABLE</code> creates the new entity Foo, ' : ''}and the views are re-created. The existing rows keep their data.`,
    simple: 'CAP changes the table: wider or new columns, and nothing is lost.' });
  S.push({ at: 'ddl', route: 'direct', token: { title: 'UPSERT, store', meta: 'finish', pill: 'cds_model', lines: ['UPSERT .csv data', 'store CSN in cds_model'] }, ghosts: { ...g0, db: { title: 'Altered', meta: TB.replace('sap_capire_bookshop_', ''), lines: [`${changes.length} change${changes.length > 1 ? 's' : ''}`] } },
    tables: T(rows), file: 'model', code: [],
    cap: 'It fills in initial data from the provided <code>.csv</code> files using <code>UPSERT</code> commands, and stores a CSN representation of the current model in <code>cds_model</code>, ready for the next delta.',
    simple: 'CAP refreshes the sample data and files the new plan for next time.' });
  S.push({ at: 'dev:back', token: { title: 'Deployed', meta: 'schema evolved', pill: 'done', lines: changes.map((c) => c.what) }, ghosts: g0, tables: T(rows), file: 'model', code: [],
    cap: 'Done. Don\'t alter the database by hand: manually altering it will most likely break automatic schema evolution.',
    simple: 'Done: the database matches your model again.' });
  return out('Done: schema evolved');
}

/* ---------- presets and buttons ---------- */

const DEFAULTS = { mode: 'deploy', titleLen: 222, stockType: 'Integer', addBar: true, addFoo: true, removePrice: false };
const PRESETS = [
  { label: 'capire\'s example changes', values: {}, expect: 'Done: schema evolved', note: 'Longer title, a new element, a new relationship and entity.' },
  { label: 'Int32 to Int64', values: { titleLen: 111, addBar: false, addFoo: false, stockType: 'Int64' }, expect: 'Done: schema evolved', note: 'Increasing the size of Integers is allowed.' },
  { label: 'Remove price', values: { titleLen: 111, addBar: false, addFoo: false, removePrice: true }, expect: 'Not applied: change could lose data', note: 'Removing elements is disallowed.' },
  { label: 'Shorter title', values: { titleLen: 11, addBar: false, addFoo: false }, expect: 'Not applied: change could lose data', note: 'Only increasing the length of Strings is allowed.' },
  { label: 'Dry run', values: { mode: 'dry' }, expect: 'Written: delta.sql', note: 'Delta DDL into a file, database untouched.' },
  { label: 'Script with a lossy change', values: { mode: 'script', removePrice: true }, expect: 'Written: delta_script.sql', note: '--script also allows lossy changes, marked with [WARNING].' },
  { label: 'Dry run, lossy change', values: { mode: 'dry', removePrice: true }, expect: 'Not with --dry: use --script', note: 'Only --script allows changes that could lose data.' },
  { label: 'Migrate from cds-pg', values: { mode: 'model', titleLen: 111, addBar: false, addFoo: false }, expect: 'Done: cds_model filled, no DDL', note: 'Prepares a former cds-pg database for schema evolution.' },
  { label: 'Nothing changed', values: { titleLen: 111, addBar: false, addFoo: false }, expect: 'Done: no schema changes', note: 'No delta, no DDL.' },
];
const BUTTONS = { evolve: {}, remove: { titleLen: 111, addBar: false, addFoo: false, removePrice: true }, dry: { mode: 'dry' }, script: { mode: 'script', removePrice: true }, model: { mode: 'model', titleLen: 111, addBar: false, addFoo: false } };

function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${TB}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

export function mountPostgres(stage) {
  const host = stage.querySelector('#pg-flow');
  const choices = stage.querySelector('#pg-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'cds deploy with the pg profile: read the former model, calculate the delta, run DDL on PostgreSQL' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.evolve;
  const code = codePanel(stage.querySelector('#pg-code'), [
    { id: 'model', label: 'db/schema.cds', lang: 'cds', code: S.evolve.code.model },
    { id: 'out', label: 'DDL', lang: 'sql', code: S.evolve.code.out },
    { id: 'env', label: 'cds env', lang: 'js', code: CREDS },
  ], { label: 'Changed model, generated DDL and effective configuration' });
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Deploy to PostgreSQL' });
  const readCode = host.querySelector('.fl-station[data-station="read"] .fl-st-code');
  const load = (r) => {
    code.setCode('model', r.code.model);
    code.setCode('out', r.code.out || '-- no DDL');
    if (readCode) readCode.textContent = r.mode === 'dry' || r.mode === 'script' ? 'cds-model.csn' : 'cds_model';
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the model and pick deploy, --dry or --script',
    intro: 'Change Books in the model and pick how you run <code>cds deploy</code>. The delta, the DDL and the table follow capire\'s rules for allowed and disallowed changes.',
    fields: [
      { id: 'mode', label: 'Command', type: 'select', options: [['deploy', 'cds deploy --profile pg'], ['dry', 'cds deploy --dry --delta-from ...'], ['script', 'cds deploy --script --delta-from ...'], ['model', 'cds deploy --model-only']] },
      { id: 'titleLen', label: 'title : localized String(n)', type: 'number', hint: 'Deployed: 111' },
      { id: 'stockType', label: 'stock type', type: 'select', options: [['Integer', 'Integer (deployed)'], ['Int64', 'Int64'], ['String', 'String']] },
      { id: 'addBar', label: 'Add <code>bar : String</code>', type: 'toggle' },
      { id: 'addFoo', label: 'Add <code>foo : Association to Foo</code> and entity Foo', type: 'toggle' },
      { id: 'removePrice', label: 'Remove <code>price</code>', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'pg-grow', title: 'Make room for longer titles',
        task: 'Titles need up to 500 characters. Change the model so that <code>cds deploy</code> evolves the schema, without other changes.',
        start: { titleLen: 111, addBar: false, addFoo: false },
        outcome: 'Done: schema evolved',
        check: (v) => (Number(v.titleLen) >= 500 && !v.addBar && !v.addFoo && !v.removePrice && v.stockType === 'Integer' ? true : 'Only change the title length, to at least 500.'),
        hint: 'Increasing the length of Strings is allowed.',
        solution: { titleLen: 500, addBar: false, addFoo: false },
        done: 'capire: allowed are adding entities and elements, increasing the length of Strings and increasing the size of Integers.' },
      { id: 'pg-script', title: 'Remove price anyway',
        task: 'You really want to drop <code>price</code>. Get a statement for it that you can check and apply yourself.',
        start: { titleLen: 111, addBar: false, addFoo: false, removePrice: true },
        outcome: 'Written: delta_script.sql',
        check: (v) => (v.removePrice ? true : 'Keep price removed.'),
        hint: 'Which option also allows changes that could lead to data loss?',
        solution: { mode: 'script', titleLen: 111, addBar: false, addFoo: false, removePrice: true },
        done: 'capire: <code>--script</code> also allows changes that could lead to data loss; dangerous statements get a <code>[WARNING]</code> comment. Always check the script before you apply it.' },
      { id: 'pg-dry', title: 'Look before you leap',
        task: 'See which statements capire\'s example changes would produce, without touching the database.',
        start: {},
        outcome: 'Written: delta.sql',
        hint: 'There is an option to simulate and inspect.',
        solution: { mode: 'dry' },
        done: 'capire: you can use <code>cds deploy</code> with option <code>--dry</code> to simulate and inspect how things work.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="evolve"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Where does <code>cds deploy</code> find the formerly deployed model on PostgreSQL?', options: ['In table cds_model', 'In gen/pg', 'In the .csv files'], answer: 0,
      why: 'It reads a CSN of a former deployment from table <code>cds_model</code>, calculates the delta, and stores the current model there afterwards.' },
    { q: 'Which change does automatic schema evolution apply?', options: ['String(11) to String(22)', 'Removing an element', 'Changing a primary key'], answer: 0,
      why: 'Allowed: adding entities and elements, increasing the length of Strings, increasing the size of Integers. Everything that could lose data is disallowed.' },
    { q: 'What do <code>--dry</code> and <code>--script</code> have in common?', options: ['They write SQL instead of running it', 'They drop the database', 'They need SAP HANA'], answer: 0,
      why: 'Both generate the statements into a file. <code>--script</code> also allows changes that could lead to data loss.' },
    { q: 'You altered a table by hand in psql. What does capire warn?', options: ['Nothing', 'It will most likely break automatic schema evolution'], answer: 1,
      why: 'Manually altering the database will most likely break automatic schema evolution!' },
    { q: 'Why does the generated deployer app start with <code>cds-deploy</code>, with a dash?', options: ['The cds CLI executable isn\'t available there', 'It is an alias for cds watch'], answer: 0,
      why: 'capire: the dash is required as we don\'t use <code>@cds-dk</code> for deployment and runtime, so the <code>cds</code> CLI executable isn\'t available.' },
  ], { href: PG });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
