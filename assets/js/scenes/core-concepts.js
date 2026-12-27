// Scene for Core Concepts of CAP (capire, get-started/concepts), Node.js.
// Three ways an event reaches a service, from the page's own samples:
//  1. an OData request: the protocol adapter turns it into a CQN query, the generic
//     provider pushes it down to the database (Queries at Runtime, Push-Down to Databases);
//  2. your code builds the same query and sends it to the database service directly
//     (Programmatic queries, Framework Services);
//  3. another service sends the sync request SubmitOrder locally, the handler emits the
//     async event BookOrdered, and the observer's listener receives it (Events, Sync / Async).

import { mountFlowStage } from './in-a-nutshell.js';
import { LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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

const CC = 'https://cap.cloud.sap/docs/get-started/concepts';
const START_INFO = {
  odata: { what: 'A client such as a browser or a UI that sends an OData request over HTTP.',
    like: 'A customer who writes their question on a form in a foreign language.',
    capire: 'CAP also uses queries at runtime: an OData or GraphQL request is essentially a query which arrives at a service interface.', href: `${CC}#queries-at-runtime` },
  code: { what: 'Any JavaScript module of yours that builds a query with CAP\'s query API and sends it to the database service.',
    like: 'Someone who works inside the shop and goes straight to the storeroom.',
    capire: 'Queries can also be created programmatically at runtime, for example to send queries to a database.', href: `${CC}#queries-at-runtime` },
  event: { what: 'Another service in the same process. It connects to CatalogService, sends it a request, and listens to an event that CatalogService emits.',
    like: 'A neighbour shop that places an order and also asks to be told when it ships.',
    capire: 'Observers subscribe to, and listen to events \'from the outside\'', href: `${CC}#event-listeners` },
};
const INFO = {
  srv: { what: 'A CAP service: an interface that takes events (requests, queries, messages) and reacts to them with handlers.',
    like: 'A shop counter. Everything that happens starts with someone coming to it.', capire: 'Services react to events by registering event handlers.', href: `${CC}#event-handlers` },
  adapter: { what: 'Turns a protocol request, here OData over HTTP, into CQN, CAP\'s protocol-agnostic query object, and the result back into a response.',
    like: 'An interpreter who translates the customer\'s form into the shop\'s own language.',
    capire: 'Respective protocol adapters translate these into machine-readable runtime representations of CAP queries …', href: `${CC}#queries-at-runtime` },
  handler: { what: 'An <code>on</code> handler for the action <code>SubmitOrder</code>. It processes <code>req.data</code> and emits <code>BookOrdered</code>.',
    like: 'A clerk who takes an order and then rings a bell so everyone interested knows.',
    code: "this.on ('SubmitOrder', req => { // sync action request\n  const { book, quantity } = req.data // process it...\n  return this.emit ('BookOrdered', req.data)\n})", href: `${CC}#sync-async` },
  generic: { what: 'CAP\'s generic provider. For a service in your model it serves queries without code of yours, by passing them to the database.',
    like: 'Staff who know the standard jobs by heart.', href: `${CC}#push-down-to-databases` },
  emit: { what: 'Emitting the asynchronous event <code>BookOrdered</code>. Everyone who registered a listener for that event name gets the message.',
    like: 'Ringing a bell: only the people who said "tell me" come and look.',
    capire: 'Same applies to whether we send a request or emit an asynchronous event:', code: "await this.emit ('BookOrdered', { book:201, quantity:1 })", href: `${CC}#sync-async` },
  db: { what: 'The database service, <code>cds.db</code>. It is a CAP service too: it takes CQN queries and runs them as SQL on the database.',
    like: 'The storeroom, with its own clerk who understands the shop\'s language.',
    capire: 'The idea is to push down queries to where the data is, and execute them there with best query optimization and late materialization.', href: `${CC}#push-down-to-databases` },
  table: { what: 'The Books table. <code>author_ID</code> points to the author, which is how <code>author { name }</code> finds the name.',
    like: 'A shelf of cards; each card says which author card to look at.', href: `${CC}#queries-at-runtime` },
};

const actors = (k) => [
  { ...START[k], grow: 1.1, min: 210, info: START_INFO[k] },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'a CAP service', grow: 2.3, info: INFO.srv, stations: [
    { id: 'adapter', title: 'protocol adapter', code: 'OData to CQN', does: 'Turns the request into a CQN query', info: INFO.adapter },
    { id: 'handler', title: 'on', code: "'SubmitOrder'", does: 'Handles the order and emits an event', info: INFO.handler },
    { id: 'generic', title: 'generic provider', code: 'READ', does: 'Serves the query from the model', info: INFO.generic },
    { id: 'emit', title: 'emit', code: "'BookOrdered'", lane: 'out', does: 'Tells listeners a book was ordered', info: INFO.emit },
  ] },
  { id: 'db', kind: 'db', title: 'Database service', sub: 'cds.db', grow: 1.6, min: 260, inCaption: 'Query in', outCaption: 'Data out', info: INFO.db,
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'author_ID'], rows: BOOKS, info: INFO.table } },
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

