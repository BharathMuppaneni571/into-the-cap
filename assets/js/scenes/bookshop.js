// Scene for The Bookshop Sample (capire, get-started/bookshop), Node.js path.
// Requests reach CatalogService from three starting points the page uses: the browser
// (OData), test.http (REST client) and cds repl (CAP-level API). The generic provider
// pushes queries down to the primary database; srv/cat-service.js adds the after READ
// handler and the submitOrder action handler from "Custom Logic". Code is capire's.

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
const BS = 'https://cap.cloud.sap/docs/get-started/bookshop';

const START_INFO = {
  browser: { what: 'A browser opening one of the OData URLs that CatalogService serves, such as <code>/browse/Books</code>.',
    like: 'A customer reading the shop\'s catalogue through the window.', href: `${BS}#send-requests-from-browser` },
  rest: { what: 'A REST client sending the requests in <code>test.http</code>, here <code>submitOrder</code> as the mock user <code>bob</code>.',
    like: 'A customer handing in a filled-in order form.', href: `${BS}#custom-actions` },
  repl: { what: 'Your own JavaScript in <code>cds repl</code>. It calls the service with the same query API as the database, with no HTTP in between.',
    like: 'Phoning the shop from inside the building instead of walking up to the counter.',
    capire: 'It\'s a great way to explore and interact with our models, services, and data in an ad-hoc way.', href: `${BS}#querying-app-services` },
};
const INFO = {
  srv: { what: 'The service from <code>srv/cat-service.cds</code>, served at <code>/browse</code>. Generic providers serve its entity; <code>srv/cat-service.js</code> adds two handlers.',
    like: 'A shop: the standard staff handle the usual jobs, and you add helpers for the special ones.', href: `${BS}#custom-logic` },
  generic: { what: 'CAP\'s built-in provider. It turns a request into a query and pushes it down to the database, with no code of yours.',
    like: 'Staff who know every standard job by heart.',
    capire: 'Simple service definitions in CDS are all we need to serve full-fledged OData services.', href: `${BS}#served-out-of-the-box` },
  order: { what: 'Your <code>on</code> handler for the custom action <code>submitOrder</code>. It lowers the stock only where enough is left, and records an error when no row was affected.',
    like: 'A helper who only hands out books if there are enough on the shelf.',
    code: "this.on ('submitOrder', async req => {\n  let { book:id, quantity } = req.data\n  let affected = await UPDATE (Books,id)\n    .with `stock = stock - ${quantity}`\n    .where `stock >= ${quantity}`\n  if (!affected) req.error `${quantity} exceeds stock for book #${id}`\n})", href: `${BS}#custom-actions` },
  after: { what: 'Your <code>after READ</code> handler. It gets the results and adds <code> -- 11% discount!</code> to the title of each book with more than 111 in stock.',
    like: 'A sticker added to some books on their way out. The book on the shelf stays as it is.',
    code: "this.after ('READ', 'Books', results => results.forEach (book => {\n  if (book.stock > 111) book.title += ` -- 11% discount!`\n}))", href: `${BS}#custom-logic` },
  db: { what: 'The primary database, an in-memory SQLite database that <code>cds watch</code> deployed and filled from the CSV files.',
    like: 'The storeroom where the books really are.',
    capire: 'CAP services push down queries to the primary database whenever possible, to leverage its full power and performance for data-intensive operations.', href: `${BS}#querying-app-services` },
  table: { what: 'The Books table with four of its columns. The rows come from <code>db/data/sap.capire.bookshop-Books.csv</code>.',
    like: 'A shelf of index cards, one card per book.', code: 'ID  , title             , author_ID , genre_ID , stock\n201 , Wuthering Heights ,       101 ,       11 ,    12', href: `${BS}#add-initial-data` },
};

