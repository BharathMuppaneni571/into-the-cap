// Scene: a platform probe (Cloud Foundry or Kyma) asks a CAP Node.js app "are you alive?" or
// "are you ready?" at /health. The built-in server answers 200 { status: 'UP' }; a failed liveness
// check leads to a restart, a failed readiness check takes the instance out of rotation.
// Follows capire, guides/deploy/health-checks, node.js/best-practices#availability-checks,
// node.js/cds-server (built-in server.js) and get-started/get-help (404 Cannot GET /).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const HC = 'https://cap.cloud.sap/docs/guides/deploy/health-checks';
const BP = 'https://cap.cloud.sap/docs/node.js/best-practices#availability-checks';
const SRV = 'https://cap.cloud.sap/docs/node.js/cds-server';
const HELP404 = 'https://cap.cloud.sap/docs/get-started/get-help#why-do-i-get-404-cannot-get-';

const SERVER = `module.exports = async function cds_server(options) {

  // prepare express app
  const o = { ...options, __proto__:defaults }
  const app = cds.app = o.app || require('express')()
  cds.emit ('bootstrap', app)

  // mount static resources and middlewares
  if (o.cors)      app.use (o.cors)                     //> if not in prod
  if (o.health)    app.get ('/health', o.health)
  if (o.static)    app.use (express.static (o.static))  //> defaults to ./app
  if (o.favicon)   app.use ('/favicon.ico', o.favicon)  //> if none in ./app
  if (o.index)     app.get ('/',o.index)                //> if none in ./app and not in prod
  // ...
}`;

const CUSTOM = `cds.on('bootstrap', app => app.get('/health', (_, res) => {
  res.status(200).send(\`I'm fine, thanks.\`)
}))`;

const valuesFor = (path) => `srv:
  # Kubernetes Liveness, Readiness and Startup Probes
  # https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
  health:
    liveness:
      path: ${path}
    readiness:
      path: ${path}
    startupTimeout: <seconds>`;

const ACTORS = [
  { id: 'plat', kind: 'app', title: 'Platform', sub: 'Cloud Foundry or Kyma', outCaption: 'Sends a probe', inCaption: 'Gets the answer', grow: 1, min: 200,
    info: { what: 'Cloud Foundry or Kubernetes (Kyma) calls an endpoint of each app instance on a schedule: a liveness check ("are you alive?") and a readiness check ("are you ready for more requests?").',
      like: 'A nurse who checks your pulse every few minutes.',
      capire: 'On both Cloud Foundry and Kubernetes, it is possible to provide two separate endpoints for liveness checks ("are you alive?") and readiness checks ("are you ready for more requests?").', href: HC } },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'built-in server.js', grow: 2.7,
    info: { what: 'The built-in <code>server.js</code> of CAP Node.js. It sets up an express app, emits <code>bootstrap</code>, then mounts its own middlewares, among them <code>/health</code>.',
      like: 'The front desk of a building: some doors are opened before the shop itself opens.',
      capire: 'The built-in <code>server.js</code> constructs an express.js app, and bootstraps all CAP services using <code>cds.connect</code> and <code>cds.serve</code>.', href: `${SRV}#built-in-serverjs` },
    stations: [
      { id: 'boot', title: 'bootstrap', code: "cds.on('bootstrap')", does: 'Your own routes, registered first',
        info: { what: 'Your handler for the <code>bootstrap</code> event. Routes you add here come before any middleware CAP adds, so your own <code>/health</code> overrides the default one.',
          like: 'A sign you hang on the door before the default sign goes up.',
          capire: 'You can override the default implementation and register a custom express middleware during bootstrapping as follows:', code: CUSTOM, href: BP } },
      { id: 'health', title: '/health', code: "app.get('/health')", does: 'Answers 200 with status UP',
        info: { what: 'The out-of-the-box endpoint for liveness and readiness checks in CAP Node.js. It is public: it uses no authentication.',
          like: 'Answering "I\'m here" when someone knocks, without asking who it is.',
          capire: 'Requests that reach this public endpoint are answered with the status code 200 and the body <code>{ status: \'UP\' }</code>.', href: HC } },
      { id: 'index', title: '/', code: 'generic index.html', does: 'Not served in production',
        info: { what: 'The root path serves the generic index page in development only. In production it gives <code>404 Cannot GET /</code>, so it can\'t tell the platform whether the app is healthy.',
          like: 'A shop window that stays dark at night: it says nothing about whether anyone is inside.',
          capire: 'This also means you <strong>cannot use the <code>/</code> path as a health status indicator</strong>.', href: HELP404 } },
    ] },
  { id: 'inst', kind: 'db', title: 'App instances', sub: 'what the platform does', grow: 1.35, min: 250, inCaption: 'Probe result', outCaption: 'Platform action',
    info: { what: 'The instances of your app as the platform sees them. A failed liveness check restarts an instance; a failed readiness check takes it out of the rotation for a while.',
      like: 'The ward list: who is fine, who is resting, who is being looked after.',
      capire: 'A failure on the former leads to a restart, whereas a failure on the latter temporarily takes the app instance out of the request dispatching rotation until a subsequent readiness probe is successful.', href: HC },
    table: { name: 'Instances', key: 'instance', columns: ['instance', 'last probe', 'state'], rows: [{ instance: '0', 'last probe': '', state: 'in rotation' }],
      info: { what: 'One instance of the app, the result of the last probe, and what the platform made of it.', like: 'A chart at the end of the bed.' } } },
];

