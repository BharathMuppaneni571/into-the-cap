// Scene: cds.connect.to('ReviewsService') as an actor flow. Your code asks for a service by
// name; cds.connect looks up its entry in cds.requires, fills in credentials (from
// .cdsrc-private.json, process.env or .env), follows the kind to an implementation and
// constructs the instance, cached in cds.services. Your code then reads Reviews through that
// client proxy from the remote service. Code and configuration are capire's (node.js/cds-connect).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const CODE = `const ReviewsService = await cds.connect.to('ReviewsService')
let reviews = await ReviewsService.read ('Reviews')`;

const REQUIRES = `{"cds":{
  "requires": {
    "db": { "kind": "sqlite", "credentials": { "url":"db.sqlite" }},
    "ReviewsService": {
      "kind": "odata", "model": "@capire/reviews"
    },
    "OrdersService": {
      "kind": "odata", "model": "@capire/orders"
    },
  }
}}`;

const KINDS = `"cds": { "requires": {
  "sqlite": { "impl": "[...]/sqlite/service" },
  "odata": { "impl": "[...]/odata/service" },
}}`;

const SOURCES = {
  private: { label: '.cdsrc-private.json', lang: 'js', line: '"url": "http://localhost:4005/reviews"', code: `{
  "requires": {
    "ReviewsService": {
      "credentials": {
        "url": "http://localhost:4005/reviews"
      }
    },
    "db": {
      "credentials": {
        "url": "db.sqlite"
      }
    }
  }
}`, cap: 'through a <code>.cdsrc-private.json</code> file for hybrid testing. Make sure it is not checked into your project.' },
  env: { label: 'shell', meta: 'process.env', lang: 'text', line: 'export cds_requires_ReviewsService_credentials_url', code: `export cds_requires_ReviewsService_credentials_url=http://localhost:4005/reviews
export cds_requires_db_credentials_database=sqlite.db
cds watch fiori`, cap: 'through process environment variables, for example in ad-hoc tests from the command line.' },
  dotenv: { label: '.env', lang: 'text', line: 'cds.requires.ReviewsService.credentials', code: `cds.requires.ReviewsService.credentials = { "url": "http://localhost:4005/reviews" }
