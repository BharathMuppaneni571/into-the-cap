// Scene: Inner-Loop Development as an actor flow. The developer starts xtravels with its two
// required services, s4 and xflights, each mocked in-process by cds watch, mocked in a separate
// process by cds mock, or run for real; the xflights API comes from the npm registry, an npm
// workspace link, or a proxy package that serves the real service in-process. The console shows
// capire's log lines; cds repl reads through the consumption view.
// Source: guides/integration/inner-loops (Mocked Out of the Box, Run with Real Services,
// Test-drive w/ cds repl, Using npm Workspaces, Using Proxy Packages).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const IL = 'https://cap.cloud.sap/docs/guides/integration/inner-loops';

// log lines, verbatim from capire
const LOG = {
  mockS4: ['[cds] - mocking sap.capire.s4.business-partner {', "  at: [ '/odata/v4/s4-business-partner' ],", "  decl: 's4/external/API_BUSINESS_PARTNER.csn:7'", '}'],
  mockXf: ['[cds] - mocking sap.capire.flights.FlightsService {', "  at: [ '/odata/v4/data', '/rest/data', '/hcql/data' ],", "  decl: 'xflights/apis/data-service/services.csn:3'", '}'],
  serveXf: ['[cds] - serving sap.capire.flights.FlightsService {', "  at: [ '/odata/v4/data', '/rest/data', '/hcql/data' ],", "  decl: 'xflights/apis/data-service/services.csn:3',", '}'],
  connS4: ['[cds] - connect to sap.capire.s4.business-partner > odata {', " url: 'http://localhost:54476/odata/v4/s4-business-partner'", '}'],
  connXf: ['[cds] - connect to sap.capire.flights.FlightsService > hcql {', " url: 'http://localhost:54475/hcql/data'", '}'],
  loadedWs: ['[cds] - loaded model from 20 file(s):', '  xtravels/srv/travel-service.cds', '  xtravels/db/schema.cds', '  xtravels/db/xflights.cds', '  xflights/apis/data-service/index.cds', '  xflights/apis/data-service/services.csn', '  ...'],
  loadedProxy: ['[cds] - loaded model from 20 file(s):', '  xtravels/srv/travel-service.cds', '  xtravels/db/schema.cds', '  xtravels/db/xflights.cds', '  xflights-api-shortcut/index.cds', '  xflights/srv/data-service.cds', '  xflights/db/schema.cds', '  ...'],
  repl: ['=> [', "  { ID: '000001', Name: 'Mrs. Theresia Buchholm', modifiedAt: '2024-01-19' },", "  { ID: '000002', Name: 'Mr. Johannes Buchholm', modifiedAt: '2024-01-08' },", "  { ID: '000003', Name: 'Mr. James Buchholm', modifiedAt: '2022-11-04' }", ']'],
};

const REPL = `const s4 = await cds.connect.to ('sap.capire.s4.business-partner')
const { Customers } = cds.entities ('sap.capire.s4')
await s4.read (Customers) .limit (3)`;
const WS = `// cap/samples/package.json
{"workspaces":["xflights","xtravels","s4"]}

// link the local API package
npm add ./xflights/apis/data-service`;
const PROXY = `// xflights-api-shortcut/package.json
{
  "name": "@capire/xflights-data",
  "dependencies": {
    "@capire/xflights": "*"
  }
}

// xflights-api-shortcut/index.cds
using from '@capire/xflights/srv/data-service';

// in the workspace root
npm add ./xflights-api-shortcut`;

function terminalFor(v) {
  const t = [];
  if (v.xf === 'mock') t.push('cds mock apis/capire/xflights.cds');
  if (v.s4 === 'mock') t.push('cds mock apis/capire/s4.cds');
  if (v.s4 === 'real') t.push('cds watch s4');
  if (v.xf === 'real') t.push('cds watch xflights');
  const sep = v.s4 === 'mock' || v.xf === 'mock';
  t.push(v.repl ? 'cds repl xtravels' : sep ? 'cds watch' : 'cds watch xtravels');
  return t.map((c, i) => `# terminal ${i + 1}${i === t.length - 1 ? ': xtravels' : ''}\n${c}`).join('\n\n');
}

