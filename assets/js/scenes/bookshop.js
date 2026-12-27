// Scene for The Bookshop Sample (capire, get-started/bookshop), Node.js path.
// Requests reach CatalogService from three starting points the page uses: the browser
// (OData), test/requests.http (REST client) and cds repl (CAP-level API). The generic provider
// pushes queries down to the primary database; srv/cat-service.js adds the submitOrder
// action handler from "Custom Actions": an UPDATE first, then a SELECT to find out why it
// failed (404 or 409). Handler code is capire's.

import { mountFlowStage, TERMINAL } from './in-a-nutshell.js';
import { LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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

const JS = `import cds from '@sap/cds'
export class CatalogService extends cds.ApplicationService { init() {
  const { Books } = this.entities

  // Action handler for submitOrder
  this.on ('submitOrder', async req => {
    // Try to reduce the stock of the ordered book, the good case
    let { book:id, quantity=1 } = req.data
    let { affected } = await UPDATE.entity (Books,id)
      .with \`stock = stock - \${quantity}\`
      .where \`stock >= \${quantity}\`
    if (affected) return //> done, the update was successful

    // The update failed, let's check why, and respond accordingly...
    let exists = await SELECT.one\`stock\`.from(Books,id)
    if (!exists) req.error (404, \`Book #\${id} doesn't exist\`)
    else req.error (409, \`\${quantity} exceeds stock for book #\${id}\`, { id, quantity, ...exists })
  })

  return super.init()
}}`;

const ADMIN_JS = `import cds from '@sap/cds'
export class AdminService extends cds.ApplicationService { init() {

  /** Auto-fill integer primary keys, if necessary */
  this.before ('CREATE', 'Books', async req => {
    if (req.data.ID) return // skip if ID is already set
    let {id} = await SELECT.one\`max(ID) as id\`.from(req.target)
    req.data.ID = id + 4 // not safe, but ok for demo purposes
  })

  return super.init()
}}`;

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
const START_OF = { read: 'rest', repl: 'repl', order: 'rest', out: 'rest' };
const BS = 'https://cap.cloud.sap/docs/get-started/bookshop';

const START_INFO = {
  browser: { what: 'A browser opening one of the OData URLs that CatalogService serves, such as <code>/browse/Books</code>.',
    like: 'A customer reading the shop\'s catalogue through the window.', href: `${BS}#send-requests-from-browser` },
  rest: { what: 'A REST client, such as VS Code\'s REST Client, sending the requests in <code>test/requests.http</code>: a filtered read, or <code>submitOrder</code> as the mock user <code>bob</code>.',
    like: 'A customer handing in a filled-in order form.', href: `${BS}#custom-actions` },
  repl: { what: 'Your own JavaScript in <code>cds repl</code>. It calls the service with the same query API as the database, with no HTTP in between.',
    like: 'Phoning the shop from inside the building instead of walking up to the counter.',
    capire: 'It\'s a great way to explore and interact with our models, services, and data in an ad-hoc way.', href: `${BS}#querying-app-services` },
};
const INFO = {
  srv: { what: 'The service from <code>srv/cat-service.cds</code>, served at <code>/browse</code>. Generic providers serve its entity; <code>srv/cat-service.js</code> adds the handler for the custom action <code>submitOrder</code>.',
    like: 'A shop: the standard staff handle the usual jobs, and you add helpers for the special ones.', href: `${BS}#custom-logic` },
  generic: { what: 'CAP\'s built-in provider. It turns a request into a query and pushes it down to the database, with no code of yours.',
    like: 'Staff who know every standard job by heart.',
    capire: 'Simple service definitions in CDS are all we need to serve full-fledged OData services.', href: `${BS}#served-out-of-the-box` },
  order: { what: 'Your <code>on</code> handler for the custom action <code>submitOrder</code>, first part: it tries to lower the stock with one <code>UPDATE</code> that only applies where enough is left. If a row was affected, it is done.',
    like: 'A helper who only hands out books if there are enough on the shelf.',
    capire: 'While you <strong><em>can</em></strong> add custom handlers for standard CRUD events, you <strong><em>have to</em></strong> do so for custom actions defined in your service definitions, as they cannot be handled by generic providers.',
    code: "// Try to reduce the stock of the ordered book, the good case\nlet { book:id, quantity=1 } = req.data\nlet { affected } = await UPDATE.entity (Books,id)\n  .with `stock = stock - ${quantity}`\n  .where `stock >= ${quantity}`\nif (affected) return //> done, the update was successful", href: `${BS}#custom-actions` },
  check: { what: 'The same handler, second part: when no row was affected, it reads the book\'s stock to find out why, and answers 404 if the book doesn\'t exist, or 409 if the stock doesn\'t suffice.',
    like: 'When the shelf is empty, the helper checks the catalogue: is this book unknown, or just sold out?',
    code: "// The update failed, let's check why, and respond accordingly...\nlet exists = await SELECT.one`stock`.from(Books,id)\nif (!exists) req.error (404, `Book #${id} doesn't exist`)\nelse req.error (409, `${quantity} exceeds stock for book #${id}`, { id, quantity, ...exists })", href: `${BS}#custom-actions` },
  db: { what: 'The primary database, an in-memory SQLite database that <code>cds watch</code> deployed and filled from the CSV files.',
    like: 'The storeroom where the books really are.',
    capire: 'CAP services push down queries to the primary database whenever possible, to leverage its full power and performance for data-intensive operations.', href: `${BS}#querying-app-services` },
  table: { what: 'The Books table with four of its columns. The rows come from <code>db/data/sap.capire.bookshop-Books.csv</code>.',
    like: 'A shelf of index cards, one card per book.', code: 'ID  , title             , author_ID , genre_ID , stock\n201 , Wuthering Heights ,       101 ,       11 ,    12', href: `${BS}#add-initial-data` },
};

const actors = (k) => [
  { ...STARTS[START_OF[k]], grow: 1.05, min: 200, info: START_INFO[START_OF[k]] },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.0, info: INFO.srv, stations: [
    { id: 'generic', title: 'generic provider', code: 'serves CRUD', does: 'Turns OData requests into queries', info: INFO.generic },
    { id: 'order', title: 'on', code: "'submitOrder': UPDATE", does: 'Lowers the stock if enough is left', info: INFO.order },
    { id: 'check', title: 'on', code: "'submitOrder': SELECT", lane: 'out', does: 'Finds out why the update failed', info: INFO.check },
  ] },
  { id: 'db', kind: 'db', title: 'Primary database', sub: 'SQLite in-memory', grow: 2.2, min: 280, inCaption: 'Query in', outCaption: 'Rows out', info: INFO.db,
    table: { name: T, key: 'ID', columns: ['ID', 'title', 'genre_ID', 'stock'], rows: ROWS, info: INFO.table } },
];