const SIMPLE = {
  odata: [
    'A browser asks for books with their author\'s name. Underneath, that is just a question about data.',
    'A translator turns the web request into CAP\'s own question format, called CQN.',
    'CAP\'s built-in helper answers it from your model, with no code of yours.',
    'The question is sent to the database, which does the work where the data is.',
    'Plain data comes back, only the fields that were asked for.',
    'The translator turns the answer back into a web response.',
  ],
  code: [
    'Your own code asks the same question, written in JavaScript.',
    'It becomes the very same CQN question and goes straight to the database service.',
    'The database answers with plain data.',
    'Your code gets the same answer the browser got.',
  ],
  event: [
    'Another service asks CatalogService to take an order, and waits for the answer.',
    'The order arrives as an event. Your handler reads which book and how many.',
    'Then it rings a bell: it announces "a book was ordered" for anyone listening.',
    'The other service had asked to hear about that, so it gets the message.',
    'The database wasn\'t touched: this handler only passes the news on.',
  ],
};

/* ----- lab: build the query or the event yourself ----- */
const NAME = (b) => AUTH[b.author_ID];
function simulate(v) {
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const S = [];
  if (v.path === 'event') {
    const data = parseJson(v.body, 'The data');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LabError('Send one JSON object, like { "book": 201, "quantity": 1 }.');
    const extra = Object.keys(data).filter((x) => !['book', 'quantity'].includes(x));
    if (extra.length) throw new LabError(`capire's SubmitOrder data has book and quantity, not ${extra.join(', ')}.`);
    if (!Number.isInteger(data.book) || !Number.isInteger(data.quantity)) throw new LabError('Give book and quantity as whole numbers, like { "book": 201, "quantity": 1 }.');
    const name = String(v.listen).trim();
    if (!/^[A-Za-z_]\w*$/.test(name)) throw new LabError('Give the listener an event name: letters, digits and underscores, like BookOrdered.');
    const d = `{book:${data.book}, quantity:${data.quantity}}`;
    const send = { title: 'cats.send', meta: 'sync request', pill: 'SubmitOrder', lines: ["'SubmitOrder',", `{ book:${data.book}, quantity:${data.quantity} }`] };
    const g = { user: { ...send, title: 'Sent' } };
    const hears = name === 'BookOrdered';
    S.push({ at: 'user', token: send, tables: T(), file: 'other', code: ["await cats.send ('SubmitOrder'"],
      cap: '<code>AnotherService</code> sends <code>SubmitOrder</code> to <code>CatalogService</code>, locally in the same process.', simple: 'Another service asks CatalogService to take an order.' });
    S.push({ at: 'handler', token: { title: 'req', meta: "'SubmitOrder'", pill: 'req', lines: [['event', "'SubmitOrder'"], ['data', d]], em: [1] }, ghosts: g, dim: ['adapter', 'generic'], notes: { adapter: 'Local call: no protocol', handler: 'Your handler runs' }, tables: T(), file: 'srv', code: ["this.on ('SubmitOrder'", 'const { book, quantity } = req.data'],
      cap: 'The <code>on</code> handler gets <code>req</code> and reads <code>book</code> and <code>quantity</code> from <code>req.data</code>.', simple: `Your handler reads book ${data.book}, quantity ${data.quantity}.` });
    S.push({ at: 'emit', route: 'direct', token: { title: 'event', meta: "'BookOrdered'", pill: 'BookOrdered', lines: [['event', "'BookOrdered'"], ['data', d]] }, ghosts: g, dim: ['generic'], notes: { handler: 'Done', emit: 'Async event' }, tables: T(), file: 'srv', code: ["this.emit ('BookOrdered'"],
      cap: 'It emits <code>BookOrdered</code> with the same data, <code>req.data</code>.', simple: 'It announces "a book was ordered", with the same details.' });
    if (hears) {
      S.push({ at: 'user:back', token: { title: 'msg', meta: "'BookOrdered'", pill: 'msg', lines: [['event', "'BookOrdered'"], ['data', d]], em: [1] }, ghosts: g, dim: ['generic'], notes: { emit: 'Emitted' }, tables: T(), file: 'other', code: ["cats.on ('BookOrdered'", 'const { book, quantity } = msg.data'],
        cap: '<code>AnotherService</code> registered <code>cats.on (\'BookOrdered\')</code>, so its listener gets the message, with <code>msg.data</code> equal to what was sent.', simple: 'The other service asked to hear about "BookOrdered", so it gets the message.' });
      return { steps: S, outcome: `OK: listener got ${d}`, other: OTHER };
    }
    const other = OTHER.replace("cats.on ('BookOrdered'", `cats.on ('${name}'`);
    S.push({ at: 'user:back', token: { title: 'no listener', meta: "'BookOrdered'", pill: 'not heard', lines: [`listening to '${name}'`, "emitted 'BookOrdered'"] }, ghosts: g, dim: ['generic'], notes: { emit: 'Emitted' }, tables: T(), file: 'other', code: [`cats.on ('${name}'`],
      cap: `<code>AnotherService</code> listens to <code>'${name}'</code>, not <code>'BookOrdered'</code>. Handlers are registered per event name, so its listener isn't called.`, simple: `The other service listens for "${name}", which is a different name, so it hears nothing.` });
    return { steps: S, outcome: `Done: no listener for BookOrdered`, other };
  }
  const cols = [v.cID && 'ID', v.cTitle && 'title'].filter(Boolean);
  const withAuthor = !!v.cAuthor;
  if (!cols.length && !withAuthor) throw new LabError('Pick at least one column.');
  if (v.path === 'odata' && !cols.length) throw new LabError('Keep ID or title: without $select, OData returns all of the book\'s properties, which this picture doesn\'t model.');
  const cqnCols = [...cols.map((c) => `'${c}'`), ...(withAuthor ? ["{ref:['author'], expand:['name']}"] : [])];
  const CQNL = ["{ SELECT: { from: {ref:['Books']},", `  columns: [ ${cqnCols.join(', ')} ]}}`];
  const cql = `SELECT from Books { ${[...cols, ...(withAuthor ? ['author { name }'] : [])].join(', ')} }`;
  const one = (b) => [...(v.cID ? [`ID: ${b.ID}`] : []), ...(v.cTitle ? [`title: '${b.title}'`] : []), ...(withAuthor ? [`author: { name: '${NAME(b)}' }`] : [])].join(', ');
  const shortRes = BOOKS.map((b) => [...(v.cID ? [b.ID] : []), ...(v.cTitle ? [b.title] : []), ...(withAuthor ? [NAME(b)] : [])].join(', '));
  const fields = [...cols, ...(withAuthor ? ['author.name'] : [])].join(', ');
  const query = `// your query\n${cql}\n\n// as CQN\n${CQNL.join('\n')}`;
  if (v.path === 'odata') {
    const url = `/odata/v4/catalog/Books?$select=${cols.join(',')}${withAuthor ? '&$expand=author($select=name)' : ''}`;
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET Books', lines: ['/odata/v4/catalog/Books?', `$select=${cols.join(',')}`, ...(withAuthor ? ['$expand=author($select=name)'] : [])] };
    const g = { user: { ...req, title: 'Sent' } };
    S.push({ at: 'user', token: req, tables: T(), file: 'query', code: [], cap: `An OData request asks for ${fields}: <code>${url.replace(/&/g, '&amp;')}</code>.`, simple: `A browser asks for the books' ${fields.replace('author.name', 'author name')}.` });
    S.push({ at: 'adapter', token: { title: 'CQN', meta: 'query object', pill: 'CQN', lines: CQNL }, ghosts: g, dim: ['handler', 'emit'], notes: { adapter: 'Translates the request', handler: 'Not for READ', emit: 'Nothing to emit' }, tables: T(), file: 'query', code: ['columns:'],
      cap: `The protocol adapter translates it into CQN. ${withAuthor ? '<code>$expand</code> becomes an <code>expand</code> column' : 'Each <code>$select</code> field becomes a column'}.`, simple: 'A translator turns it into CAP\'s own question format, CQN.' });
    S.push({ at: 'generic', token: { title: 'CQN', meta: 'READ Books', pill: 'READ', lines: CQNL }, ghosts: g, dim: ['handler', 'emit'], notes: { generic: 'Serves it from the model' }, tables: T(), file: 'query', code: [],
      cap: 'The generic provider serves the query without code of yours.', simple: 'CAP\'s built-in helper takes it from here.' });
  } else {
    const q = { title: 'SELECT', meta: 'in your code', pill: 'SELECT', lines: [cql.replace('SELECT ', 'await SELECT `').concat('`')] };
    const g = { user: { ...q, title: 'Ran' } };
    S.push({ at: 'user', token: q, tables: T(), file: 'query', code: ['// your query'], cap: `Your code writes the query: <code>${cql}</code>.`, simple: `Your code asks for the books' ${fields.replace('author.name', 'author name')}.` });
    S.push({ at: 'db', route: 'direct', token: { title: 'CQN', meta: 'to cds.db', pill: 'CQN', lines: CQNL }, ghosts: g, dim: ['adapter', 'handler', 'generic', 'emit'], notes: { adapter: 'No protocol involved' }, tables: T({ hi: BOOKS.map((b) => b.ID) }), file: 'query', code: ['columns:'],
      cap: 'The binding creates the same CQN object and sends it to the database service. No protocol adapter is involved.', simple: 'It becomes the same CQN question and goes straight to the database.' });
    S.push({ at: 'db:back', token: { title: 'result', meta: '3 books', pill: '3 books', lines: shortRes }, ghosts: g, dim: ['adapter', 'handler', 'generic', 'emit'], tables: T(), file: 'query', code: [], cap: 'The database service runs it and returns plain data.', simple: 'The database answers with plain data.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'books', meta: 'plain objects', pill: 'books', lines: BOOKS.map((b) => `{ ${one(b)} }`) }, ghosts: g, dim: ['adapter', 'handler', 'generic', 'emit'], tables: T(), file: 'query', code: [],
      cap: `Your code gets plain objects with exactly ${fields}.`, simple: 'Your code gets the books with only those fields.' });
    return { steps: S, outcome: `OK: 3 books with ${fields}`, query };
  }
  const g = { user: { title: 'Sent', meta: 'GET', lines: ['/odata/v4/catalog/Books'] } };
  S.push({ at: 'db', token: { title: 'CQN', meta: 'pushed down', pill: 'pushed down', lines: CQNL }, ghosts: g, active: ['generic'], tables: T({ hi: BOOKS.map((b) => b.ID) }), file: 'query', code: [],
    cap: 'The query is pushed down to the database, where the data is.', simple: 'The database does the work where the data is.' });
  S.push({ at: 'db:back', token: { title: 'result', meta: '3 books', pill: '3 books', lines: shortRes }, ghosts: g, active: ['generic'], tables: T(), file: 'query', code: [], cap: `Plain data comes back with ${fields}.`, simple: 'Plain data comes back.' });
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: shortRes }, ghosts: g, dim: ['handler', 'emit'], tables: T(), file: 'query', code: [],
    cap: 'The protocol adapter turns the result into an OData response.', simple: 'The translator turns the answer into a web response.' });
  return { steps: S, outcome: `200 OK: 3 books with ${fields}`, query };
}

