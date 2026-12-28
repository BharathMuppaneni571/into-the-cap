// Scene: CAP-level Data Federation as an actor flow. capire's generic srv/data-federation.js
// collects @federated consumption views of remote services when the model is loaded, turns them
// into replica tables, schedules a 'replicate' handler every 10 minutes once served, and the
// handler fetches rows changed since the latest local modifiedAt and UPSERTs them.
// Source: guides/integration/data-federation (Federated Consumption Views, Service-level
// Replication, Test Drive Locally). Everything comes from one simulation of that code.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const DF = 'https://cap.cloud.sap/docs/guides/integration/data-federation';

const FED_JS = `const PROD = process.env.NODE_ENV === 'production' /* eslint-disable no-console */
const cds = require ('@sap/cds')
const feed = []

// Collect all entities to be federated, and prepare replica tables
PROD || cds.on ('loaded', csn => {
  for (let e of cds.linked(csn).entities) {
    if (e['@federated']) {
      let srv = remote_srv4(e)
      if (is_remote(srv)) {
        e['@cds.persistence.table'] = true //> turn into table for replicas
        feed.push ({ entity: e.name, remote: srv })
      }
    }
  }
})

// Setup and schedule replications for all collected entities
PROD || cds.once ('served', () => Promise.all (feed.map (async each => {
  const srv = await cds.connect.to (each.remote)
  srv._once ??=! srv.on ('replicate', replicate)
  await srv.schedule ('replicate', each) .every ('10 minutes')
})))

// Event handler for replicating single entities
async function replicate (req) {
  let { entity } = req.data, remote = this
  let { latest } = await SELECT.one \`max(modifiedAt) as latest\` .from (entity)
  let rows = await remote.run (
    SELECT.from (entity) .where \`modifiedAt > \${latest}\`
  )
  if (rows.length) await UPSERT (rows) .into (entity); else return
  console.log ('Replicated', rows.length, 'entries', { for: entity, via: this.kind })
}

// Helpers to identify remote services, and check whether they are connected
const remote_srv4 = entity => entity.__proto__._service?.name
const is_remote = srv => cds.requires[srv]?.credentials?.url`;

const SERVER_JS = 'process.env.NODE_ENV || require (\'./data-federation\')';
const viewFor = (fed) => `${fed ? '@federated ' : ''}entity Customers as projection on S4.A_BusinessPartner {
  BusinessPartner as ID,
  PersonFullName  as Name,
  LastChangeDate  as modifiedAt,
} where BusinessPartnerCategory == 1; // 1 = Person`;

// rows replicated in an earlier run (names and dates from capire's cds repl output)
const START = [
  { ID: '000001', Name: 'Mrs. Theresia Buchholm', modifiedAt: '2024-01-19' },
  { ID: '000002', Name: 'Mr. Johannes Buchholm', modifiedAt: '2024-01-08' },
  { ID: '000003', Name: 'Mr. James Buchholm', modifiedAt: '2022-11-04' },
];

