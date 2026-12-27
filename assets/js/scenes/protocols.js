// Scene: a browser request for Books travels through the CAP server: the express
// middlewares, the protocol adapter its path belongs to, the CatalogService provider,
// the Books table, and back. Which adapter and which path depend on how the service
// is annotated. Annotations, paths and "serves ... at" comments are capire's
// (node.js/cds-serve: cds.protocols, @protocol, @path, cds.middlewares).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const MW = `cds.middlewares.before = [
  context(), // provides cds.context
  trace(), // provides detailed trace logs when DEBUG=trace
  auth(), // provides cds.context.user & .tenant
  ctx_model(), // fills in cds.context.model, in case of extensibility
]`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 210 },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'cds.serve, express app', grow: 3, stations: [
    { id: 'mw', title: 'middlewares', code: 'context, auth, ...' },
    { id: 'adapter', title: 'protocol adapter', code: 'by path' },
    { id: 'svc', title: 'CatalogService', code: 'generic handler' },
    { id: 'reply', title: 'protocol adapter', code: 'response', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'SQL in', outCaption: 'Rows out',
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS } },
];

// cds: capire's annotation and its "serves ... at" comment; url: the request the stage sends
const CASES = {
  plain: { cds: ['service CatalogService {}', '//> serves CatalogService at: /odata/v4/catalog'], kind: 'OData V4', base: '/odata/v4', mount: '/catalog', url: '/odata/v4/catalog/Books',
    cap: 'Without <code>@path</code>, the mount point is the service\'s lowercase name, excluding trailing <em>Service</em>: <code>/catalog</code>. Without <code>@protocol</code>, the default protocol is OData V4, served at <code>/odata/v4</code>.' },
  rel: { cds: ["@path: 'browse'", 'service CatalogService {}', '//> serves CatalogService at: /odata/v4/browse'], kind: 'OData V4', base: '/odata/v4', mount: '/browse', url: '/odata/v4/browse/Books',
    cap: '<code>@path: \'browse\'</code> is relative: it replaces <code>catalog</code> under the protocol\'s path, <code>/odata/v4</code>.' },
  abs: { cds: ["@path: '/browse'", 'service CatalogService {}', '//> serves CatalogService at: /browse'], kind: 'OData V4', base: '', mount: '/browse', url: '/browse/Books',
    cap: '<code>@path: \'/browse\'</code> is absolute: the service is served at <code>/browse</code>, still with OData V4. An absolute path disallows serving the service at multiple protocols.' },
  rest: { cds: ["@protocol: ['odata', 'rest', 'graphql']", 'service CatalogService {}', '//> serves CatalogService at: /odata/v4/catalog, /rest/catalog and /graphql'], kind: 'REST', base: '/rest', mount: '/catalog', url: '/rest/catalog/Books',
    cap: 'With three protocols, the same service has three endpoints. This request starts with <code>/rest</code>, REST\'s default path, so the REST adapter takes it.' },
  odata: { cds: ["@protocol: ['odata', 'rest', 'graphql']", 'service CatalogService {}', '//> serves CatalogService at: /odata/v4/catalog, /rest/catalog and /graphql'], kind: 'OData V4', base: '/odata/v4', mount: '/catalog', url: '/odata/v4/catalog/Books',
    cap: 'Same annotation, other endpoint: this request starts with <code>/odata/v4</code>, so the OData V4 adapter takes it. Both end up in the same service.' },
  none: { cds: ["@protocol: 'none'", 'service CatalogService {}'], none: true, url: '/odata/v4/catalog/Books' },
};

function steps(k) {
  const c = CASES[k];
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const http = { title: 'HTTP request', meta: 'GET', pill: `GET ${c.url}`, lines: c.url.replace(/^\//, '').split('/').map((p, i, a) => `/${p}${i < a.length - 1 ? '' : ''}`) };
  const g = { user: { ...http, title: 'Sent' } };
  const atLine = c.cds.find((l) => l.startsWith('//>')) || c.cds[0];
  const annLine = c.cds[0];
  if (c.none) {
    return [
      { at: 'user', token: http, tables: T(), file: 'cds', code: [annLine],
        cap: 'The service is annotated with <code>@protocol: \'none\'</code>. The browser still asks for <code>/odata/v4/catalog/Books</code>.' },
      { at: 'user:back', route: 'direct', token: { title: 'No endpoint', meta: 'not served', pill: 'not served', lines: ['CatalogService is', 'internal: no protocol', 'serves it'] }, ghosts: g,
        dim: ['mw', 'adapter', 'svc', 'reply'], notes: { adapter: 'No adapter for it', svc: 'Internal' }, tables: T(), file: 'cds', code: [annLine],
        cap: '<code>@protocol: \'none\'</code> will treat the service as internal: no protocol adapter serves it, so this path leads nowhere and the table is never asked.' },
    ];
  }
  const sel = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ID, title, stock', 'FROM Books'] };
  const g2 = { ...g, db: { ...sel, title: 'Ran' } };
  const rows = BOOKS.map((b) => `{"ID":${b.ID}, …}`);
  const body = c.kind === 'REST' ? ['[', ...rows.map((r) => `  ${r},`), ']'] : ['{ "value": [', ...rows.map((r) => `  ${r},`), '] }'];
  return [
    { at: 'user', token: http, tables: T(), file: 'cds', code: [annLine],
      cap: `The browser sends <code>GET ${c.url}</code>.` },
    { at: 'mw', token: { ...http, title: 'request', meta: 'cds.context', lines: [...http.lines, ['user', 'alice'], ['tenant', '…']], em: [http.lines.length] }, ghosts: g, notes: { mw: 'Run first' }, tables: T(), file: 'mw', code: ['context()', 'auth()'],
      cap: 'The framework registers a configurable set of express middlewares that run before the protocol adapter starts processing the request: <code>context()</code> provides <code>cds.context</code>, <code>auth()</code> adds the user and tenant.' },
    { at: 'adapter', token: { title: c.kind, meta: c.base || '(absolute path)', pill: c.kind, lines: [c.base ? `${c.base.padEnd(10)} protocol` : '(no prefix) absolute', `${c.mount.padEnd(10)} service`, `${'/Books'.padEnd(10)} entity`], em: [0, 1] }, ghosts: g,
      notes: { adapter: `${c.kind} adapter` }, tables: T(), file: 'cds', code: [atLine],
      cap: c.cap },
    { at: 'svc', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', "'READ'"], ['target', 'Books'], ['via', c.kind]], em: [2] }, ghosts: g, notes: { svc: 'Same provider for all' }, tables: T(), file: 'cds', code: ['service CatalogService'],
      cap: 'Whatever the protocol, the request reaches the same service provider that <code>cds.serve()</code> constructed from the service definition. Its generic handler serves <code>READ</code>.' },
    { at: 'db', token: sel, ghosts: g, active: ['svc'], tables: T({ hi: [201, 251, 271] }), file: 'cds', code: ['service CatalogService'],
      cap: 'The generic handler queries the database. All three rows of <code>Books</code> match.' },
    { at: 'db:back', token: { title: 'rows', meta: '3 rows', pill: '3 rows', lines: BOOKS.map((b) => `${b.ID}  ${b.title}`) }, ghosts: g2, tables: T(), file: 'cds', code: ['service CatalogService'],
      cap: 'The rows come back as the result of the request.' },
    { at: 'reply', token: { title: 'result', meta: c.kind, pill: c.kind, lines: body }, ghosts: g2, notes: { reply: `${c.kind} format` }, tables: T(), file: 'cds', code: [atLine],
      cap: `The same rows go back through the ${c.kind} adapter that took the request, so the response comes in that protocol's format.` },
    { at: 'user:back', token: { title: 'HTTP response', meta: `200, ${c.kind}`, pill: '200 OK', lines: body }, ghosts: g2, tables: T(), file: 'cds', code: [atLine],
      cap: c.kind === 'REST' ? 'The browser gets the books from the REST endpoint as a plain JSON array.' : 'The browser gets the books in OData\'s JSON format, wrapped in <code>value</code>.' },
  ];
}

export function mountProtocols(stage) {
  const choices = stage.querySelector('#pr-choices');
  const flow = new Flow(stage.querySelector('#pr-flow'), { actors: ACTORS, label: 'A request through the CAP server to CatalogService' });
  let k = 'rest';
  const code = codePanel(stage.querySelector('#pr-code'), [
    { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: CASES[k].cds.join('\n') },
    { id: 'mw', label: 'cds.middlewares', lang: 'js', code: MW },
  ], { label: 'Service definition and middlewares' });
  const S = Object.fromEntries(Object.keys(CASES).map((x) => [x, steps(x)]));
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Request through a protocol adapter' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    code.setCode('cds', CASES[k].cds.join('\n'));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#pr-flow'));
  }
}
