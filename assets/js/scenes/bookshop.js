// Scene for The Bookshop Sample (capire, get-started/bookshop), Node.js path.
// Requests reach CatalogService from three starting points the page uses: the browser
// (OData), test.http (REST client) and cds repl (CAP-level API). The generic provider
// pushes queries down to the primary database; srv/cat-service.js adds the after READ
// handler and the submitOrder action handler from "Custom Logic". Code is capire's.

import { mountFlowStage, TERMINAL } from './in-a-nutshell.js';

const CDS = `using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService @(odata:'/browse') {
  @readonly entity Books as projection on my.Books {
    *, // all fields with the following denormalizations:
    author.name as author,
    genre.name as genre,
  } excluding { createdBy, modifiedBy };
}

extend service CatalogService with {
  @requires: 'authenticated-user'
  action submitOrder ( book: Books:ID, quantity : Integer );
}`;

const JS = `const cds = require('@sap/cds')
class CatalogService extends cds.ApplicationService { init() {
  const { Books } = this.entities

  // After READ handler on Books to add discount info
  this.after ('READ', 'Books', results => results.forEach (book => {
    if (book.stock > 111) book.title += \` -- 11% discount!\`
  }))

  // Action handler for submitOrder
  this.on ('submitOrder', async req => {
    let { book:id, quantity } = req.data
    let affected = await UPDATE (Books,id)
      .with \`stock = stock - \${quantity}\`
      .where \`stock >= \${quantity}\`
    if (!affected) req.error \`\${quantity} exceeds stock for book #\${id}\`
  })

  return super.init()
}}
module.exports = { CatalogService }`;

const HTTP = `### CatalogService.read Books
GET http://localhost:4004/browse/Books?
&$select=ID,title,author
&$filter=contains(author,'Bro')

### CatalogService.submitOrder()
POST http://localhost:4004/browse/submitOrder
Content-Type: application/json
Authorization: Basic bob:

{
  "book": 201,
  "quantity": 3
}`;

const REPL = `cds repl ./

const CatalogService = await cds.connect.to ('CatalogService')
await CatalogService .read \`ID, title, genre\` .from \`Books\`

let query = SELECT \`ID, title\` .from \`Books\`
await CatalogService.run (query)

const db = await cds.connect.to ('db') // the primary database
await db.run (query)`;

const T = 'sap_capire_bookshop_Books';
const ROWS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101, genre_ID: 11, stock: 12 },
  { ID: 207, title: 'Jane Eyre', author_ID: 107, genre_ID: 11, stock: 11 },
  { ID: 251, title: 'The Raven', author_ID: 150, genre_ID: 16, stock: 333 },
  { ID: 252, title: 'Eleonora', author_ID: 150, genre_ID: 15, stock: 555 },
  { ID: 271, title: 'Catweazle', author_ID: 170, genre_ID: 13, stock: 22 },
];
const GENRE = { 11: 'Drama', 13: 'Fantasy', 15: 'Romance', 16: 'Mystery' };

