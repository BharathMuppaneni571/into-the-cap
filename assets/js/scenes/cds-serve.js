// Scene: bootstrapping with cds.serve as an actor flow. Your server.js calls cds.serve;
// it takes the service definitions .from the model, resolves an implementation .with each,
// works out the mount point .at a path, and adds each provider as a router .in the express
// app (shown as a table of routes). On the way back the providers are cached in cds.services
// and returned. Calls, defaults and "served at" results are capire's (node.js/cds-serve).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const FILES = `srv/cat-service.cds    #> CDS model with service definition
srv/cat-service.js     #> service implementation used by default
srv/admin-service.cds  #> no .js file next to it`;

const APP_ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="3"/><path d="M4 11h24"/><path d="M9 16h14M9 21h9"/></svg>';

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'server.js', outCaption: 'Calls cds.serve', inCaption: 'Gets the providers', grow: 1.1, min: 210 },
  { id: 'serve', kind: 'service', title: 'cds.serve', sub: '@sap/cds', grow: 2.7, stations: [
    { id: 'from', title: '.from', code: "model, './srv'" },
    { id: 'with', title: '.with', code: 'implementation' },
    { id: 'at', title: '.at', code: 'mount path' },
    { id: 'cache', title: 'cds.services', code: 'cache', lane: 'out' },
  ] },
  { id: 'app', kind: 'db', title: 'express app', sub: 'cds.app', grow: 1.6, min: 300, inCaption: 'Routers in', outCaption: 'Done',
    table: { name: 'routers', key: 'path', columns: ['path', 'service'], rows: [] } },
];

const CAT = (path) => ({ path, protocol: path.startsWith('/rest') ? 'REST' : path === '/graphql' ? 'GraphQL' : 'OData V4', service: 'CatalogService' });
const ADMIN = { path: '/odata/v4/admin', protocol: 'OData V4', service: 'AdminService' };

// ann: the annotation on CatalogService, as in capire; paths: where it ends up
const CASES = {
  plain: { ann: [], paths: ['/odata/v4/catalog'],
    at: 'No <code>@path</code>: the mount point is the service\'s lowercase name, excluding trailing <code>Service</code>. Without <code>@protocol</code>, the default protocol is OData V4, at <code>/odata/v4</code>.' },
  rel: { ann: ["@path: 'browse'"], paths: ['/odata/v4/browse'],
    at: '<code>@path: \'browse\'</code> is used as the mount point, under the protocol\'s path: <code>/odata/v4/browse</code>. <code>AdminService</code> keeps its default.' },
  abs: { ann: ["@path: '/browse'"], paths: ['/browse'],
    at: '<code>@path: \'/browse\'</code> is absolute: CatalogService is served at <code>/browse</code>. An absolute path disallows serving the service at multiple protocols.' },
  multi: { ann: ["@protocol: ['odata', 'rest', 'graphql']"], paths: ['/odata/v4/catalog', '/rest/catalog', '/graphql'],
    at: 'Three protocols, three mount points for one service: <code>/odata/v4/catalog</code>, <code>/rest/catalog</code> and <code>/graphql</code>. GraphQL needs the package <code>@cap-js/graphql</code>.' },
  single: { ann: [], paths: ['/cat'], single: true },
  error: { ann: [], error: true },
};

const cdsFor = (c) => ['// srv/cat-service.cds', ...c.ann, 'service CatalogService {...}', '', '// srv/admin-service.cds', 'service AdminService {...}'].join('\n');
const serverFor = (c) => (c.single ? "cds.serve('CatalogService').at('/cat')"
  : c.error ? "cds.serve('all').at('/cat') //> error"
    : "const app = require('express')()\ncds.serve('all').in(app)\napp.listen()");

