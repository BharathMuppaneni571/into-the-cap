// Scene: consuming the imported S/4 business partner API as if it were local. cds.connect.to
// returns an in-process mock or a cds.RemoteService proxy; a consumption view maps names; the
// proxy translates the query to OData. Logs, data and requests are capire's, from
// guides/integration/calesi (Mocked Out of the Box, Testing with cds repl) and node.js/remote-services.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CALESI = 'https://cap.cloud.sap/docs/guides/integration/calesi';
const REMOTE = 'https://cap.cloud.sap/docs/node.js/remote-services';
const SRV = 'sap.capire.s4.business-partner';

const BP = [
  { BusinessPartner: '000001', PersonFullName: 'Mrs. Theresia Buchholm', LastChangeDate: '2024-01-19' },
  { BusinessPartner: '000002', PersonFullName: 'Mr. Johannes Buchholm', LastChangeDate: '2024-01-08' },
  { BusinessPartner: '000003', PersonFullName: 'Mr. James Buchholm', LastChangeDate: '2022-11-04' },
];

const VIEW = `using { API_BUSINESS_PARTNER as S4 } from '@capire/s4';
namespace sap.capire.s4;

@federated entity Customers as projection on S4.A_BusinessPartner {
  BusinessPartner as ID,
  PersonFullName  as Name,
  LastChangeDate  as modifiedAt,
} where BusinessPartnerCategory == 1; // 1 = Person`;

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'cds repl in xtravels', outCaption: 'Queries the service', inCaption: 'Gets the rows', grow: 1.1, min: 200,
    info: { what: 'Code in the consuming app, here run in <code>cds repl</code>. It connects to the remote service and queries it with the same APIs as any local service.',
      like: 'Ordering from a supplier through your own shop\'s order form, without caring how the supplier is reached.',
      capire: 'Remote CAP services can be consumed using the same high-level, uniform APIs as for local services – that is, <strong><em>as if they were local</em></strong>.', href: `${CALESI}#teaser` } },
  { id: 's4', kind: 'service', title: SRV, sub: 'imported API', grow: 2.6,
    info: { what: 'The imported S/4HANA Business Partner API, represented as a CAP service. Locally it is mocked; with a real or separately mocked endpoint, CAP builds a remote proxy.',
      like: 'The supplier\'s catalog copied into your own system, so you can order from it in your own words.',
      capire: 'Remote services are proxied by CAP services, ... → <em>everything\'s a CAP service</em>', href: CALESI },
    stations: [
      { id: 'connect', title: 'connect.to', code: 'mock or proxy', does: 'Returns a mock or a remote proxy',
        info: { what: 'The single common way to address service instances. For a mocked service it returns a local provider; for a remote one, a <code>cds.RemoteService</code> proxy.',
          like: 'A phone that rings the supplier, or the supplier\'s stand-in down the hall when you are offline.',
          capire: 'The <code>cds.connect.to(&lt;service&gt;)</code> function used here is the single common way to address service instances.',
          code: "const s4 = await cds.connect.to ('sap.capire.s4.business-partner')", href: `${CALESI}#connecting-to-remote-services` } },
      { id: 'view', title: 'Customers', code: 'projection', does: 'Maps the remote names to yours',
        info: { what: 'A projection on the imported <code>A_BusinessPartner</code> that picks and renames what you need: <code>BusinessPartner as ID</code>, <code>PersonFullName as Name</code>, <code>LastChangeDate as modifiedAt</code>.',
          like: 'A translation card from the supplier\'s product names to the names your staff use.',
          capire: 'Even when accessing remote services directly, always prefer doing so via consumption views as shown above. They map the remote definitions to your domain, and allow CAP to automatically translate queries accordingly.',
          code: VIEW, href: `${CALESI}#consumption-views` } },
      { id: 'proxy', title: 'proxy', code: 'odata', does: 'Turns the query into an OData request',
        info: { what: 'The proxy translates local queries into protocol-specific requests, here OData, and sends them with an HTTP client: the SAP Cloud SDK if installed, otherwise CAP\'s native fetch client.',
          like: 'An interpreter who turns your order into the supplier\'s language and phones it in.',
          capire: '<code>cds.connect</code> automatically constructs remote proxies, which translate all local requests into protocol-specific ones, sent to remote services.', href: `${REMOTE}#http-client` } },
    ] },
  { id: 'db', kind: 'db', title: 'Business partners', sub: 'mock data or remote', grow: 1.65, min: 250, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'Where the data comes from: mocked, the imported entity\'s mock data sits in the same in-memory database as your own; remote, it is the other service\'s data.',
      like: 'The supplier\'s warehouse, or a sample shelf in your own back room.',
      capire: 'CAP mocks imported services automatically <em>in-process</em> with mock data in the same <em>in-memory</em> database as our own data.', href: `${CALESI}#mocked-out-of-the-box` },
    table: { name: 'A_BusinessPartner', key: 'BusinessPartner', columns: ['BusinessPartner', 'PersonFullName'], rows: BP,
      info: { what: 'Three business partners from capire\'s results output. <code>LastChangeDate</code> is there too, but not shown.', like: 'The supplier\'s customer list.' } } },
];

