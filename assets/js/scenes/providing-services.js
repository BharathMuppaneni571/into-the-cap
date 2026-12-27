// Scene: a request from the browser reaches CatalogService at its served path, passes the @readonly restriction,
// is answered from the projection on my.Books (minus excluded elements), and lands on the domain table.
// Model lines from capire: get-started/bookshop, guides/services/providing-services; path rules from
// node.js/cds-serve; @readonly as entity-level access control from guides/security/authorization.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const SCHEMA = `using { Currency, managed, sap } from '@sap/cds/common';
namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title : localized String;
  descr : localized String;
  author : Association to Authors;
  genre : Association to Genres;
  stock : Integer;
  price : Decimal;
  currency : Currency;
}`;

const TABLE = 'sap_capire_bookshop_Books';
const COLS = ['ID', 'title', 'stock', 'createdBy', 'modifiedBy'];
const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12, createdBy: 'alice', modifiedBy: 'bob' },
  { ID: 251, title: 'The Raven', stock: 333, createdBy: 'carol', modifiedBy: 'carol' },
  { ID: 271, title: 'Catweazle', stock: 22, createdBy: 'alice', modifiedBy: 'alice' },
];
const NEW = { ID: 252, title: 'Eleonora', stock: 555, createdBy: 'alice', modifiedBy: 'alice' };

function service(o) {
  const path = o.path ? " @(path:'/browse')" : '';
  const ro = o.readonly ? '@readonly ' : '';
  const ex = o.excluding ? '\n    excluding { createdBy, modifiedBy };' : ';';
  return `using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService${path} {\n  ${ro}entity Books as projection on my.Books${ex}\n}`;
}

function scenarios(o) {
  const base = o.path ? '/browse' : '/odata/v4/catalog';
  const url = `${base}/Books`;
  const shownBase = base.replace('/v4/', '/v4/\u200b');
  const shown = o.excluding ? ['ID', 'title', 'stock'] : COLS;
  const T = (extra = {}) => ({ db: { rows: BOOKS, ...extra } });
  const pathStep = (tok, g) => ({ at: 'path', token: tok, ghosts: g, notes: { path: `Matches ${base}` }, tables: T(), code: ['srv', ['service CatalogService']],
    cap: o.path
      ? '<code>@(path:\'/browse\')</code> has a leading slash, so the path is absolute: <code>CatalogService</code> is served at <code>/browse</code>.'
      : '<code>CatalogService</code> is served at its lowercase name, excluding trailing <code>Service</code>, under OData V4\'s default prefix: <code>/odata/v4/catalog</code>.' });
  const reqTok = (event, lines = []) => ({ title: 'req', meta: event, pill: 'req', lines: [['event', `'${event}'`], ['target', 'CatalogService.Books'], ...lines] });
  const S = {};

  // ---- GET
  {
    const http = { title: 'HTTP request', meta: 'GET', pill: 'GET /Books', lines: [shownBase, '/Books'] };
    const g = { user: { ...http, title: 'Sent' } };
    const sql = { title: 'SQL', meta: 'on the projection', pill: 'SELECT', lines: [`SELECT ${shown.join(', ')}`, 'FROM CatalogService_Books'] };
    const res = BOOKS.map((b) => [b.ID, shown.slice(1).map((c) => b[c]).join(', ')]);
    const cells = Object.fromEntries(BOOKS.map((b) => [b.ID, shown]));
    S.read = [
      { at: 'user', token: http, tables: T(), code: ['srv', ['service CatalogService']],
        cap: `The browser asks for the books: <code>GET ${url}</code>.` },
      pathStep(reqTok('READ'), g),
      { at: 'access', token: reqTok('READ'), ghosts: g, notes: { access: o.readonly ? 'READ is granted' : 'No restriction' }, tables: T(), code: o.readonly ? ['srv', ['@readonly']] : ['srv', ['entity Books']],
        cap: o.readonly ? '<code>@readonly</code> restricts the allowed operations on <code>Books</code> for all users. Reading is allowed.' : '<code>Books</code> carries no restriction here, so any operation may pass.' },
      { at: 'proj', token: reqTok('READ', [['columns', shown.join(', ')]]), ghosts: g, notes: { proj: o.excluding ? 'Hides 2 elements' : 'All elements' }, tables: T(), code: ['srv', o.excluding ? ['excluding'] : ['as projection on my.Books']],
        cap: o.excluding ? '<code>Books</code> is a projection on <code>my.Books</code>, <code>excluding { createdBy, modifiedBy }</code>: maintainer information never leaves the service.' : 'Services usually expose views, aka projections, on underlying domain model entities. Without <code>excluding</code>, all elements are exposed.' },
      { at: 'db', token: sql, ghosts: g, active: ['proj'], tables: T({ cells }), code: ['schema', ['entity Books : managed']],
        cap: `The data comes from the domain table <code>${TABLE}</code>. Only the ${o.excluding ? 'three exposed' : 'exposed'} columns light up${o.excluding ? '; <code>createdBy</code> and <code>modifiedBy</code> stay in the table' : ''}.` },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T(), code: ['srv', o.excluding ? ['excluding'] : ['as projection on my.Books']],
        cap: o.excluding ? 'The browser gets three books without <code>createdBy</code> and <code>modifiedBy</code>. The service is a facade over the encapsulated domain data.' : 'The browser gets three books with every exposed element, including who created and changed them.' },
    ];
  }

  // ---- POST
  {
    const http = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: [shownBase, '/Books', '{ "ID": 252,', '  "title": "Eleonora",', '  "stock": 555 }', '$user: alice'] };
    const g = { user: { ...http, title: 'Sent' } };
    const steps = [
      { at: 'user', token: http, tables: T(), code: ['srv', ['service CatalogService']],
        cap: `<code>alice</code> tries to create a book: <code>POST ${url}</code>.` },
      pathStep(reqTok('CREATE', [['data', '{ID: 252, …}']]), g),
    ];
    if (o.readonly) {
      steps.push({ at: 'access', token: reqTok('CREATE', [['data', '{ID: 252, …}']]), ghosts: g, notes: { access: 'CREATE not allowed' }, tables: T(), code: ['srv', ['@readonly']],
        cap: '<code>@readonly</code> introduces access control on an entity level: only reading is allowed, so this <code>CREATE</code> stops here.' });
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'error', lines: ['{ "error": {', '    … } }'] }, ghosts: g, dim: ['proj'], notes: { access: 'Rejected CREATE', proj: 'Never reached' }, tables: T(), code: ['srv', ['@readonly']],
        cap: 'The browser gets an error response. The table is untouched. Untick <code>@readonly</code> to let the write through.' });
    } else {
      const shown = o.excluding ? ['ID', 'title', 'stock'] : COLS;
      steps.push({ at: 'access', token: reqTok('CREATE', [['data', '{ID: 252, …}']]), ghosts: g, notes: { access: 'No restriction' }, tables: T(), code: ['srv', ['entity Books']],
        cap: 'Without <code>@readonly</code> nothing restricts writing, so the <code>CREATE</code> passes.' });
      steps.push({ at: 'proj', token: reqTok('CREATE', [['into', 'my.Books']]), ghosts: g, notes: { proj: 'Writes to my.Books' }, tables: T(), code: ['srv', ['as projection on my.Books']],
        cap: 'The entry is written through the projection to the underlying entity <code>my.Books</code>.' });
      const sql = { title: 'SQL', meta: 'to the domain table', pill: 'INSERT', lines: [`INSERT INTO ${TABLE.replace(/_/g, '_\u200b')}`, '(ID, title, stock, …)', 'VALUES (?, ?, ?, …)'] };
      const rows = [...BOOKS, NEW];
      steps.push({ at: 'db', token: sql, ghosts: g, active: ['proj'], tables: { db: { rows, fresh: [252] } }, code: ['schema', ['entity Books : managed']],
        cap: '<code>my.Books</code> includes <code>managed</code>, so <code>createdBy</code> and <code>modifiedBy</code> are filled in with <code>alice</code> on the way in.' });
      steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: shown.map((c) => [c, typeof NEW[c] === 'number' ? NEW[c] : `"${NEW[c]}"`]) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: ['srv', o.excluding ? ['excluding'] : ['as projection on my.Books']],
        cap: o.excluding ? 'The response shows the new book through the projection: no <code>createdBy</code>, no <code>modifiedBy</code>, though both are stored.' : 'The response shows the new book with all its exposed elements.' });
    }
    S.create = steps;
  }
  return S;
}

// let a table wider than its card scroll sideways inside the card, while the table name stays put
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

export function mountProvidingServices(stage) {
  const host = stage.querySelector('#ps-flow');
  const boxes = [...stage.querySelectorAll('input[name="ps-opt"]')];
  const choices = stage.querySelector('#ps-choices');
  let o, S, steps, flow, code, player, sc = 'read';

  const read = () => Object.fromEntries(boxes.map((b) => [b.value, b.checked]));

  function makeFlow() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    flow = new Flow(host, {
      label: 'A request travelling through CatalogService to the Books table',
      actors: [
        { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.9, min: 170 },
        { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.cds', grow: 2.7, stations: [
          { id: 'path', title: 'served at', code: o.path ? '/browse' : '/odata/v4/\u200bcatalog' },
          { id: 'access', title: o.readonly ? '@readonly' : 'access', code: o.readonly ? 'entity Books' : 'no restriction' },
          { id: 'proj', title: 'projection', code: o.excluding ? 'on my.Books, excluding' : 'on my.Books' },
        ] },
        { id: 'db', kind: 'db', title: 'Database', sub: 'domain table', grow: 2.4, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
          table: { name: TABLE, key: 'ID', columns: COLS, rows: BOOKS } },
      ],
    });
    wrapTables(host);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap }));

  function setup() {
    o = read();
    makeFlow();
    S = scenarios(o);
    steps = S[sc];
    flow.reserve(Object.values(S).flat());
    const f = [
      { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: service(o) },
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: SCHEMA, caption: 'Books from capire\'s bookshop sample.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#ps-code'), f, { label: 'Service and domain model' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Service request' });
    else player.setSteps(caps());
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    sc = b.dataset.sc;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  boxes.forEach((b) => b.addEventListener('change', setup));
  setup();

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