const ACTORS = [
  { id: 'app', kind: 'user', title: 'xtravels', sub: 'cds watch xtravels', outCaption: 'Starts', inCaption: 'Log', grow: 0.85, min: 160,
    info: { what: 'The XTravels app, started locally while <code>cds watch s4</code> and <code>cds watch xflights</code> run in other terminals. Its <code>srv/server.js</code> loads the data federation code.',
      like: 'A travel agency that keeps its own copy of the customer list from head office.',
      capire: 'There are many scenarios where data from remote services needs to be in close access locally.', href: `${DF}#motivation` } },
  { id: 'fed', kind: 'service', title: 'data-federation.js', sub: 'generic, in xtravels', grow: 1.6,
    info: { what: 'capire\'s generic data federation code: about 40 lines that work for any remote service that supports OData, or HCQL.',
      like: 'A clerk who, every ten minutes, phones head office and asks: anything new since my last note?',
      capire: 'In effect, we got a fully generic solution for replication, that is, it works for <strong>any</strong> remote service that supports OData, or HCQL.', href: `${DF}#service-level-replication` },
    stations: [
      { id: 'loaded', title: 'loaded', code: "cds.on('loaded')", does: 'Turns @federated views into tables',
        info: { what: 'When the model is loaded, before it\'s deployed, every <code>@federated</code> entity of a remote service is turned into a table for local replicas.',
          like: 'Setting up an empty filing cabinet for the copies.',
          capire: 'When the model is <code>loaded</code>, before it\'s deployed to the database, we collect all to be <code>@federated</code> entities, check whether their respective services are remote, and if so, turn them into tables for local replicas.',
          code: "e['@cds.persistence.table'] = true //> turn into table for replicas", href: `${DF}#service-level-replication` } },
      { id: 'served', title: 'served', code: "cds.once('served')", does: 'Schedules replicate every 10 minutes',
        info: { what: 'When all services are served, it connects to each remote one, registers the <code>replicate</code> handler and schedules it repeatedly.',
          like: 'Putting a recurring reminder in the calendar.',
          capire: 'Later when all services are <code>served</code>, we connect to each remote one, register a handler for replication, and schedule it to be invoked repeatedly.',
          code: "await srv.schedule ('replicate', each) .every ('10 minutes')", href: `${DF}#service-level-replication` } },
      { id: 'replicate', title: 'replicate', code: 'max(modifiedAt)', does: 'Asks only for rows changed since then',
        info: { what: 'Reads the latest <code>modifiedAt</code> in the local replica, then asks the remote service only for rows changed after it.',
          like: 'Checking the date of your newest copy before asking for updates.',
          capire: 'The <code>replicate</code> handler implements a simple polling-based data federation strategy, based on <code>modifiedAt</code> timestamps.',
          code: "let { latest } = await SELECT.one `max(modifiedAt) as latest` .from (entity)", href: `${DF}#service-level-replication` } },
    ] },
  { id: 's4', kind: 'service', title: 's4', sub: 'cds watch s4', grow: 1.05,
    info: { what: 'The S/4 Business Partner service, running as its own process. xtravels sees it through its consumption view <code>sap.capire.s4.Customers</code>.', like: 'Head office, which owns the customer list.' },
    stations: [
      { id: 'odata', title: 'A_BusinessPartner', code: 'OData', does: 'Answers only the changed rows',
        info: { what: 'The remote entity. The CQL query from the replicate handler arrives as an OData request with <code>$select</code> and <code>$filter</code>.',
          like: 'Head office reading out only the changed entries.',
          capire: 'We work with <strong>database-agnostic</strong> and <strong>protocol-agnostic</strong> CQL queries both for interacting with the local database as well as for querying remote services.',
          code: "[odata] - GET /odata/v4/s4-business-partner/A_BusinessPartner {\n  '$select': 'BusinessPartner,PersonFullName,LastChangeDate',\n  '$filter': 'LastChangeDate gt 2024-12-31'\n}", href: `${DF}#test-drive-locally` } },
    ] },
  { id: 'db', kind: 'db', title: 'xtravels db', sub: 'local replica', grow: 2, min: 300, inCaption: 'UPSERT in', outCaption: 'Rows out',
    info: { what: 'xtravels\' own database. With the replica table, customer data can be joined with own data using SQL JOINs.', like: 'The agency\'s own filing cabinet.' },
    table: { name: 'sap.capire.s4.Customers', key: 'ID', columns: ['ID', 'Name', 'modifiedAt'], rows: START,
      info: { what: 'The replica of the federated consumption view: ID, Name and modifiedAt, mapped from the S/4 fields.', like: 'The copies of head office\'s customer cards.' } } },
];

