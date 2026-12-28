// Scene: outbound authentication. xtravels calls the remote FlightsService of xflights.
// The connectivity layer decides how the call is authenticated: token forwarding for
// co-located services sharing one identity instance, or an IAS App-2-App token exchange
// through a BTP destination for external services. xflights checks the token and its role.
// Model: capire guides/security/remote-authentication (xtravels / xflights samples, Node.js config).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const RA = 'https://cap.cloud.sap/docs/guides/security/remote-authentication';

const CFG = {
  colocated: `{
  "cds": {
    "requires": {
      "FlightsService": {
        "kind": "hcql",
        "[production]": {
          "credentials": {
            "url": "https://<xflights-srv-cert url>/hcql/data",
            "forwardAuthToken": true
          }
        }
      }
    }
  }
}`,
  app2app: `{
  "cds": {
    "requires": {
      "auth": {
        "[production]": {
          "kind": "ias"
        }
      },
      "sap.capire.flights.FlightsService": {
        "kind": "hcql",
        "[production]": {
          "credentials": {
            "path": "/hcql/data",
            "destination": "xflights-ias-app2app"
          }
        }
      }
    }
  }
}`,
};
const PROVIDER = {
  'internal-user': `using { sap.capire.flights.FlightsService as data } from './data-service';
annotate data with @(requires: 'internal-user');`,
  'data-consumer': `using { sap.capire.flights.FlightsService as data } from './data-service';
annotate data with @(requires: 'data-consumer');`,
};

const FLIGHTS = [
  { ID: 'GA0322', origin: 'FRA', destination: 'JFK' },
  { ID: 'SW1537', origin: 'MUC', destination: 'SFO' },
  { ID: 'EA2204', origin: 'BER', destination: 'LHR' },
];

const ACTORS = [
  { id: 'app', kind: 'app', title: 'xtravels-srv', sub: 'your code, consumer', outCaption: 'Reads flights', inCaption: 'Gets the rows', grow: 1.1, min: 200,
    info: { what: 'The consumer app. It imported <code>FlightsService</code> from xflights as a CAP remote service and reads from it like from any other service.',
      like: 'A travel agency that phones the airline to check flights.' } },
  { id: 'cons', kind: 'service', title: 'Connectivity', sub: 'in xtravels-srv', grow: 2.2,
    info: { what: 'CAP\'s connectivity layer for remote services. It handles authentication, the destination and user propagation through configuration, so your code never fetches or exchanges tokens itself.',
      like: 'The agency\'s switchboard: it knows the number and which badge to show.',
      capire: 'At the connectivity layer, the following basic tasks can be addressed generically: Authentication (<em>how to set up a trusted channel</em>), Destination (<em>how to find the target service</em>), User propagation (<em>how to transport user information</em>).', href: `${RA}#remote-services` },
    stations: [
      { id: 'remote', title: 'FlightsService', code: 'kind: hcql', does: 'Turns the read into an HTTP call',
        info: { what: 'The client-side representation of the remote API. <code>kind</code> picks the protocol for exchanging business data; here it\'s HCQL.',
          like: 'The phone script: what to ask and in which words.',
          capire: 'CAP\'s Remote Services architecture decouples the protocol level (exchanged content) from the connection level (established connection channel).', href: `${RA}#remote-services` } },
      { id: 'channel', title: 'credentials', code: 'url or destination', does: 'Picks the token for the call',
        info: { what: 'How the call is authenticated. With <code>forwardAuthToken</code>, the token is forwarded directly, which works because co-located services share the same identity instance. With a <code>destination</code>, the BTP Destination Service does an IAS token exchange.',
          like: 'Which badge the caller shows: the agency\'s own badge, or a visitor pass the airline\'s front desk swapped it for.',
          capire: 'Technically, they share the same identity instance, which allows direct token forwarding.', href: `${RA}#co-located-services` } },
    ] },
  { id: 'prov', kind: 'service', title: 'xflights-srv', sub: 'provider', grow: 2.2,
    info: { what: 'The provider app. It serves <code>FlightsService</code> and only lets in technical clients with the right role.',
      like: 'The airline\'s own office.' },
    stations: [
      { id: 'ias', title: 'auth', code: 'kind: ias', does: 'Checks the token it receives',
        info: { what: 'xflights authenticates the incoming token. For App-2-App calls, the API identifiers its IAS instance lists in <code>provided-apis</code> are granted as CAP roles.',
          like: 'The airline\'s door guard reading the badge.',
          capire: 'The API identifiers exposed by the IAS instance in list <code>provided-apis</code> are granted as CAP roles after successful authentication and can be used in <code>@requires</code> annotations.', href: `${RA}#ias-app-2-app` } },
      { id: 'requires', title: '@requires', code: 'FlightsService', does: 'Lets in only the expected role',
        info: { what: 'The provider\'s restriction. Co-located: <code>internal-user</code>. External App-2-App: the API role <code>data-consumer</code>.',
          like: 'The sign on the door: staff of our own company only, or partners with a contract.',
          capire: 'The provider service authorization needs to align with the configured user propagation.', href: `${RA}#co-located-provider` } },
    ] },
  { id: 'db', kind: 'db', title: 'xflights database', sub: 'master data', grow: 1.3, min: 250, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'xflights\' own data. xtravels never reads it directly, only through the remote service.', like: 'The airline\'s timetable.' },
    table: { name: 'Flights', key: 'ID', columns: ['ID', 'origin', 'destination'], rows: FLIGHTS,
      info: { what: 'Basic flight data that xflights exposes in <code>FlightsService</code>.', like: 'One line per flight in the timetable.' } } },
];