const STARTS = {
  browser: { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response' },
  rest: { id: 'user', kind: 'user', title: 'REST client', sub: 'test.http', outCaption: 'Sends a request', inCaption: 'Gets the response' },
  repl: { id: 'user', kind: 'app', title: 'Your code', sub: 'cds repl', outCaption: 'Runs a query', inCaption: 'Gets the result' },
};
const START_OF = { read: 'browser', repl: 'repl', order: 'rest', out: 'rest' };

const actors = (k) => [
  { ...STARTS[START_OF[k]], grow: 1.05, min: 200 },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.0, stations: [
    { id: 'generic', title: 'generic provider', code: 'serves CRUD' },
    { id: 'order', title: 'on', code: "'submitOrder'" },
    { id: 'after', title: 'after', code: "'READ', 'Books'", lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Primary database', sub: 'SQLite in-memory', grow: 2.2, min: 280, inCaption: 'Query in', outCaption: 'Rows out',
    table: { name: T, key: 'ID', columns: ['ID', 'title', 'genre_ID', 'stock'], rows: ROWS } },
];

function steps(k) {
  const tb = (x = {}) => ({ db: { rows: ROWS, ...x } });
  const S = [];
  if (k === 'read') {
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /browse/Books', lines: ['/browse/Books?', "$select=ID,title,author", "$filter=contains(author,'Bro')"] };
    const g = { user: { ...req, title: 'Sent' } };
    const res = ["201 Wuthering Heights", "    author 'Emily Brontë'", "207 Jane Eyre", "    author 'Charlotte Brontë'"];
    S.push({ at: 'user', token: req, tables: tb(), file: 'http', code: ['GET http://localhost:4004/browse/Books?', '$select=ID,title,author', "$filter=contains(author,'Bro')"],
      cap: 'The OData endpoints can be opened right in the browser. This one asks for books whose <code>author</code> contains <code>Bro</code>.' });
    S.push({ at: 'generic', token: { title: 'query', meta: 'READ Books', pill: 'READ', lines: ['SELECT ID, title, author', 'from CatalogService.Books', "where contains(author,'Bro')"] }, ghosts: g, dim: ['order'], notes: { generic: 'Translates OData to a query', order: 'Not for READ' }, tables: tb(), file: 'cds', code: ['@readonly entity Books as projection on my.Books', 'author.name as author'],
      cap: 'No code needed: the built-in generic provider translates the OData request into a query on the projection, where <code>author</code> is the denormalized <code>author.name</code>.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'pushed down', pill: 'pushed down', lines: [`FROM ${T}`, '  join Authors on author_ID', "WHERE name LIKE '%Bro%'"] }, ghosts: g, active: ['generic'], tables: tb({ hi: [201, 207] }), file: 'cds', code: ['author.name as author'],
      cap: 'CAP services push queries down to the primary database whenever possible. Two books match: their authors are Emily and Charlotte Brontë.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: '2 rows', pill: '2 rows', lines: res }, ghosts: g, active: ['generic'], tables: tb(), file: 'cds', code: [],
      cap: 'Only the matching rows come back, with only the requested columns.' });
    S.push({ at: 'after', token: { title: 'results', meta: '2 rows', pill: '2 rows', lines: res }, ghosts: g, notes: { after: 'No stock above 111' }, tables: tb(), file: 'js', code: ["this.after ('READ', 'Books'", 'if (book.stock > 111)'],
      cap: 'Your <code>after READ</code> handler gets the results. Neither book has more than 111 in stock, so no title changes.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: [', ...res, ']'] }, ghosts: g, tables: tb(), file: 'http', code: [],
      cap: 'The browser gets two books, each with its author\'s name as a plain string.' });
    return S;
  }
  if (k === 'repl') {
    const run = { title: 'CatalogService', meta: '.read', pill: '.read', lines: ['await CatalogService', '  .read `ID, title, genre`', '  .from `Books`'] };
    const g = { user: { ...run, title: 'Ran' } };
    const out = ROWS.map((b) => (b.stock > 111 ? `{ ID: ${b.ID}, title: '${b.title} -- 11% discount!', … }` : `{ ID: ${b.ID}, title: '${b.title}', … }`));
    S.push({ at: 'user', token: run, tables: tb(), file: 'repl', code: ["const CatalogService = await cds.connect.to ('CatalogService')", 'await CatalogService .read'],
      cap: 'In <code>cds repl</code> you connect to <code>CatalogService</code> and query it with CQL, the same way as the primary database. No HTTP is involved.' });
    S.push({ at: 'generic', token: { title: 'query', meta: 'CQN', pill: 'READ', lines: ['SELECT ID, title, genre', 'from CatalogService.Books'] }, ghosts: g, dim: ['order'], notes: { generic: 'Delegates to the database', order: 'Not for READ' }, tables: tb(), file: 'repl', code: ["let query = SELECT `ID, title` .from `Books`", 'await CatalogService.run (query)'],
      cap: 'All CAP services support querying with the same API. A service\'s <code>run</code> passes the query on to the database.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'db.run', pill: 'db.run', lines: [`FROM ${T}`, '  join Genres on genre_ID', 'all 5 books'] }, ghosts: g, active: ['generic'], tables: tb({ hi: ROWS.map((r) => r.ID), cells: Object.fromEntries(ROWS.map((r) => [r.ID, ['genre_ID']])) }), file: 'repl', code: ["const db = await cds.connect.to ('db')", 'await db.run (query)'],
      cap: 'It\'s delegated to the primary database, as if you had called <code>db.run (query)</code> yourself. <code>genre</code> is <code>genre.name</code>, found through <code>genre_ID</code>.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: ROWS.map((b) => `${b.ID} ${b.title}, ${GENRE[b.genre_ID]}`) }, ghosts: g, active: ['generic'], tables: tb(), file: 'repl', code: [],
      cap: 'Five rows come back.' });
    S.push({ at: 'after', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: ROWS.map((b) => `${b.ID} ${b.title}${b.stock > 111 ? ' -- 11% discount!' : ''}`), em: [2, 3] }, ghosts: g, notes: { after: 'Runs here too' }, tables: tb(), file: 'js', code: ["this.after ('READ', 'Books'", 'if (book.stock > 111)'],
      cap: 'Handlers registered with the service run for this local call too. The Raven and Eleonora have more than 111 in stock and get the discount note.' });
    S.push({ at: 'user:back', token: { title: 'result', meta: 'in the REPL', pill: 'result', lines: out, em: [2, 3] }, ghosts: g, tables: tb(), file: 'repl', code: ['await CatalogService .read'],
      cap: 'The REPL prints an array of plain objects, each with <code>ID</code>, <code>title</code> and <code>genre</code>. capire\'s own REPL output, run before the custom logic was added, has the same rows without the discount notes.' });
    return S;
  }
  // submitOrder from test.http as bob
  const out = k === 'out';
  const stock = out ? 0 : 12;
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: ['/browse/submitOrder', 'Authorization: bob', '{ "book": 201, "quantity": 3 }'] };
  const g = { user: { ...req, title: 'Sent' } };
  const rows = out ? ROWS.map((b) => (b.ID === 201 ? { ...b, stock: 0 } : b)) : ROWS;
  const tbo = (x = {}) => ({ db: { rows, ...x } });
  S.push({ at: 'user', token: req, tables: tbo(), file: 'http', code: ['POST http://localhost:4004/browse/submitOrder', 'Authorization: Basic bob:', '"quantity": 3'],
    cap: out ? 'Four orders of 3 later, book 201 has no stock left. <code>test.http</code> sends the same request a fifth time.' : '<code>test.http</code> sends <code>submitOrder</code> as the mock user <code>bob</code>: 3 copies of book 201. The action requires an authenticated user.' });
  S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'submitOrder', lines: [['event', "'submitOrder'"], ['data', '{book: 201, quantity: 3}']] }, ghosts: g, dim: ['generic'], notes: { generic: 'Can\'t handle actions', order: 'Your handler runs' }, tables: tbo(), file: 'js', code: ["this.on ('submitOrder'", 'let { book:id, quantity } = req.data'],
    cap: 'Actions can\'t be handled by generic providers, so your <code>on</code> handler runs. It reads <code>book</code> as <code>id</code>, and <code>quantity</code>.' });
  const sql = { title: 'UPDATE', meta: 'pushed down', pill: 'UPDATE', lines: [`UPDATE ${T}`, 'SET stock = stock - 3', 'WHERE ID = 201', 'AND stock >= 3'], em: [3] };
  if (!out) {
    const after = ROWS.map((b) => (b.ID === 201 ? { ...b, stock: 9 } : b));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: { db: { rows: after, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }, file: 'js', code: ['let affected = await UPDATE (Books,id)', '.with `stock = stock - ${quantity}`', '.where `stock >= ${quantity}`'],
      cap: 'The update runs in the database. Book 201 has 12, at least 3, so its <code>stock</code> goes from 12 to 9.' });
    S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 1', lines: ['1'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, active: ['order'], tables: { db: { rows: after } }, file: 'js', code: ['if (!affected)'],
      cap: 'One row was affected, so no error is recorded.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'success', lines: ['no error'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, dim: ['after'], notes: { after: 'Not for submitOrder' }, tables: { db: { rows: after } }, file: 'http', code: [],
      cap: 'The order went through. capire suggests sending it repeatedly until the stock runs out.' });
    return S;
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: tbo({ hi: [201] }), file: 'js', code: ['let affected = await UPDATE (Books,id)', '.where `stock >= ${quantity}`'],
    cap: 'Book 201 has 0 in stock, less than 3. The <code>where</code> clause matches no row, and nothing changes.' });
  S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 0', lines: ['0'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, active: ['order'], tables: tbo(), file: 'js', code: ['if (!affected) req.error'],
    cap: 'No row was affected, so <code>req.error</code> records an error.' });
  S.push({ at: 'user:back', token: { title: 'Error response', meta: 'req.error', pill: 'error', lines: ['3 exceeds stock', 'for book #201'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, dim: ['after'], notes: { after: 'Not for submitOrder' }, tables: tbo(), file: 'js', code: ['if (!affected) req.error'],
    cap: 'The client gets an error with the handler\'s message: <code>3 exceeds stock for book #201</code>.' });
  return S;
}

export function mountBookshop(stage) {
  return mountFlowStage(stage, {
    flow: '#bs-flow', choices: '#bs-choices', code: '#bs-code', codeLabel: 'Service, handlers and requests',
    files: [
      { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: CDS },
      { id: 'js', label: 'srv/cat-service.js', lang: 'js', code: JS },
      { id: 'http', label: 'test.http', lang: 'http', code: HTTP },
      { id: 'repl', label: 'cds repl', lang: 'js', code: REPL },
    ],
    actors, actorKey: (k) => START_OF[k], steps, keys: ['read', 'repl', 'order', 'out'], start: 'read', scroll: true,
    skins: (k) => (START_OF[k] === 'repl' ? { user: { icon: TERMINAL } } : {}),
    label: 'A request travelling through CatalogService to the Books table and back', name: 'Bookshop request flow',
  });
}