function steps(k) {
  const c = CASES[k];
  const call = c.single ? "cds.serve('CatalogService').at('/cat')" : c.error ? "cds.serve('all').at('/cat')" : "cds.serve('all').in(app)";
  const callLine = c.single ? "cds.serve('CatalogService')" : c.error ? "cds.serve('all').at" : "cds.serve('all').in(app)";
  const T = (rows, x = {}) => ({ app: { rows, empty: 'No routers yet', ...x } });
  const tok = { title: 'cds.serve', meta: c.single ? 'one service' : "'all'", pill: c.single ? "serve('CatalogService')" : "serve('all')", lines: c.single ? ["cds.serve(", "  'CatalogService')", "  .at('/cat')"] : c.error ? ["cds.serve('all')", "  .at('/cat')"] : ["cds.serve('all')", '  .in(app)'] };
  const g = { code: { ...tok, title: 'Called' } };
  const svcs = c.single ? ['CatalogService'] : ['CatalogService', 'AdminService'];
  const S = [];
  S.push({ at: 'code', token: tok, tables: T([]), file: 'server', code: [callLine],
    cap: c.single ? 'Your code serves a single service and gives it a mount point with <code>.at</code>.'
      : c.error ? 'Your code tries to serve all services at one mount point.'
        : 'Most commonly, you\'d use <code>cds.serve</code> in a custom file to add all the services to your express.js app.' });
  S.push({ at: 'from', token: { title: 'definitions', meta: "'./srv'", pill: './srv', lines: c.single ? ['service CatalogService'] : ['service CatalogService', 'service AdminService'] }, ghosts: g, notes: { from: "'./srv' by default" }, tables: T([]), file: 'cds', code: ['service CatalogService', ...(c.single ? [] : ['service AdminService'])],
    cap: `It reads the service definitions from the model. Without <code>.from</code>, <code>'./srv'</code> is used as default.${c.single ? ' Only <code>CatalogService</code> is wanted.' : c.error ? '' : ' Two services are found.'}` });
  if (c.error) {
    S.push({ at: 'at', token: { title: '.at', meta: "'all'", pill: '.at', lines: ['one path for', 'all services?'] }, ghosts: g, active: ['at'], notes: { at: 'Single services only' }, dim: ['with'], tables: T([]), file: 'server', code: ["cds.serve('all').at"],
      cap: '<code>.at (path)</code> is only possible when constructing single services.' });
    S.push({ at: 'code:back', route: 'direct', token: { title: 'error', meta: '//> error', pill: 'error', lines: ["cds.serve('all')", "  .at('/cat')"] }, ghosts: g, dim: ['with', 'cache'], notes: { at: 'Refused' }, tables: T([]), file: 'server', code: ["cds.serve('all').at"],
      cap: 'So <code>cds.serve(\'all\').at(\'/cat\')</code> ends in an error, and nothing is mounted.' });
    return S;
  }
  S.push({ at: 'with', token: { title: 'implementations', meta: '.with', pill: 'impl', lines: c.single ? [['CatalogService', ''], '  srv/cat-service.js'] : [['CatalogService', ''], '  srv/cat-service.js', ['AdminService', ''], '  cds.ApplicationService'], em: c.single ? [1] : [1, 3] }, ghosts: g, notes: { with: 'Sibling .js, or generic' }, tables: T([]), file: 'files', code: c.single ? [2] : [2, 3],
    cap: 'Without <code>.with</code>, an implementation is resolved from <code>@impl</code>, if present, or from a .js file with the same basename as the CDS model.' + (c.single ? '' : ' <code>AdminService</code> has none, so it is served by an instance of <code>cds.ApplicationService</code>, which adds generic handlers.') });
  const rows = [...c.paths.map(CAT), ...(c.single ? [] : [ADMIN])];
  S.push({ at: 'at', token: { title: 'mount points', meta: '.at', pill: c.paths[0], lines: rows.map((r) => r.path) }, ghosts: g, notes: { at: c.single ? "'/cat' from .at" : 'From name, @path, @protocol' }, tables: T([]), file: c.single ? 'server' : 'cds', code: c.single ? [".at('/cat')"] : (c.ann.length ? [c.ann[0]] : ['service CatalogService']),
    cap: c.single ? '<code>.at(\'/cat\')</code> gives the mount point directly.' : c.at });
  S.push({ at: 'app', token: { title: 'routers', meta: `${rows.length} added`, pill: `${rows.length} routers`, lines: [`${rows.length} router${rows.length > 1 ? 's' : ''}`, `added to ${c.single ? 'cds.app' : 'app'}`] }, ghosts: g, active: ['at'], tables: T(rows, { fresh: rows.map((r) => r.path) }), file: 'server', code: c.single ? [callLine] : ['cds.serve(\'all\').in(app)'],
    cap: c.single ? 'Without <code>.in</code>, the router goes into <code>cds.app</code>.' : '<code>.in(app)</code> adds all service providers as routers to the given express app.' });
  S.push({ at: 'cache', token: { title: 'cds.services', meta: `${svcs.length} cached`, pill: 'cds.services', lines: svcs.map((s) => `${s}: provider`) }, ghosts: g, notes: { cache: 'Cached for cds.connect' }, tables: T(rows), file: 'server', code: c.single ? [callLine] : ['cds.serve(\'all\').in(app)'],
    cap: 'The constructed service providers are cached in <code>cds.services</code>, which makes them accessible to <code>cds.connect</code> and allows extending them through subsequent invocations of <code>cds.serve</code>.' });
  S.push({ at: 'code:back', token: { title: 'returned', meta: 'providers', pill: 'providers', lines: c.single ? ['CatalogService', '  provider'] : ['{ CatalogService,', '  AdminService }'] }, ghosts: g, tables: T(rows), file: 'server', code: c.single ? [callLine] : ['app.listen()'],
    cap: c.single ? 'The call returns the constructed provider. Requests to <code>/cat</code> now reach <code>CatalogService</code>.'
      : 'The call returns the constructed providers, so you could pick them up by name. <code>app.listen()</code> starts serving the routes in the table.' });
  return S;
}

export function mountServe(stage) {
  const choices = stage.querySelector('#sv-choices');
  const host = stage.querySelector('#sv-flow');
  const flow = new Flow(host, { actors: ACTORS, label: 'cds.serve constructing and mounting service providers' });
  host.querySelector('[data-actor="app"] .fl-icon').innerHTML = APP_ICON;
  let k = 'plain';
  const code = codePanel(stage.querySelector('#sv-code'), [
    { id: 'server', label: 'server.js', lang: 'js', code: serverFor(CASES[k]) },
    { id: 'cds', label: 'srv/*.cds', lang: 'cds', code: cdsFor(CASES[k]) },
    { id: 'files', label: 'srv/', lang: 'text', code: FILES },
  ], { label: 'Server, models and files' });
  const S = Object.fromEntries(Object.keys(CASES).map((x) => [x, steps(x)]));
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Serving services' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    code.setCode('server', serverFor(CASES[k]));
    code.setCode('cds', cdsFor(CASES[k]));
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