function steps(k) {
  const tb = (x = {}) => ({ db: { rows: ROWS, ...x } });
  const S = [];
  if (k === 'read') {
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /browse/Books', lines: ['/browse/Books?', "$select=ID,title,author", "$filter=contains(author,'Bro')"] };
    const g = { user: { ...req, title: 'Sent' } };
    const res = ["201 Wuthering Heights", "    author 'Emily Brontë'", "207 Jane Eyre", "    author 'Charlotte Brontë'"];
    S.push({ at: 'user', token: req, tables: tb(), file: 'http', code: ['GET http://localhost:4004/browse/Books?', '&$select=ID,title,author', "&$filter=contains(author,'Bro')"],
      cap: 'The REST client sends capire\'s first request from <code>test/requests.http</code>: books whose <code>author</code> contains <code>Bro</code>.' });
    S.push({ at: 'generic', token: { title: 'query', meta: 'READ Books', pill: 'READ', lines: ['SELECT ID, title, author', 'from CatalogService.Books', "where contains(author,'Bro')"] }, ghosts: g, dim: ['order', 'check'], notes: { generic: 'Translates OData to a query', order: 'Not for READ', check: 'Not for READ' }, tables: tb(), file: 'cds', code: ['@readonly entity Books as projection on my.Books', 'author.name as author,'],
      cap: 'No code needed: the built-in generic provider parses the OData request and translates it into a query on the projection, where <code>author</code> is the denormalized <code>author.name</code>.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'pushed down', pill: 'pushed down', lines: [`FROM ${T}`, '  join Authors on author_ID', "contains 'Bro'"] }, ghosts: g, active: ['generic'], tables: tb({ hi: [201, 207] }), file: 'cds', code: ['author.name as author,'],
      cap: 'CAP services push down queries to the primary database whenever possible. Two books match: their authors are Emily and Charlotte Brontë.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: '2 rows', pill: '2 rows', lines: res }, ghosts: g, active: ['generic'], tables: tb(), file: 'cds', code: [],
      cap: 'Only the matching rows come back, with only the requested columns.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: [', ...res, ']'] }, ghosts: g, dim: ['order', 'check'], tables: tb(), file: 'http', code: [],
      cap: 'The generic provider returns the results as an OData response: two books, each with its author\'s name as a plain string.' });
    return S;
  }
  if (k === 'repl') {
    const run = { title: 'CatalogService', meta: '.read', pill: '.read', lines: ['await CatalogService', '  .read `ID, title, genre`', '  .from `Books`'] };
    const g = { user: { ...run, title: 'Ran' } };
    const out = ROWS.map((b) => `{ ID: ${b.ID}, title: '${b.title}', genre: '${GENRE[b.genre_ID]}' }`);
    S.push({ at: 'user', token: run, tables: tb(), file: 'repl', code: ["const CatalogService = await cds.connect.to ('CatalogService')", 'await CatalogService .read'],
      cap: 'In <code>cds repl</code> you connect to <code>CatalogService</code> and send it a CQL query, the same way as to the primary database. No HTTP is involved.' });
    S.push({ at: 'generic', token: { title: 'query', meta: 'CQN', pill: 'READ', lines: ['SELECT ID, title, genre', 'from CatalogService.Books'] }, ghosts: g, dim: ['order', 'check'], notes: { generic: 'Delegates to the database', order: 'Not for READ', check: 'Not for READ' }, tables: tb(), file: 'repl', code: ["let query = SELECT `ID, title` .from `Books`", 'await CatalogService.run (query)'],
      cap: 'All CAP services support querying out of the box, by uniform APIs centered on <code>srv.run(query)</code>. The service delegates the query to the database service.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'db.run', pill: 'db.run', lines: [`FROM ${T}`, '  join Genres on genre_ID', 'all 5 books'] }, ghosts: g, active: ['generic'], tables: tb({ hi: ROWS.map((r) => r.ID), cells: Object.fromEntries(ROWS.map((r) => [r.ID, ['genre_ID']])) }), file: 'repl', code: ["const db = await cds.connect.to ('db')", 'await db.run (query)'],
      cap: 'It is delegated to the primary database, as if you had called <code>db.run (query)</code> yourself. <code>genre</code> is <code>genre.name</code>, found through <code>genre_ID</code>.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: ROWS.map((b) => `${b.ID} ${b.title}, ${GENRE[b.genre_ID]}`) }, ghosts: g, active: ['generic'], tables: tb(), file: 'repl', code: [],
      cap: 'Five rows come back.' });
    S.push({ at: 'user:back', token: { title: 'result', meta: 'in the REPL', pill: 'result', lines: out }, ghosts: g, dim: ['order', 'check'], tables: tb(), file: 'repl', code: ['await CatalogService .read'],
      cap: 'The REPL prints the same results as the query against the database: an array of plain objects with <code>ID</code>, <code>title</code> and <code>genre</code>.' });
    return S;
  }
  // submitOrder from test/requests.http as bob
  const out = k === 'out';
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: ['/browse/submitOrder', 'Authorization: bob', '{ "book": 201, "quantity": 3 }'] };
  const g = { user: { ...req, title: 'Sent' } };
  const rows = out ? ROWS.map((b) => (b.ID === 201 ? { ...b, stock: 0 } : b)) : ROWS;
  const tbo = (x = {}) => ({ db: { rows, ...x } });
  S.push({ at: 'user', token: req, tables: tbo(), file: 'http', code: ['POST http://localhost:4004/browse/submitOrder', 'Authorization: Basic bob:', '"quantity": 3'],
    cap: out ? 'Four orders of 3 later, book 201 has no stock left. The same request is sent a fifth time, as capire suggests: "until stock is depleted".' : 'The REST client sends <code>submitOrder</code> as the mock user <code>bob</code>: 3 copies of book 201. The action requires an authenticated user.' });
  S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'submitOrder', lines: [['event', "'submitOrder'"], ['data', '{book: 201, quantity: 3}']] }, ghosts: g, dim: ['generic'], notes: { generic: 'Can\'t handle actions', order: 'Your handler runs' }, tables: tbo(), file: 'js', code: ["this.on ('submitOrder'", 'let { book:id, quantity=1 } = req.data'],
    cap: 'Custom actions can\'t be handled by generic providers, so your <code>on</code> handler runs. It reads <code>book</code> as <code>id</code>, and <code>quantity</code>, which defaults to 1.' });
  const sql = { title: 'UPDATE', meta: 'pushed down', pill: 'UPDATE', lines: [`UPDATE ${T}`, 'SET stock = stock - 3', 'WHERE ID = 201', 'AND stock >= 3'], em: [3] };
  const upd = ['let { affected } = await UPDATE.entity (Books,id)', '.with `stock = stock - ${quantity}`', '.where `stock >= ${quantity}`'];
  if (!out) {
    const after = ROWS.map((b) => (b.ID === 201 ? { ...b, stock: 9 } : b));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: { db: { rows: after, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }, file: 'js', code: upd,
      cap: 'The update runs in the database. Book 201 has 12, at least 3, so its <code>stock</code> goes from 12 to 9.' });
    S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 1', lines: ['1'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, active: ['order'], tables: { db: { rows: after } }, file: 'js', code: ['if (affected) return'],
      cap: 'One row was affected, so the handler returns: "done, the update was successful".' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'success', lines: ['no error'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, dim: ['check'], notes: { check: 'Not needed' }, tables: { db: { rows: after } }, file: 'http', code: [],
      cap: 'The order went through. capire suggests sending it repeatedly until the stock is depleted.' });
    return S;
  }
  const ran = { ...g, db: { ...sql, title: 'Ran', em: [] } };
  S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: tbo({ hi: [201] }), file: 'js', code: upd,
    cap: 'Book 201 has 0 in stock, less than 3. The <code>where</code> clause matches no row, and nothing changes.' });
  S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 0', lines: ['0'] }, ghosts: ran, active: ['order'], tables: tbo(), file: 'js', code: ['if (affected) return'],
    cap: 'No row was affected, so the handler goes on to check why.' });
  S.push({ at: 'check', token: { title: 'SELECT.one', meta: 'stock', pill: 'exists?', lines: ['SELECT.one`stock`', '  .from(Books,201)', '→ { stock: 0 }'], em: [2] }, ghosts: ran, active: ['order'], tables: tbo({ hi: [201] }), file: 'js', code: ['let exists = await SELECT.one`stock`.from(Books,id)'],
    cap: 'It reads the book\'s <code>stock</code>. The book exists, with stock 0, so the stock was the problem.' });
  S.push({ at: 'user:back', token: { title: 'Error response', meta: '409', pill: '409', lines: ['3 exceeds stock', 'for book #201'] }, ghosts: ran, active: ['check'], tables: tbo(), file: 'js', code: ['else req.error (409'],
    cap: 'So <code>req.error (409, …)</code> sends the client status 409 with the message <code>3 exceeds stock for book #201</code>, plus <code>{ id, quantity, ...exists }</code>.' });
  return S;
}

