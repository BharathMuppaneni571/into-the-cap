// Scene: a request from the user's browser travels through CatalogService
// (before, on: authorize, on: generic handler, after) to the Books table and back.
// Handler code is capire's (node.js/core-services: srv.on, before, after; srv.on (request)).
// Phase rules follow capire's srv.handle pseudocode and the Event Handlers guide.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const IMPL = `const cds = require('@sap/cds')
class CatalogService extends cds.ApplicationService { init() {
  const { Books } = this.entities

  // Authorization check -> shadowing all other handlers registered below
  this.on ('*', function authorize (req,next) {
    if (!req.user.is('authenticated-user')) return req.reject('FORBIDDEN')
    else return next()
  })

  this.before ('UPDATE',Books, req => {
    const { stock } = req.data
    if (stock < 0) req.error \`\${{ stock }} must be >= \${0}\`
  })

  this.after ('READ', Books, books => {
    for (let b of books) if (b.stock > 111) b.discount = '11%'
  })

  return super.init()
}}
module.exports = CatalogService`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];

const URL = '/odata/v4/catalog/Books';

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200 },
  {
    id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.75, stations: [
      { id: 'before', title: 'before', code: "'UPDATE', Books" },
      { id: 'auth', title: 'on', code: "'*', authorize" },
      { id: 'generic', title: 'on', code: 'generic handler' },
      { id: 'after', title: 'after', code: "'READ', Books", lane: 'out' },
    ],
  },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'SQL in', outCaption: 'Rows out', table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS } },
];