const ROW = (probe, state) => [{ instance: '0', 'last probe': probe, state }];

function simulate(v) {
  const kind = v.probe;
  if (!['liveness', 'readiness'].includes(kind)) throw new LabError('Pick liveness or readiness.');
  if (!['/health', '/'].includes(v.path)) throw new LabError('capire describes the /health endpoint and warns against /. Other paths depend on your own server, which isn\'t modelled.');
  if (v.platform === 'cf' && kind === 'readiness') throw new LabError('Limited support for readiness checks on CF: although supported by the Cloud Foundry core, readiness checks are not yet supported by the Cloud Foundry CLI and the Cloud MTA Build Tool (MBT). Try Kyma for readiness.');
  const S = [];
  const plat = v.platform === 'cf' ? 'Cloud Foundry' : 'Kyma';
  const ask = kind === 'liveness' ? 'are you alive?' : 'are you ready for more requests?';
  const g = { plat: { title: 'App', lines: [v.production ? 'in production' : 'in development', v.db ? 'db reachable' : 'db unreachable'], em: v.db ? [] : [1] } };
  const vfile = v.platform === 'cf' ? 'server' : 'values';
  S.push({ at: 'plat', ghosts: g, token: { title: 'probe', meta: kind, pill: `GET ${v.path}`, lines: [`GET ${v.path}`, ['asks', ask]] }, tables: { inst: { rows: ROW('', 'in rotation') } }, file: vfile, code: v.platform === 'cf' ? [] : [kind === 'liveness' ? 6 : 8],
    cap: `${plat} sends its ${kind} check to <code>${v.path}</code>: "${ask}"`,
    simple: kind === 'liveness' ? 'The platform knocks and asks: are you alive?' : 'The platform knocks and asks: can you take more work?' });

  let ok, body, station, custom = false;
  if (!v.responding) {
    station = v.path === '/' ? 'index' : (v.override ? 'boot' : 'health');
    S.push({ at: station, ghosts: g, dim: ['boot', 'health', 'index'].filter((x) => x !== station), notes: { [station]: 'No answer' }, token: { title: 'no answer', meta: 'process stuck', pill: 'silence', lines: ['the process', 'doesn\'t respond'] }, tables: { inst: { rows: ROW('', 'in rotation') } }, file: 'server', code: [],
      cap: 'The app process doesn\'t respond, so no route answers. The platform counts that as a failed check.',
      simple: 'Nobody answers the knock.' });
    ok = false; body = ['no success response'];
  } else if (v.path === '/') {
    station = 'index';
    if (v.production) {
      S.push({ at: 'index', ghosts: g, dim: ['boot', 'health'], notes: { index: 'Not in production', health: 'Not asked' }, token: { title: 'response', meta: '404', pill: '404', lines: ['404 Cannot GET /'], em: [0] }, tables: { inst: { rows: ROW('', 'in rotation') } }, file: 'server', code: [13],
        cap: 'For security reasons, the index page is not served in production. The probe to <code>/</code> gets <code>404 Cannot GET /</code>, even though the app is fine.',
        simple: 'The front page is switched off in production, so the answer is "not found".' });
      ok = false; body = ['404 Cannot GET /'];
    } else {
      S.push({ at: 'index', ghosts: g, dim: ['boot', 'health'], notes: { index: 'Development only', health: 'Not asked' }, token: { title: 'response', meta: '200', pill: 'index.html', lines: ['generic index.html', '(development only)'] }, tables: { inst: { rows: ROW('', 'in rotation') } }, file: 'server', code: [13],
        cap: 'In development, <code>/</code> serves the generic index page, so this probe passes. In production it won\'t: you cannot use the <code>/</code> path as a health status indicator.',
        simple: 'The front page answers now, but it will be switched off in production.' });
      ok = true; body = ['200', 'generic index.html'];
    }
  } else if (v.override) {
    custom = true; station = 'boot';
    S.push({ at: 'boot', ghosts: g, dim: ['health', 'index'], notes: { boot: 'Your route', health: 'Never reached' }, token: { title: 'your route', meta: 'registered first', pill: 'custom', lines: ['res.status(200)', ".send(`I'm fine, thanks.`)"], em: [1] }, tables: { inst: { rows: ROW('', 'in rotation') } }, file: 'custom', code: [1, 2],
      cap: 'Your <code>bootstrap</code> handler registered <code>/health</code> before CAP mounts its own middlewares, so your route answers and overrides the default implementation.',
      simple: 'Your own answer is used instead of the built-in one.' });
    ok = true; body = ['200', "I'm fine, thanks."];
  } else {
    station = 'health';
    S.push({ at: 'health', ghosts: g, dim: ['boot', 'index'], notes: { boot: 'No override', health: v.db ? 'Answers' : 'Answers anyway' }, token: { title: 'response', meta: 'out of the box', pill: '200 UP', lines: ['status 200', "{ status: 'UP' }"], em: [1] }, tables: { inst: { rows: ROW('', 'in rotation') } }, file: 'server', code: [10],
      cap: v.db ? 'The out-of-the-box endpoint answers with status code 200 and the body <code>{ status: \'UP\' }</code>.' : 'The database is unreachable. capire describes <code>/health</code> as an anonymous ping with the least overhead possible: requests that reach it are answered with 200 and <code>{ status: \'UP\' }</code>. capire names database availability as a more sophisticated check, so the picture shows the ping answering as usual.',
      simple: v.db ? 'The app answers: I\'m up.' : 'The app answers "I\'m up" even though the database is down: this check doesn\'t look at the database.' });
    ok = true; body = ['200', "{ status: 'UP' }"];
  }

  const state = ok ? 'in rotation' : (kind === 'liveness' ? 'restarting' : 'out of rotation');
  const res = ok ? 'passed' : 'failed';
  S.push({ at: 'inst', ghosts: g, dim: ['boot', 'health', 'index'].filter((x) => x !== station), token: { title: 'check', meta: kind, pill: res, lines: [...body, ['result', `${kind} ${res}`]], em: [body.length] }, tables: { inst: { rows: ROW(`${kind} ${res}`, 'in rotation'), hi: ['0'], cells: { 0: ['last probe'] } } }, file: vfile, code: [],
    cap: ok ? `The ${kind} check gets a success response, so the platform leaves the instance alone.` : `No success response: the ${kind} check failed.`,
    simple: ok ? 'The platform is happy.' : 'The platform is not happy.' });
  if (ok) {
    S.push({ at: 'inst:back', ghosts: g, dim: ['boot', 'health', 'index'], token: { title: 'action', meta: plat, pill: 'nothing to do', lines: ['instance 0 stays', 'in rotation'] }, tables: { inst: { rows: ROW(`${kind} passed`, 'in rotation'), hi: ['0'] } }, file: vfile, code: [],
      cap: v.db || custom || v.path === '/' ? 'Requests keep reaching the instance.' : 'Requests keep reaching the instance. More sophisticated health checks, like database availability for example, should use authentication to prevent Denial of Service attacks.',
      simple: 'The app keeps working as before.' });
  } else if (kind === 'liveness') {
    S.push({ at: 'inst:back', ghosts: g, dim: ['boot', 'health', 'index'], token: { title: 'action', meta: plat, pill: 'restart', lines: ['liveness failed:', 'restart instance 0'], em: [1] }, tables: { inst: { rows: ROW('liveness failed', 'restarting'), hi: ['0'], cells: { 0: ['state'] }, old: { 0: { state: 'in rotation' } } } }, file: vfile, code: [],
      cap: 'A failure on the liveness check leads to a restart.', simple: 'The platform turns the app off and on again.' });
  } else {
    S.push({ at: 'inst:back', ghosts: g, dim: ['boot', 'health', 'index'], token: { title: 'action', meta: plat, pill: 'out of rotation', lines: ['readiness failed:', 'no requests for now'], em: [1] }, tables: { inst: { rows: ROW('readiness failed', 'out of rotation'), hi: ['0'], cells: { 0: ['state'] }, old: { 0: { state: 'in rotation' } } } }, file: vfile, code: [],
      cap: 'A failure on the readiness check temporarily takes the app instance out of the request dispatching rotation, until a subsequent readiness probe is successful. It isn\'t restarted.',
      simple: 'The platform stops sending work to the app for a while, without turning it off.' });
  }
  const last = S[S.length - 1];
  S.push({ at: 'plat:back', ghosts: g, dim: ['boot', 'health', 'index'], token: { title: 'next probe', meta: plat, pill: 'later', lines: [ok ? 'asks again later' : (kind === 'liveness' ? 'restarted instance' : 'asks again;'), ok ? '' : (kind === 'liveness' ? 'is probed again' : 'back in rotation once it passes')].filter(Boolean) }, tables: last.tables, file: vfile, code: [],
    cap: ok ? 'The platform keeps probing on its schedule.' : (kind === 'liveness' ? 'The restarted instance is probed again like any other.' : 'The instance comes back into rotation once a subsequent readiness probe is successful.'),
    simple: ok ? 'A while later, the platform knocks again.' : (kind === 'liveness' ? 'After the restart, the platform keeps checking.' : 'When the app answers again, it gets work again.') });
  const outcome = ok ? `200: ${kind} passed${custom ? ' (custom)' : ''}` : (kind === 'liveness' ? 'Liveness failed: restart' : 'Readiness failed: out of rotation');
  return { steps: S, outcome, values: valuesFor(v.path), tone: ok ? 'ok' : 'fail' };
}