function clientFor(o) {
  if (o.native === 'true') return 'native fetch';
  if (o.native === 'false') return o.sdk ? 'SAP Cloud SDK' : null;
  return o.sdk ? 'SAP Cloud SDK' : 'native fetch';
}

function codeFor(o) {
  const L = ["const s4 = await cds.connect.to ('sap.capire.s4.business-partner')", ''];
  if (o.target === 'customers') L.push("const { Customers } = cds.entities ('sap.capire.s4')", `await s4.read (Customers) .limit (${o.top})`);
  else L.push(`await s4.read\`A_BusinessPartner\`.limit (${o.top})`);
  return L.join('\n');
}
function termFor(o) {
  if (o.mode === 'mocked') return ['$ cds watch', `[cds] - mocking ${SRV} {`, "  at: [ '/odata/v4/s4-business-partner' ],", "  decl: 's4/external/API_BUSINESS_PARTNER.csn:7'", '}'].join('\n');
  return ['$ cds mock apis/capire/s4.cds   # in another terminal', '$ cds repl ./', `[cds] - connect to ${SRV} > odata {`, "  url: 'http://localhost:54476/odata/v4/s4-business-partner'", '}'].join('\n');
}

function simulate(o) {
  const n = Number(o.top);
  if (!Number.isInteger(n) || n < 1 || n > 3) throw new LabError('Use a limit from 1 to 3: the sample data here has three business partners.');
  const viaView = o.target === 'customers';
  const client = clientFor(o);
  if (o.mode === 'remote' && !client) throw new LabError('With cds.remote.native_fetch set to false, CAP uses that setting, so the SAP Cloud SDK, which isn\'t installed here. capire doesn\'t say what happens then, so this lab doesn\'t simulate it.');
  const steps = [];
  const t = (x = {}) => ({ db: { rows: BP, ...x } });
  const call = viaView ? `s4.read (Customers) .limit (${n})` : `s4.read\`A_BusinessPartner\`.limit (${n})`;
  const tok = { title: 'query', meta: 'cds.ql', pill: 'read', lines: [call] };
  const g = { code: { ...tok, title: 'Asked' } };
  steps.push({ at: 'code', token: tok, tables: t(), code: [viaView ? 'await s4.read (Customers)' : 'await s4.read`'], file: 'impl',
    cap: `The code reads ${viaView ? 'through the <code>Customers</code> consumption view' : 'the remote <code>A_BusinessPartner</code> entity directly'}, with <code>.limit (${n})</code>.`,
    simple: `Your code asks for ${n} business partner${n > 1 ? 's' : ''}.` });
  steps.push({ at: 'connect', token: { title: 's4', meta: o.mode === 'mocked' ? 'mocked' : 'cds.RemoteService', pill: o.mode === 'mocked' ? 'mock' : 'proxy', lines: o.mode === 'mocked' ? ['local provider,', 'mocked in-process'] : ['remote proxy,', 'odata at localhost:54476'] }, ghosts: g, notes: { connect: o.mode === 'mocked' ? 'Returns the mock' : 'Returns a proxy' }, tables: t(), code: [o.mode === 'mocked' ? 'mocking' : 'connect to'], file: 'term',
    cap: o.mode === 'mocked' ? '<code>cds watch</code> mocked the imported service automatically, so <code>cds.connect.to</code> returns the in-process mock. No upstream service needs to run.' : 'With the service running elsewhere (here started with <code>cds mock</code>), <code>cds.connect.to</code> connects to it instead of mocking it, and returns a <code>cds.RemoteService</code> proxy.',
    simple: o.mode === 'mocked' ? 'No real supplier is reachable, so CAP uses a stand-in right inside your app.' : 'CAP finds the real service and gives you a messenger that can talk to it.' });
  steps.push({ at: 'view', token: { title: viaView ? 'mapped' : 'query', meta: viaView ? 'Customers' : 'no view', pill: viaView ? 'map' : 'read', lines: viaView ? [['ID', 'BusinessPartner'], ['Name', 'PersonFullName'], ['modifiedAt', 'LastChangeDate']] : ['A_BusinessPartner,', 'remote names as is'] }, ghosts: g, notes: { view: viaView ? 'Maps the names' : 'Not used' }, dim: viaView ? [] : ['view'], tables: t(), code: viaView ? ['BusinessPartner as ID'] : [], file: viaView ? 'view' : 'impl',
    cap: viaView ? 'The consumption view maps <code>Customers</code> to <code>A_BusinessPartner</code> and its elements to the remote names, so CAP can translate the query.' : 'This query skips the consumption view and uses the remote names directly. capire\'s tip: always prefer consumption views.',
    simple: viaView ? 'Your own names are translated into the supplier\'s names.' : 'This time your code uses the supplier\'s own names.' });
  const odata = viaView ? [`GET /odata/v4/s4-business-partner/`, 'A_BusinessPartner {', "  '$select': 'BusinessPartner,", "    PersonFullName,LastChangeDate',", `  '$top': '${n}'`, '}'] : ['GET /odata/v4/s4-business-partner/', `A_BusinessPartner { '$top': '${n}' }`];
  if (o.mode === 'remote') {
    steps.push({ at: 'proxy', token: { title: 'OData request', meta: client, pill: 'GET', lines: odata, em: [odata.length - 2] }, ghosts: g, notes: { proxy: `Via ${client}` }, tables: t(), code: [], file: 'impl',
      cap: `The proxy translates the query into an OData request and sends it with the ${client === 'native fetch' ? 'native fetch client, used when <code>@sap-cloud-sdk/http-client</code> isn\'t installed or <code>cds.remote.native_fetch</code> is true' : 'SAP Cloud SDK HTTP client, used by default when it is installed'}. The remote side logs it like this.`,
      simple: 'The messenger rewrites the question as a web request and sends it to the supplier.' });
  } else {
    steps.push({ at: 'proxy', token: { title: 'query', meta: 'in-process', pill: 'read', lines: ['no HTTP:', 'runs on the shared', 'in-memory database'] }, ghosts: g, notes: { proxy: 'Not needed: mocked' }, dim: ['proxy'], tables: t(), code: [], file: 'impl',
      cap: 'Mocked in-process, there is no remote proxy and no HTTP: the query runs on the same in-memory database as your own data.', simple: 'No messenger is needed: the stand-in answers directly.' });
  }
  const hit = BP.slice(0, n);
  steps.push({ at: 'db', token: { title: 'read', meta: o.mode === 'mocked' ? 'mock data' : 'remote data', pill: 'SELECT', lines: [viaView ? 'BusinessPartner, PersonFullName,' : 'A_BusinessPartner', viaView ? 'LastChangeDate' : '', `top ${n}`].filter(Boolean) }, ghosts: g, active: [o.mode === 'remote' ? 'proxy' : 'connect'], tables: t({ hi: hit.map((r) => r.BusinessPartner) }), code: [], file: 'impl',
    cap: `${n} business partner${n > 1 ? 's' : ''} ${o.mode === 'mocked' ? 'are read from the mock data' : 'are read by the remote service'}.`, simple: 'The partners are found.' });
  const rows = viaView ? hit.map((r) => `{ ID: '${r.BusinessPartner}', Name: '${r.PersonFullName}', modifiedAt: '${r.LastChangeDate}' }`) : hit.map((r) => `{ BusinessPartner: '${r.BusinessPartner}', PersonFullName: '${r.PersonFullName}', … }`);
  steps.push({ at: 'db:back', token: { title: 'rows', meta: `${n}`, pill: 'rows', lines: rows }, ghosts: g, active: [o.mode === 'remote' ? 'proxy' : 'connect'], tables: t(), code: [], file: 'impl',
    cap: viaView ? 'The rows come back with field names adapted to the domain: <code>ID</code>, <code>Name</code>, <code>modifiedAt</code>.' : 'The rows come back with the remote field names.', simple: 'The answer comes back.' });
  steps.push({ at: 'code:back', token: { title: 'result', meta: `${n} rows`, pill: 'rows', lines: rows }, ghosts: g, tables: t(), code: [viaView ? 'await s4.read (Customers)' : 'await s4.read`'], file: 'impl',
    cap: `Your code gets the rows, ${o.mode === 'mocked' ? 'from the mock, in <em>airplane mode</em>' : 'from the remote service'}. The code is the same either way.`, simple: 'Your code has its partners, without knowing whether they came from a stand-in or the real supplier.' });
  const outcome = `${n} row${n > 1 ? 's' : ''} ${o.mode === 'mocked' ? 'mocked in-process' : 'via OData'}${viaView ? ', as Customers' : ''}`;
  return { steps, outcome, code: codeFor(o), term: termFor(o), tone: 'ok' };
}