/* ----- tokens ----- */
const httpReq = (method, path, body = [], extra = []) => ({
  title: 'HTTP request', meta: method, pill: `${method} ${path.replace('/odata/v4/catalog', '')}`,
  lines: ['/odata/v4/\u200bcatalog', path.replace('/odata/v4/catalog', ''), ...body, ...extra],
});
const reqTok = (event, rows, em = []) => ({ title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', `'${event}'`], ['target', 'Books'], ...rows], em });
const bookLine = (b) => `${b.ID}  stock ${b.stock}`;
const sent = (tok) => ({ ...tok, title: 'Sent' });

/* ----- the five requests ----- */
function scenarios() {
  const tables = (extra = {}) => ({ db: { rows: BOOKS, ...extra } });
  const S = {};

  // GET all books
  {
    const req = httpReq('GET', URL);
    const g = { user: sent(req) };
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ID, title, stock', 'FROM Books'] };
    const g2 = { ...g, db: sql };
    const results = BOOKS.map(bookLine);
    const withDiscount = BOOKS.flatMap((b) => (b.stock > 111 ? [bookLine(b), '  discount 11%'] : [bookLine(b)]));
    S.read = [
      { at: 'user', token: req, tables: tables(), code: [],
        cap: 'The user\'s browser sends <code>GET /odata/v4/catalog/Books</code> to <code>CatalogService</code>.' },
      { at: 'before', token: reqTok('READ', [['user', "'alice'"]]), ghosts: g, notes: { before: 'Not for READ, skipped' }, tables: tables(), code: [],
        cap: 'CAP turns the request into <code>req</code>, a <code>cds.Request</code>. Before phase: the only <code>.before</code> handler is for <code>UPDATE</code>, so nothing runs for <code>READ</code>.' },
      { at: 'auth', token: reqTok('READ', [['user', "'alice'"]], [2]), ghosts: g, notes: { auth: 'Calls next()' }, tables: tables(), code: ['function authorize', 'else return next()'],
        cap: 'On phase: <code>authorize</code> was registered first, so it runs first. <code>alice</code> is an authenticated user, so it calls <code>next()</code>.' },
      { at: 'generic', token: reqTok('READ', [['query', 'SELECT from Books']], [2]), ghosts: g, notes: { generic: 'Serves READ for you' }, tables: tables(), code: ['else return next()'],
        cap: '<code>next()</code> hands <code>req</code> down the interceptor stack to the generic handler, which serves CRUD requests. <code>req.query</code> holds the request as a query.' },
      { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: tables({ hi: [201, 251, 271] }), code: [],
        cap: 'The generic handler runs the query on the primary database. All three rows of <code>Books</code> match and light up.' },
      { at: 'db:back', token: { title: 'req.results', meta: '3 rows', pill: '3 rows', lines: results }, ghosts: g2, active: ['generic'], tables: tables(), code: [],
        cap: 'The rows come back out of the table. The generic handler\'s outcome is stored in <code>req.results</code>.' },
      { at: 'after', token: { title: 'req.results', meta: '3 rows', pill: '3 rows', lines: withDiscount, em: [2, 4] }, ghosts: g2, notes: { after: 'Adds a discount' }, tables: tables(), code: ['for (let b of books)'],
        cap: 'After phase: the <code>.after</code> handler for <code>READ</code> gets the results. Books with <code>stock &gt; 111</code> get <code>discount = \'11%\'</code>.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: 3 books', ...withDiscount], em: [3, 5] }, ghosts: g2, tables: tables(), code: [],
        cap: '<code>req.results</code> goes back to the browser as the response. The table is unchanged: <code>discount</code> was only added to the outbound data.' },
    ];
  }

  // POST a new book
  {
    const req = httpReq('POST', URL, ['{ "ID": 252,', '  "title": "Eleonora",', '  "stock": 555 }']);
    const g = { user: sent(req) };
    const NEW = { ID: 252, title: 'Eleonora', stock: 555 };
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books', '(ID, title, stock)', 'VALUES (?, ?, ?)', "[252, 'Eleonora', 555]"], em: [3] };
    const g2 = { ...g, db: { ...sql, em: [] } };
    const rows = [...BOOKS, NEW];
    const created = ['{ ID: 252,', "  title: 'Eleonora',", '  stock: 555 }'];
    S.create = [
      { at: 'user', token: req, tables: tables(), code: [],
        cap: 'The browser sends <code>POST</code> with a new book in the request body.' },
      { at: 'before', token: reqTok('CREATE', [['data', '{ID: 252, …}']], [2]), ghosts: g, notes: { before: 'Not for CREATE, skipped' }, tables: tables(), code: [],
        cap: '<code>req.event</code> is <code>\'CREATE\'</code> and <code>req.data</code> holds the HTTP body. The <code>.before</code> handler is for <code>UPDATE</code> only.' },
      { at: 'auth', token: reqTok('CREATE', [['user', "'alice'"]], [2]), ghosts: g, notes: { auth: 'Calls next()' }, tables: tables(), code: ['function authorize', 'else return next()'],
        cap: '<code>authorize</code> runs first in the on phase and calls <code>next()</code>.' },
      { at: 'generic', token: reqTok('CREATE', [['query', 'INSERT into Books']], [2]), ghosts: g, notes: { generic: 'Serves CREATE for you' }, tables: tables(), code: ['else return next()'],
        cap: 'The generic handler serves <code>CREATE</code>: the data from <code>req.data</code> becomes an insert.' },
      { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows, fresh: [252] } }, code: [],
        cap: 'The insert runs on the database, with the values passed as binding parameters. A new row is stored in <code>Books</code>.' },
      { at: 'db:back', token: { title: 'req.results', meta: '1 row', pill: 'created', lines: created }, ghosts: g2, active: ['generic'], tables: { db: { rows } }, code: [],
        cap: 'The created book becomes <code>req.results</code>.' },
      { at: 'after', token: { title: 'req.results', meta: '1 row', pill: 'created', lines: created }, ghosts: g2, notes: { after: 'Not for CREATE, skipped' }, tables: { db: { rows } }, code: [],
        cap: 'After phase: the only <code>.after</code> handler is for <code>READ</code>, so nothing runs.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: ['{ "ID": 252,', '  "title": "Eleonora",', '  "stock": 555 }'] }, ghosts: g2, tables: { db: { rows } }, code: [],
        cap: 'The browser learns the book was created. <code>Books</code> now has four rows.' },
    ];
  }

  // PATCH stock 5
  {
    const path = '/odata/v4/catalog/Books(201)';
    const req = httpReq('PATCH', path, ['{ "stock": 5 }']);
    const g = { user: sent(req) };
    const rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 5 } : b));
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', 'SET stock = ?', 'WHERE ID = ?', '[5, 201]'], em: [3] };
    const g2 = { ...g, db: { ...sql, em: [] } };
    const res = ['{ ID: 201,', '  stock: 5, … }'];
    S.update = [
      { at: 'user', token: req, tables: tables(), code: [],
        cap: 'The browser sends <code>PATCH</code> to book 201 with a new <code>stock</code> of 5.' },
      { at: 'before', token: reqTok('UPDATE', [['data', '{stock: 5}']], [2]), ghosts: g, notes: { before: 'Runs: 5 is not below 0' }, tables: tables(), code: ['const { stock } = req.data', 'if (stock < 0)'],
        cap: 'Before phase: the <code>.before</code> handler for <code>UPDATE</code> on <code>Books</code> matches. <code>stock</code> is 5, so it records no error.' },
      { at: 'auth', token: reqTok('UPDATE', [['errors', 'none']], [2]), ghosts: g, notes: { auth: 'Calls next()' }, tables: tables(), code: ['function authorize', 'else return next()'],
        cap: '<code>req.errors</code> is empty after the before phase, so the on phase starts. <code>authorize</code> calls <code>next()</code>.' },
      { at: 'generic', token: reqTok('UPDATE', [['query', 'UPDATE Books']], [2]), ghosts: g, notes: { generic: 'Serves UPDATE for you' }, tables: tables(), code: ['else return next()'],
        cap: 'The generic handler serves <code>UPDATE</code> for book 201.' },
      { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }, code: [],
        cap: 'The update runs on the database. In row 201, <code>stock</code> goes from 12 to 5 and is stored.' },
      { at: 'db:back', token: { title: 'req.results', meta: '1 row', pill: 'updated', lines: res }, ghosts: g2, active: ['generic'], tables: { db: { rows } }, code: [],
        cap: 'The updated book becomes <code>req.results</code>.' },
      { at: 'after', token: { title: 'req.results', meta: '1 row', pill: 'updated', lines: res }, ghosts: g2, notes: { after: 'Not for UPDATE, skipped' }, tables: { db: { rows } }, code: [],
        cap: 'After phase: the <code>.after</code> handler is for <code>READ</code>, so nothing runs.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['{ "ID": 201,', '  "stock": 5, … }'] }, ghosts: g2, tables: { db: { rows } }, code: [],
        cap: 'The browser gets the updated book back.' },
    ];
  }

  // PATCH stock -1: rejected in the before phase
  {
    const path = '/odata/v4/catalog/Books(201)';
    const req = httpReq('PATCH', path, ['{ "stock": -1 }']);
    const g = { user: sent(req) };
    S.invalid = [
      { at: 'user', token: req, tables: tables(), code: [],
        cap: 'The browser sends <code>PATCH</code> to book 201 with <code>stock</code> -1.' },
      { at: 'before', token: reqTok('UPDATE', [['data', '{stock: -1}']], [2]), ghosts: g, notes: { before: 'Runs' }, tables: tables(), code: ['const { stock } = req.data'],
        cap: 'Before phase: the <code>.before</code> handler for <code>UPDATE</code> on <code>Books</code> matches and reads <code>stock</code> from <code>req.data</code>.' },
      { at: 'before', token: reqTok('UPDATE', [['data', '{stock: -1}'], ['errors', '1 error']], [3]), ghosts: g, notes: { before: 'Records an error' }, tables: tables(), code: ['if (stock < 0)'],
        cap: '<code>stock</code> is below 0, so <code>req.error()</code> records an error in <code>req.errors</code>. It doesn\'t throw.' },
      { at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'req.reject()', pill: 'error', lines: ['{ "error": {', '  "message":', '  "… must be >= 0" } }'] }, ghosts: g, dim: ['auth', 'generic', 'after'], notes: { before: 'Recorded an error', auth: 'Skipped', generic: 'Skipped', after: 'Skipped' }, tables: tables(), code: [],
        cap: '<code>req.errors</code> is set after the before phase, so <code>req.reject()</code> throws. The on and after phases never run, and the table is untouched.' },
    ];
  }

  // Not authenticated: authorize never calls next()
  {
    const req = httpReq('GET', URL, [], ['(not logged in)']);
    const g = { user: sent(req) };
    S.anonymous = [
      { at: 'user', token: req, tables: tables(), code: [],
        cap: 'Someone who isn\'t logged in sends <code>GET /odata/v4/catalog/Books</code>.' },
      { at: 'before', token: reqTok('READ', [['user', 'anonymous']], [2]), ghosts: g, notes: { before: 'Not for READ, skipped' }, tables: tables(), code: [],
        cap: 'Before phase: no <code>.before</code> handler matches <code>READ</code>.' },
      { at: 'auth', token: reqTok('READ', [['user', 'anonymous']], [2]), ghosts: g, notes: { auth: 'Rejects' }, tables: tables(), code: ['function authorize', "return req.reject('FORBIDDEN')"],
        cap: 'On phase: <code>authorize</code> runs first. <code>req.user</code> isn\'t an <code>authenticated-user</code>, so it returns <code>req.reject(\'FORBIDDEN\')</code>.' },
      { at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'FORBIDDEN', pill: 'FORBIDDEN', lines: ['{ "error": {', '  "code": "FORBIDDEN"', '} }'] }, ghosts: g, dim: ['generic', 'after'], notes: { auth: 'Rejected', generic: 'Shadowed: no next()', after: 'Skipped' }, tables: tables(), code: [],
        cap: '<code>authorize</code> never calls <code>next()</code>, so the generic handler below it is shadowed and the database is never asked.' },
    ];
  }
  return S;
}

export function mountEventHandlers(stage) {
  const choices = stage.querySelector('#eh-choices');
  const flow = new Flow(stage.querySelector('#eh-flow'), { actors: ACTORS, label: 'Request flow through CatalogService' });
  const code = codePanel(stage.querySelector('#eh-code'), [{ id: 'impl', label: 'srv/cat-service.js', lang: 'js', code: IMPL }], { label: 'Service implementation' });
  const S = scenarios();
  let steps = S.read;
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show('impl', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  const caps = () => steps.map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Request flow' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  // autoplay once the stage is on screen
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#eh-flow'));
  }
  return { flow, player, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
