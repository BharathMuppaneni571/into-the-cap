// Scene: a browser request for Books travels through the CAP server: the express
// middlewares, the protocol adapter its path belongs to, the CatalogService provider,
// the Books table, and back. Which adapter and which path depend on how the service
// is annotated. Annotations, paths and "serves ... at" comments are capire's
// (node.js/cds-serve: cds.protocols, @protocol, @path, cds.middlewares).
// The lab lets the reader pick @protocol, type @path and the request path; the endpoints
// are computed with capire's rules, and anything capire doesn't describe is refused.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MW = `cds.middlewares.before = [
  context(), // provides cds.context
  trace(), // provides detailed trace logs when DEBUG=trace
  auth(), // provides cds.context.user & .tenant
  ctx_model(), // fills in cds.context.model, in case of extensibility
]`;

const HREF = {
  protocols: 'https://cap.cloud.sap/docs/node.js/cds-serve#cds-protocols',
  protocol: 'https://cap.cloud.sap/docs/node.js/cds-serve#protocol',
  path: 'https://cap.cloud.sap/docs/node.js/cds-serve#path',
  mw: 'https://cap.cloud.sap/docs/node.js/cds-serve#cds-middlewares',
  serve: 'https://cap.cloud.sap/docs/node.js/cds-serve#cds-serve',
  at: 'https://cap.cloud.sap/docs/node.js/cds-serve#at',
};

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 210,
    info: { what: 'A browser asking for the books with <code>GET</code>. The first part of its URL path decides which protocol adapter answers.',
      like: 'A visitor at a building with several entrances. The door you walk through decides which reception desk you meet.' } },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'cds.serve, express app', grow: 3,
    info: { what: 'The express app that <code>cds.serve()</code> sets up. Every service is served at one or more protocols, each with its own adapter and path.',
      like: 'One building, one team inside, and a reception desk per language spoken at the door.',
      capire: 'The framework provides adapters for OData V4 and REST out of the box.', href: HREF.protocols },
    stations: [
      { id: 'mw', title: 'middlewares', code: 'context, auth, ...', does: 'Sets up cds.context, user and tenant',
        info: { what: 'Express middlewares that run before any protocol adapter: <code>context()</code> sets up <code>cds.context</code>, <code>auth()</code> adds the user and tenant.',
          like: 'Security at the front door: checks who you are before you reach any desk.',
          capire: 'This middleware initializes cds.context and starts the continuation.', code: MW, href: HREF.mw } },
      { id: 'adapter', title: 'protocol adapter', code: 'by path', does: 'Takes requests at its protocol\'s path',
        info: { what: 'The adapter for the protocol whose path the request starts with: OData V4 at <code>/odata/v4</code>, REST at <code>/rest</code>. It turns the request into a <code>READ</code> for the service.',
          like: 'A reception desk that speaks one language and translates your request for the team inside.',
          capire: 'the default protocol is OData V4.',
          code: "@protocol: ['odata', 'rest', 'graphql']\nservice CatalogService {}\n//> serves CatalogService at: /odata/v4/catalog, /rest/catalog and /graphql", href: HREF.protocol } },
      { id: 'svc', title: 'CatalogService', code: 'generic handler', does: 'Reads the books, whatever the protocol',
        info: { what: 'The same service provider, whichever adapter brought the request. Its generic handler reads the books.',
          like: 'The one team inside the building: it gets the same request, whatever desk passed it on.',
          capire: 'Use <code>cds.serve()</code> to construct service providers from the service definitions in corresponding CDS models.', href: HREF.serve } },
      { id: 'reply', title: 'protocol adapter', code: 'response', lane: 'out', does: 'Writes the response in its format',
        info: { what: 'On the way back the same adapter writes the response in its own protocol\'s format: OData wraps the rows in <code>value</code>, REST sends a plain array.',
          like: 'The desk translating the team\'s answer back into the language you spoke.' } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The primary database. It knows nothing about protocols: it just runs the query.',
      like: 'The archive in the basement, the same for every entrance.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'The table behind <code>CatalogService.Books</code>. Every endpoint reads the same rows.',
        like: 'One shelf of books, whichever door you came in by.' } } },
];

const DEFAULT_PATH = { odata: '/odata/v4', rest: '/rest', graphql: '/graphql' };
const KIND = { odata: 'OData V4', rest: 'REST', graphql: 'GraphQL' };
const PROTO = {
  '': { anno: null, list: [{ kind: 'odata' }] },
  odata: { anno: "@protocol: 'odata'", list: [{ kind: 'odata' }] },
  rest: { anno: "@protocol: 'rest'", list: [{ kind: 'rest' }] },
  multi: { anno: "@protocol: ['odata', 'rest', 'graphql']", list: [{ kind: 'odata' }, { kind: 'rest' }, { kind: 'graphql' }] },
  odatapath: { anno: "@protocol: [{ kind: 'odata', path: 'some/path' }]", list: [{ kind: 'odata', path: 'some/path' }] },
  none: { anno: "@protocol: 'none'", list: [] },
};

// cfg: { protocol, path } -> { cds lines, endpoints: [{ kind, at }] }
function endpoints(cfg) {
  const P = PROTO[cfg.protocol];
  const path = String(cfg.path ?? '').trim();
  if (path && !/^\/?[a-z0-9][a-z0-9/_-]*$/i.test(path)) throw new LabError('Type @path like browse or /browse: letters, digits, - and _, with an optional leading slash.');
  if (path.endsWith('/')) throw new LabError('Leave the trailing slash off @path.');
  if (P.list.length > 1 && path.startsWith('/')) throw new LabError('capire: an absolute path disallows serving the service at multiple protocols. What happens then isn\'t modelled here: drop the slash or pick one protocol.');
  if (P.list.some((p) => p.kind === 'graphql') && path) throw new LabError('capire doesn\'t show how @path combines with the GraphQL endpoint, so @path with three protocols isn\'t modelled. Clear @path.');
  const eps = P.list.map((p) => {
    if (p.kind === 'graphql') return { kind: 'graphql', at: '/graphql' };
    const mount = p.path ?? path;                    // @protocol.path has precedence over @path
    const at = mount ? (mount.startsWith('/') ? mount : `${DEFAULT_PATH[p.kind]}/${mount}`) : `${DEFAULT_PATH[p.kind]}/catalog`;
    return { kind: p.kind, at, from: p.path ? 'protocol' : path ? (path.startsWith('/') ? 'abs' : 'rel') : 'name' };
  });
  const cds = [...(P.anno ? [P.anno] : []), ...(path ? [`@path: '${path}'`] : []), 'service CatalogService {}', ...(eps.length ? [`//> serves CatalogService at: ${eps.map((e) => e.at).join(', ')}`] : [])];
  return { cds, eps, path };
}