const ACTORS = [
  { id: 'dev', kind: 'user', title: 'Developer', sub: 'terminals', outCaption: 'Runs', inCaption: 'Ready', grow: 0.8, min: 150,
    info: { what: 'You, in <code>cap/samples</code>, with xtravels, xflights and s4 cloned side by side. Each command runs in its own terminal.',
      like: 'Staying close to the centre of a playground turntable: it spins at top speed.',
      capire: 'CAP promotes fast inner-loop development by allowing us to easily swap production-grade services with local mocks during development, without any changes to CDS models nor implementations.', href: IL } },
  { id: 'xt', kind: 'service', title: 'xtravels', sub: 'cds watch', grow: 1.3,
    info: { what: 'The XTravels app. It requires two services: S/4 business partners and the xflights FlightsService, both through imported APIs.', like: 'The travel agency, which needs head office\'s customers and an airline\'s flights.' },
    stations: [
      { id: 'model', title: 'loaded model', code: 'xtravels + APIs', does: 'Reads your model and imported APIs',
        info: { what: 'The model: xtravels\' own files plus the imported API packages. Where the xflights API package comes from decides what gets loaded.',
          like: 'The agency\'s handbook plus the airline\'s timetable.',
          capire: 'APIs imported via <code>cds export</code> and <code>cds import</code> are CDS service definition.', href: `${IL}#mocked-out-of-the-box` } },
      { id: 'bind', title: 'required services', code: 'mock or connect', does: 'Mocks a service, or connects to it',
        info: { what: 'For each required service: if a server for it is running, xtravels connects to it; otherwise it mocks it in-process from the imported API, with mock data in the same in-memory database.',
          like: 'If the airline answers the phone, call it; if not, a colleague plays the airline.',
          capire: 'A CDS service definition is all we need to serve a fully functional OData service', href: `${IL}#mocked-out-of-the-box` } },
    ] },
  { id: 'rm', kind: 'service', title: 'Required services', sub: 'mocked or real', grow: 1.3,
    info: { what: 'The two services xtravels depends on. The imported APIs are the contracts between the teams.', like: 'Head office and the airline.',
      capire: 'Each team can focus on their local domain and functionality with the required remote services mocked for them based on imported APIs. These APIs are the contracts between the individual teams.', href: `${IL}#cds-mock` },
    stations: [
      { id: 's4', title: 's4', code: 'mocked in-process', does: 'S/4 business partners',
        info: { what: 'The S/4 Business Partner service, from <code>@capire/s4</code>.', like: 'Head office\'s customer list.', href: `${IL}#mocked-out-of-the-box` } },
      { id: 'xf', title: 'xflights', code: 'mocked in-process', does: 'FlightsService',
        info: { what: 'The xflights FlightsService, served via OData, REST and HCQL.', like: 'The airline\'s flight list.', href: `${IL}#using-npm-workspaces` } },
    ] },
  { id: 'db', kind: 'db', title: 'Console', sub: 'xtravels log', grow: 2.2, min: 300, inCaption: 'Lines in', outCaption: '',
    info: { what: 'What the xtravels server logs while it starts. capire reads it to tell mocked, connected and served services apart.', like: 'The agency\'s phone log: who it called, and who it pretended to be.' },
    table: { name: 'log', key: 'n', columns: ['output'], rows: [],
      info: { what: 'Each printed line, in order.', like: 'Lines in the phone log.' } } },
];

const MODE = { inproc: 'mocked in-process', mock: 'cds mock', real: 'cds watch s4', workspace: 'mocked, workspace API', proxy: 'served via proxy' };

/* ---------- the simulation ---------- */

