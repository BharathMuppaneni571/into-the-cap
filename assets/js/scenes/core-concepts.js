// Scene for Core Concepts of CAP (capire, get-started/concepts), Node.js.
// Three ways an event reaches a service, from the page's own samples:
//  1. an OData request: the protocol adapter turns it into a CQN query, the generic
//     provider pushes it down to the database (Queries at Runtime, Push-Down to Databases);
//  2. your code builds the same query and sends it to the database service directly
//     (Programmatic queries, Framework Services);
//  3. another service sends the sync request SubmitOrder locally, the handler emits the
//     async event BookOrdered, and the observer's listener receives it (Events, Sync / Async).

import { mountFlowStage } from './in-a-nutshell.js';

const SRV = `class CatalogService { async init() {
  this.on ('SubmitOrder', req => { // sync action request
    const { book, quantity } = req.data // process it...
    return this.emit ('BookOrdered', req.data)
  })
}}`;

const OTHER = `class AnotherService { async init() {
  const cats = await cds.connect.to ('CatalogService')
  cats.on ('BookOrdered', msg => { // async event message
    const { book, quantity } = msg.data // process it...
  })
  await cats.send ('SubmitOrder', { book:201, quantity:1 })
}}`;

const QUERY = `// CQL, as written in a projection or a request
SELECT from Books { ID, title, author { name }}

// the same query built in code
let books = await SELECT \`from Books {
  ID, title, author { name }
}\`

// CQN, the machine-readable form behind both
{ SELECT: { from: {ref:['Books']},
  columns: [ 'ID', 'title', {ref:['author'],
    expand:[ 'name' ]
  }]
}}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101 },
  { ID: 207, title: 'Jane Eyre', author_ID: 107 },
  { ID: 251, title: 'The Raven', author_ID: 150 },
];
const AUTH = { 101: 'Emily Brontë', 107: 'Charlotte Brontë', 150: 'Edgar Allan Poe' };

const START = {
  odata: { id: 'user', kind: 'user', title: 'User', sub: 'browser, OData', outCaption: 'Sends a request', inCaption: 'Gets the response' },
  code: { id: 'user', kind: 'app', title: 'Your code', sub: 'any module', outCaption: 'Runs a query', inCaption: 'Gets the result' },
  event: { id: 'user', kind: 'app', title: 'AnotherService', sub: 'same process', outCaption: 'cats.send', inCaption: "cats.on 'BookOrdered'" },
};

const actors = (k) => [
  { ...START[k], grow: 1.1, min: 210 },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'a CAP service', grow: 2.3, stations: [
    { id: 'adapter', title: 'protocol adapter', code: 'OData to CQN' },
    { id: 'handler', title: 'on', code: "'SubmitOrder'" },
    { id: 'generic', title: 'generic provider', code: 'READ' },
    { id: 'emit', title: 'emit', code: "'BookOrdered'", lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database service', sub: 'cds.db', grow: 1.6, min: 260, inCaption: 'Query in', outCaption: 'Data out',
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'author_ID'], rows: BOOKS } },
];

const CQN = ["{ SELECT: { from: {ref:['Books']},", "  columns: [ 'ID', 'title',", "  {ref:['author'], expand:['name']} ]}}"];
const RESULT = BOOKS.map((b) => `{ ID: ${b.ID}, title: '${b.title}', author: { name: '${AUTH[b.author_ID]}' } }`);
const SHORT = BOOKS.map((b) => `${b.ID} ${b.title}, ${AUTH[b.author_ID]}`);

function steps(k) {
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const S = [];
  if (k === 'odata') {
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET Books', lines: ['/odata/v4/catalog/Books?', '$select=ID,title&', '$expand=author($select=name)'] };
    const g = { user: { ...req, title: 'Sent' } };
    S.push({ at: 'user', token: req, tables: T(), file: 'query', code: ['SELECT from Books { ID, title, author { name }}'],
      cap: 'An OData request is essentially a query which arrives at a service interface. This one asks for books with their author\'s name.' });
    S.push({ at: 'adapter', token: { title: 'CQN', meta: 'query object', pill: 'CQN', lines: CQN }, ghosts: g, dim: ['handler', 'emit'], notes: { adapter: 'Translates the request', handler: 'Not for READ', emit: 'Nothing to emit' }, tables: T(), file: 'query', code: ['{ SELECT: { from:', "columns: [ 'ID', 'title'", "expand:[ 'name' ]"],
      cap: 'The protocol adapter translates it into CQN, the machine-readable form of a CAP query. From here on, nothing depends on OData.' });
    S.push({ at: 'generic', token: { title: 'CQN', meta: 'READ Books', pill: 'READ', lines: CQN }, ghosts: g, dim: ['handler', 'emit'], notes: { generic: 'Serves it from the model', handler: 'Not for READ', emit: 'Nothing to emit' }, tables: T(), file: 'query', code: ['{ SELECT: { from:'],
      cap: 'Models fuel runtimes: for the service in your model, CAP bootstraps a generic service provider, which serves the query without any code of yours.' });
    S.push({ at: 'db', token: { title: 'CQN', meta: 'pushed down', pill: 'pushed down', lines: CQN }, ghosts: g, active: ['generic'], tables: T({ hi: [201, 207, 251] }), file: 'query', code: ['{ SELECT: { from:'],
      cap: 'The query is pushed down to where the data is, and executed there with the database\'s own query optimization. The database service is a CAP service too.' });
    S.push({ at: 'db:back', token: { title: 'result', meta: '3 books', pill: '3 books', lines: SHORT }, ghosts: g, active: ['generic'], tables: T(), file: 'query', code: [],
      cap: 'Data comes back as plain, passive structures, with exactly the fields the client asked for.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: SHORT }, ghosts: g, dim: ['handler', 'emit'], tables: T(), file: 'query', code: [],
      cap: 'On the way out, the protocol adapter turns the result into an OData response again.' });
    return S;
  }
  if (k === 'code') {
    const q = { title: 'SELECT', meta: 'in your code', pill: 'SELECT', lines: ['await SELECT `from Books {', '  ID, title, author { name }', '}`'] };
    const g = { user: { ...q, title: 'Ran' } };
    S.push({ at: 'user', token: q, tables: T(), file: 'query', code: ['let books = await SELECT `from Books {', 'ID, title, author { name }'],
      cap: 'Queries can also be created programmatically. Here your code writes the same query with a human-readable language binding.' });
    S.push({ at: 'db', route: 'direct', token: { title: 'CQN', meta: 'to cds.db', pill: 'CQN', lines: CQN }, ghosts: g, dim: ['adapter', 'handler', 'generic', 'emit'], notes: { adapter: 'No protocol involved', generic: 'Not asked' }, tables: T({ hi: [201, 207, 251] }), file: 'query', code: ['{ SELECT: { from:', "columns: [ 'ID', 'title'", "expand:[ 'name' ]"],
      cap: 'The binding creates the same CQN object behind the scenes, and it goes to the database service: queries are first-class objects, passed along as values.' });
    S.push({ at: 'db:back', token: { title: 'result', meta: '3 books', pill: '3 books', lines: SHORT }, ghosts: g, dim: ['adapter', 'handler', 'generic', 'emit'], tables: T(), file: 'query', code: [],
      cap: 'The database service runs it and returns plain data.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'books', meta: 'plain objects', pill: 'books', lines: RESULT }, ghosts: g, dim: ['adapter', 'handler', 'generic', 'emit'], tables: T(), file: 'query', code: ['let books = await SELECT'],
      cap: 'Your code gets the same shape the OData client got, as plain objects: <code>author</code> is a nested structure with only <code>name</code>.' });
    return S;
  }
  // sync request, async event
  const send = { title: 'cats.send', meta: 'sync request', pill: 'SubmitOrder', lines: ["'SubmitOrder',", '{ book:201, quantity:1 }'] };
  const g = { user: { ...send, title: 'Sent' } };
  S.push({ at: 'user', token: send, tables: T(), file: 'other', code: ["const cats = await cds.connect.to ('CatalogService')", "await cats.send ('SubmitOrder'"],
    cap: '<code>AnotherService</code> connects to <code>CatalogService</code> and sends it a synchronous request. Services can be called locally, within the same process, the same way as remote ones.' });
  S.push({ at: 'handler', token: { title: 'req', meta: "'SubmitOrder'", pill: 'req', lines: [['event', "'SubmitOrder'"], ['data', '{book:201, quantity:1}']], em: [1] }, ghosts: g, notes: { adapter: 'Local call: no protocol', handler: 'Your handler runs' }, dim: ['adapter', 'generic'], tables: T(), file: 'srv', code: ["this.on ('SubmitOrder'", 'const { book, quantity } = req.data'],
    cap: 'It arrives at the service\'s interface as an event, <code>req</code>, with no protocol adapter in between. Services react to events by registering handlers: this one processes <code>req.data</code>.' });
  S.push({ at: 'emit', route: 'direct', token: { title: 'event', meta: "'BookOrdered'", pill: 'BookOrdered', lines: [['event', "'BookOrdered'"], ['data', '{book:201, quantity:1}']] }, ghosts: g, notes: { handler: 'Done', emit: 'Async event' }, dim: ['generic'], tables: T(), file: 'srv', code: ["this.emit ('BookOrdered'"],
    cap: 'It then emits an asynchronous event, <code>BookOrdered</code>. Sending a request and emitting an event look almost the same.' });
  S.push({ at: 'user:back', token: { title: 'msg', meta: "'BookOrdered'", pill: 'msg', lines: [['event', "'BookOrdered'"], ['data', '{book:201, quantity:1}']], em: [1] }, ghosts: g, dim: ['generic'], notes: { emit: 'Emitted' }, tables: T({ empty: 'untouched' }), file: 'other', code: ["cats.on ('BookOrdered'", 'const { book, quantity } = msg.data'],
    cap: '<code>AnotherService</code> registered a listener for that event on <code>CatalogService</code>, the same way as a handler. To a handler, a sync request and an async message are close to no different.' });
  S.push({ at: 'user:back', token: { title: 'msg', meta: "'BookOrdered'", pill: 'msg', lines: [['event', "'BookOrdered'"], ['data', '{book:201, quantity:1}']] }, ghosts: g, dim: ['generic'], notes: { generic: 'Not involved', emit: 'Emitted' }, tables: T(), file: 'srv', code: [],
    cap: 'The database wasn\'t touched: this handler only processes the data and emits. The Bookshop sample\'s <code>submitOrder</code> also updates the stock.' });
  return S;
}

export function mountConcepts(stage) {
  return mountFlowStage(stage, {
    flow: '#cc-flow', choices: '#cc-choices', code: '#cc-code', codeLabel: 'Queries, provider and observer',
    files: [
      { id: 'query', label: 'query: CQL and CQN', lang: 'js', code: QUERY },
      { id: 'srv', label: 'CatalogService', lang: 'js', code: SRV },
      { id: 'other', label: 'AnotherService', lang: 'js', code: OTHER },
    ],
    actors, actorKey: (k) => k, steps, keys: ['odata', 'code', 'event'], start: 'odata',
    label: 'An event travelling to a CAP service, and on to the database or back to an observer', name: 'Core concepts flow',
  });
}