const SIMPLE = {
  read: [
    'The REST client asks for books whose author\'s name contains "Bro".',
    'No code needed: CAP\'s built-in helper turns the request into a database question.',
    'The database does the searching itself. Two books match, both by Brontë sisters.',
    'Only the two matching books come back, with only the asked-for columns.',
    'The client gets the two books with their authors\' names.',
  ],
  repl: [
    'In the REPL you ask the service for books, with no web request at all.',
    'The service takes the question the same way the database would.',
    'It passes the question on to the database.',
    'Five books come back.',
    'The REPL prints the books with their genres.',
  ],
  order: [
    'Bob orders 3 copies of book 201.',
    'CAP has no built-in way to handle an order, so your helper takes it.',
    'There are 12 copies, enough for 3, so the count goes down to 9.',
    'One row changed, so the helper is done.',
    'The order went through.',
  ],
  out: [
    'After four orders, book 201 has no copies left. Bob orders 3 again.',
    'Your order helper takes it.',
    'There are 0 copies, not enough, so nothing changes.',
    'No row changed, so the helper looks into why.',
    'It finds the book, with no copies left.',
    'Bob gets error 409: 3 is more than the stock of book 201.',
  ],
};

/* ----- lab: send your own request ----- */
const AUTHORS = { 101: 'Emily Brontë', 107: 'Charlotte Brontë', 150: 'Edgar Allan Poe', 170: 'Richard Carpenter' };
function httpFor(v) {
  if (v.request === 'read') return `### CatalogService.read Books\nGET http://localhost:4004/browse/Books?\n&$select=ID,title,author\n&$filter=contains(author,'${v.term}')`;
  return `### CatalogService.submitOrder()\nPOST http://localhost:4004/browse/submitOrder\nContent-Type: application/json\n${v.user === 'bob' ? 'Authorization: Basic bob:\n' : ''}\n${String(v.body).trim()}`;
}