function simulate(v) {
  if (!['inproc', 'mock', 'real'].includes(v.s4) || !['inproc', 'workspace', 'mock', 'real', 'proxy'].includes(v.xf)) throw new LabError('Pick one of the options offered.');
  if (v.repl && v.s4 === 'inproc') throw new LabError('capire test-drives cds repl with the remote services running in separate terminals. Run s4 with cds mock or cds watch s4.');
  const S = [];
  const lines = [];
  const T = (fresh = []) => ({ db: { rows: lines.map((output, i) => ({ n: i + 1, output })), fresh } });
  const add = (ls) => { const a = lines.length; lines.push(...ls); return ls.map((_, i) => a + i + 1); };
  const term = terminalFor(v);
  const code = { term };
  const xfState = v.xf === 'proxy' ? 'served' : (v.xf === 'mock' || v.xf === 'real') ? 'connected' : 'mocked';
  const s4State = v.s4 === 'inproc' ? 'mocked' : 'connected';
  const out = (outcome) => ({ steps: S, outcome, code, v });
  const cmds = term.split('\n').filter((l) => l && !l.startsWith('#'));
  const g0 = { dev: { title: 'Started', meta: `${cmds.length} terminal${cmds.length > 1 ? 's' : ''}`, lines: cmds } };

  S.push({ at: 'dev', token: { title: 'Commands', meta: `${cmds.length} terminal${cmds.length > 1 ? 's' : ''}`, pill: cmds.at(-1), lines: cmds, em: [cmds.length - 1] }, tables: T(), file: 'term', code: [cmds.at(-1)],
    cap: cmds.length === 1
      ? `Only xtravels is started, with <code>${cmds[0]}</code>: you run the application in 'airplane mode', without upstream services running.`
      : `You start ${cmds.slice(0, -1).map((c) => `<code>${c}</code>`).join(' and ')} in separate terminals, then xtravels with <code>${cmds.at(-1)}</code> in the last one.`,
    simple: cmds.length === 1 ? 'You start only the travel app: no other apps are running.' : 'You start the other apps first, each in its own window, then the travel app.' });

  const fromWs = v.xf === 'workspace', fromProxy = v.xf === 'proxy';
  const lm = fromWs ? add(LOG.loadedWs) : fromProxy ? add(LOG.loadedProxy) : [];
  S.push({ at: 'model', token: { title: 'Model', meta: fromProxy ? 'proxy package' : fromWs ? 'workspace link' : 'node_modules', pill: 'loaded', lines: ['xtravels/srv, xtravels/db', fromProxy ? 'xflights-api-shortcut/index.cds' : fromWs ? 'xflights/apis/data-service' : '@capire/xflights-data (npm)', fromProxy ? '→ xflights/srv/data-service.cds' : 's4/external/API_BUSINESS_PARTNER.csn'] }, ghosts: g0,
    notes: { model: fromProxy ? 'Real xflights sources' : fromWs ? 'Linked API sources' : 'Published APIs' }, tables: T(lm), file: fromProxy ? 'proxy' : fromWs ? 'ws' : 'term', code: fromProxy ? ["using from '@capire/xflights/srv/data-service'"] : fromWs ? ['npm add ./xflights/apis/data-service'] : [],
    cap: fromProxy
      ? 'The workspace dependency <code>@capire/xflights-data</code> now links to <code>./xflights-api-shortcut</code>, a proxy package whose <code>index.cds</code> says <code>using from \'@capire/xflights/srv/data-service\'</code>. So the model loads the real xflights service sources, not an exported API: no export step needed.'
      : fromWs
        ? 'With npm workspaces, <code>@capire/xflights-data</code> is a local link to <code>./xflights/apis/data-service</code>, so the latest API from the xflights sources is loaded, without publishing it to npmjs.com first.'
        : 'xtravels loads its own model and the imported APIs, consumed via <code>npm publish</code> and <code>npm install</code>. (capire doesn\'t show this log, so the console stays empty for it.)',
    simple: fromProxy ? 'The travel app reads the airline\'s real handbook straight from the airline\'s folder.' : fromWs ? 'The travel app reads the airline\'s newest timetable straight from the neighbouring folder.' : 'The travel app reads its handbook and the published timetables.' });

  S.push({ at: 'bind', token: { title: 'Required', meta: 'per service', pill: 'bind', lines: [['s4', s4State === 'mocked' ? 'no server: mock it' : 'server running: connect'], ['xflights', xfState === 'served' ? 'real sources: serve it' : xfState === 'mocked' ? 'no server: mock it' : 'server running: connect']] }, ghosts: g0,
    notes: { bind: `${[s4State, xfState].filter((x) => x === 'mocked').length} mocked` }, tables: T(), file: 'term', code: [cmds.at(-1)],
    cap: 'As capire\'s logs show, xtravels mocks a required service when no server for it is running, and connects to the server that is. Nothing in the CDS models or implementations changes between these setups.',
    simple: 'For each helper app, the travel app checks: is it running? Then call it. If not, play it yourself.' });

  const s4lines = add(s4State === 'mocked' ? LOG.mockS4 : LOG.connS4);
  S.push({ at: 's4', token: { title: 's4', meta: s4State, pill: s4State === 'mocked' ? 'mocking' : 'connect', lines: s4State === 'mocked' ? ["at: '/odata/v4/s4-business-partner'", 'mock data, same in-memory db'] : ['odata', "url: 'http://localhost:54476/…'"] }, ghosts: g0,
    notes: { s4: s4State === 'mocked' ? 'Mocked in-process' : v.s4 === 'mock' ? 'cds mock, connected' : 'Real, connected' }, tables: T(s4lines), file: 'term', code: v.s4 === 'inproc' ? [cmds.at(-1)] : [v.s4 === 'mock' ? 'cds mock apis/capire/s4.cds' : 'cds watch s4'],
    cap: s4State === 'mocked'
      ? 'CAP mocks the imported S/4 service automatically in-process, with mock data in the same in-memory database as xtravels\' own data. The mock data are <code>.csv</code> files next to the <code>.cds</code> files in <code>@capire/s4</code>.'
      : v.s4 === 'mock'
        ? '<code>cds mock apis/capire/s4.cds</code> serves the imported API in a separate process, which brings us closer to the target setup. xtravels now <em>connects</em> to it, via OData.'
        : 'The real s4 service runs from its home folder with <code>cds watch s4</code>. xtravels connects to it in the same way as to a mock.',
    simple: s4State === 'mocked' ? 'The travel app plays head office itself, with sample customers.' : 'The travel app calls head office, which runs in another window.' });

  const xl = add(xfState === 'mocked' ? LOG.mockXf : xfState === 'served' ? LOG.serveXf : LOG.connXf);
  S.push({ at: 'xf', token: { title: 'xflights', meta: xfState, pill: xfState === 'served' ? 'serving' : xfState === 'mocked' ? 'mocking' : 'connect', lines: xfState === 'connected' ? ['hcql', "url: 'http://localhost:54475/hcql/data'"] : ["at: '/odata/v4/data', '/rest/data',", "    '/hcql/data'", xfState === 'served' ? 'real implementation' : 'mock data'] }, ghosts: g0,
    notes: { xf: xfState === 'served' ? 'Served, not mocked' : xfState === 'mocked' ? 'Mocked in-process' : v.xf === 'mock' ? 'cds mock, connected' : 'Real, connected' }, tables: T(xl), file: fromProxy ? 'proxy' : 'term', code: fromProxy ? ['npm add ./xflights-api-shortcut'] : v.xf === 'mock' ? ['cds mock apis/capire/xflights.cds'] : v.xf === 'real' ? ['cds watch xflights'] : [cmds.at(-1)],
    cap: xfState === 'served'
      ? 'Through the proxy package, the <code>FlightsService</code> is now <em>served</em>, not <em>mocked</em> anymore: its real implementation runs in the xtravels process.'
      : xfState === 'mocked'
        ? `The FlightsService is mocked automatically from the imported API${fromWs ? ', loaded from the workspace link' : ''}, served via OData, REST and HCQL.`
        : `xtravels connects to the FlightsService ${v.xf === 'mock' ? 'that <code>cds mock</code> serves' : 'of the real xflights app'}, via HCQL.`,
    simple: xfState === 'served' ? 'The real airline program runs inside the travel app.' : xfState === 'mocked' ? 'The travel app plays the airline itself.' : 'The travel app calls the airline in another window.' });

  if (v.repl) {
    const rl = add(LOG.repl);
    S.push({ at: 's4', token: { title: 'cds repl', meta: 'read via view', pill: 's4.read', lines: ['await s4.read (Customers) .limit (3)', "[odata] GET A_BusinessPartner", "$select: 'BusinessPartner,PersonFullName,LastChangeDate'", "$top: '3'"] }, ghosts: g0,
      notes: { s4: 'GET $top 3' }, tables: T(rl), file: 'repl', code: ['await s4.read (Customers) .limit (3)'],
      cap: 'In <code>cds repl xtravels</code>, you read three customers from the remote service through the <code>sap.capire.s4.Customers</code> consumption view. s4 receives a translated OData request; the results come back with field names and structure adapted to xtravels\' domain.',
      simple: 'You type a question into the app\'s console, and head office answers with three customers.' });
  }

  const sum = `s4 ${s4State}, xflights ${xfState}`;
  S.push({ at: 'dev:back', token: { title: v.repl ? 'REPL ready' : 'Server ready', meta: 'xtravels', pill: 'ready', lines: [['s4', s4State], ['xflights', xfState]] }, ghosts: { ...g0, xf: { title: 'xflights', meta: xfState, lines: [MODE[v.xf] || v.xf] } },
    tables: T(), file: 'term', code: [cmds.at(-1)],
    cap: s4State === 'mocked' && xfState === 'mocked'
      ? 'Everything runs in one process with a shared in-memory database: the Fiori UI shows local and imported data seamlessly integrated. That\'s the fastest inner loop.'
      : 'xtravels runs with real remote operations for the connected services. In capire\'s walkthrough, the Fiori UI then misses that data, as the required custom code for the actual data integration isn\'t implemented yet.',
    simple: 'The travel app is running, and you can try your changes straight away.' });
  return out(`Done: ${sum}`);
}