const DEFAULTS = { path: 'odata', cID: true, cTitle: true, cAuthor: true, body: '{ "book": 201, "quantity": 1 }', listen: 'BookOrdered' };
const PRESETS = [
  { label: 'OData: capire\'s query', values: {}, expect: '200 OK: 3 books with ID, title, author.name', note: 'The adapter turns <code>$select</code> and <code>$expand</code> into one CQN query.' },
  { label: 'Code: the same query', values: { path: 'code' }, expect: 'OK: 3 books with ID, title, author.name', note: 'Same CQN, no protocol adapter: your code goes straight to the database service.' },
  { label: 'Code: only author names', values: { path: 'code', cID: false, cTitle: false }, expect: 'OK: 3 books with author.name', note: 'Only the <code>expand</code> column is left in the CQN.' },
  { label: 'OData: titles only', values: { cID: false, cAuthor: false }, expect: '200 OK: 3 books with title', note: 'Data comes back with exactly the requested fields.' },
  { label: 'Event: order 2 of 207', values: { path: 'event', body: '{ "book": 207, "quantity": 2 }' }, expect: 'OK: listener got {book:207, quantity:2}', note: 'The handler emits <code>req.data</code> as is, so the listener gets the same data.' },
  { label: 'Event: wrong listener name', values: { path: 'event', listen: 'BookShipped' }, expect: 'Done: no listener for BookOrdered', note: 'Listeners are registered per event name.' },
];