const actors = (k) => [
  { ...STARTS[START_OF[k]], grow: 1.05, min: 200, info: START_INFO[START_OF[k]] },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.0, info: INFO.srv, stations: [
    { id: 'generic', title: 'generic provider', code: 'serves CRUD', info: INFO.generic },
    { id: 'order', title: 'on', code: "'submitOrder'", info: INFO.order },
    { id: 'after', title: 'after', code: "'READ', 'Books'", lane: 'out', info: INFO.after },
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

const SIMPLE = {
  read: [
    'The browser asks for books whose author\'s name contains "Bro".',
    'No code needed: CAP\'s built-in helper turns the request into a database question.',
    'The database does the searching itself. Two books match, both by Brontë sisters.',
    'Only the two matching books come back, with only the asked-for columns.',
    'Your helper checks for books with lots of copies. Neither has more than 111, so nothing changes.',
    'The browser gets the two books with their authors\' names.',
  ],
  repl: [
    'In the REPL you ask the service for books, with no web request at all.',
    'The service takes the question the same way the database would.',
    'It passes the question on to the database.',
    'Five books come back.',
    'Your helper still runs: two books with lots of copies get a discount note.',
    'The REPL prints the books.',
  ],
  order: [
    'Bob orders 3 copies of book 201.',
    'CAP has no built-in way to handle an order, so your helper takes it.',
    'There are 12 copies, enough for 3, so the count goes down to 9.',
    'One row changed, so there is no error.',
    'The order went through.',
  ],
  out: [
    'After four orders, book 201 has no copies left. Bob orders 3 again.',
    'Your order helper takes it.',
    'There are 0 copies, not enough, so nothing changes.',
    'No row changed, so the helper records an error.',
    'Bob gets the message: 3 is more than the stock of book 201.',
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
    const out = hit.flatMap((b) => [`${b.ID} ${b.title}${b.stock > 111 ? ' -- 11% discount!' : ''}`, `    author '${AUTHORS[b.author_ID]}'`]);
    const disc = hit.filter((b) => b.stock > 111);
    S.push({ at: 'user', token: req, tables: tb(), file: 'http', code: ['GET http://localhost:4004/browse/Books?', '$select=ID,title,author', '$filter=contains(author'],
      cap: `The browser asks for books whose <code>author</code> contains <code>${term}</code>${anon ? '. <code>Books</code> needs no login, so who sends it doesn\'t matter here' : ''}.`, simple: `The browser asks for books whose author's name contains "${term}".` });
    S.push({ at: 'generic', token: { title: 'query', meta: 'READ Books', pill: 'READ', lines: ['SELECT ID, title, author', 'from CatalogService.Books', `where contains(author,'${term}')`] }, ghosts: g, dim: ['order'], notes: { generic: 'Translates OData to a query', order: 'Not for READ' }, tables: tb(), file: 'cds', code: ['@readonly entity Books as projection on my.Books', 'author.name as author'],
      cap: 'The generic provider translates the OData request into a query on the projection, where <code>author</code> is <code>author.name</code>.', simple: 'CAP\'s built-in helper turns the request into a database question.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'pushed down', pill: 'pushed down', lines: [`FROM ${T}`, '  join Authors on author_ID', `contains '${term}'`] }, ghosts: g, active: ['generic'], tables: tb({ hi: hit.map((b) => b.ID) }), file: 'cds', code: ['author.name as author'],
      cap: hit.length ? `The query is pushed down to the database. ${hit.length} book${hit.length === 1 ? '' : 's'} match${hit.length === 1 ? 'es' : ''}: ${[...new Set(hit.map((b) => AUTHORS[b.author_ID]))].join(', ')}.` : 'The query is pushed down to the database. No author\'s name contains that text, so no row matches.',
      simple: hit.length ? `The database searches. ${hit.length} book${hit.length === 1 ? '' : 's'} match${hit.length === 1 ? 'es' : ''}.` : 'The database searches and finds nothing.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: `${hit.length} rows`, pill: `${hit.length} rows`, lines: res.length ? res : ['(none)'] }, ghosts: g, active: ['generic'], tables: tb(), file: 'cds', code: [],
      cap: 'Only the matching rows come back, with only the requested columns.', simple: 'Only the matching books come back.' });
    S.push({ at: 'after', token: { title: 'results', meta: `${hit.length} rows`, pill: `${hit.length} rows`, lines: out.length ? out : ['(none)'], em: out.map((l, i) => (l.includes('discount') ? i : -1)).filter((i) => i >= 0) }, ghosts: g, notes: { after: disc.length ? `${disc.length} get the note` : 'No stock above 111' }, tables: tb(), file: 'js', code: ["this.after ('READ', 'Books'", 'if (book.stock > 111)'],
      cap: disc.length ? `Your <code>after READ</code> handler adds <code> -- 11% discount!</code> to ${disc.map((b) => b.title).join(' and ')}: more than 111 in stock.` : 'Your <code>after READ</code> handler finds no book with more than 111 in stock, so no title changes.',
      simple: disc.length ? 'Books with lots of copies get a discount note.' : 'No book has more than 111 copies, so nothing changes.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: [', ...out, ']'] }, ghosts: g, tables: tb(), file: 'http', code: [],
      cap: `The browser gets ${hit.length} book${hit.length === 1 ? '' : 's'}.`, simple: `The browser gets ${hit.length} book${hit.length === 1 ? '' : 's'}.` });
    return { steps: S, outcome: `200 OK: ${hit.length} books, ${disc.length} discounted`, http: httpFor(v) };
  }
  const body = parseJson(v.body, 'The request body');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('Send one JSON object, like { "book": 201, "quantity": 3 }.');
  const extra = Object.keys(body).filter((x) => !['book', 'quantity'].includes(x));
  if (extra.length) throw new LabError(`submitOrder only has the parameters book and quantity, not ${extra.join(', ')}.`);
  if (!Number.isInteger(body.book)) throw new LabError('Give book as a whole number, like 201.');
  if (!Number.isInteger(body.quantity) || body.quantity < 1) throw new LabError('Give quantity as a whole number of 1 or more. capire\'s handler doesn\'t check other values, so they aren\'t modelled here.');
  const { book: id, quantity: q } = body;
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: ['/browse/submitOrder', anon ? '(no Authorization)' : 'Authorization: bob', `{ "book": ${id}, "quantity": ${q} }`], em: [2] };
  const g = { user: { ...req, title: 'Sent', em: [] } };
  S.push({ at: 'user', token: req, tables: tb(), file: 'http', code: ['POST http://localhost:4004/browse/submitOrder', ...(anon ? [] : ['Authorization: Basic bob:']), '"quantity"'],
    cap: `<code>test.http</code> sends <code>submitOrder</code>${anon ? ' without an <code>Authorization</code> header' : ' as <code>bob</code>'}: book ${id}, quantity ${q}.`,
    simple: `${anon ? 'Someone who isn\'t logged in' : 'Bob'} orders ${q} ${q === 1 ? 'copy' : 'copies'} of book ${id}.` });
  if (anon) {
    S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'anonymous', lines: [['event', "'submitOrder'"], ['user', 'anonymous']] }, ghosts: g, dim: ['generic', 'order', 'after'], notes: { order: 'Not run' }, tables: tb(), file: 'cds', code: ["@requires: 'authenticated-user'"],
      cap: '<code>submitOrder</code> has <code>@requires: \'authenticated-user\'</code>, so the anonymous user is rejected due to missing authentication, before your handler runs.', simple: 'Only logged-in users may order, so the order helper never sees it.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401 Unauthorized'] }, ghosts: g, dim: ['generic', 'order', 'after'], tables: tb(), file: 'cds', code: ["@requires: 'authenticated-user'"],
      cap: 'The client gets <code>401</code>. The table is unchanged.', simple: 'The answer is "not logged in". Nothing changed.' });
    return { steps: S, outcome: '401 Unauthorized', http: httpFor(v) };
  }
  S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'submitOrder', lines: [['event', "'submitOrder'"], ['data', `{book: ${id}, quantity: ${q}}`]] }, ghosts: g, dim: ['generic'], notes: { generic: 'Can\'t handle actions', order: 'Your handler runs' }, tables: tb(), file: 'js', code: ["this.on ('submitOrder'", 'let { book:id, quantity } = req.data'],
    cap: 'Actions can\'t be handled by generic providers, so your <code>on</code> handler runs.', simple: 'CAP has no built-in way to handle an order, so your helper takes it.' });
  const found = rows.find((b) => b.ID === id);
  const sql = { title: 'UPDATE', meta: 'pushed down', pill: 'UPDATE', lines: [`UPDATE ${T}`, `SET stock = stock - ${q}`, `WHERE ID = ${id}`, `AND stock >= ${q}`], em: [3] };
  const ran = { ...g, db: { ...sql, title: 'Ran', em: [] } };
  const upd = ['let affected = await UPDATE (Books,id)', '.with `stock = stock - ${quantity}`', '.where `stock >= ${quantity}`'];
  if (found && found.stock >= q) {
    const after = rows.map((b) => (b.ID === id ? { ...b, stock: b.stock - q } : b));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: { db: { rows: after, cells: { [id]: ['stock'] }, old: { [id]: { stock: found.stock } } } }, file: 'js', code: upd,
      cap: `Book ${id} has ${found.stock}, at least ${q}, so its <code>stock</code> goes from ${found.stock} to ${found.stock - q}.`, simple: `There are ${found.stock} copies, enough for ${q}, so the count goes down to ${found.stock - q}.` });
    S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 1', lines: ['1'] }, ghosts: ran, active: ['order'], tables: { db: { rows: after } }, file: 'js', code: ['if (!affected)'],
      cap: 'One row was affected, so no error is recorded.', simple: 'One row changed, so there is no error.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'success', lines: ['no error'] }, ghosts: ran, dim: ['after'], notes: { after: 'Not for submitOrder' }, tables: { db: { rows: after } }, file: 'http', code: [],
      cap: 'The order went through.', simple: 'The order went through.' });
    return { steps: S, outcome: `OK: book ${id} stock ${found.stock} → ${found.stock - q}`, http: httpFor(v) };
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: tb(found ? { hi: [id] } : {}), file: 'js', code: upd,
    cap: found ? `Book ${id} has ${found.stock}, less than ${q}. The <code>where</code> clause matches no row, and nothing changes.` : `There is no book ${id}, so the <code>UPDATE</code> matches no row and nothing changes.`,
    simple: found ? (found.stock ? `There are only ${found.stock} copies, not enough for ${q}, so nothing changes.` : 'There are no copies left, so nothing changes.') : `There is no book ${id}, so nothing changes.` });
  S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 0', lines: ['0'] }, ghosts: ran, active: ['order'], tables: tb(), file: 'js', code: ['if (!affected) req.error'],
    cap: 'No row was affected, so <code>req.error</code> records an error.', simple: 'No row changed, so the helper records an error.' });
  S.push({ at: 'user:back', token: { title: 'Error response', meta: 'req.error', pill: 'error', lines: [`${q} exceeds stock`, `for book #${id}`] }, ghosts: ran, dim: ['after'], notes: { after: 'Not for submitOrder' }, tables: tb(), file: 'js', code: ['if (!affected) req.error'],
    cap: `The client gets an error with the handler's message: <code>${q} exceeds stock for book #${id}</code>${found ? '' : '. The handler only checks <code>affected</code>, so a missing book gets the same message'}.`,
    simple: `The answer is an error: ${q} is more than the stock of book ${id}.` });
  return { steps: S, outcome: `Error: ${q} exceeds stock for book #${id}`, http: httpFor(v) };
}