/* ---------- presets and buttons ---------- */

const DEFAULTS = { s4: 'inproc', xf: 'inproc', repl: false };
const PRESETS = [
  { label: 'cds watch alone', values: {}, expect: 'Done: s4 mocked, xflights mocked', note: 'Both imported services are mocked in-process, sharing the in-memory database.' },
  { label: 'cds mock both', values: { s4: 'mock', xf: 'mock' }, expect: 'Done: s4 connected, xflights connected', note: 'xtravels now connects to the other services instead of mocking them.' },
  { label: 'Real services', values: { s4: 'real', xf: 'real' }, expect: 'Done: s4 connected, xflights connected', note: 'Same log as with cds mock: xtravels connects either way.' },
  { label: 'Workspace link', values: { xf: 'workspace' }, expect: 'Done: s4 mocked, xflights mocked', note: 'The API comes from ./xflights/apis/data-service, and is mocked.' },
  { label: 'Proxy package', values: { xf: 'proxy' }, expect: 'Done: s4 mocked, xflights served', note: 'FlightsService is now served, not mocked anymore.' },
  { label: 'cds repl with s4', values: { s4: 'real', xf: 'real', repl: true }, expect: 'Done: s4 connected, xflights connected', note: 'Read through the consumption view; the remote gets an OData request.' },
  { label: 'Mixed: s4 mocked, xflights real', values: { xf: 'real' }, expect: 'Done: s4 mocked, xflights connected', note: 'Each required service is swapped on its own.' },
];
const BUTTONS = { watch: {}, mock: { s4: 'mock', xf: 'mock' }, ws: { xf: 'workspace' }, proxy: { xf: 'proxy' }, repl: { s4: 'real', xf: 'real', repl: true } };