cds.requires.db.credentials.database = sqlite.db`, cap: 'in a <code>.env</code> file for repeated local tests. Never check in or deploy such files.' },
};

const REVIEWS = [
  { ID: 1, subject: '201', rating: 5 },
  { ID: 2, subject: '251', rating: 4 },
  { ID: 3, subject: '271', rating: 3 },
];

const SVC_ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="4"/><path d="M4 12h24"/><path d="M10 18h4M10 22h8" stroke-linecap="round"/></svg>';

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'srv/cat-service.js', outCaption: 'Asks for a service', inCaption: 'Gets the result', grow: 1.15, min: 210 },
  { id: 'connect', kind: 'service', title: 'cds.connect.to', sub: '@sap/cds', grow: 2.7, stations: [
    { id: 'lookup', title: 'cds.requires', code: 'look up by name' },
    { id: 'creds', title: 'credentials', code: 'filled in' },
    { id: 'make', title: 'kind', code: 'impl, instance' },
    { id: 'proxy', title: 'ReviewsService', code: 'client proxy', lane: 'out' },
  ] },
  { id: 'remote', kind: 'db', title: 'ReviewsService', sub: 'remote, localhost:4005', grow: 1.35, min: 250, inCaption: 'Request in', outCaption: 'Data out',
    table: { name: 'Reviews', key: 'ID', columns: ['ID', 'subject', 'rating'], rows: REVIEWS } },
];

function steps(k) {
  const again = k === 'again';
  const src = SOURCES[again ? 'private' : k];
  const T = (x = {}) => ({ remote: { rows: REVIEWS, ...x } });
  const call = { title: 'cds.connect.to', meta: again ? 'again' : 'by name', pill: "to('ReviewsService')", lines: ["cds.connect.to (", "  'ReviewsService')"] };
  const g = { code: { ...call, title: again ? 'Asked again' : 'Asked' } };
  const S = [];
  S.push({ at: 'code', token: call, tables: T(), file: 'code', code: ["cds.connect.to('ReviewsService')"],
    cap: again ? 'Somewhere else in your app, code asks for <code>\'ReviewsService\'</code> once more.'
      : 'Your code asks for a service by name. The method returns a promise resolving to a Service instance which acts as a client proxy to the service\'s API.' });
  if (again) {
    S.push({ at: 'lookup', token: { title: 'cds.services', meta: 'cached', pill: 'cached', lines: ['ReviewsService', '  already connected'] }, ghosts: g, notes: { lookup: 'Found in cds.services' }, tables: T(), file: 'code', code: ["cds.connect.to('ReviewsService')"],
      cap: 'The service instance is cached in <code>cds.services</code> under the service name. Subsequent calls with the same service name will all return the same instance.' });
    S.push({ at: 'make', token: { title: 'same instance', meta: 'from cache', pill: 'same instance', lines: ['nothing to construct'] }, ghosts: g, dim: ['creds'], notes: { creds: 'Not needed again', make: 'Same instance' }, tables: T(), file: 'code', code: ["cds.connect.to('ReviewsService')"],
      cap: 'No new lookup of credentials, no new instance: you get the one from the first call. With ad-hoc options, by contrast, the instance is not cached.' });
  } else {
    S.push({ at: 'lookup', token: { title: "requires.ReviewsService", meta: 'config', pill: 'cds.requires', lines: [['kind', "'odata'"], ['model', "'@capire/reviews'"]] }, ghosts: g, notes: { lookup: 'Entry found' }, tables: T(), file: 'requires', code: ['"ReviewsService": {', '"kind": "odata", "model": "@capire/reviews"'],
      cap: 'The name is used to look up connect options from configured services, in the <code>cds.requires</code> section of your configuration. Such an entry also tells the service loader not to serve that service as part of your application.' });
    S.push({ at: 'creds', token: { title: 'credentials', meta: src.meta ?? src.label, pill: 'credentials', lines: ['url:', '  http://localhost', '  :4005/reviews'] }, ghosts: g, notes: { creds: `From ${src.meta ?? src.label}` }, tables: T(), file: 'creds', code: [src.line],
      cap: `Credentials are filled in: ${src.cap} Never add secrets or passwords to <code>package.json</code> or <code>.cdsrc.json</code>.` });
    S.push({ at: 'make', token: { title: 'instance', meta: "kind 'odata'", pill: 'new instance', lines: [['kind', "'odata'"], ['impl', "'[...]/odata/service'"], 'cached in cds.services'], em: [1] }, ghosts: g, notes: { make: 'Constructs, caches' }, tables: T(), file: 'kinds', code: ['"odata": { "impl"'],
      cap: 'Service configurations inherit from each other along kind chains: <code>odata</code> leads to an <code>impl</code>, the module that implements the client. The instance is constructed and cached in <code>cds.services</code>.' });
  }
  const read = { title: 'read', meta: 'via the proxy', pill: "read('Reviews')", lines: ["ReviewsService.read (", "  'Reviews')"] };
  S.push({ at: 'make', token: read, ghosts: g, notes: { make: again ? 'Same instance' : 'Instance ready' }, tables: T(), file: 'code', code: ["ReviewsService.read ('Reviews')"],
    cap: 'The promise resolves to the instance, and your code reads <code>Reviews</code> through it, as if the service were local.' });
  S.push({ at: 'remote', token: { title: 'request', meta: 'to the URL', pill: 'GET Reviews', lines: ['http://localhost', '  :4005/reviews', '  /Reviews'] }, ghosts: g, active: ['make'], tables: T({ hi: [1, 2, 3] }), file: 'creds', code: [src.line],
    cap: 'The client sends the request to the remote service at the URL from the credentials. All three reviews match.' });
  S.push({ at: 'remote:back', token: { title: 'data', meta: '3 rows', pill: '3 rows', lines: REVIEWS.map((r) => `${r.ID}  ${r.subject}  ${r.rating}`) }, ghosts: g, tables: T(), file: 'code', code: ["ReviewsService.read ('Reviews')"],
    cap: 'The remote service answers with the data.' });
  S.push({ at: 'proxy', token: { title: 'reviews', meta: 'array', pill: 'reviews', lines: REVIEWS.map((r) => `{ ID: ${r.ID}, rating: ${r.rating} }`) }, ghosts: g, notes: { proxy: 'Returns plain objects' }, tables: T(), file: 'code', code: ['let reviews'],
    cap: 'The client proxy hands the result back as plain JavaScript objects.' });
  S.push({ at: 'code:back', token: { title: 'reviews', meta: '3 rows', pill: '3 rows', lines: ['[', ...REVIEWS.map((r) => `  { ID: ${r.ID}, … },`), ']'] }, ghosts: g, tables: T(), file: 'code', code: ['let reviews'],
    cap: '<code>await ReviewsService.read(\'Reviews\')</code> resolves: <code>reviews</code> holds the three rows.' });
  return S;
}

export function mountConnect(stage) {
  const choices = stage.querySelector('#cc-choices');
  const host = stage.querySelector('#cc-flow');
  const flow = new Flow(host, { actors: ACTORS, label: 'cds.connect.to resolving a required service, then a read through it' });
  host.querySelector('[data-actor="remote"] .fl-icon').innerHTML = SVC_ICON;
  let k = 'private';
  const code = codePanel(stage.querySelector('#cc-code'), [
    { id: 'code', label: 'your code', lang: 'js', code: CODE },
    { id: 'requires', label: 'package.json', lang: 'js', code: REQUIRES },
    { id: 'creds', label: SOURCES[k].label, lang: SOURCES[k].lang, code: SOURCES[k].code },
    { id: 'kinds', label: 'kinds', lang: 'js', code: KINDS },
  ], { label: 'Code, configuration and credentials' });
  const S = Object.fromEntries(['private', 'env', 'dotenv', 'again'].map((x) => [x, steps(x)]));
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Connecting to a service' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    const src = SOURCES[k === 'again' ? 'private' : k];
    code.setCode('creds', src.code);
    const tab = stage.querySelector('#cc-code-tab-creds');
    if (tab) tab.textContent = src.label;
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
}