const DEFAULTS = { request: 'order', term: 'Bro', body: '{ "book": 201, "quantity": 3 }', user: 'bob', stock201: 12 };
const PRESETS = [
  { label: 'Order 3 of book 201', values: {}, expect: 'OK: book 201 stock 12 → 9', note: '12 is at least 3, so one row is affected.' },
  { label: 'Stock run out', values: { stock201: 0 }, expect: 'Error: 3 exceeds stock for book #201', note: 'capire: send the order repeatedly until the stock is depleted and an error comes back.' },
  { label: 'Order the last 3', values: { stock201: 3 }, expect: 'OK: book 201 stock 3 → 0', note: 'The condition is <code>stock &gt;= quantity</code>, so 3 of 3 still works.' },
  { label: 'Book that isn\'t there', values: { body: '{ "book": 999, "quantity": 1 }' }, expect: 'Error: 1 exceeds stock for book #999', note: 'The handler only looks at <code>affected</code>, so a missing book gets the same message.' },
  { label: 'Order without logging in', values: { user: 'nobody' }, expect: '401 Unauthorized', note: '<code>@requires: \'authenticated-user\'</code> rejects the anonymous user.' },
  { label: 'Search authors for Poe', values: { request: 'read', body: '', term: 'Poe' }, expect: '200 OK: 2 books, 2 discounted', note: 'The Raven (333) and Eleonora (555) are by Poe, and both have more than 111 in stock.' },
  { label: 'Search authors for Bro', values: { request: 'read', body: '' }, expect: '200 OK: 2 books, 0 discounted', note: 'capire\'s own request: the two Brontë books, neither over 111.' },
];

export function mountBookshop(stage) {
  const ctl = mountFlowStage(stage, {
    flow: '#bs-flow', choices: '#bs-choices', code: '#bs-code', codeLabel: 'Service, handlers and requests',
    files: [
      { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: CDS },
      { id: 'js', label: 'srv/cat-service.js', lang: 'js', code: JS },
      { id: 'http', label: 'test.http', lang: 'http', code: HTTP },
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
    { q: 'Book 201 has 0 in stock and bob orders 3. What changes in the table?', options: ['Nothing', 'Stock becomes -3'], answer: 0,
      why: 'The <code>UPDATE</code> only applies <code>where stock &gt;= quantity</code>, so no row is affected and <code>req.error</code> records the error.' },
  ], { href: BS });
  return ctl;
}