function simulate(v) {
  const s201 = v.stock201;
  if (s201 === '' || !Number.isInteger(s201) || s201 < 0) throw new LabError('Give the stock of book 201 as a whole number of 0 or more, like 12.');
  const rows = ROWS.map((b) => (b.ID === 201 ? { ...b, stock: s201 } : b));
  const tb = (x = {}) => ({ db: { rows, ...x } });
  const anon = v.user !== 'bob';
  const S = [];
  if (v.request === 'read') {
    if (String(v.body).trim()) throw new LabError('A GET request has no body here. Clear the body, or pick submitOrder.');
    const term = String(v.term);
    if (!term.trim()) throw new LabError('Type some letters to search for in the author\'s name, like Bro.');
    if (/['"\\]/.test(term)) throw new LabError('Leave quotes and backslashes out of the search text: escaping in OData URLs isn\'t modelled here.');
    const hit = rows.filter((b) => AUTHORS[b.author_ID].includes(term));
    const hitCi = rows.filter((b) => AUTHORS[b.author_ID].toLowerCase().includes(term.toLowerCase()));
    if (hit.length !== hitCi.length) throw new LabError('Whether contains() ignores upper and lower case depends on the database, and capire doesn\'t say. Type the letters exactly as in the names, like Bro or Poe.');
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /browse/Books', lines: ['/browse/Books?', '$select=ID,title,author', `$filter=contains(author,'${term}')`], em: [2] };
    const g = { user: { ...req, title: 'Sent', em: [] } };
    const res = hit.flatMap((b) => [`${b.ID} ${b.title}`, `    author '${AUTHORS[b.author_ID]}'`]);
    S.push({ at: 'user', token: req, tables: tb(), file: 'http', code: ['GET http://localhost:4004/browse/Books?', '&$select=ID,title,author', '&$filter=contains(author'],
      cap: `The client asks for books whose <code>author</code> contains <code>${term}</code>${anon ? '. <code>CatalogService.Books</code> has no <code>@requires</code>, and in development unrestricted services aren\'t authenticated, so no login is needed' : ''}.`, simple: `The client asks for books whose author's name contains "${term}".` });
    S.push({ at: 'generic', token: { title: 'query', meta: 'READ Books', pill: 'READ', lines: ['SELECT ID, title, author', 'from CatalogService.Books', `where contains(author,'${term}')`] }, ghosts: g, dim: ['order', 'check'], notes: { generic: 'Translates OData to a query', order: 'Not for READ', check: 'Not for READ' }, tables: tb(), file: 'cds', code: ['@readonly entity Books as projection on my.Books', 'author.name as author,'],
      cap: 'The generic provider translates the OData request into a query on the projection, where <code>author</code> is <code>author.name</code>.', simple: 'CAP\'s built-in helper turns the request into a database question.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'pushed down', pill: 'pushed down', lines: [`FROM ${T}`, '  join Authors on author_ID', `contains '${term}'`] }, ghosts: g, active: ['generic'], tables: tb({ hi: hit.map((b) => b.ID) }), file: 'cds', code: ['author.name as author,'],
      cap: hit.length ? `The query is pushed down to the database. ${hit.length} book${hit.length === 1 ? '' : 's'} match${hit.length === 1 ? 'es' : ''}: ${[...new Set(hit.map((b) => AUTHORS[b.author_ID]))].join(', ')}.` : 'The query is pushed down to the database. No author\'s name contains that text, so no row matches.',
      simple: hit.length ? `The database searches. ${hit.length} book${hit.length === 1 ? '' : 's'} match${hit.length === 1 ? 'es' : ''}.` : 'The database searches and finds nothing.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: `${hit.length} rows`, pill: `${hit.length} rows`, lines: res.length ? res : ['(none)'] }, ghosts: g, active: ['generic'], tables: tb(), file: 'cds', code: [],
      cap: 'Only the matching rows come back, with only the requested columns.', simple: 'Only the matching books come back.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: [', ...(res.length ? res : []), ']'] }, ghosts: g, dim: ['order', 'check'], tables: tb(), file: 'http', code: [],
      cap: `The client gets ${hit.length} book${hit.length === 1 ? '' : 's'}.`, simple: `The client gets ${hit.length} book${hit.length === 1 ? '' : 's'}.` });
    return { steps: S, outcome: `200 OK: ${hit.length} books`, http: httpFor(v) };
  }
  const body = parseJson(v.body, 'The request body');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('Send one JSON object, like { "book": 201, "quantity": 3 }.');
  const extra = Object.keys(body).filter((x) => !['book', 'quantity'].includes(x));
  if (extra.length) throw new LabError(`submitOrder only has the parameters book and quantity, not ${extra.join(', ')}.`);
  if (!Number.isInteger(body.book)) throw new LabError('Give book as a whole number, like 201.');
  if ('quantity' in body && (!Number.isInteger(body.quantity) || body.quantity < 1)) throw new LabError('Give quantity as a whole number of 1 or more, or leave it out. capire\'s handler doesn\'t check other values, so they aren\'t modelled here.');
  const id = body.book, q = 'quantity' in body ? body.quantity : 1;
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: ['/browse/submitOrder', anon ? '(no Authorization)' : 'Authorization: bob', JSON.stringify(body).replace(/,/g, ', ').replace(/:/g, ': ').replace(/^\{/, '{ ').replace(/\}$/, ' }')], em: [2] };
  const g = { user: { ...req, title: 'Sent', em: [] } };
  S.push({ at: 'user', token: req, tables: tb(), file: 'http', code: ['POST http://localhost:4004/browse/submitOrder', ...(anon ? [] : ['Authorization: Basic bob:']), '"book"'],
    cap: `The REST client sends <code>submitOrder</code>${anon ? ' without an <code>Authorization</code> header' : ' as <code>bob</code>'}: book ${id}${'quantity' in body ? `, quantity ${q}` : ', no quantity'}.`,
    simple: `${anon ? 'Someone who isn\'t logged in' : 'Bob'} orders ${q} ${q === 1 ? 'copy' : 'copies'} of book ${id}.` });
  if (anon) {
    S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'anonymous', lines: [['event', "'submitOrder'"], ['user', 'anonymous']] }, ghosts: g, dim: ['generic', 'order', 'check'], notes: { order: 'Not run' }, tables: tb(), file: 'cds', code: ["@requires: 'authenticated-user'"],
      cap: '<code>submitOrder</code> has <code>@requires: \'authenticated-user\'</code>, so the anonymous user is rejected due to missing authentication, before your handler runs.', simple: 'Only logged-in users may order, so the order helper never sees it.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401 Unauthorized'] }, ghosts: g, dim: ['generic', 'order', 'check'], tables: tb(), file: 'cds', code: ["@requires: 'authenticated-user'"],
      cap: 'The client gets <code>401</code>. The table is unchanged.', simple: 'The answer is "not logged in". Nothing changed.' });
    return { steps: S, outcome: '401 Unauthorized', http: httpFor(v) };
  }
  S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'submitOrder', lines: [['event', "'submitOrder'"], ['data', `{book: ${id}${'quantity' in body ? `, quantity: ${q}` : ''}}`]] }, ghosts: g, dim: ['generic'], notes: { generic: 'Can\'t handle actions', order: 'Your handler runs' }, tables: tb(), file: 'js', code: ["this.on ('submitOrder'", 'let { book:id, quantity=1 } = req.data'],
    cap: `Custom actions can't be handled by generic providers, so your <code>on</code> handler runs.${'quantity' in body ? '' : ' No quantity was sent, so <code>quantity=1</code> applies.'}`, simple: `CAP has no built-in way to handle an order, so your helper takes it${'quantity' in body ? '' : ', counting one copy because no number was sent'}.` });
  const found = rows.find((b) => b.ID === id);
  const sql = { title: 'UPDATE', meta: 'pushed down', pill: 'UPDATE', lines: [`UPDATE ${T}`, `SET stock = stock - ${q}`, `WHERE ID = ${id}`, `AND stock >= ${q}`], em: [3] };
  const ran = { ...g, db: { ...sql, title: 'Ran', em: [] } };
  const upd = ['let { affected } = await UPDATE.entity (Books,id)', '.with `stock = stock - ${quantity}`', '.where `stock >= ${quantity}`'];
  if (found && found.stock >= q) {
    const after = rows.map((b) => (b.ID === id ? { ...b, stock: b.stock - q } : b));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: { db: { rows: after, cells: { [id]: ['stock'] }, old: { [id]: { stock: found.stock } } } }, file: 'js', code: upd,
      cap: `Book ${id} has ${found.stock}, at least ${q}, so its <code>stock</code> goes from ${found.stock} to ${found.stock - q}.`, simple: `There are ${found.stock} copies, enough for ${q}, so the count goes down to ${found.stock - q}.` });
    S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 1', lines: ['1'] }, ghosts: ran, active: ['order'], tables: { db: { rows: after } }, file: 'js', code: ['if (affected) return'],
      cap: 'One row was affected, so the handler returns: the update was successful.', simple: 'One row changed, so the helper is done.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'success', lines: ['no error'] }, ghosts: ran, dim: ['check'], notes: { check: 'Not needed' }, tables: { db: { rows: after } }, file: 'http', code: [],
      cap: 'The order went through.', simple: 'The order went through.' });
    return { steps: S, outcome: `OK: book ${id} stock ${found.stock} → ${found.stock - q}`, http: httpFor(v) };
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: tb(found ? { hi: [id] } : {}), file: 'js', code: upd,
    cap: found ? `Book ${id} has ${found.stock}, less than ${q}. The <code>where</code> clause matches no row, and nothing changes.` : `There is no book ${id}, so the <code>UPDATE</code> matches no row and nothing changes.`,
    simple: found ? (found.stock ? `There are only ${found.stock} copies, not enough for ${q}, so nothing changes.` : 'There are no copies left, so nothing changes.') : `There is no book ${id}, so nothing changes.` });
  S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 0', lines: ['0'] }, ghosts: ran, active: ['order'], tables: tb(), file: 'js', code: ['if (affected) return'],
    cap: 'No row was affected, so the handler goes on to check why.', simple: 'No row changed, so the helper looks into why.' });
  S.push({ at: 'check', token: { title: 'SELECT.one', meta: 'stock', pill: 'exists?', lines: ['SELECT.one`stock`', `  .from(Books,${id})`, found ? `→ { stock: ${found.stock} }` : '→ undefined'], em: [2] }, ghosts: ran, active: ['order'], tables: tb(found ? { hi: [id] } : {}), file: 'js', code: ['let exists = await SELECT.one`stock`.from(Books,id)'],
    cap: found ? `It reads the book's <code>stock</code>: book ${id} exists, with stock ${found.stock}.` : `It reads the book's <code>stock</code>, but there is no book ${id}, so nothing comes back.`,
    simple: found ? `The book is there, with ${found.stock} ${found.stock === 1 ? 'copy' : 'copies'}.` : `There is no book ${id} at all.` });
  if (!found) {
    S.push({ at: 'user:back', token: { title: 'Error response', meta: '404', pill: '404', lines: [`Book #${id}`, "doesn't exist"] }, ghosts: ran, active: ['check'], tables: tb(), file: 'js', code: ['if (!exists) req.error (404'],
      cap: `So <code>req.error (404, …)</code> sends status 404 with the message <code>Book #${id} doesn't exist</code>.`, simple: `The answer is error 404: there is no book ${id}.` });
    return { steps: S, outcome: `404: Book #${id} doesn't exist`, http: httpFor(v) };
  }
  S.push({ at: 'user:back', token: { title: 'Error response', meta: '409', pill: '409', lines: [`${q} exceeds stock`, `for book #${id}`] }, ghosts: ran, active: ['check'], tables: tb(), file: 'js', code: ['else req.error (409'],
    cap: `So <code>req.error (409, …)</code> sends status 409 with the message <code>${q} exceeds stock for book #${id}</code>, plus <code>{ id, quantity, ...exists }</code>.`,
    simple: `The answer is error 409: ${q} is more than the stock of book ${id}.` });
  return { steps: S, outcome: `409: ${q} exceeds stock for book #${id}`, http: httpFor(v) };
}