const SRV = { colocated: 'FlightsService', app2app: 'sap.capire.flights.FlightsService' };
const implFor = (setup) => `const cds = require('@sap/cds')
const flights = await cds.connect.to ('${SRV[setup]}')
const rows = await flights.read ('Flights')`;

function simulate(o) {
  const setup = o.setup;
  const dep = String(o.dependency ?? '').trim();
  if (setup === 'colocated' && !o.shared) throw new LabError('capire sets up co-located services with one shared identity instance and doesn\'t describe calls without it. Switch the shared identity instance back on, or pick the external App-2-App setup.');
  if (setup === 'app2app' && !/^[\w-]+$/.test(dep)) throw new LabError('Give the IAS dependency a name of letters, digits, dashes or underscores, like data-consumer.');
  const files = { config: CFG[setup], provider: PROVIDER[o.role], impl: implFor(setup) };
  const T = () => ({ db: { rows: FLIGHTS } });
  const steps = [];
  const q = { title: 'read', meta: 'remote service', pill: 'read Flights', lines: [`cds.connect.to`, `('${SRV[setup].replace('sap.capire.flights.', 'sap.capire.\u200bflights.')}')`, "read ('Flights')"], em: [2] };
  const g = { app: { ...q, title: 'Asked' } };
  steps.push({ at: 'app', token: q, tables: T(), file: 'impl', code: ['flights.read'],
    cap: `xtravels reads <code>Flights</code> from the remote service <code>${SRV[setup]}</code>, just like from a local service.`,
    simple: 'The travel app wants the list of flights from the flights app.' });
  steps.push({ at: 'remote', token: { title: 'HCQL request', meta: 'kind: hcql', pill: 'HTTP', lines: ['POST …/hcql/data', '{ SELECT: { from: Flights } }'] }, ghosts: g, notes: { remote: 'Builds the call' }, tables: T(), file: 'config', code: ['"kind": "hcql"'],
    cap: 'The remote service turns the read into an HTTP request in the configured protocol, <code>hcql</code>, against the provider\'s <code>/hcql/data</code> path.',
    simple: 'The question is written down in a form the flights app understands.' });

  let token;
  if (setup === 'colocated') {
    token = ['Authorization: Bearer …', '(incoming JWT forwarded)', 'same identity instance'];
    steps.push({ at: 'channel', token: { title: 'credentials', meta: 'forwardAuthToken', pill: 'token', lines: token, em: [1] }, ghosts: g, notes: { remote: 'Built the call', channel: 'Forwards the token' }, tables: T(), file: 'config', code: ['"forwardAuthToken": true'],
      cap: 'Co-located: <code>forwardAuthToken: true</code>. Both apps share the same identity instance, which allows direct token forwarding. No token exchange, no destination.',
      simple: 'Both apps belong to the same family, so the travel app simply shows the badge it already has.' });
  } else {
    steps.push({ at: 'channel', token: { title: 'credentials', meta: 'destination', pill: 'exchange', lines: ['destination', 'xflights-ias-app2app', `${o.authType}`, `resource …:name:${dep}`], em: [3] }, ghosts: g, notes: { remote: 'Built the call', channel: 'Asks IAS for a token' }, tables: T(), file: 'config', code: ['"destination": "xflights-ias-app2app"'],
      cap: `External: the call goes through the BTP destination <code>xflights-ias-app2app</code> (<code>${o.authType}</code>). Its property <code>tokenService.body.resource</code> is <code>urn:sap:identity:application:provider:name:${dep}</code>, which triggers an IAS App-2-App token exchange.${o.authType === 'OAuth2JWTBearer' ? ' <code>OAuth2JWTBearer</code> is for user propagation and requires a user token from the authorization_code flow.' : ''}`,
      simple: 'The travel app asks the shared identity desk to swap its badge for a pass to the flights app.' });
    if (dep !== 'data-consumer') {
      steps.push({ at: 'app:back', route: 'direct', token: { title: 'Error', meta: '401', pill: '401', lines: ['token exchange rejected:', `no dependency '${dep}'`, "responded with HTTP status code '401'"] }, ghosts: g, dim: ['ias', 'requires'], notes: { channel: 'Exchange rejected', ias: 'No valid token', requires: 'Not reached' }, tables: T(), file: 'config', code: [],
        cap: `IAS issues the provider token only if the consumer is configured with a valid IAS dependency pointing to the provider. The dependency was created as <code>data-consumer</code>, so for the name suffix <code>${dep}</code> IAS rejects the token exchange request and the call to the provider fails with <code>401</code> (not authenticated): <code>Remote HCQL service responded with HTTP status code '401', ...</code>`,
        simple: 'The desk has no contract under that name, so there is no pass, and the call fails as not logged in.' });
      return { steps, outcome: '401 Unauthorized', files, tone: 'fail' };
    }
    token = ['Authorization: Bearer …', 'ias_apis: data-consumer', o.authType === 'OAuth2JWTBearer' ? 'user propagated' : 'technical client'];
  }

  const roleGot = setup === 'colocated' ? 'internal-user' : 'data-consumer';
  steps.push({ at: 'ias', token: { title: 'token', meta: 'verified', pill: roleGot, lines: [...token.slice(0, 1), setup === 'colocated' ? `capire's setup: ${roleGot}` : `CAP role: ${roleGot}`], em: [1] }, ghosts: g, notes: { remote: 'Built the call', channel: setup === 'colocated' ? 'Forwarded the token' : 'Got a token', ias: `Role: ${roleGot}` }, tables: T(), file: 'provider', code: [],
    cap: setup === 'colocated' ? 'xflights authenticates the call. capire restricts <code>FlightsService</code> to the technical client calling from the same application with the pseudo role <code>internal-user</code>, and this setup is the one capire describes for it.' : 'xflights authenticates the token. The API claim <code>data-consumer</code> is automatically mapped to a CAP role by the runtime.',
    simple: setup === 'colocated' ? 'The flights app sees a caller from its own family.' : 'The flights app reads the pass: a partner with the data-consumer contract.' });
  if (o.role !== roleGot) {
    const why = o.role === 'internal-user' ? 'Endpoints protected by <code>internal-user</code> don\'t allow requests from any external technical clients, and this call comes through an App-2-App flow.' : 'The token carries no <code>data-consumer</code> API claim: that role comes from an IAS App-2-App flow, not from token forwarding.';
    steps.push({ at: 'requires', token: { title: 'check', meta: '@requires', pill: '403', lines: [`needs ${o.role}`, `token has: ${roleGot}`] }, ghosts: g, notes: { requires: `Fails: needs ${o.role}` }, tables: T(), file: 'provider', code: [`@(requires: '${o.role}')`],
      cap: `<code>FlightsService</code> requires <code>${o.role}</code>. ${why}`, simple: 'The sign on the door asks for a different badge.' });
    steps.push({ at: 'app:back', route: 'direct', token: { title: 'Error response', meta: '403', pill: '403', lines: ['403', 'Forbidden'] }, ghosts: g, notes: { requires: 'Rejected' }, tables: T(), file: 'provider', code: [],
      cap: 'xflights rejects the call with <code>403</code> and its table is never read. The provider authorization has to align with how the consumer calls.', simple: 'Not allowed: the flights list is never opened.' });
    return { steps, outcome: '403 Forbidden', files, tone: 'fail' };
  }
  steps.push({ at: 'requires', token: { title: 'check', meta: '@requires', pill: 'passes', lines: [`needs ${o.role}`, `token has: ${roleGot}`], em: [1] }, ghosts: g, notes: { requires: 'Passes' }, tables: T(), file: 'provider', code: [`@(requires: '${o.role}')`],
    cap: `<code>FlightsService</code> requires <code>${o.role}</code>, and the caller has it.`, simple: 'The badge matches the sign on the door.' });
  steps.push({ at: 'db', token: { title: 'query', meta: 'xflights db', pill: 'SELECT', lines: ['SELECT from Flights'] }, ghosts: g, active: ['requires'], tables: { db: { rows: FLIGHTS, hi: FLIGHTS.map((f) => f.ID) } }, file: 'provider', code: [],
    cap: 'xflights reads its own Flights table.', simple: 'The flights app opens its timetable.' });
  steps.push({ at: 'app:back', token: { title: 'rows', meta: '3 flights', pill: '3 rows', lines: FLIGHTS.map((f) => `${f.ID}  ${f.origin} → ${f.destination}`) }, ghosts: g, tables: T(), file: 'impl', code: ['const rows'],
    cap: 'The rows come back to xtravels as the result of <code>flights.read()</code>. Your code never touched a token.', simple: 'The travel app gets the flights, without ever handling a badge itself.' });
  return { steps, outcome: 'Rows returned', files, tone: 'ok' };
}