const LAB_DEFAULTS = { mode: 'mocked', target: 'bp', top: 3, sdk: false, native: '' };
const PRESETS = [
  { label: 'Mocked, A_BusinessPartner', values: {}, expect: '3 rows mocked in-process', note: 'Mocked out of the box with cds watch.' },
  { label: 'Remote, A_BusinessPartner', values: { mode: 'remote' }, expect: '3 rows via OData', note: 'capire\'s first logged request: only $top.' },
  { label: 'Remote, Customers view', values: { mode: 'remote', target: 'customers' }, expect: '3 rows via OData, as Customers', note: 'The view adds $select with the remote names.' },
  { label: 'Mocked, Customers view', values: { target: 'customers' }, expect: '3 rows mocked in-process, as Customers', note: 'The same names, without HTTP.' },
  { label: 'Remote, limit 1', values: { mode: 'remote', target: 'customers', top: 1 }, expect: '1 row via OData, as Customers', note: '$top follows .limit().' },
  { label: 'Remote with Cloud SDK', values: { mode: 'remote', sdk: true }, expect: '3 rows via OData', note: 'With @sap-cloud-sdk/http-client installed, CAP uses it by default.' },
];

const SCEN = { mocked: { ...LAB_DEFAULTS }, remote: { ...LAB_DEFAULTS, mode: 'remote' }, view: { ...LAB_DEFAULTS, mode: 'remote', target: 'customers' } };