function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'xtravels log, scrolls sideways');
    t.before(w);
    w.appendChild(t);
  });
}

export function mountInnerLoops(stage) {
  const host = stage.querySelector('#il-flow');
  const choices = stage.querySelector('#il-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'Starting xtravels with its required services mocked, connected or served, and the log it writes' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.watch;
  const code = codePanel(stage.querySelector('#il-code'), [
    { id: 'term', label: 'terminals', lang: 'text', code: S.watch.code.term },
    { id: 'ws', label: 'npm workspaces', lang: 'js', code: WS },
    { id: 'proxy', label: 'proxy package', lang: 'js', code: PROXY },
    { id: 'repl', label: 'cds repl', lang: 'js', code: REPL },
  ], { label: 'Terminal commands, workspace setup, proxy package and REPL' });
  const s4Code = host.querySelector('.fl-station[data-station="s4"] .fl-st-code');
  const xfCode = host.querySelector('.fl-station[data-station="xf"] .fl-st-code');
  const xtSub = host.querySelector('.fl-actor[data-actor="xt"] .fl-name small');
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Inner loop' });
  const label = (r) => {
    if (s4Code) s4Code.textContent = r.v.s4 === 'inproc' ? 'mocked in-process' : r.v.s4 === 'mock' ? 'cds mock' : 'cds watch s4';
    if (xfCode) xfCode.textContent = { inproc: 'mocked in-process', workspace: 'mocked, linked API', mock: 'cds mock', real: 'cds watch xflights', proxy: 'served via proxy' }[r.v.xf];
    if (xtSub) xtSub.textContent = r.v.repl ? 'cds repl' : 'cds watch';
  };
  const load = (r) => {
    code.setCode('term', r.code.term);
    label(r);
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
    summary: 'Swap each dependency between mocked and real',
    intro: 'Choose how s4 and xflights run, and whether you start xtravels in <code>cds repl</code>. The terminals, the flow and the log follow; the models and code never change.',
    fields: [
      { id: 's4', label: 's4 business partners', type: 'select', options: [['inproc', 'mocked in-process'], ['mock', 'cds mock apis/capire/s4.cds'], ['real', 'cds watch s4']] },
      { id: 'xf', label: 'xflights', type: 'select', options: [['inproc', 'mocked in-process (npm API)'], ['workspace', 'mocked, API linked via workspace'], ['mock', 'cds mock apis/capire/xflights.cds'], ['real', 'cds watch xflights'], ['proxy', 'proxy package (served in-process)']] },
      { id: 'repl', label: 'Start xtravels with <code>cds repl</code> and read 3 customers', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'il-airplane', title: 'Airplane mode',
        task: 'You\'re on a plane: no s4, no xflights servers. Run xtravels anyway, with both services available.',
        start: { s4: 'real', xf: 'real' },
        outcome: 'Done: s4 mocked, xflights mocked',
        hint: 'What does cds watch do with imported services nobody serves?',
        solution: { s4: 'inproc', xf: 'inproc' },
        done: 'capire: with mashed up models in place, we can run applications in \'airplane mode\' without upstream services running.' },
      { id: 'il-closer', title: 'Closer to the target setup',
        task: 'Keep working without the real services, but have xtravels <em>connect</em> to both of them as separate processes.',
        start: {},
        outcome: 'Done: s4 connected, xflights connected',
        check: (v) => (v.s4 === 'mock' && v.xf === 'mock' ? true : 'Use mocks, not the real services.'),
        hint: 'There is a command that mocks an imported API in its own process.',
        solution: { s4: 'mock', xf: 'mock' },
        done: 'capire: we can also use <code>cds mock</code> to mock remote services in separate processes, which brings us closer to the target setup.' },
      { id: 'il-proxy', title: 'Skip the export step',
        task: 'You work on xflights and xtravels at once. Make xtravels run the latest xflights code in-process, without exporting the API.',
        start: { xf: 'workspace' },
        outcome: 'Done: s4 mocked, xflights served',
        hint: 'A tiny package can stand in for the API package.',
        solution: { xf: 'proxy' },
        done: 'capire: Step 2: ( <em>change</em> ) → ( <em>consume</em> ). The FlightsService is now served, not mocked anymore.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="watch"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You run only <code>cds watch</code> in xtravels. What happens to the imported s4 and xflights services?', options: ['Startup fails', 'They are mocked in-process', 'They are skipped'], answer: 1,
      why: 'CAP mocks imported services automatically in-process, with mock data in the same in-memory database as our own data.' },
    { q: 'What changes in your CDS models or code when you swap a mock for the real service?', options: ['Nothing', 'The service definitions', 'The handlers'], answer: 0,
      why: 'CAP lets you swap production-grade services with local mocks during development, without any changes to CDS models nor implementations.' },
    { q: 'Where does mock data come from?', options: ['.csv files next to the .cds files', 'Random values', 'The real service'], answer: 0,
      why: 'In all cases, the .csv files are placed next to the .cds files, and hence they are automatically detected and loaded into the in-memory database.' },
    { q: 'With the proxy package, what does the xtravels log say about FlightsService?', options: ['mocking', 'serving', 'connect to'], answer: 1,
      why: 'The FlightsService is now <em>served</em>, not <em>mocked</em> anymore: the proxy package loads the real xflights service sources.' },
  ], { href: IL });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