const DEFAULTS = { request: 'order', term: 'Bro', body: '{ "book": 201, "quantity": 3 }', user: 'bob', stock201: 12 };
const PRESETS = [
  { label: 'Order 3 of book 201', values: {}, expect: 'OK: book 201 stock 12 → 9', note: '12 is at least 3, so one row is affected.' },
  { label: 'Stock run out', values: { stock201: 0 }, expect: '409: 3 exceeds stock for book #201', note: 'capire: send the request repeatedly until stock is depleted and an according error returned.' },
  { label: 'Order the last 3', values: { stock201: 3 }, expect: 'OK: book 201 stock 3 → 0', note: 'The condition is <code>stock &gt;= quantity</code>, so 3 of 3 still works.' },
  { label: 'Book that isn\'t there', values: { body: '{ "book": 999, "quantity": 1 }' }, expect: '404: Book #999 doesn\'t exist', note: 'The <code>SELECT.one</code> finds no book, so the handler answers 404.' },
  { label: 'No quantity sent', values: { body: '{ "book": 201 }' }, expect: 'OK: book 201 stock 12 → 11', note: '<code>quantity=1</code> in the handler is the default when none is sent.' },
  { label: 'Order without logging in', values: { user: 'nobody' }, expect: '401 Unauthorized', note: '<code>@requires: \'authenticated-user\'</code> rejects the anonymous user.' },
  { label: 'Search authors for Poe', values: { request: 'read', body: '', term: 'Poe' }, expect: '200 OK: 2 books', note: 'The Raven and Eleonora are by Edgar Allan Poe.' },
  { label: 'Search authors for Bro', values: { request: 'read', body: '' }, expect: '200 OK: 2 books', note: 'capire\'s own request: the two Brontë books.' },
];