export function mountRemoteServices(stage) {
  const choices = stage.querySelector('#rm-choices');
  const flow = new Flow(stage.querySelector('#rm-flow'), { actors: ACTORS, label: 'A query to an imported remote service, mocked or remote' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#rm-code'), [
    { id: 'impl', label: 'cds repl', lang: 'js', code: S.mocked.code },
    { id: 'view', label: 'apis/capire/s4.cds', lang: 'cds', code: VIEW },
    { id: 'term', label: 'terminal', lang: 'text', code: S.mocked.term },
  ], { label: 'Consuming code, consumption view and log' });
  let run = S.mocked;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'impl', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Remote query flow' });
  const load = (r) => { run = r; code.setCode('impl', r.code); code.setCode('term', r.term); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Mock or remote, view or entity, and the HTTP client',
    intro: 'Run the same query mocked or against a remote endpoint, directly or through the <code>Customers</code> view, and pick what decides the HTTP client.',
    fields: [
      { id: 'mode', label: 'Run', type: 'select', options: [['mocked', 'Mocked in-process (cds watch)'], ['remote', 'Remote (cds mock in another terminal)']] },
      { id: 'target', label: 'Read', type: 'select', options: [['bp', 'A_BusinessPartner, directly'], ['customers', 'Customers, the consumption view']] },
      { id: 'top', label: '.limit()', type: 'number' },
      { id: 'sdk', label: '<code>@sap-cloud-sdk/http-client</code> installed', type: 'toggle' },
      { id: 'native', label: '<code>cds.remote.native_fetch</code>', type: 'select', options: [['', 'not set'], ['true', 'true'], ['false', 'false']] },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'rm-airplane', title: 'Airplane mode',
        task: 'The remote service is down. Get the same three business partners without it, changing only how the app runs.',
        start: { mode: 'remote', target: 'customers' }, outcome: '3 rows mocked in-process, as Customers',
        check: (v) => (v.target === 'customers' ? true : 'Keep reading Customers.'),
        hint: 'What does cds watch do with imported services nobody serves?', solution: { mode: 'mocked', target: 'customers' },
        done: 'CAP mocks imported services in-process, with mock data in the same in-memory database, so the code runs unchanged.' },
      { id: 'rm-one', title: 'One customer, domain names',
        task: 'Ask the remote service for a single partner and get it back with <code>ID</code> and <code>Name</code>.',
        start: { mode: 'remote' }, outcome: '1 row via OData, as Customers',
        hint: 'Names are mapped by one of the stations; the count by a query method.', solution: { mode: 'remote', target: 'customers', top: 1 },
        done: 'The consumption view maps the names and <code>.limit(1)</code> becomes <code>$top: \'1\'</code> in the OData request.' },
      { id: 'rm-native', title: 'Native fetch despite the SDK',
        task: 'The SAP Cloud SDK is installed. Make CAP use its native fetch client for the remote call anyway.',
        start: { mode: 'remote', sdk: true }, outcome: '3 rows via OData',
        check: (v, r) => (v.sdk && r.steps.some((s) => s.notes?.proxy === 'Via native fetch') ? true : 'Keep the SDK installed, and get native fetch used.'),
        hint: 'Explicit configuration comes first in the client selection.', solution: { mode: 'remote', sdk: true, native: 'true' },
        done: 'If <code>cds.remote.native_fetch</code> is set to true or false, CAP uses that setting; only otherwise does it depend on whether the SDK is installed.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="mocked"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>cds.connect.to</code> return for a remote service?', options: ['A cds.RemoteService proxy', 'An HTTP client'], answer: 0,
      why: 'For remote services, it returns a remote service proxy, an instance of <code>cds.RemoteService</code>; for local ones, the local service provider.' },
    { q: 'You run <code>cds watch</code> and nobody serves the imported API. What happens?', options: ['Startup fails', 'CAP mocks it in-process'], answer: 1,
      why: 'CAP mocks imported services automatically in-process with mock data in the same in-memory database as your own data.' },
    { q: 'What does <code>cds import</code> put into <code>srv/external</code> for an EDMX?', options: ['The .edmx and a generated .csn', 'Only a .cds file'], answer: 0,
      why: 'It copies the .edmx file and generates a .csn file with the same basename next to it. Add <code>--as cds</code> for a human-readable .cds file instead.' },
    { q: 'Which API does capire recommend preferring with data-centric remote services?', options: ['srv.send(request)', 'srv.run(query)'], answer: 1,
      why: 'Prefer <code>srv.run(&lt;query&gt;)</code> for its power and conceptual expressiveness with data-centric operations; retreat to <code>srv.send</code> only when needed.' },
    { q: 'You want <code>ReserveSeats</code> sent reliably after saving a travel, without needing its result. What does capire use?', options: ['cds.outboxed (xflights)', 'await xflights.send in a loop with try/catch'], answer: 0,
      why: 'Outboxed emits: the events are stored in a local outbox table within the same transaction as the SAVE, and a separate process forwards them reliably, retrying in case of failures.' },
    { q: 'Which element can you add to a remote entity with <code>extend</code>?', options: ['A managed association', 'An unmanaged association'], answer: 1,
      why: 'Extensions to remote entities are only possible for elements that don\'t require changes to the remote data: virtual elements, calculated fields and unmanaged associations, as all foreign keys are local.' },
  ], { href: CALESI });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#rm-flow'));
  }
  return { flow, player };
}