/* ---------- the simulation ---------- */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function simulate(v) {
  if (!['development', 'production'].includes(v.env)) throw new LabError('Pick one of the options offered.');
  const remote = parseJson(v.remote, 'The remote rows');
  if (!Array.isArray(remote)) throw new LabError('Give the remote rows as a JSON array of objects with ID, Name and modifiedAt.');
  if (remote.length > 8) throw new LabError('Keep it to eight rows or fewer, so they fit the picture.');
  remote.forEach((r) => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw new LabError('Each remote row must be an object with ID, Name and modifiedAt.');
    const extra = Object.keys(r).filter((k) => !['ID', 'Name', 'modifiedAt'].includes(k));
    if (extra.length) throw new LabError(`The consumption view only has ID, Name and modifiedAt. Remove: ${extra.join(', ')}.`);
    if (typeof r.ID !== 'string' || !/^\w{1,10}$/.test(r.ID)) throw new LabError('Give each ID as a short string, like "000004".');
    if (typeof r.Name !== 'string' || !r.Name.trim()) throw new LabError('Give each row a Name.');
    if (typeof r.modifiedAt !== 'string' || !DATE.test(r.modifiedAt)) throw new LabError('Give modifiedAt as a date like "2025-03-02", as in capire\'s output.');
  });
  if (new Set(remote.map((r) => r.ID)).size !== remote.length) throw new LabError('Each ID may appear once in the remote rows.');

  const code = { view: viewFor(v.federated) };
  const S = [];
  const T = (rows = START, x = {}) => ({ db: { rows, ...x } });
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code });
  const start = { title: 'Started', meta: 'terminal 3', lines: ['cds watch xtravels'] };
  const g0 = { app: start };

  if (v.env === 'production') {
    S.push({ at: 'app', token: { title: 'srv/server.js', meta: 'NODE_ENV=production', pill: 'server.js', lines: ["process.env.NODE_ENV ||", "  require ('./data-federation')", '→ not required'], em: [2] }, tables: T(), file: 'server', code: [SERVER_JS],
      cap: 'With <code>NODE_ENV</code> set, <code>srv/server.js</code> skips <code>require (\'./data-federation\')</code>, and the code itself also checks <code>PROD</code>. capire\'s generic solution is for running locally; production can need other implementation strategies.',
      simple: 'In production, this copying helper isn\'t switched on at all.' });
    S.push({ at: 'loaded', token: { title: 'Not active', meta: 'PROD', pill: 'skipped', lines: ["PROD || cds.on ('loaded', …)", 'nothing registered'] }, ghosts: g0,
      dim: ['loaded', 'served', 'replicate', 'odata'], notes: { loaded: 'Not registered', served: 'Not registered', replicate: 'Never runs' }, tables: T(), file: 'fed', code: ["PROD || cds.on ('loaded'"],
      cap: 'By tagging entities with <code>@federated</code> we stay intentional about <strong>what</strong> we want to achieve. This allows CAP runtimes, or your own generic solutions, to choose the best implementation strategies, which may differ between development, testing, and production. Here, nothing is replicated.',
      simple: 'Nothing is copied: production would use a different way to get the data close.' });
    return out('Not active: NODE_ENV is production');
  }

  S.push({ at: 'app', token: { title: 'srv/server.js', meta: 'development', pill: 'server.js', lines: ["process.env.NODE_ENV ||", "  require ('./data-federation')"] }, tables: T(), file: 'server', code: [SERVER_JS],
    cap: 'You uncommented the single line in <code>xtravels/srv/server.js</code> and started <code>cds watch xtravels</code>. Without <code>NODE_ENV</code>, it requires <code>./data-federation</code>.',
    simple: 'You start the travel app with the copying helper switched on.' });

  if (!v.federated) {
    S.push({ at: 'loaded', token: { title: 'Customers', meta: 'no @federated', pill: 'loaded', lines: ["e['@federated']: undefined", 'not collected'] }, ghosts: g0,
      dim: ['served', 'replicate', 'odata'], notes: { loaded: 'Nothing to federate', served: 'Nothing scheduled', replicate: 'Never runs' }, tables: T(), file: 'view', code: ['entity Customers as projection on'],
      cap: 'The consumption view <code>Customers</code> isn\'t tagged with <code>@federated</code>, so the generic code doesn\'t collect it. It stays a view on the remote service, and lists in the UI keep asking the remote for customer data row by row.',
      simple: 'Nobody marked the customer list as "keep a copy", so no copy is made.' });
    return out('Not replicated: not @federated');
  }
  if (!v.connected) {
    S.push({ at: 'loaded', token: { title: 'Customers', meta: '@federated', pill: 'loaded', lines: ['service: sap.capire.s4.business-partner', 'credentials.url: none', 'is_remote → false'], em: [2] }, ghosts: g0,
      dim: ['served', 'replicate', 'odata'], notes: { loaded: 'Service not remote', served: 'Nothing scheduled', replicate: 'Never runs' }, tables: T(), file: 'fed', code: ['if (is_remote(srv))', 'const is_remote = srv'],
      cap: 'Customers is <code>@federated</code>, but its service has no <code>credentials.url</code>: no s4 server was started, so <code>cds watch</code> mocks the service in-process, with its data in the same database. <code>is_remote</code> is false, so nothing is turned into a replica table.',
      simple: 'Head office isn\'t running separately, so the app uses its own stand-in and doesn\'t need to copy anything.' });
    return out('Not replicated: service is not remote');
  }

  S.push({ at: 'loaded', token: { title: 'Customers', meta: '@federated, remote', pill: 'loaded', lines: ['sap.capire.s4.Customers', 'is_remote → url found', "@cds.persistence.table = true"], em: [2] }, ghosts: g0,
    notes: { loaded: 'Now a replica table' }, tables: T(), file: 'fed', code: ["if (e['@federated'])", 'if (is_remote(srv))', "e['@cds.persistence.table'] = true", 'feed.push'],
    cap: 'When the model is loaded, the code finds <code>Customers</code> tagged <code>@federated</code>. Its service is remote, so the view is turned into a table for local replicas and added to the feed.',
    simple: 'The app notices that the customer list is marked "keep a copy" and sets up a place for it.' });
  S.push({ at: 'served', token: { title: 'schedule', meta: 'every 10 minutes', pill: 'schedule', lines: ["cds.connect.to ('sap.capire.s4.business-partner')", "srv.on ('replicate', replicate)", ".every ('10 minutes')"] }, ghosts: g0,
    notes: { served: 'Every 10 minutes' }, tables: T(), file: 'fed', code: ["cds.once ('served'", 'const srv = await cds.connect.to', "srv.on ('replicate'", ".every ('10 minutes')"],
    cap: 'When all services are served, it connects to the remote service, registers the <code>replicate</code> handler and schedules it to be invoked every 10 minutes.',
    simple: 'It sets a reminder: every ten minutes, ask head office for news.' });

  const latest = START.map((r) => r.modifiedAt).sort().at(-1);
  const latestId = START.find((r) => r.modifiedAt === latest).ID;
  S.push({ at: 'replicate', token: { title: 'latest', meta: 'local db', pill: 'SELECT.one', lines: ['SELECT.one `max(modifiedAt) as latest`', '  .from (entity)', ['latest', `'${latest}'`]], em: [2] }, ghosts: g0,
    notes: { replicate: `latest ${latest}` }, tables: T(START, { hi: [latestId] }), file: 'fed', code: ['let { entity } = req.data', 'let { latest } = await SELECT.one'],
    cap: `The scheduled <code>replicate</code> runs. It reads the newest <code>modifiedAt</code> in the local replica: <code>${latest}</code>.`,
    simple: `The app checks the date of its newest copy: ${latest}.` });

  const changed = remote.filter((r) => r.modifiedAt > latest);
  S.push({ at: 'odata', token: { title: 'OData request', meta: 'to s4', pill: 'GET', lines: ['GET /odata/v4/s4-business-partner/', '  A_BusinessPartner', "$select: 'BusinessPartner,PersonFullName,LastChangeDate'", `$filter: 'LastChangeDate gt ${latest}'`], em: [3] }, ghosts: g0,
    notes: { odata: `${changed.length} row${changed.length === 1 ? '' : 's'} newer` }, tables: T(), file: 'fed', code: ['let rows = await remote.run', 'SELECT.from (entity) .where `modifiedAt >'],
    cap: `It asks the remote service for rows with <code>modifiedAt &gt; ${latest}</code>, in CQL. The s4 server receives it as an OData request on <code>A_BusinessPartner</code>, with the view's fields mapped back to <code>BusinessPartner</code>, <code>PersonFullName</code> and <code>LastChangeDate</code>. ${changed.length ? `${changed.length} of its ${remote.length} rows changed later.` : 'None of its rows changed later.'}`,
    simple: changed.length ? `It asks head office: anything new since ${latest}? Head office has ${changed.length}.` : `It asks head office: anything new since ${latest}? Nothing.` });

  if (!changed.length) {
    S.push({ at: 'replicate', route: 'direct', token: { title: 'rows', meta: '0 rows', pill: '[]', lines: ['rows.length is 0:', 'return, nothing logged'] }, ghosts: g0,
      notes: { replicate: 'Nothing to do' }, tables: T(), file: 'fed', code: ['if (rows.length) await UPSERT'],
      cap: 'No rows came back, so the handler returns: no UPSERT and no log line. It tries again in 10 minutes.',
      simple: 'Nothing new, so nothing changes. It will ask again in ten minutes.' });
    return out('Nothing new: no rows changed');
  }

  const byId = Object.fromEntries(START.map((r) => [r.ID, r]));
  const fresh = [], cells = {}, old = {};
  const after = START.map((r) => ({ ...r }));
  changed.forEach((r) => {
    const cur = byId[r.ID];
    if (!cur) { fresh.push(r.ID); after.push({ ...r }); return; }
    const row = after.find((x) => x.ID === r.ID);
    const diff = ['Name', 'modifiedAt'].filter((k) => cur[k] !== r[k]);
    diff.forEach((k) => { row[k] = r[k]; });
    if (diff.length) { cells[r.ID] = diff; old[r.ID] = Object.fromEntries(diff.map((k) => [k, cur[k]])); }
  });
  const log = `Replicated ${changed.length} entries { for: 'sap.capire.s4.Customers', via: 'odata' }`;
  S.push({ at: 'db', token: { title: 'UPSERT', meta: `${changed.length} rows`, pill: 'UPSERT', lines: changed.slice(0, 4).map((r) => `{ ID: '${r.ID}', modifiedAt: '${r.modifiedAt}' }`).concat(changed.length > 4 ? ['…'] : []) }, ghosts: g0, active: ['replicate'],
    tables: T(after, { fresh, cells, old }), file: 'fed', code: ['if (rows.length) await UPSERT (rows) .into (entity)'],
    cap: `The rows are UPSERTed into the replica table: ${fresh.length ? `${fresh.length} new row${fresh.length > 1 ? 's' : ''} slide${fresh.length > 1 ? '' : 's'} in` : 'no new rows'}${Object.keys(cells).length ? `, ${Object.keys(cells).length} existing row${Object.keys(cells).length > 1 ? 's are' : ' is'} updated` : ''}. Now customer data can be joined with own data using SQL JOINs.`,
    simple: 'The app files the new and changed customer cards in its own cabinet.' });
  S.push({ at: 'app:back', token: { title: 'console.log', meta: 'xtravels log', pill: 'log', lines: [log] }, ghosts: { ...g0, db: { title: 'Replica', meta: `${after.length} rows`, lines: ['ready for JOINs'] } },
    tables: T(after), file: 'fed', code: ["console.log ('Replicated'"],
    cap: `The handler logs <code>${log}</code>. In 10 minutes it runs again and asks only for rows changed after the new latest date.`,
    simple: `The app notes down how many cards it copied: ${changed.length}.` });
  return out(`Done: replicated ${changed.length} entries`);
}