export function mountConcepts(stage) {
  const ctl = mountFlowStage(stage, {
    flow: '#cc-flow', choices: '#cc-choices', code: '#cc-code', codeLabel: 'Queries, provider and observer',
    files: [
      { id: 'query', label: 'query: CQL and CQN', lang: 'js', code: QUERY },
      { id: 'srv', label: 'CatalogService', lang: 'js', code: SRV },
      { id: 'other', label: 'AnotherService', lang: 'js', code: OTHER },
    ],
    actors, actorKey: (k) => k, steps, keys: ['odata', 'code', 'event'], start: 'odata', simple: SIMPLE,
    label: 'An event travelling to a CAP service, and on to the database or back to an observer', name: 'Core concepts flow',
    lab: {
      summary: 'Change the query columns, the event data and the listener',
      intro: 'Pick how the event arrives. For a query, pick the columns and compare the CQN of an OData request with the one your code builds. For the order, edit the data and the event name the other service listens to.',
      fields: [
        { id: 'path', label: 'Arrives as', type: 'select', options: [['odata', 'OData request'], ['code', 'Query in your code'], ['event', 'SubmitOrder, then BookOrdered']] },
        { id: 'listen', label: 'AnotherService listens to', type: 'text', hint: 'For the order: the name in cats.on (…)' },
        { id: 'body', label: 'SubmitOrder data (JSON)', type: 'json', rows: 2, wide: true, hint: 'For the order: book and quantity' },
        { id: 'cID', label: 'Column <code>ID</code>', type: 'toggle' },
        { id: 'cTitle', label: 'Column <code>title</code>', type: 'toggle' },
        { id: 'cAuthor', label: 'Column <code>author { name }</code>', type: 'toggle' },
      ],
      defaults: DEFAULTS, presets: PRESETS, run: simulate,
      challenges: [
        { id: 'cc-code-titles', title: 'Only titles, from your code',
          task: 'Build a query in your own code that returns the books with nothing but their <code>title</code>.',
          start: {}, outcome: 'OK: 3 books with title',
          hint: 'Switch "Arrives as" to a query in your code, then keep only one column.',
          solution: { path: 'code', cID: false, cTitle: true, cAuthor: false },
          done: 'Queries can be created programmatically: the language binding builds the same CQN as an OData request would, and it goes to the database service without a protocol adapter. Data comes back with exactly the fields asked for.' },
        { id: 'cc-odata-noid', title: 'Titles with author names over OData',
          task: 'Send an OData request for the books\' titles and their author\'s name, without the IDs.',
          start: { cTitle: false }, outcome: '200 OK: 3 books with title, author.name',
          hint: 'Keep title and author { name }, drop ID.',
          solution: { path: 'odata', cID: false, cTitle: true, cAuthor: true },
          done: 'The protocol adapter turns <code>$select=title</code> and <code>$expand=author($select=name)</code> into one CQN query with an <code>expand</code> column, and the generic provider pushes it down to the database.' },
        { id: 'cc-listener', title: 'Make the observer hear the order',
          task: 'AnotherService listens to the wrong event name. Order 3 copies of book 251 so that its listener gets the message.',
          start: { path: 'event', listen: 'BookShipped', body: '{ "book": 201, "quantity": 1 }' }, outcome: 'OK: listener got {book:251, quantity:3}',
          hint: 'The handler emits BookOrdered with req.data as is.',
          solution: { path: 'event', listen: 'BookOrdered', body: '{ "book": 251, "quantity": 3 }' },
          done: 'Listeners are registered per event name, from the outside, the same way as handlers: <code>cats.on (\'BookOrdered\', msg => …)</code>. The emitted <code>req.data</code> arrives as <code>msg.data</code>.' },
      ],
      labKey: (v) => v.path,
      onLab: (r, v, code) => { code.setCode('query', r.query || QUERY); code.setCode('other', r.other || OTHER); },
      onReset: (code) => { code.setCode('query', QUERY); code.setCode('other', OTHER); },
    },
  });
  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does a protocol adapter turn an OData request into?', options: ['SQL', 'CQN, a CAP query object', 'A JavaScript class'], answer: 1,
      why: 'Protocol adapters translate requests into machine-readable runtime representations of CAP queries, CQN, which are then forwarded to target services.' },
    { q: 'Your code runs <code>SELECT `from Books { ID, title, author { name }}`</code>. Is the query object different from the OData one?', options: ['Yes, code queries are different', 'No, both are the same CQN'], answer: 1,
      why: 'Language bindings create CQN objects behind the scenes: capire shows both creating the same CQN object.' },
    { q: 'Where are queries executed, when possible?', options: ['In the app, after loading all rows', 'Pushed down to the database'], answer: 1,
      why: 'capire: the idea is to push down queries to where the data is, and execute them there.' },
    { q: 'How does <code>AnotherService</code> receive <code>BookOrdered</code>?', options: ['By polling the database', 'By registering a listener with cats.on', 'It can\'t, events are only for remote services'], answer: 1,
      why: 'Observers register handlers with the service, from the outside: <code>cats.on (\'BookOrdered\', msg => …)</code>. Local and remote services are used the same way.' },
  ], { href: CC });
  return ctl;
}