export function mountBookshop(stage) {
  const ctl = mountFlowStage(stage, {
    flow: '#bs-flow', choices: '#bs-choices', code: '#bs-code', codeLabel: 'Service, handlers and requests',
    files: [
      { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: CDS },
      { id: 'js', label: 'srv/cat-service.js', lang: 'js', code: JS, caption: 'capire shows the submitOrder handler; the class around it is written like capire\'s srv/admin-service.js.' },
      { id: 'admin', label: 'srv/admin-service.js', lang: 'js', code: ADMIN_JS },
      { id: 'http', label: 'test/requests.http', lang: 'http', code: HTTP },
      { id: 'repl', label: 'cds repl', lang: 'js', code: REPL },
    ],
    actors, actorKey: (k) => START_OF[k], steps, keys: ['read', 'repl', 'order', 'out'], start: 'read', scroll: true, simple: SIMPLE,
    skins: (k) => (START_OF[k] === 'repl' ? { user: { icon: TERMINAL } } : {}),
    label: 'A request travelling through CatalogService to the Books table and back', name: 'Bookshop request flow',
    lab: {
      summary: 'Change the request, the payload, the user and the stock',
      intro: 'Pick a request, edit the search text or the JSON body, choose who sends it and how many copies of book 201 are left, then run it.',
      fields: [
        { id: 'request', label: 'Request', type: 'select', options: [['order', 'POST submitOrder'], ['read', 'GET Books, filter by author']] },
        { id: 'user', label: 'Sent by', type: 'select', options: [['bob', 'bob, logged in'], ['nobody', 'nobody, not logged in']] },
        { id: 'term', label: 'Author contains', type: 'text', hint: 'For the GET: Bro, Poe, Carpenter…' },
        { id: 'stock201', label: 'Stock of book 201', type: 'number', hint: 'capire\'s data has 12' },
        { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 3, wide: true, hint: 'For submitOrder: book (201, 207, 251, 252, 271 exist) and quantity.' },
      ],
      defaults: DEFAULTS, presets: PRESETS, run: simulate,
      challenges: [
        { id: 'bs-404', title: 'Get a 404 out of submitOrder',
          task: 'Make <code>submitOrder</code> answer with status 404, as <code>bob</code>.',
          start: {}, check: (v, r) => (/^404:/.test(r.outcome) ? true : 'The answer is not a 404 yet.'),
          hint: 'The handler answers 404 when SELECT.one finds no book.',
          solution: { body: '{ "book": 999, "quantity": 1 }' },
          done: 'When no row is affected, the handler reads the book: <code>if (!exists) req.error (404, `Book #${id} doesn\'t exist`)</code>. Only a missing book gets 404; a book without enough stock gets 409.' },
        { id: 'bs-empty-shelf', title: 'Empty the shelf in one order',
          task: 'Book 201 has 12 in stock. Order so that its stock ends at exactly 0.',
          start: {}, outcome: 'OK: book 201 stock 12 → 0',
          hint: 'The UPDATE applies where stock >= quantity.',
          solution: { body: '{ "book": 201, "quantity": 12 }' },
          done: 'The condition is <code>stock &gt;= ${quantity}</code>, so ordering all 12 still affects one row, and the handler returns.' },
        { id: 'bs-default-qty', title: 'Order without a quantity',
          task: 'Send <code>submitOrder</code> for book 207 without a <code>quantity</code>, and see how many copies are taken.',
          start: {}, outcome: 'OK: book 207 stock 11 → 10',
          check: (v) => (String(v.body).includes('quantity') ? 'Leave quantity out of the body.' : true),
          hint: 'Look at how the handler destructures req.data.',
          solution: { body: '{ "book": 207 }' },
          done: '<code>let { book:id, quantity=1 } = req.data</code>: when the request has no <code>quantity</code>, the default 1 applies.' },
      ],
      labKey: (v) => (v.request === 'read' ? 'read' : 'order'),
      onLab: (r, v, code) => code.setCode('http', r.http),
      onReset: (code) => code.setCode('http', HTTP),
    },
  });
  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Who serves <code>GET /browse/Books</code> in the bookshop?', options: ['Your own READ handler', 'The generic provider', 'The browser'], answer: 1,
      why: 'Simple service definitions are all that\'s needed: built-in generic providers translate OData requests into SQL queries on the primary database.' },
    { q: 'Why does <code>submitOrder</code> need your <code>on</code> handler?', options: ['Actions can\'t be handled by generic providers', 'To make it faster', 'It doesn\'t'], answer: 0,
      why: 'capire: you <em>can</em> add custom handlers for CRUD events, but you <em>have to</em> for custom actions, as generic providers can\'t handle them.' },
    { q: 'Where does the filter <code>contains(author,\'Bro\')</code> run?', options: ['In your handler', 'In the browser', 'In the database'], answer: 2,
      why: 'CAP services push down queries to the primary database whenever possible.' },
    { q: 'Book 201 has 0 in stock and bob orders 3. What does bob get?', options: ['Status 409', 'Status 404', 'Stock becomes -3'], answer: 0,
      why: 'The <code>UPDATE</code> only applies <code>where stock &gt;= quantity</code>, so no row is affected. The handler then finds that the book exists and calls <code>req.error (409, …)</code>.' },
    { q: 'bob orders book 999, which isn\'t in the table. What does he get?', options: ['Status 409', 'Status 404', 'Success'], answer: 1,
      why: 'No row is affected, and <code>SELECT.one`stock`.from(Books,id)</code> finds nothing, so the handler calls <code>req.error (404, `Book #${id} doesn\'t exist`)</code>.' },
  ], { href: BS });
  return ctl;
}