/* ---------- presets and buttons ---------- */

const R = (rows) => JSON.stringify(rows, null, 1).replace(/\n\s*/g, ' ').replace(/\[ /, '[\n ').replace(/ \]$/, '\n]').replace(/\}, \{/g, '},\n {');
const REMOTE = R([...START.slice(0, 2), { ID: '000003', Name: 'Mr. James Buchholm', modifiedAt: '2025-02-14' }, { ID: '123', Name: 'Sherlock', modifiedAt: '2026-01-01' }]);
const DEFAULTS = { env: 'development', federated: true, connected: true, remote: REMOTE };
const PRESETS = [
  { label: 'Replicate changes', values: {}, expect: 'Done: replicated 2 entries', note: 'Only rows changed after the latest local modifiedAt are fetched and UPSERTed.' },
  { label: 'Nothing changed', values: { remote: R(START) }, expect: 'Nothing new: no rows changed', note: 'No rows, no UPSERT, no log line.' },
  { label: 'NODE_ENV=production', values: { env: 'production' }, expect: 'Not active: NODE_ENV is production', note: 'srv/server.js only requires the code when NODE_ENV is not set.' },
  { label: 'No s4 server running', values: { connected: false }, expect: 'Not replicated: service is not remote', note: 'A mocked service has no credentials.url, so is_remote is false.' },
  { label: 'Not tagged @federated', values: { federated: false }, expect: 'Not replicated: not @federated', note: 'The generic code only collects @federated entities.' },
  { label: 'One new customer', values: { remote: R([...START, { ID: '456', Name: 'Holmes', modifiedAt: '2026-01-02' }]) }, expect: 'Done: replicated 1 entries', note: 'The log line counts the rows, as the code writes it.' },
];
const BUTTONS = { run: {}, nothing: { remote: R(START) }, mocked: { connected: false }, prod: { env: 'production' }, notfed: { federated: false } };

