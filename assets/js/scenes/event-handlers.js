// Scene: a request from the user's browser travels through CatalogService
// (before, on: authorize, on: generic handler, after) to the Books table and back.
// Handler code is capire's (node.js/core-services: srv.on, before, after; srv.on (request)).
// Phase rules follow capire's srv.handle pseudocode and the Event Handlers guide.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'Whoever calls the service. Here it is a browser that sends OData requests over HTTP, like <code>GET /odata/v4/catalog/Books</code>.',
      like: 'A customer at a shop counter who hands in an order slip and waits for the answer.' } },
  {
    id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.75,
    info: { what: 'Your service. CAP serves it out of the box, and <code>srv/cat-service.js</code> adds your own handlers to it. Every request goes through three phases: before, on and after.',
      like: 'A shop with three desks in a row: a checker, a clerk who does the work, and a packer.',
      capire: 'Methods <code>.on</code>, <code>.before</code>, <code>.after</code> refer to corresponding phases during request processing.', href: 'https://cap.cloud.sap/docs/node.js/core-services#srv-on-before-after' },
    stations: [
      { id: 'before', title: 'before', code: "'UPDATE', Books", does: 'Checks the stock when a book is updated',
        info: { what: 'A handler that runs before the <code>on</code> handlers. This one only runs when a book is updated, and checks that <code>stock</code> isn\'t below 0.',
          like: 'A checker at the door. It can stop a bad order slip, but it never fills the order itself.',
          capire: 'Use this method to register handlers to run before <code>.on</code> handlers, frequently used for validating user input.',
          code: "this.before ('UPDATE',Books, req => {\n  const { stock } = req.data\n  if (stock < 0) req.error `${{ stock }} must be >= ${0}`\n})", href: 'https://cap.cloud.sap/docs/node.js/core-services#srv-on-before-after' } },
      { id: 'auth', title: 'on', code: "'*', authorize", does: 'Checks that the user is logged in',
        info: { what: 'An <code>on</code> handler for every event (<code>\'*\'</code>). It was registered first, so it runs first. It lets logged-in users through by calling <code>next()</code> and rejects everyone else.',
          like: 'The first clerk in a line. If they don\'t pass your slip along, nobody behind them ever sees it.',
          capire: 'When processing requests, <code>.on(request)</code> handlers are executed in sequence on a first-come-first-serve basis: Starting with the first registered one, each in the chain can decide to call subsequent handlers via <code>next()</code> or not, hence breaking the chain.',
          code: "this.on ('*', function authorize (req,next) {\n  if (!req.user.is('authenticated-user')) return req.reject('FORBIDDEN')\n  else return next()\n})", href: 'https://cap.cloud.sap/docs/node.js/core-services#srv-on-before-after' } },
      { id: 'generic', title: 'on', code: 'generic handler', does: 'Reads or writes Books in the database',
        info: { what: 'CAP\'s built-in handler. It serves create, read, update and delete for you by turning the request into a query on the database.',
          like: 'A kitchen that already knows every standard recipe, so you only write the special ones.',
          capire: '<code>on</code> handlers run instead of the generic/default handlers.', href: 'https://cap.cloud.sap/docs/node.js/core-services#srv-on-before-after' } },
      { id: 'after', title: 'after', code: "'READ', Books", lane: 'out', does: 'Adds a discount to books it reads',
        info: { what: 'A handler that runs after the <code>on</code> handlers and gets their results. This one adds <code>discount = \'11%\'</code> to books with a lot of stock, only in the data sent back.',
          like: 'Gift wrap added at the packing desk. The item on the shelf stays as it is.',
          capire: '<code>after</code> handlers run after the <code>on</code> handlers, and get the result set as input.',
          code: "this.after ('READ', Books, books => {\n  for (let b of books) if (b.stock > 111) b.discount = '11%'\n})", href: 'https://cap.cloud.sap/docs/node.js/core-services#srv-on-before-after' } },
    ],
  },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The primary database, which CAP calls <code>cds.db</code>. The generic handler sends it queries and gets rows back.',
      like: 'The storeroom behind the shop.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'The table for the <code>Books</code> entity. Each row is one book.', like: 'A shelf of index cards, one card per book.' } } },
];