const DEFAULTS = { platform: 'kyma', probe: 'liveness', path: '/health', production: true, override: false, responding: true, db: true };
const SCEN = {
  up: { ...DEFAULTS },
  db: { ...DEFAULTS, db: false },
  root: { ...DEFAULTS, path: '/' },
  stuck: { ...DEFAULTS, responding: false },
  ready: { ...DEFAULTS, probe: 'readiness', responding: false },
};
const PRESETS = [
  { label: 'Liveness at /health', values: {}, expect: '200: liveness passed', note: '200 and { status: \'UP\' }.' },
  { label: 'Database unreachable', values: { db: false }, expect: '200: liveness passed', note: 'The anonymous ping doesn\'t check the database.' },
  { label: 'Probe / in production', values: { path: '/' }, expect: 'Liveness failed: restart', note: '404 Cannot GET /: / is no health indicator.' },
  { label: 'Process not responding', values: { responding: false }, expect: 'Liveness failed: restart', note: 'A failed liveness check leads to a restart.' },
  { label: 'Readiness fails on Kyma', values: { probe: 'readiness', responding: false }, expect: 'Readiness failed: out of rotation', note: 'Taken out of rotation, not restarted.' },
  { label: 'Your own /health', values: { override: true }, expect: '200: liveness passed (custom)', note: 'Registered during bootstrapping.' },
  { label: 'Cloud Foundry liveness', values: { platform: 'cf' }, expect: '200: liveness passed', note: 'Same /health endpoint on CF.' },
];