const DEF = { setup: 'colocated', shared: true, role: 'internal-user', dependency: 'data-consumer', authType: 'OAuth2ClientCredentials' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  colocated: run({}),
  app2app: run({ setup: 'app2app', role: 'data-consumer' }),
  jwt: run({ setup: 'app2app', role: 'data-consumer', authType: 'OAuth2JWTBearer' }),
  mismatch: run({ setup: 'app2app', role: 'data-consumer', dependency: 'flights-api' }),
  internal: run({ setup: 'app2app', role: 'internal-user' }),
};

export function mountRemoteAuthentication(stage) {
  return mountScene(stage, 'ra', {
    actors: ACTORS,
    label: 'An outbound call from xtravels to xflights',
    files: [{ id: 'config', label: 'xtravels/package.json', lang: 'js', code: CFG.colocated }, { id: 'provider', label: 'xflights/srv/authorization.cds', lang: 'cds', code: PROVIDER['internal-user'] }, { id: 'impl', label: 'your code', lang: 'js', code: implFor('colocated') }],
    codeLabel: 'Consumer config, provider authorization and code',
    scenarios: SCEN,
    lab: {
      summary: 'Switch the setup, the provider role and the IAS dependency',
      intro: 'Choose how xtravels reaches xflights and what xflights requires, then run the call. The config files follow what you set.',
      fields: [
        { id: 'setup', label: 'Setup', type: 'select', options: [['colocated', 'Co-located, token forwarding'], ['app2app', 'External, IAS App-2-App']] },
        { id: 'role', label: 'xflights requires', type: 'select', options: [['internal-user', 'internal-user'], ['data-consumer', 'data-consumer']] },
        { id: 'dependency', label: 'IAS dependency name in the destination', type: 'text', hint: 'App-2-App only. The dependency was created as data-consumer.' },
        { id: 'authType', label: 'Destination authentication', type: 'select', options: ['OAuth2ClientCredentials', 'OAuth2JWTBearer'] },
        { id: 'shared', label: 'xflights uses the shared identity instance <code>xtravels-ias</code>', type: 'toggle' },
      ],
      defaults: DEF,
      presets: [
        { label: 'Co-located', values: {}, expect: 'Rows returned', note: 'Shared identity instance, token forwarding, <code>internal-user</code>.' },
        { label: 'App-2-App', values: { setup: 'app2app', role: 'data-consumer' }, expect: 'Rows returned', note: 'IAS exchanges the token; <code>data-consumer</code> becomes a CAP role.' },
        { label: 'App-2-App, user propagation', values: { setup: 'app2app', role: 'data-consumer', authType: 'OAuth2JWTBearer' }, expect: 'Rows returned', note: '<code>OAuth2JWTBearer</code> is the destination type for user propagation.' },
        { label: 'Wrong dependency name', values: { setup: 'app2app', role: 'data-consumer', dependency: 'flights-api' }, expect: '401 Unauthorized', note: 'The name has to match the IAS dependency, or IAS rejects the token exchange.' },
        { label: 'External call, internal-user', values: { setup: 'app2app', role: 'internal-user' }, expect: '403 Forbidden', note: '<code>internal-user</code> doesn\'t allow external technical clients.' },
        { label: 'Forwarded token, data-consumer', values: { role: 'data-consumer' }, expect: '403 Forbidden', note: 'The API role comes from an App-2-App flow only.' },
      ],
      challenges: [
        { id: 'ra-align', title: 'Align the provider',
          task: 'The external App-2-App call is rejected. Make it return rows without switching back to co-located.',
          start: { setup: 'app2app', role: 'internal-user' }, outcome: 'Rows returned',
          check: (v) => (v.setup === 'app2app' ? true : 'Keep the external App-2-App setup.'),
          hint: 'Which CAP role does an App-2-App token bring?', solution: { setup: 'app2app', role: 'data-consumer' },
          done: 'Use the API role for technical clients from App-2-App flows, and keep <code>internal-user</code> for your own application zone.' },
        { id: 'ra-dep', title: 'Fix the token exchange',
          task: 'IAS rejects the token exchange and the call fails with 401. Fix the destination so that the rows come back.',
          start: { setup: 'app2app', role: 'data-consumer', dependency: 'xflights' }, outcome: 'Rows returned',
          check: (v) => (v.setup === 'app2app' && v.role === 'data-consumer' ? true : 'Keep App-2-App and data-consumer.'),
          hint: 'The suffix of <code>tokenService.body.resource</code> must match the dependency name created in IAS.', solution: { setup: 'app2app', role: 'data-consumer', dependency: 'data-consumer' },
          done: 'The dependency name in IAS and the name suffix in the URN must match.' },
        { id: 'ra-colocated', title: 'Stay co-located',
          task: 'xflights rejects the forwarded token with 403. Make the co-located call return rows, without switching to App-2-App.',
          start: { setup: 'colocated', role: 'data-consumer' }, outcome: 'Rows returned',
          check: (v) => (v.setup === 'colocated' ? true : 'Keep the co-located setup with token forwarding.'),
          hint: 'Which pseudo role does capire\'s co-located provider require?', solution: { setup: 'colocated', role: 'internal-user' },
          done: 'capire restricts <code>FlightsService</code> in the co-located setup with the pseudo-role <code>internal-user</code>. The API role <code>data-consumer</code> comes with App-2-App tokens, and the provider authorization needs to align with the configured user propagation.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Why can co-located services simply forward the token?', options: ['They run in the same process', 'They share the same identity instance', 'They use no authentication'], answer: 1,
        why: 'Co-located services share the same identity instance, which allows direct token forwarding.' },
      { q: 'In an App-2-App flow, where does the CAP role <code>data-consumer</code> come from?', options: ['The provider\'s provided-apis, as an API claim in the token', 'A role collection in the cockpit', 'The consumer\'s package.json'], answer: 0,
        why: 'Tokens from a valid App-2-App flow carry the API claim <code>data-consumer</code>, which the runtime maps to a CAP role.' },
      { q: 'Should your code fetch or exchange tokens for remote calls?', options: ['Yes, in a before handler', 'No, rely on the connectivity component'], answer: 1,
        why: 'capire\'s pitfalls: don\'t implement connectivity layer code. Rely on the shared connectivity component.' },
      { q: 'Which destination authentication type does capire name for user propagation in IAS App-2-App?', options: ['<code>OAuth2ClientCredentials</code>', '<code>OAuth2JWTBearer</code>'], answer: 1,
        why: 'capire: <code>OAuth2ClientCredentials</code> is for technical user scenarios (no user context), <code>OAuth2JWTBearer</code> for user propagation (requires user token from authorization_code flow).' },
    ],
    quizHref: RA,
  });
}

/* ----- mount: flow, player, code panel, scenario buttons, lab, quiz ----- */
function mountScene(stage, p, cfg) {
  const choices = stage.querySelector(`#${p}-choices`);
  const flow = new Flow(stage.querySelector(`#${p}-flow`), { actors: cfg.actors, label: cfg.label });
  const code = codePanel(stage.querySelector(`#${p}-code`), cfg.files, { label: cfg.codeLabel ?? 'Code' });
  const S = cfg.scenarios;
  const first = Object.keys(S)[0];
  let steps = S[first];
  flow.reserve(Object.values(S).flat());
  cfg.afterFlow?.(flow);

  const shownCode = Object.fromEntries(cfg.files.map((f) => [f.id, f.code]));
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.files) Object.entries(st.files).forEach(([id, c]) => { if (shownCode[id] !== c) { code.setCode(id, c); shownCode[id] = c; } });
    code.show(st.file || cfg.files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: cfg.hold ?? 2800, name: cfg.label });
  const pick = (k) => {
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sc === k)));
    steps = S[k];
    flow.state = null;
    player.setSteps(caps());
  };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    pick(b.dataset.sc);
    if (!reducedMotion()) player.play();
  });
  if (cfg.lab) {
    mountLab(stage, {
      ...cfg.lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        if (r.files) r.steps.forEach((st) => { st.files = r.files; });
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { cfg.files.forEach((f) => { code.setCode(f.id, f.code); shownCode[f.id] = f.code; }); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (cfg.quiz) mountQuiz(document.querySelector('article.doc'), cfg.quiz, { href: cfg.quizHref });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${p}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