function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'Table sap.capire.s4.Customers, scrolls sideways');
    t.before(w);
    w.appendChild(t);
  });
}

export function mountDataFederation(stage) {
  const host = stage.querySelector('#df-flow');
  const choices = stage.querySelector('#df-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'Generic data federation: collect @federated views, schedule replication, fetch changed rows from s4 and UPSERT them into the local replica' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.run;
  const code = codePanel(stage.querySelector('#df-code'), [
    { id: 'fed', label: 'srv/data-federation.js', lang: 'js', code: FED_JS },
    { id: 'view', label: 'apis/capire/s4.cds', lang: 'cds', code: viewFor(true) },
    { id: 'server', label: 'srv/server.js', lang: 'js', code: SERVER_JS },
  ], { label: 'Data federation code, consumption view and server.js' });
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Replication flow' });
  const load = (r) => {
    code.setCode('view', r.code.view);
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
    summary: 'Edit the remote rows and the setup',
    intro: 'Edit the rows the s4 service holds, as seen through the <code>Customers</code> consumption view, and the setup. The local replica starts with three rows; the latest <code>modifiedAt</code> is 2024-01-19.',
    fields: [
      { id: 'remote', label: 'Rows on the s4 service (JSON)', type: 'json', rows: 6, wide: true, hint: 'Objects with ID, Name and modifiedAt (YYYY-MM-DD).' },
      { id: 'env', label: '<code>NODE_ENV</code>', type: 'select', options: [['development', 'not set (development)'], ['production', 'production']] },
      { id: 'federated', label: '<code>Customers</code> tagged <code>@federated</code>', type: 'toggle' },
      { id: 'connected', label: 's4 runs separately (cds watch s4)', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'df-tag', title: 'State the intent',
        task: 'Customer names stay empty in xtravels because nothing is replicated. Fix the model so that the generic code picks Customers up.',
        start: { federated: false },
        outcome: 'Done: replicated 2 entries',
        hint: 'What does the generic code look for when the model is loaded?',
        solution: { federated: true },
        done: 'capire: tag consumption views with the <code>@federated</code> annotation, to express your intent to have that data federated, that is, in close access locally.' },
      { id: 'df-delta', title: 'Make Johannes come across',
        task: 'Change Mr. Johannes Buchholm (ID 000002) on the remote so that the next run replicates exactly three entries.',
        start: {},
        outcome: 'Done: replicated 3 entries',
        check: (v) => { let r; try { r = JSON.parse(v.remote); } catch { return 'Fix the JSON.'; } return r.some((x) => x.ID === '000002' && x.modifiedAt > '2024-01-19') ? true : 'Row 000002 must be one of the replicated rows.'; },
        hint: 'Only rows with modifiedAt after the latest local date are fetched.',
        solution: { remote: R([START[0], { ID: '000002', Name: 'Mr. Johannes Buchholm', modifiedAt: '2025-05-05' }, { ID: '000003', Name: 'Mr. James Buchholm', modifiedAt: '2025-02-14' }, { ID: '123', Name: 'Sherlock', modifiedAt: '2026-01-01' }]) },
        done: 'capire: the replicate handler implements a simple polling-based data federation strategy, based on <code>modifiedAt</code> timestamps.' },
      { id: 'df-remote', title: 'Run it the remote way',
        task: 'Nothing is replicated because s4 is mocked in-process. Get the replication going.',
        start: { connected: false },
        outcome: 'Done: replicated 2 entries',
        hint: 'is_remote checks cds.requires[srv]?.credentials?.url.',
        solution: { connected: true },
        done: 'capire starts <code>cds watch s4</code>, <code>cds watch xflights</code> and <code>cds watch xtravels</code> in separate terminals, in that order.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="run"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>@federated</code> on a consumption view express?', options: ['How to replicate', 'The intent to have that data in close access locally', 'A database table name'], answer: 1,
      why: 'By tagging entities with <code>@federated</code> we stay intentional about what we want to achieve, and avoid premature assumptions about how it\'s implemented.' },
    { q: 'When does capire\'s code turn the view into a replica table?', options: ['When the model is loaded, before it\'s deployed', 'After each request', 'When the first row arrives'], answer: 0,
      why: 'When the model is <code>loaded</code>, before it\'s deployed to the database, @federated entities of remote services become tables for local replicas.' },
    { q: 'Which rows does one replicate run fetch?', options: ['All rows', 'Rows with modifiedAt after the latest local one', 'Only new IDs'], answer: 1,
      why: 'It reads <code>max(modifiedAt) as latest</code> locally and queries the remote with <code>modifiedAt &gt; latest</code>, then UPSERTs the rows.' },
    { q: 'Why not fetch customer data live from the remote for each row in a list?', options: ['It is slower to write', 'Live calls per row are clearly not an option', 'OData forbids it'], answer: 1,
      why: 'Relying on live calls to remote services per row is clearly not an option. Data required in close access should be available locally, so it can be joined using SQL JOINs.' },
    { q: 'Which remote services does capire\'s generic replication code work with?', options: ['Only OData V4 services', 'Any remote service that supports OData, or HCQL', 'Only SAP HANA databases'], answer: 1,
      why: 'It works with database-agnostic and protocol-agnostic CQL queries; in effect, it works for any remote service that supports OData, or HCQL. In the test drive, Customers come via odata, Flights and Supplements via hcql.' },
  ], { href: DF });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