export function mountHealthChecks(stage) {
  const choices = stage.querySelector('#hc-choices');
  const flow = new Flow(stage.querySelector('#hc-flow'), { actors: ACTORS, label: 'A platform probe through the CAP server to the app instance list' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#hc-code'), [
    { id: 'server', label: 'built-in server.js', lang: 'js', code: SERVER },
    { id: 'values', label: 'chart/values.yaml', lang: 'text', code: valuesFor('/health') },
    { id: 'custom', label: 'server.js (yours)', lang: 'js', code: CUSTOM },
  ], { label: 'Server, probe settings and your override' });
  let run = S.up;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Health check' });
  const load = (r) => { run = r; code.setCode('values', r.values); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Pick the platform, the probe and what is wrong with the app',
    intro: 'Choose where the app runs, which check the platform sends and to which path. Then break things: switch production on, stop the process from responding, or make the database unreachable.',
    fields: [
      { id: 'platform', label: 'Platform', type: 'select', options: [['kyma', 'Kyma / Kubernetes'], ['cf', 'Cloud Foundry']] },
      { id: 'probe', label: 'Check', type: 'select', options: [['liveness', 'liveness: are you alive?'], ['readiness', 'readiness: ready for more requests?']] },
      { id: 'path', label: 'Probe path', type: 'select', options: [['/health', '/health'], ['/', '/']] },
      { id: 'production', label: '<code>NODE_ENV=production</code>', type: 'toggle' },
      { id: 'override', label: 'Own <code>/health</code> in <code>bootstrap</code>', type: 'toggle' },
      { id: 'responding', label: 'App process responds', type: 'toggle' },
      { id: 'db', label: 'Database reachable', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="up"]').click(); },
    challenges: [
      { id: 'hc-root', title: 'Stop the restarts',
        task: 'The app is fine, but the platform keeps restarting it: its liveness check asks <code>/</code> in production. Make the check pass without leaving production.',
        start: { path: '/' }, outcome: '200: liveness passed',
        check: (v) => (v.production ? true : 'Keep NODE_ENV=production: the index page must stay off in production.'),
        hint: 'Which path does CAP Node.js provide for liveness and readiness checks?', solution: { path: '/health' },
        done: 'For CAP Node.js, the runtime provides an out-of-the-box endpoint for liveness and readiness checks at <code>/health</code>. The <code>/</code> path is no health status indicator.' },
      { id: 'hc-custom', title: 'Answer in your own words',
        task: 'Replace the default answer of <code>/health</code> with your own text.',
        start: {}, outcome: '200: liveness passed (custom)',
        hint: 'Register a route before CAP adds its middlewares.', solution: { override: true },
        done: 'You can override the default implementation and register a custom express middleware during bootstrapping, with <code>cds.on(\'bootstrap\', app => app.get(\'/health\', ...))</code>.' },
      { id: 'hc-rest', title: 'Rest it without a restart',
        task: 'The instance stops responding for a while. Make the platform stop sending it requests instead of restarting it.',
        start: { responding: false }, outcome: 'Readiness failed: out of rotation',
        check: (v) => (v.responding ? 'Keep the process unresponsive.' : true),
        hint: 'Which of the two checks doesn\'t restart? And where is it supported?', solution: { probe: 'readiness', responding: false, platform: 'kyma' },
        done: 'A failed readiness check temporarily takes the app instance out of the request dispatching rotation until a subsequent readiness probe is successful. On Cloud Foundry, the CLI and MBT don\'t support readiness checks yet.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does a failed <em>liveness</em> check lead to?', options: ['A restart', 'Taking the instance out of rotation', 'Nothing'], answer: 0,
      why: 'capire: a failure on the former (liveness) leads to a restart, whereas a failure on the latter (readiness) temporarily takes the app instance out of the request dispatching rotation.' },
    { q: 'What does the out-of-the-box <code>/health</code> endpoint of CAP Node.js answer?', options: ['200 and <code>{ status: \'UP\' }</code>', '204 with no body', 'A list of services'], answer: 0,
      why: 'Requests that reach this public endpoint are answered with the status code 200 and the body <code>{ status: \'UP\' }</code>.' },
    { q: 'Can you use <code>/</code> as a health check path in production?', options: ['Yes', 'No'], answer: 1,
      why: 'For security reasons the index page is not served in production, so <code>/</code> gives <code>404 Cannot GET /</code>. You cannot use the <code>/</code> path as a health status indicator.' },
    { q: 'You want a health check that tests the database. What does capire advise?', options: ['Make it public like /health', 'Use authentication'], answer: 1,
      why: 'More sophisticated health checks, like database availability for example, should use authentication to prevent Denial of Service attacks.' },
  ], { href: HC });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#hc-flow'));
  }
  return { flow, player };
}