/* ----- tokens ----- */
const httpReq = (method, path, body = [], extra = []) => ({
  title: 'HTTP request', meta: method, pill: `${method} ${path.replace('/odata/v4/catalog', '')}`,
  lines: ['/odata/v4/\u200bcatalog', path.replace('/odata/v4/catalog', ''), ...body, ...extra],
});
const reqTok = (event, rows, em = []) => ({ title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', `'${event}'`], ['target', 'Books'], ...rows], em });
const bookLine = (b) => `${b.ID}  stock ${b.stock}`;
const sent = (tok) => ({ ...tok, title: 'Sent' });


/* ----- simple words: one plain caption per step ----- */
const SIMPLE = {
  read: [
    'The browser asks the shop for the list of books.',
    'CAP wraps the question into a request called <code>req</code>. The checker at the door only checks updates, so it waves this one through.',
    'The first clerk sees a logged-in user, alice, and passes the request on.',
    'CAP\'s built-in handler knows how to read books, so it turns the request into a database question.',
    'The database finds all three books.',
    'The three books come back out of the database.',
    'On the way out, books with lots of stock get a discount label. Only the answer changes, not the table.',
    'The browser gets the list of books, with the discount labels.',
  ],
  create: [
    'The browser sends a new book to add.',
    'CAP calls this a CREATE. The checker at the door only checks updates, so it waves it through.',
    'The first clerk sees alice is logged in and passes it on.',
    'The built-in handler knows how to add a book and turns it into a database insert.',
    'The new book is saved as a fourth row.',
    'The saved book comes back out.',
    'The packer only gift wraps reads, so nothing happens here.',
    'The browser hears back that the book was created.',
  ],
  update: [
    'The browser asks to change the stock of book 201 to 5.',
    'The checker at the door checks updates: 5 is fine, so it lets it pass.',
    'No problems so far, so the clerk passes it on.',
    'The built-in handler turns it into a database update.',
    'Book 201\'s stock changes from 12 to 5 in the table.',
    'The changed book comes back out.',
    'The packer only gift wraps reads, so nothing happens here.',
    'The browser gets the changed book back.',
  ],
  invalid: [
    'The browser asks to set the stock of book 201 to -1.',
    'The checker at the door looks at the stock.',
    'Stock can\'t be below 0, so the checker writes down an error.',
    'Because there is an error, CAP stops right here and sends it back. The database is never touched.',
  ],
  anonymous: [
    'Someone who isn\'t logged in asks for the books.',
    'The checker at the door only checks updates, so it waves it through.',
    'The first clerk sees nobody is logged in and refuses.',
    'The clerk never passes it on, so the kitchen and the database never see it. The answer is FORBIDDEN.',
  ],
};

/* ----- the lab: build your own request and handlers ----- */
function implFor(o) {
  const L = ["const cds = require('@sap/cds')", 'class CatalogService extends cds.ApplicationService { init() {', '  const { Books } = this.entities', ''];
  if (o.authorize) L.push('  // Authorization check -> shadowing all other handlers registered below', "  this.on ('*', function authorize (req,next) {", "    if (!req.user.is('authenticated-user')) return req.reject('FORBIDDEN')", '    else return next()', '  })', '');
  if (o.validate) L.push("  this.before ('UPDATE',Books, req => {", '    const { stock } = req.data', '    if (stock < 0) req.error `${{ stock }} must be >= ${0}`', '  })', '');
  if (o.discount) L.push("  this.after ('READ', Books, books => {", `    for (let b of books) if (b.stock > ${o.threshold}) b.discount = '11%'`, '  })', '');
  L.push('  return super.init()', '}}', 'module.exports = CatalogService');
  return L.join('\n');
}

const COLS = ['ID', 'title', 'stock'];
function simulate(o) {
  const tables = (extra = {}) => ({ db: { rows: BOOKS, ...extra } });
  const m = String(o.path).trim().match(/^\/odata\/v4\/catalog\/Books(?:\((\d+)\))?$/);
  if (!m) throw new LabError('Use /odata/v4/catalog/Books, or /odata/v4/catalog/Books(201) for one book. This example only has the Books entity.');
  const key = m[1] !== undefined ? Number(m[1]) : null;
  const method = o.method;
  const anon = o.user === 'anonymous';
  const event = { GET: 'READ', POST: 'CREATE', PATCH: 'UPDATE', DELETE: 'DELETE' }[method];
  const short = m[0].replace('/odata/v4/catalog', '');
  if ((method === 'PATCH' || method === 'DELETE') && key === null) throw new LabError(`${method} needs one book: add the key, for example /Books(201).`);
  if (method === 'POST' && key !== null) throw new LabError('POST creates a new book: send it to /odata/v4/catalog/Books, without a key.');
  const body = (method === 'POST' || method === 'PATCH') ? parseJson(o.body, 'The request body') : undefined;
  if ((method === 'GET' || method === 'DELETE') && String(o.body).trim()) throw new LabError(`${method} requests don't have a body here. Clear the body, or pick POST or PATCH.`);
  if (body !== undefined && (typeof body !== 'object' || Array.isArray(body) || body === null)) throw new LabError('The body must be one JSON object, like { "stock": 5 }.');
  if (body) {
    const extra = Object.keys(body).filter((k) => !COLS.includes(k));
    if (extra.length) throw new LabError(`Books only has ID, title and stock in this example, not ${extra.join(', ')}.`);
    if ('stock' in body && !Number.isInteger(body.stock)) throw new LabError('Make stock a whole number, like 5 or -1. Other values aren\'t modelled here.');
    if ('title' in body && typeof body.title !== 'string') throw new LabError('Make title a string, like "Eleonora".');
    if ('ID' in body && !Number.isInteger(body.ID)) throw new LabError('Make ID a whole number, like 252.');
  }
  const found = key === null ? null : BOOKS.find((b) => b.ID === key);
  if (key !== null && !found) throw new LabError(`There is no book ${key}. Pick 201, 251 or 271: this simulation doesn't model missing rows.`);
  if (method === 'POST') {
    if (!body || !('ID' in body)) throw new LabError('Send an ID for the new book, for example { "ID": 252, "title": "Eleonora", "stock": 555 }. Generated keys aren\'t modelled here.');
    if (BOOKS.some((b) => b.ID === body.ID)) throw new LabError(`Book ${body.ID} already exists. Duplicate keys aren't modelled here: pick a new ID such as 252.`);
  }
  if (method === 'PATCH' && 'ID' in body) throw new LabError('Leave ID out of a PATCH body. The key is in the URL.');
  if (method === 'PATCH' && !Object.keys(body).length) throw new LabError('Put at least one field to change in the body, like { "stock": 5 }.');

  const bodyLines = body ? JSON.stringify(body, null, 1).split('\n').map((l) => l.replace(/^ /, '  ')) : [];
  const req = httpReq(method, m[0], bodyLines, anon ? ['(not logged in)'] : []);
  const g = { user: sent(req) };
  const who = anon ? ['user', 'anonymous'] : ['user', "'alice'"];
  const steps = [];
  const skipNote = (st) => `Not for ${event}, skipped`;
  steps.push({ at: 'user', token: req, tables: tables(), code: [], cap: `The browser sends <code>${method} ${short}</code>${anon ? ' without logging in' : ''}.`, simple: `The browser sends a ${method} request${anon ? ' without logging in' : ''}.` });

  // before phase
  const beforeRuns = o.validate && event === 'UPDATE';
  if (beforeRuns) {
    const bad = 'stock' in body && body.stock < 0;
    steps.push({ at: 'before', token: reqTok(event, [['data', JSON.stringify(body)]], [2]), ghosts: g, notes: { before: bad ? 'Records an error' : 'Runs: no error' }, tables: tables(), code: ['const { stock } = req.data', 'if (stock < 0)'],
      cap: bad ? `Before phase: <code>stock</code> is ${body.stock}, below 0, so <code>req.error()</code> records an error in <code>req.errors</code>.` : `Before phase: the <code>.before</code> handler for <code>UPDATE</code> runs. ${'stock' in body ? `<code>stock</code> is ${body.stock}, not below 0` : 'There is no <code>stock</code> in <code>req.data</code>, and <code>undefined &lt; 0</code> is false'}, so it records no error.`,
      simple: bad ? 'The checker sees stock below 0 and writes down an error.' : 'The checker looks at the stock and finds nothing wrong.' });
    if (bad) {
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'req.reject()', pill: 'error', lines: ['{ "error": {', '  "message":', '  "… must be >= 0" } }'] }, ghosts: g, dim: ['auth', 'generic', 'after'], notes: { before: 'Recorded an error', auth: 'Skipped', generic: 'Skipped', after: 'Skipped' }, tables: tables(), code: [],
        cap: '<code>req.errors</code> is set after the before phase, so the request is rejected. The on and after phases never run, and the table is untouched.',
        simple: 'Because of the error, CAP stops and sends it back. The database is never touched.' });
      return { steps, outcome: 'Error: stock must be >= 0', code: implFor(o), summary: 'The before handler stopped it.' };
    }
  } else {
    steps.push({ at: 'before', token: reqTok(event, [who], [2]), ghosts: g, notes: { before: o.validate ? skipNote() : 'Not registered' }, tables: tables(), code: [],
      cap: o.validate ? `Before phase: the only <code>.before</code> handler is for <code>UPDATE</code>, so nothing runs for <code>${event}</code>.` : 'Before phase: no <code>.before</code> handler is registered.',
      simple: o.validate ? 'The checker only checks updates, so it waves this one through.' : 'There is no checker at the door, so nothing happens here.' });
  }

  // on phase: authorize first (registered first)
  if (o.authorize) {
    if (anon) {
      steps.push({ at: 'auth', token: reqTok(event, [['user', 'anonymous']], [2]), ghosts: g, notes: { auth: 'Rejects' }, tables: tables(), code: ['function authorize', "return req.reject('FORBIDDEN')"],
        cap: 'On phase: <code>authorize</code> runs first. <code>req.user</code> isn\'t an <code>authenticated-user</code>, so it returns <code>req.reject(\'FORBIDDEN\')</code>.', simple: 'The first clerk sees nobody is logged in and refuses.' });
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'FORBIDDEN', pill: 'FORBIDDEN', lines: ['{ "error": {', '  "code": "FORBIDDEN"', '} }'] }, ghosts: g, dim: ['generic', 'after'], notes: { auth: 'Rejected', generic: 'Shadowed: no next()', after: 'Skipped' }, tables: tables(), code: [],
        cap: '<code>authorize</code> never calls <code>next()</code>, so the generic handler below it is shadowed and the database is never asked.', simple: 'The clerk never passes it on, so the database never sees it.' });
      return { steps, outcome: 'FORBIDDEN', code: implFor(o), summary: 'The authorize handler stopped it.' };
    }
    steps.push({ at: 'auth', token: reqTok(event, [who], [2]), ghosts: g, notes: { auth: 'Calls next()' }, tables: tables(), code: ['function authorize', 'else return next()'],
      cap: 'On phase: <code>authorize</code> runs first. The user is an <code>authenticated-user</code>, so it calls <code>next()</code>.', simple: 'The first clerk sees a logged-in user and passes it on.' });
  } else {
    steps.push({ at: 'auth', token: reqTok(event, [who], [2]), ghosts: g, notes: { auth: 'Not registered' }, tables: tables(), code: [],
      cap: `On phase: no <code>authorize</code> handler is registered, so nothing checks the user here${anon ? ' and the anonymous request goes on' : ''}.`, simple: anon ? 'Nobody checks who is asking, so even a stranger gets through.' : 'Nobody checks who is asking here.' });
  }

  // generic handler and the database
  let sql, after, res, rows = BOOKS, dbT, status, resLines;
  if (event === 'READ') {
    const list = found ? [found] : BOOKS;
    sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ID, title, stock', 'FROM Books', ...(found ? ['WHERE ID = ?', `[${key}]`] : [])], em: found ? [3] : [] };
    dbT = tables({ hi: list.map((b) => b.ID) });
    res = list.map(bookLine);
    after = list.flatMap((b) => (o.discount && b.stock > o.threshold ? [bookLine(b), '  discount 11%'] : [bookLine(b)]));
    status = '200 OK';
    resLines = found ? after : [`value: ${list.length} books`, ...after];
  } else if (event === 'CREATE') {
    const NEW = { ID: body.ID, title: body.title ?? null, stock: body.stock ?? null };
    rows = [...BOOKS, NEW];
    const vals = COLS.filter((c) => c in body);
    sql = { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books', `(${vals.join(', ')})`, `VALUES (${vals.map(() => '?').join(', ')})`, `[${vals.map((c) => JSON.stringify(body[c]).replace(/"/g, "'")).join(', ')}]`], em: [3] };
    dbT = { db: { rows, fresh: [NEW.ID] } };
    res = [`{ ID: ${NEW.ID}, … }`];
    after = res;
    status = '201 Created';
    resLines = bodyLines;
  } else if (event === 'UPDATE') {
    const changed = { ...found, ...body };
    rows = BOOKS.map((b) => (b.ID === key ? changed : b));
    const sets = Object.keys(body);
    sql = { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', `SET ${sets.map((c) => `${c} = ?`).join(', ')}`, 'WHERE ID = ?', `[${[...sets.map((c) => JSON.stringify(body[c]).replace(/"/g, "'")), key].join(', ')}]`], em: [3] };
    const old = {}; sets.forEach((c) => { old[c] = found[c]; });
    dbT = { db: { rows, cells: { [key]: sets }, old: { [key]: old } } };
    res = [`{ ID: ${key},`, ...sets.map((c) => `  ${c}: ${JSON.stringify(body[c]).replace(/"/g, "'")},`), '  … }'];
    after = res;
    status = '200 OK';
    resLines = res;
  } else {
    sql = { title: 'SQL', meta: 'to cds.db', pill: 'DELETE', lines: ['DELETE FROM Books', 'WHERE ID = ?', `[${key}]`], em: [2] };
    dbT = { db: { rows: BOOKS, struck: [key] } };
    rows = BOOKS.filter((b) => b.ID !== key);
    res = ['(no content)'];
    after = res;
    status = '204 No Content';
    resLines = ['(no body)'];
  }
  const g2 = { ...g, db: { ...sql, em: [] } };
  steps.push({ at: 'generic', token: reqTok(event, [['query', { READ: 'SELECT from Books', CREATE: 'INSERT into Books', UPDATE: 'UPDATE Books', DELETE: 'DELETE from Books' }[event]]], [2]), ghosts: g, notes: { generic: `Serves ${event} for you` }, tables: tables(), code: o.authorize ? ['else return next()'] : [],
    cap: `${o.authorize ? '<code>next()</code> hands <code>req</code> down the interceptor stack to' : 'The on phase goes straight to'} the generic handler, which serves <code>${event}</code>.`, simple: `CAP's built-in handler knows how to do a ${event} and turns it into a database command.` });
  steps.push({ at: 'db', token: sql, ghosts: g, active: ['generic'], tables: dbT, code: [],
    cap: { READ: `The query runs on the database. ${found ? `Row ${key} matches` : 'All three rows match'} and lights up.`, CREATE: `The insert runs on the database. A new row ${body?.ID} is stored.`, UPDATE: `The update runs on the database. Row ${key} changes.`, DELETE: `The delete runs on the database. Row ${key} is removed.` }[event],
    simple: { READ: 'The database finds the books.', CREATE: 'The new book is saved in the table.', UPDATE: 'The book is changed in the table.', DELETE: 'The book is taken out of the table.' }[event] });
  steps.push({ at: 'db:back', token: { title: 'req.results', meta: event === 'READ' ? `${res.length} row${res.length === 1 ? '' : 's'}` : event.toLowerCase(), pill: 'results', lines: res }, ghosts: g2, active: ['generic'], tables: { db: { rows } }, code: [],
    cap: 'The generic handler\'s outcome is stored in <code>req.results</code>.', simple: 'The result comes back out of the database.' });
  const discounted = event === 'READ' && o.discount;
  steps.push({ at: 'after', token: { title: 'req.results', meta: 'results', pill: 'results', lines: after }, ghosts: g2, notes: { after: discounted ? 'Adds a discount' : o.discount ? `Not for ${event}, skipped` : 'Not registered' }, tables: { db: { rows } }, code: discounted ? ['for (let b of books)'] : [],
    cap: discounted ? `After phase: the <code>.after</code> handler for <code>READ</code> gets the results. Books with <code>stock &gt; ${o.threshold}</code> get <code>discount = '11%'</code>.` : o.discount ? `After phase: the <code>.after</code> handler is for <code>READ</code>, so nothing runs for <code>${event}</code>.` : 'After phase: no <code>.after</code> handler is registered.',
    simple: discounted ? 'On the way out, books with lots of stock get a discount label.' : 'Nothing is added on the way out.' });
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: status, pill: status, lines: resLines }, ghosts: g2, tables: { db: { rows } }, code: [],
    cap: `The browser gets <code>${status}</code>.${discounted ? ' The table is unchanged: <code>discount</code> was only added to the outbound data.' : ''}`, simple: `The browser gets the answer: ${status}.` });
  return { steps, outcome: status, code: implFor(o) };
}

