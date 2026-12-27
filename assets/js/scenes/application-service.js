// Scene: a request through an instance of cds.ApplicationService as an actor flow. The
// stations are generic handlers that cds.ApplicationService.prototype.init() registers via its
// handle_ class methods (capire, node.js/app-services); each is drawn as one station. The model
// is a small sample: Books with managed fields, served by AdminService for the role admin.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const INIT = `class cds.ApplicationService extends cds.Service {
  init() {
    const generics = //... all static method with prefix 'handle_'
    for (let each of generics) this[each].call(this)
    return super.init()
  }
  static handle_authorization() {...}
  static handle_etags() {...}
  static handle_validations() {...}
  static handle_temporal_data() {...}
  static handle_localized_data() {...}
  static handle_managed_data() {...}
  static handle_paging() {...}
  static handle_fiori() {...}
  static handle_crud() {...}
}`;

const MODEL = `// sample model
using { managed } from '@sap/cds/common';
namespace my;
entity Books : managed {
  key ID : Integer;
  title  : String @mandatory;
  stock  : Integer;
}

// srv/admin-service.cds
service AdminService @(requires:'admin') {
  entity Books as projection on my.Books;
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12, modifiedBy: 'carol' },
  { ID: 251, title: 'The Raven', stock: 333, modifiedBy: 'carol' },
  { ID: 271, title: 'Catweazle', stock: 222, modifiedBy: 'carol' },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190 },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: 'a cds.ApplicationService', grow: 2.35, stations: [
    { id: 'valid', title: 'validations', code: 'handle_' },
    { id: 'managed', title: 'managed_data', code: 'handle_' },
    { id: 'crud', title: 'crud', code: 'handle_' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.8, min: 300, inCaption: 'SQL in', outCaption: 'Rows out',
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock', 'modifiedBy'], rows: BOOKS } },
];

const NOTE = { valid: 'handle_validations', managed: 'handle_managed_data', crud: 'handle_crud' };

function steps(k) {
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const S = [];
  const reqs = {
    read: { m: 'GET', path: '/Books', ev: 'READ', user: 'alice', body: [] },
    create: { m: 'POST', path: '/Books', ev: 'CREATE', user: 'alice', body: ['{ "ID": 252,', '  "title": "Eleonora",', '  "stock": 555 }'] },
    invalid: { m: 'POST', path: '/Books', ev: 'CREATE', user: 'alice', body: ['{ "ID": 253,', '  "stock": 5 }'] },
    update: { m: 'PATCH', path: '/Books(201)', ev: 'UPDATE', user: 'alice', body: ['{ "stock": 5 }'] },
  };
  const r = reqs[k];
  const http = { title: 'HTTP request', meta: r.m, pill: `${r.m} ${r.path}`, lines: ['/odata/v4/admin', r.path, ...r.body] };
  const g = { user: { ...http, title: 'Sent' } };
  const req = (extra = [], em = []) => ({ title: 'req', meta: r.ev, pill: 'req', lines: [['event', `'${r.ev}'`], ['user', r.user], ...extra], em });
  const skip = (id, why) => ({ [id]: why });
  const line = (id) => [`static ${NOTE[id]}`];

  S.push({ at: 'user', token: http, tables: T(), file: 'init', code: [],
    cap: { read: 'The user, alice, reads all books from <code>AdminService</code>.', create: 'alice creates a new book.', invalid: 'alice creates a book without a title.', update: 'alice changes the stock of book 201 to 5.' }[k] });

  // validations
  if (k === 'read') {
    S.push({ at: 'valid', token: req([]), ghosts: g, notes: skip('valid', 'Nothing to check for READ'), tables: T(), file: 'init', code: line('valid'),
      cap: '<code>init()</code> registered generic handlers through each static <code>handle_</code> method; <code>handle_authorization()</code>, not drawn, has already done the initial authorization checks. <code>handle_validations()</code> added input validation, but a <code>READ</code> has no input to validate.' });
  } else if (k === 'invalid') {
    S.push({ at: 'valid', token: req([['data', '{ID, stock}'], ['title', 'missing']], [3]), ghosts: g, notes: skip('valid', 'title is @mandatory'), tables: T(), file: 'model', code: ['title  : String @mandatory'],
      cap: '<code>handle_validations()</code> added input validation, based on <code>@assert</code> annotations and others. <code>title</code> is <code>@mandatory</code>, and the input has none.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '400', pill: 'error', lines: ['{ "error": {', '  "message": "…",', '  "target": "title" } }'] }, ghosts: g, dim: ['managed', 'crud'], notes: { valid: 'Rejects', managed: 'Never reached', crud: 'Never reached' }, tables: T(), file: 'init', code: line('valid'),
      cap: 'The request is rejected with an error for <code>title</code>. Nothing is written: <code>Books</code> keeps its three rows.' });
    return S;
  } else {
    S.push({ at: 'valid', token: req([['data', k === 'create' ? '{ID, title, stock}' : '{stock: 5}']], [2]), ghosts: g, notes: skip('valid', 'Input is valid'), tables: T(), file: 'init', code: line('valid'),
      cap: '<code>init()</code> registered generic handlers through each static <code>handle_</code> method; <code>handle_authorization()</code>, not drawn, has already done the initial authorization checks. <code>handle_validations()</code> added input validation, based on <code>@assert</code> annotations and others: the input passes.' });
  }

  // managed data
  if (k === 'read') {
    S.push({ at: 'managed', token: req([]), ghosts: g, notes: skip('managed', 'Nothing to fill for READ'), tables: T(), file: 'init', code: line('managed'),
      cap: '<code>handle_managed_data()</code> added handling of managed data. It fills fields on writes, so it has nothing to do for <code>READ</code>.' });
  } else {
    const filled = k === 'create' ? [['createdBy', "'alice'"], ['createdAt', 'now'], ['modifiedBy', "'alice'"], ['modifiedAt', 'now']] : [['modifiedBy', "'alice'"], ['modifiedAt', 'now']];
    S.push({ at: 'managed', token: req(filled, filled.map((_, i) => i + 2)), ghosts: g, notes: skip('managed', 'Fills managed fields'), tables: T(), file: 'model', code: ['entity Books : managed'],
      cap: `<code>Books</code> uses the <code>managed</code> aspect, and <code>handle_managed_data()</code> handles it: ${k === 'create' ? 'on insert, the created and modified fields are filled in' : 'on update, <code>modifiedAt</code> and <code>modifiedBy</code> are filled in'} with the current user and time.` });
  }

  // crud and database
  S.push({ at: 'crud', token: req([['query', { read: 'SELECT', create: 'INSERT', update: 'UPDATE' }[k]], ['', k === 'read' ? 'with limit, sort' : 'Books']], k === 'read' ? [2, 3] : [2]), ghosts: g, notes: skip('crud', `Serves ${r.ev}`), tables: T(), file: 'init', code: line('crud'),
    cap: '<code>handle_crud()</code> added handlers for all CRUD operations, including deep CRUD. It turns the request into a query for the primary database.' + (k === 'read' ? ' For reads, the handlers from <code>handle_paging()</code> have added paging and implicit sorting to it.' : '') });
  if (k === 'read') {
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT * FROM Books', 'ORDER BY ID', 'LIMIT ?'] };
    S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ hi: [201, 251, 271] }), file: 'init', code: line('crud'),
      cap: 'The query runs on the database, sorted and with a limit. All three books fit on the page.' });
    S.push({ at: 'db:back', token: { title: 'rows', meta: '3 rows', pill: '3 rows', lines: BOOKS.map((b) => `${b.ID}  ${b.title}`) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T(), file: 'init', code: line('crud'),
      cap: 'The rows come back out of the table.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['{ "value": [', '  {"ID":201, …},', '  {"ID":251, …},', '  {"ID":271, …} ] }'] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T(), file: 'init', code: [],
      cap: 'alice gets the books. Every step on the way was a generic handler: no custom code was needed.' });
    return S;
  }
  if (k === 'create') {
    const NEW = { ID: 252, title: 'Eleonora', stock: 555, modifiedBy: 'alice' };
    const rows = [...BOOKS, NEW];
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books', '(ID, title, stock,', ' createdBy, …)', 'VALUES (?, ?, ?, ?, …)'] };
    S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ rows, fresh: [252] }), file: 'init', code: line('crud'),
      cap: 'The insert runs. The new row carries the managed fields too: <code>modifiedBy</code> is <code>alice</code>.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: ['{ "ID": 252,', '  "title": "Eleonora",', '  "createdBy": "alice", … }'] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T({ rows }), file: 'init', code: [],
      cap: 'alice gets the created book back, managed fields included. <code>Books</code> now has four rows.' });
    return S;
  }
  const rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 5, modifiedBy: 'alice' } : b));
  const sql = { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', 'SET stock = ?,', '  modifiedBy = ?, …', 'WHERE ID = ?'] };
  S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ rows, cells: { 201: ['stock', 'modifiedBy'] }, old: { 201: { stock: 12, modifiedBy: 'carol' } } }), file: 'init', code: line('crud'),
    cap: 'The update runs. In row 201, <code>stock</code> becomes 5, and <code>modifiedBy</code> changes from carol to alice although alice never sent it.' });
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['{ "ID": 201,', '  "stock": 5,', '  "modifiedBy": "alice", … }'] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T({ rows }), file: 'init', code: [],
    cap: 'alice gets the updated book back.' });
  return S;
}

export function mountAppService(stage) {
  const choices = stage.querySelector('#as-choices');
  const flow = new Flow(stage.querySelector('#as-flow'), { actors: ACTORS, label: 'A request through the generic handlers of an application service' });
  const code = codePanel(stage.querySelector('#as-code'), [
    { id: 'init', label: 'cds.ApplicationService', lang: 'js', code: INIT },
    { id: 'model', label: 'sample model', lang: 'cds', code: MODEL },
  ], { label: 'Generic handlers and the sample model' });
  const S = Object.fromEntries(['read', 'create', 'update', 'invalid'].map((x) => [x, steps(x)]));
  let k = 'create';
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Generic handlers' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#as-flow'));
  }
}