function simulate(cfg, url) {
  const { cds, eps, path } = endpoints(cfg);
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const http = { title: 'HTTP request', meta: 'GET', pill: `GET ${url}`, lines: url.replace(/^\//, '').split('/').map((p) => `/${p}`) };
  const g = { user: { ...http, title: 'Sent' } };
  const annLine = cds[0];
  const atLine = cds.find((l) => l.startsWith('//>')) || annLine;
  const first = { at: 'user', token: http, tables: T(), file: 'cds', code: [annLine], cap: `The browser sends <code>GET ${url}</code>.`, simple: 'The browser asks for the list of books at this address.' };
  if (!eps.length) {
    return { cds, steps: [
      { ...first, cap: `The service is annotated with <code>@protocol: 'none'</code>. The browser still asks for <code>${url}</code>.` },
      { at: 'user:back', route: 'direct', token: { title: 'No endpoint', meta: 'not served', pill: 'not served', lines: ['CatalogService is', 'internal: no protocol', 'serves it'] }, ghosts: g,
        dim: ['mw', 'adapter', 'svc', 'reply'], notes: { adapter: 'No adapter for it', svc: 'Internal' }, tables: T(), file: 'cds', code: [annLine],
        cap: '<code>@protocol: \'none\'</code> will treat the service as internal: no protocol adapter serves it, so this path leads nowhere and the table is never asked.',
        simple: 'This service is only for code inside the app. No door leads to it from outside.' },
    ], outcome: 'Not served: internal service', summary: 'An internal service has no endpoint.' };
  }
  if (url.startsWith('/graphql')) throw new LabError('GraphQL requests are queries sent to /graphql, served by the @cap-js/graphql package, not GET …/Books. This lab models OData V4 and REST requests.');
  const ep = eps.find((e) => e.kind !== 'graphql' && url === `${e.at}/Books`);
  const mw = { at: 'mw', token: { ...http, title: 'request', meta: 'cds.context', lines: [...http.lines, ['user', 'alice'], ['tenant', '…']], em: [http.lines.length] }, ghosts: g, notes: { mw: 'Run first' }, tables: T(), file: 'mw', code: ['context()', 'auth()'],
    cap: 'The framework registers a configurable set of express middlewares that run before the protocol adapter starts processing the request: <code>context()</code> provides <code>cds.context</code>, <code>auth()</code> adds the user and tenant.',
    simple: 'First the front door checks who is asking.' };
  if (!ep) {
    const list = eps.map((e) => `<code>${e.at}</code>`).join(', ');
    return { cds, steps: [first, mw,
      { at: 'adapter', token: { title: 'no match', meta: url, pill: 'no match', lines: ['served at:', ...eps.map((e) => `  ${e.at}`)] }, ghosts: g, notes: { adapter: 'No endpoint matches' }, tables: T(), file: 'cds', code: [atLine],
        cap: `<code>CatalogService</code> is served at ${list}. <code>${url}</code> isn't <code>/Books</code> under any of them, so no adapter takes it.`,
        simple: `The address doesn't match any door of this service: it lives at ${eps.map((e) => e.at).join(' and ')}.` },
      { at: 'user:back', route: 'direct', token: { title: 'Not served', meta: url, pill: 'not served', lines: ['no endpoint', 'at this path'] }, ghosts: g, dim: ['svc', 'reply'], notes: { adapter: 'No endpoint matches', svc: 'Never reached' }, tables: T(), file: 'cds', code: [atLine],
        cap: 'The service and the table are never asked. capire doesn\'t describe what the server answers for such a path, so the response isn\'t shown.',
        simple: 'The request goes nowhere. Change the address to one the service is served at.' },
    ], outcome: 'Not served at this path', summary: `Served at ${eps.map((e) => e.at).join(', ')}.` };
  }
  const kind = KIND[ep.kind];
  const base = ep.at.startsWith(DEFAULT_PATH[ep.kind]) ? DEFAULT_PATH[ep.kind] : '';
  const mount = ep.at.slice(base.length);
  const why = {
    name: `Without <code>@path</code>, the mount point is the service's lowercase name, excluding trailing <em>Service</em>: <code>/catalog</code>.${cfg.protocol ? '' : ' Without <code>@protocol</code>, the default protocol is OData V4, served at <code>/odata/v4</code>.'}`,
    rel: `<code>@path: '${path}'</code> is relative: it replaces <code>catalog</code> under the protocol's path, <code>${DEFAULT_PATH[ep.kind]}</code>.`,
    abs: `<code>@path: '${path}'</code> is absolute: the service is served at <code>${path}</code>, still with ${kind}. An absolute path disallows serving the service at multiple protocols.`,
    protocol: `<code>@protocol.path</code> has precedence over <code>@path</code>: the service is served at <code>${ep.at}</code>.`,
  }[ep.from] + (eps.length > 1 ? ` With ${eps.length} protocols, the same service has ${eps.length} endpoints; this request starts with <code>${base}</code>, so the ${kind} adapter takes it.` : '');
  const sel = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ID, title, stock', 'FROM Books'] };
  const g2 = { ...g, db: { ...sel, title: 'Ran' } };
  const rows = BOOKS.map((b) => `{"ID":${b.ID}, …}`);
  const body = ep.kind === 'rest' ? ['[', ...rows.map((r) => `  ${r},`), ']'] : ['{ "value": [', ...rows.map((r) => `  ${r},`), '] }'];
  return { cds, kind, steps: [first, mw,
    { at: 'adapter', token: { title: kind, meta: base || '(absolute path)', pill: kind, lines: [base ? `${base.padEnd(10)} protocol` : '(no prefix) absolute', `${mount.padEnd(10)} service`, `${'/Books'.padEnd(10)} entity`], em: [0, 1] }, ghosts: g,
      notes: { adapter: `${kind} adapter` }, tables: T(), file: 'cds', code: [atLine], cap: why,
      simple: `The address starts with ${base || ep.at}, so the ${kind} desk takes the request.` },
    { at: 'svc', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', "'READ'"], ['target', 'Books'], ['via', kind]], em: [2] }, ghosts: g, notes: { svc: 'Same provider for all' }, tables: T(), file: 'cds', code: ['service CatalogService'],
      cap: 'Whatever the protocol, the request reaches the same service provider that <code>cds.serve()</code> constructed from the service definition. Its generic handler serves <code>READ</code>.',
      simple: 'Whichever door was used, the same service handles the request.' },
    { at: 'db', token: sel, ghosts: g, active: ['svc'], tables: T({ hi: [201, 251, 271] }), file: 'cds', code: ['service CatalogService'],
      cap: 'The generic handler queries the database. All three rows of <code>Books</code> match.', simple: 'The database finds all three books.' },
    { at: 'db:back', token: { title: 'rows', meta: '3 rows', pill: '3 rows', lines: BOOKS.map((b) => `${b.ID}  ${b.title}`) }, ghosts: g2, tables: T(), file: 'cds', code: ['service CatalogService'],
      cap: 'The rows come back as the result of the request.', simple: 'The books come back up.' },
    { at: 'reply', token: { title: 'result', meta: kind, pill: kind, lines: body }, ghosts: g2, notes: { reply: `${kind} format` }, tables: T(), file: 'cds', code: [atLine],
      cap: `The same rows go back through the ${kind} adapter that took the request, so the response comes in that protocol's format.`,
      simple: `The ${kind} desk writes the answer in its own style.` },
    { at: 'user:back', token: { title: 'HTTP response', meta: `200, ${kind}`, pill: '200 OK', lines: body }, ghosts: g2, tables: T(), file: 'cds', code: [atLine],
      cap: ep.kind === 'rest' ? 'The browser gets the books from the REST endpoint as a plain JSON array.' : 'The browser gets the books in OData\'s JSON format, wrapped in <code>value</code>.',
      simple: ep.kind === 'rest' ? 'The browser gets the books as a simple list.' : 'The browser gets the books inside a "value" box, the OData way.' },
  ], outcome: `200 OK · ${kind} adapter`, summary: `Served by the ${kind} adapter at ${ep.at}.` };
}

// the page's scenarios
const CASES = {
  plain: { cfg: { protocol: '', path: '' }, url: '/odata/v4/catalog/Books' },
  rel: { cfg: { protocol: '', path: 'browse' }, url: '/odata/v4/browse/Books' },
  abs: { cfg: { protocol: '', path: '/browse' }, url: '/browse/Books' },
  rest: { cfg: { protocol: 'multi', path: '' }, url: '/rest/catalog/Books' },
  odata: { cfg: { protocol: 'multi', path: '' }, url: '/odata/v4/catalog/Books' },
  none: { cfg: { protocol: 'none', path: '' }, url: '/odata/v4/catalog/Books' },
};

const LAB_DEFAULTS = { protocol: 'multi', path: '', url: '/rest/catalog/Books' };
const labRun = (v) => {
  const url = String(v.url).trim();
  if (!/^\/[\w/-]*$/.test(url)) throw new LabError('Type a URL path that starts with a slash, like /odata/v4/catalog/Books. Query options aren\'t modelled here.');
  if (!url.endsWith('/Books') && !url.startsWith('/graphql')) throw new LabError('This lab requests the Books entity: end the path with /Books.');
  return simulate({ protocol: v.protocol, path: v.path }, url);
};
const PRESETS = [
  { label: 'Nothing annotated', values: { protocol: '', url: '/odata/v4/catalog/Books' }, expect: '200 OK · OData V4 adapter', note: 'The default protocol is OData V4, at the lowercase name without <em>Service</em>.' },
  { label: "@path: 'browse'", values: { protocol: '', path: 'browse', url: '/odata/v4/browse/Books' }, expect: '200 OK · OData V4 adapter', note: 'A relative path stays under <code>/odata/v4</code>.' },
  { label: "@path: '/browse', old URL", values: { protocol: '', path: '/browse', url: '/odata/v4/catalog/Books' }, expect: 'Not served at this path', note: 'An absolute path moves the service to <code>/browse</code>.' },
  { label: 'Three protocols, REST', values: {}, expect: '200 OK · REST adapter', note: 'The path\'s first part, <code>/rest</code>, picks the REST adapter.' },
  { label: "@protocol: 'rest', OData URL", values: { protocol: 'rest', url: '/odata/v4/catalog/Books' }, expect: 'Not served at this path', note: 'Served at REST only, so there is no OData endpoint.' },
  { label: '@protocol.path beats @path', values: { protocol: 'odatapath', path: 'browse', url: '/odata/v4/some/path/Books' }, expect: '200 OK · OData V4 adapter', note: '<code>@protocol.path</code> has precedence over <code>@path</code>.' },
  { label: "@protocol: 'none'", values: { protocol: 'none', url: '/odata/v4/catalog/Books' }, expect: 'Not served: internal service', note: '<code>@protocol: \'none\'</code> treats the service as internal.' },
];

export function mountProtocols(stage) {
  const choices = stage.querySelector('#pr-choices');
  const flow = new Flow(stage.querySelector('#pr-flow'), { actors: ACTORS, label: 'A request through the CAP server to CatalogService' });
  let k = 'rest';
  const S = Object.fromEntries(Object.entries(CASES).map(([x, c]) => [x, simulate(c.cfg, c.url)]));
  const code = codePanel(stage.querySelector('#pr-code'), [
    { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: S[k].cds.join('\n') },
    { id: 'mw', label: 'cds.middlewares', lang: 'js', code: MW },
  ], { label: 'Service definition and middlewares' });
  let cur = S[k].steps;
  flow.reserve(Object.values(S).flatMap((x) => x.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = cur[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => cur.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Request through a protocol adapter' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    code.setCode('cds', S[k].cds.join('\n'));
    cur = S[k].steps;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change @protocol, @path and the request path',
    intro: 'Pick the protocols, type a <code>@path</code> and the path the browser asks for. The endpoints follow capire\'s rules, and the flow shows which adapter, if any, takes the request.',
    fields: [
      { id: 'protocol', label: '@protocol', type: 'select', options: Object.entries(PROTO).map(([id, p]) => [id, p.anno || 'none (default)']) },
      { id: 'path', label: '@path', type: 'text', hint: 'Empty, browse (relative) or /browse (absolute)' },
      { id: 'url', label: 'Request path (GET)', type: 'text', wide: true, hint: 'For example /odata/v4/catalog/Books or /rest/catalog/Books' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'pr-browse', title: 'Serve at /odata/v4/browse',
        task: 'Make <code>GET /odata/v4/browse/Books</code> reach the books over OData V4, without changing the request.',
        start: { protocol: '', url: '/odata/v4/browse/Books' }, outcome: '200 OK · OData V4 adapter',
        check: (v) => (String(v.url).trim() === '/odata/v4/browse/Books' ? true : 'Keep the request path: change the annotations.'),
        hint: 'A relative <code>@path</code> replaces <code>catalog</code> under the protocol\'s path.', solution: { protocol: '', path: 'browse', url: '/odata/v4/browse/Books' },
        done: '<code>@path: \'browse\'</code> is relative, so the service is served at <code>/odata/v4/browse</code>. With a leading slash it would be <code>/browse</code>.' },
      { id: 'pr-rest', title: 'Let REST answer',
        task: 'The service is <code>@protocol: \'odata\'</code>, and <code>GET /rest/catalog/Books</code> finds nothing. Make that request get the books through the REST adapter.',
        start: { protocol: 'odata', url: '/rest/catalog/Books' }, outcome: '200 OK · REST adapter',
        check: (v) => (String(v.url).trim() === '/rest/catalog/Books' ? true : 'Keep the request path /rest/catalog/Books.'),
        hint: 'Which <code>@protocol</code> values include REST?', solution: { protocol: 'rest', url: '/rest/catalog/Books' },
        done: 'REST is served at <code>/rest</code> by default. <code>@protocol: \'rest\'</code>, or a list that includes <code>rest</code>, serves the service at <code>/rest/catalog</code>.' },
      { id: 'pr-precedence', title: 'Beat @path without removing it',
        task: 'Keep <code>@path: \'browse\'</code>, and make <code>GET /odata/v4/some/path/Books</code> reach the books.',
        start: { protocol: '', path: 'browse', url: '/odata/v4/some/path/Books' }, outcome: '200 OK · OData V4 adapter',
        check: (v) => (String(v.path).trim() !== 'browse' ? 'Keep @path: \'browse\'.' : String(v.url).trim() !== '/odata/v4/some/path/Books' ? 'Keep the request path.' : true),
        hint: 'One <code>@protocol</code> form carries its own path.', solution: { protocol: 'odatapath', path: 'browse', url: '/odata/v4/some/path/Books' },
        done: '<code>@protocol.path</code> has precedence over <code>@path</code>, so <code>{ kind: \'odata\', path: \'some/path\' }</code> serves it at <code>/odata/v4/some/path</code>.' },
    ],
    run: labRun,
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('cds', r.cds.join('\n'));
      cur = r.steps;
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...cur]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="rest"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A service has no <code>@protocol</code>. Which protocol serves it?', options: ['REST', 'OData V4', 'None'], answer: 1,
      why: 'capire: the default protocol is OData V4, served at <code>/odata/v4</code>.' },
    { q: '<code>@protocol: [\'odata\', \'rest\', \'graphql\']</code>. How many service providers handle the requests?', options: ['Three, one per protocol', 'One: the same service behind three adapters'], answer: 1,
      why: 'The service is served at <code>/odata/v4/catalog</code>, <code>/rest/catalog</code> and <code>/graphql</code>: three endpoints for one service constructed by <code>cds.serve()</code>.' },
    { q: 'A service has both <code>@protocol: [{ kind: \'odata\', path: \'some/path\' }]</code> and <code>@path: \'browse\'</code>. Where is it served?', options: ['/odata/v4/browse', '/odata/v4/some/path'], answer: 1,
      why: '<code>@protocol.path</code> has precedence over <code>@path</code>.' },
    { q: 'What does <code>@protocol: \'none\'</code> do?', options: ['Serves the service at the root path', 'Treats the service as internal'], answer: 1,
      why: 'capire: <code>@protocol: \'none\'</code> will treat the service as internal, so no protocol adapter serves it.' },
  ], { href: HREF.protocols });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#pr-flow'));
  }
}