const LAB_DEFAULTS = { method: 'PATCH', path: '/odata/v4/catalog/Books(201)', body: '{ "stock": 5 }', user: 'alice', authorize: true, validate: true, discount: true, threshold: 111 };
const PRESETS = [
  { label: 'PATCH stock to -1', values: { body: '{ "stock": -1 }' }, expect: 'Error: stock must be >= 0', note: 'The <code>before</code> handler records an error, so the request stops before the on phase.' },
  { label: 'POST with stock -5', values: { method: 'POST', path: '/odata/v4/catalog/Books', body: '{ "ID": 252, "title": "Eleonora", "stock": -5 }' }, expect: '201 Created', note: 'The check is registered for <code>UPDATE</code> only, so a <code>CREATE</code> with negative stock gets through.' },
  { label: 'Not logged in', values: { method: 'GET', path: '/odata/v4/catalog/Books', body: '', user: 'anonymous' }, expect: 'FORBIDDEN', note: '<code>authorize</code> never calls <code>next()</code>.' },
  { label: 'Not logged in, no authorize', values: { method: 'GET', path: '/odata/v4/catalog/Books', body: '', user: 'anonymous', authorize: false }, expect: '200 OK', note: 'Without the handler, and with no restrictions in the model, nothing stops an anonymous read.' },
  { label: 'Not logged in, PATCH -1', values: { body: '{ "stock": -1 }', user: 'anonymous' }, expect: 'Error: stock must be >= 0', note: 'The before phase runs before the on phase, so the validation error comes before <code>authorize</code> is reached.' },
  { label: 'Discount over 200', values: { method: 'GET', path: '/odata/v4/catalog/Books', body: '', threshold: 200 }, expect: '200 OK', note: 'Both 333 and 222 are over 200, so two books get the discount.' },
  { label: 'DELETE book 271', values: { method: 'DELETE', path: '/odata/v4/catalog/Books(271)', body: '' }, expect: '204 No Content', note: 'No handler here is registered for <code>DELETE</code>, so only the generic handler runs.' },
];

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
  Object.entries(SIMPLE).forEach(([k, list]) => S[k].forEach((st, i) => { st.simple = list[i]; }));
  let steps = S.read;
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show('impl', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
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

  // manual controls: edit the request and the handlers, then run it
  mountLab(stage, {
    summary: 'Change the request, the user and the handlers',
    intro: 'Edit the request, pick who sends it, switch handlers on or off, then run it. The flow and the code follow what you set.',
    fields: [
      { id: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PATCH', 'DELETE'] },
      { id: 'path', label: 'URL path', type: 'text', hint: 'Books, or Books(201) for one book' },
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 3, wide: true, hint: 'For POST and PATCH. Books has ID, title and stock.' },
      { id: 'user', label: 'Sent by', type: 'select', options: [['alice', 'alice, logged in'], ['anonymous', 'nobody, not logged in']] },
      { id: 'threshold', label: 'Discount when stock is over', type: 'number' },
      { id: 'authorize', label: "Register <code>on ('*', authorize)</code>", type: 'toggle' },
      { id: 'validate', label: "Register <code>before ('UPDATE', Books)</code> stock check", type: 'toggle' },
      { id: 'discount', label: "Register <code>after ('READ', Books)</code> discount", type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'eh-through', title: 'Let stock -1 through',
        task: 'Make the <code>PATCH</code> with <code>{ "stock": -1 }</code> get a <code>200 OK</code>, without changing the request.',
        start: { body: '{ "stock": -1 }' }, outcome: '200 OK',
        check: (v) => (v.method === 'PATCH' && /"stock"\s*:\s*-1/.test(v.body) ? true : 'Keep the PATCH with stock -1: change the handlers, not the request.'),
        hint: 'Which handler records the error? Only registered handlers run.', solution: { body: '{ "stock": -1 }', validate: false },
        done: 'The stock check lives in the <code>before</code> handler. Unregistered, nothing in this example checks <code>stock</code>, so the generic handler writes -1.' },
      { id: 'eh-forbidden', title: 'Make the stranger hit authorize',
        task: 'Someone who isn\'t logged in sends a <code>PATCH</code> with <code>stock</code> -1 and gets the stock error. Make it end in <code>FORBIDDEN</code> instead, without changing the request or the user.',
        start: { body: '{ "stock": -1 }', user: 'anonymous' }, outcome: 'FORBIDDEN',
        check: (v) => (v.user === 'anonymous' && v.method === 'PATCH' && /"stock"\s*:\s*-1/.test(v.body) ? true : 'Keep the anonymous PATCH with stock -1.'),
        hint: 'The before phase runs before the on phase. What is left once nothing runs before <code>authorize</code>?', solution: { body: '{ "stock": -1 }', user: 'anonymous', validate: false },
        done: 'With errors after the before phase, the request is aborted before the on phase. Without the <code>before</code> handler, <code>authorize</code> is the first to see it and rejects it.' },
      { id: 'eh-one-discount', title: 'Discount exactly one book',
        task: 'Read all books with <code>GET /odata/v4/catalog/Books</code> so that exactly one book in the response gets <code>discount</code>.',
        start: { method: 'GET', path: '/odata/v4/catalog/Books', body: '' }, outcome: '200 OK',
        check: (v, r) => {
          if (v.method !== 'GET' || !/Books$/.test(String(v.path).trim())) return 'Read all books: GET /odata/v4/catalog/Books.';
          const out = r.steps.find((st) => st.at === 'after');
          const n = (out?.token?.lines || []).filter((l) => String(l).includes('discount')).length;
          return n === 1 ? true : `${n} books got the discount, not 1.`;
        },
        hint: 'The stocks are 12, 222 and 333. Pick a threshold only one of them is over.', solution: { method: 'GET', path: '/odata/v4/catalog/Books', body: '', threshold: 300 },
        done: '<code>after</code> handlers get the result set as input. Only the book with stock 333 is over 300, and the table itself is unchanged.' },
    ],
    run: (v) => {
      if (v.threshold === '' || !Number.isFinite(v.threshold)) throw new LabError('Give the discount a number, like 111.');
      return simulate(v);
    },
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('impl', r.code);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { code.setCode('impl', IMPL); choices.querySelector('[data-sc="read"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A request is a <code>PATCH</code> with <code>stock: -1</code>. Which phase stops it here?', options: ['before', 'on', 'after'], answer: 0,
      why: 'The <code>before</code> handler records an error with <code>req.error()</code>. If there are errors after the before phase, the request is aborted, so the on and after phases never run.' },
    { q: 'What happens to handlers registered below an <code>on</code> handler that doesn\'t call <code>next()</code>?', options: ['They run anyway', 'They never run', 'They run after it'], answer: 1,
      why: '<code>on</code> handlers form an interceptor stack. A handler that doesn\'t call <code>next()</code> stops the chain, so everything below it is shadowed.' },
    { q: 'An <code>after (\'READ\')</code> handler adds <code>discount</code>. Is it stored in the table?', options: ['Yes', 'No, only in the response'], answer: 1,
      why: '<code>after</code> handlers get the result set as input. Changing it changes what is sent back, not the database.' },
    { q: 'How do several <code>before</code> handlers run?', options: ['One by one, in order', 'Concurrently'], answer: 1,
      why: 'capire: <code>before</code> handlers are always executed concurrently. <code>on</code> handlers run in sequence for requests.' },
  ], { href: 'https://cap.cloud.sap/docs/node.js/core-services#srv-on-before-after' });

  // autoplay once the stage is on screen
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#eh-flow'));
  }
  return { flow, player, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
