// Scene: one service, many ways to call it. CRUD-style, query-style and REST-style calls
// all end as a cds.Request dispatched to the same handlers; srv.emit() sends a cds.Event.
// Calls, equivalences and the dispatch/handle pseudocode follow capire, node.js/core-services.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/core-services';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'consumer.js', outCaption: 'Calls the service', inCaption: 'Gets the result', grow: 1.1, min: 200,
    info: { what: 'Any code that holds a service instance, for example from <code>cds.connect.to</code>. It can send queries, requests or events to it.',
      like: 'A customer who can order by phone, by form or in person: the shop handles every order the same way.',
      capire: 'Given access to a service instance — for example, through <code>cds.connect</code> — we can send requests, queries or asynchronously processed event messages to it.',
      code: "const srv = await cds.connect.to ('BooksService')", href: `${CAPIRE}#consuming-services` } },
  { id: 'srv', kind: 'service', title: 'BooksService', sub: 'cds.Service', grow: 2.75,
    info: { what: 'A service instance. Whatever API you call, it ends up as an event or a request handed to <code>srv.dispatch()</code>, then <code>srv.handle()</code>.',
      like: 'One order desk behind many entrances.',
      capire: 'Every active thing in CAP is a service, and class <code>cds.Service</code> is the base class for all of which.', href: `${CAPIRE}#cds-service` },
    stations: [
      { id: 'build', title: 'new Request', code: 'or new cds.Event', does: 'Turns the call into a request or event',
        info: { what: '<code>srv.run()</code> and the CRUD-style methods build a <code>cds.Request</code> with a query; <code>srv.send()</code> builds one with method and path; <code>srv.emit()</code> builds a <code>cds.Event</code>.',
          like: 'Writing every order on the same kind of slip, whichever entrance it came through.',
          capire: 'The implementation essentially constructs and dispatches instances of <code>cds.Request</code> like so:',
          code: 'let req = new cds.Request({query})\nreturn this.dispatch(req)', href: `${CAPIRE}#srv-run-query` } },
      { id: 'dispatch', title: 'srv.dispatch', code: 'tx, target', does: 'Ensures a transaction and a target',
        info: { what: 'The central method for all requests and events. It makes sure there is a transaction, splits arrays of queries, and works out <code>req.target</code>.',
          like: 'The desk that opens a ticket and decides which shelf the order is about.',
          capire: 'This is the central method handling all requests or event messages sent to a service.',
          code: '// Ensure we are running in a proper tx, nested or root\nif (!this.context) return this.run (tx => tx.dispatch(req))\n// Ensure req.target is properly determined\nif (!req.target) req.target = _infer_target (req)\n// Actually handle the request\nreturn this.handle(req)', href: `${CAPIRE}#srv-dispatch-event` } },
      { id: 'handle', title: 'srv.handle', code: 'before, on, after', does: 'Runs the matching handlers',
        info: { what: 'Runs the matching before, on and after handlers. For a request, on handlers run one after another; for an event, all of them run at the same time.',
          like: 'The staff who actually do the work, in the agreed order.',
          capire: 'All matching <code>.before</code>, <code>.on</code>, and <code>.after</code> handlers are executed in corresponding phases, with the next phase being started only if no <code>req.errors</code> have occurred.', href: `${CAPIRE}#srv-handle-event` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'Where the generic handlers of an application service read and write.', like: 'The storeroom.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS, info: { what: 'The table behind <code>Books</code>.', like: 'One card per book.' } } },
];

const STYLES = { crud: 'CRUD-style', query: 'Query-style', rest: 'REST-style, path', restq: 'REST-style, entity' };

// the call each style makes, and the query it amounts to (capire's equivalences)
function callFor(o) {
  const k = Number(o.key);
  const s = o.stock;
  const C = {
    readOne: { crud: `srv.read (Books, ${k})`, query: `srv.run (SELECT.from(Books,${k}))`, rest: `srv.send ('GET', '/Books/${k}')`, restq: `srv.get (Books, ${k})`, cql: `SELECT.from(Books,${k})`, event: 'READ' },
    readAll: { crud: 'srv.read (Books)', query: 'srv.run (SELECT.from(Books))', rest: "srv.send ('GET', '/Books')", restq: 'srv.get (Books)', cql: 'SELECT.from(Books)', event: 'READ' },
    update: { crud: `srv.update (Books, ${k}) .with ({ stock: ${s} })`, query: `srv.run (UPDATE(Books,${k}).with({ stock: ${s} }))`, rest: null, restq: `srv.patch (Books, ${k}) .with ({ stock: ${s} })`, cql: `UPDATE(Books,${k}).with({ stock: ${s} })`, event: 'UPDATE' },
    create: { crud: "srv.create (Books) .entries ({ ID: 252, title: 'Eleonora' })", query: "srv.run (INSERT.into(Books).entries({ ID: 252, title: 'Eleonora' }))", rest: "srv.send ('POST', '/Books', { ID: 252, title: 'Eleonora' })", restq: "srv.post (Books) .entries ({ ID: 252, title: 'Eleonora' })", cql: "INSERT.into(Books).entries({ ID: 252, title: 'Eleonora' })", event: 'CREATE' },
    delete: { crud: `srv.delete (Books, ${k})`, query: `srv.run (DELETE.from(Books,${k}))`, rest: null, restq: `srv.delete (Books, ${k})`, cql: `DELETE.from(Books,${k})`, event: 'DELETE' },
  }[o.op];
  return C;
}

function codeFor(call, emit) {
  return ["const cds = require('@sap/cds')", "const srv = await cds.connect.to ('BooksService')", 'const { Books } = srv.entities', '',
    '// a listener, registered from the outside', "srv.on ('SomeEvent', msg => console.log (msg.event, msg.data))", '',
    emit ? "await srv.emit ('SomeEvent', { foo: 'bar' })" : `await ${call}`].join('\n');
}

function simulate(o) {
  const tables = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  if (o.op === 'emit') {
    const call = "srv.emit ('SomeEvent', { foo: 'bar' })";
    const tok = { title: 'call', meta: 'async', pill: 'emit', lines: [call] };
    const g = { code: { ...tok, title: 'Called' } };
    const steps = [
      { at: 'code', token: tok, tables: tables(), code: ["await srv.emit ('SomeEvent'"], cap: '<code>srv.emit()</code> sends an asynchronous event message to the service.', simple: 'Your code shouts out a piece of news: SomeEvent happened.' },
      { at: 'build', token: { title: 'msg', meta: 'cds.Event', pill: 'msg', lines: [['event', "'SomeEvent'"], ['data', "{ foo: 'bar' }"]] }, ghosts: g, notes: { build: 'Builds a cds.Event' }, tables: tables(), code: [],
        cap: 'The implementation constructs a <code>cds.Event</code>, not a <code>cds.Request</code>: there is a name and data, but no query and no reply.', simple: 'The news is written on an event slip.' },
      { at: 'dispatch', token: { title: 'msg', meta: 'cds.Event', pill: 'msg', lines: [['event', "'SomeEvent'"], ['target', 'undefined']] }, ghosts: g, notes: { dispatch: 'Ensures a tx' }, tables: tables(), code: [],
        cap: '<code>srv.dispatch()</code> makes sure it runs in a transaction and hands it on to <code>srv.handle()</code>.', simple: 'The desk opens a ticket for it.' },
      { at: 'handle', token: { title: 'msg', meta: 'cds.Event', pill: 'msg', lines: ['listeners run', 'concurrently'] }, ghosts: g, notes: { handle: 'All listeners run' }, tables: tables(), code: ["srv.on ('SomeEvent'"],
        cap: 'For a <code>cds.Event</code>, all matching <code>.on</code> handlers run concurrently, as listeners without <code>next</code>. Here the one listener logs the event.', simple: 'Everyone who listens for this news hears it at the same time.' },
      { at: 'code:back', route: 'direct', token: { title: 'result', meta: 'nothing', pill: 'done', lines: ['undefined', '(emit returns nothing)'] }, ghosts: g, dim: [], tables: tables(), code: [],
        cap: '<code>srv.emit()</code> returns nothing, and the table is untouched. You still <code>await</code> it: not handling the returned Promise can lead to invalid transaction states.', simple: 'Your code gets nothing back. Shouting news is not asking a question.' },
    ];
    return { steps, outcome: 'Event emitted: nothing returned', code: codeFor('', true), tone: 'ok' };
  }
  const C = callFor(o);
  const call = C[o.style];
  if (!call) throw new LabError(`capire shows path-style srv.send() for GET and POST only. For ${o.op === 'update' ? 'an update' : 'a delete'}, pick another style, like REST-style with an entity (srv.${o.op === 'update' ? 'patch' : 'delete'}(Books,...)).`);
  if (o.op === 'update' && (o.stock === '' || !Number.isInteger(o.stock))) throw new LabError('Give stock a whole number, like 111.');
  const k = Number(o.key);
  const found = BOOKS.find((b) => b.ID === k);
  const tok = { title: 'call', meta: STYLES[o.style], pill: o.style === 'rest' ? 'send' : o.style === 'query' ? 'run' : o.style === 'restq' ? call.split(' ')[0].replace('srv.', '') : call.split(' ')[0].replace('srv.', ''), lines: call.replace(' .', '\n  .').split('\n') };
  const g = { code: { ...tok, title: 'Called' } };
  const isPath = o.style === 'rest';
  const path = isPath ? call.match(/'(\/[^']*)'/)[1] : null;
  const method = isPath ? call.match(/send \('(\w+)'/)[1] : null;
  const steps = [];
  steps.push({ at: 'code', token: tok, tables: tables(), code: ['await srv.'],
    cap: `${STYLES[o.style]}: <code>await ${call}</code>.${o.style === 'crud' || o.style === 'restq' ? ` It starts constructing the bound query <code>${C.cql}</code>.` : ''}`,
    simple: 'Your code asks the service for something, in one of several ways of writing it.' });
  const reqLines = isPath ? [['method', `'${method}'`], ['path', `'${path}'`], ...(C.event === 'CREATE' ? [['data', "{ ID: 252, … }"]] : [])] : [['query', C.cql]];
  steps.push({ at: 'build', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: reqLines, em: [0] }, ghosts: g, notes: { build: isPath ? 'Method and path' : 'Holds a query' }, tables: tables(), code: [],
    cap: isPath ? `<code>srv.send()</code> constructs a <code>cds.Request</code> with method <code>${method}</code> and the path passed on without any modification.` : `The call constructs a <code>cds.Request</code> holding the query <code>${C.cql}</code>${o.style === 'query' ? '' : ', the same one <code>srv.run()</code> would get'}.`,
    simple: 'The request is written on a standard request slip.' });
  steps.push({ at: 'dispatch', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', `'${C.event}'`], ['target', 'BooksService.Books']], em: [0, 1] }, ghosts: g, notes: { dispatch: 'Target: Books' }, tables: tables(), code: [],
    cap: `<code>srv.dispatch()</code> ensures a transaction and determines the target. Every style ends here as a <code>${C.event}</code> request on <code>Books</code>.`,
    simple: `The desk sees it is a ${C.event} about Books, whichever way it was written.` });
  steps.push({ at: 'handle', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['before', 'none registered'], ['on', 'generic handler'], ['after', 'none registered']] }, ghosts: g, notes: { handle: `Serves ${C.event}` }, tables: tables(), code: [],
    cap: `<code>srv.handle()</code> runs the matching handlers: on handlers run in sequence for a request. The generic handler serves <code>${C.event}</code> on the database.`,
    simple: 'The built-in handler takes it from here.' });
  let dbT, rows = BOOKS, res, outcome;
  if (o.op === 'readOne') { dbT = tables({ hi: [k] }); res = [`{ ID: ${k}, title: '${found.title}', stock: ${found.stock} }`]; outcome = 'READ Books: 1 row'; }
  else if (o.op === 'readAll') { dbT = tables({ hi: BOOKS.map((b) => b.ID) }); res = BOOKS.map((b) => `{ ID: ${b.ID}, … }`); outcome = 'READ Books: 3 rows'; }
  else if (o.op === 'update') { rows = BOOKS.map((b) => (b.ID === k ? { ...b, stock: o.stock } : b)); dbT = { db: { rows, cells: { [k]: ['stock'] }, old: { [k]: { stock: found.stock } } } }; res = ['(row updated)']; outcome = `UPDATE Books: row ${k}`; }
  else if (o.op === 'create') { const N = { ID: 252, title: 'Eleonora', stock: null }; rows = [...BOOKS, N]; dbT = { db: { rows, fresh: [252] } }; res = ['(row created)']; outcome = 'CREATE Books: row 252'; }
  else { dbT = { db: { rows: BOOKS, struck: [k] } }; rows = BOOKS.filter((b) => b.ID !== k); res = ['(row deleted)']; outcome = `DELETE Books: row ${k}`; }
  steps.push({ at: 'db', token: { title: 'query', meta: 'to cds.db', pill: C.event, lines: [C.cql] }, ghosts: g, active: ['handle'], tables: dbT, code: [],
    cap: `The query <code>${C.cql}</code> runs on the database.`, simple: 'The database does the work.' });
  steps.push({ at: 'db:back', token: { title: 'req.results', meta: 'results', pill: 'results', lines: res }, ghosts: g, active: ['handle'], tables: { db: { rows } }, code: [],
    cap: 'The result goes back up as <code>req.results</code>.', simple: 'The answer comes back out.' });
  steps.push({ at: 'code:back', token: { title: 'result', meta: outcome, pill: 'result', lines: res }, ghosts: g, tables: { db: { rows } }, code: ['await srv.'],
    cap: `<code>await</code> resolves with the result: ${outcome}. The other styles for the same operation give the same outcome.`, simple: 'Your code gets the answer.' });
  return { steps, outcome, code: codeFor(call, false), tone: 'ok' };
}

const LAB_DEFAULTS = { style: 'crud', op: 'readOne', key: '201', stock: 111 };
const PRESETS = [
  { label: 'srv.read(Books,201)', values: {}, expect: 'READ Books: 1 row', note: 'CRUD-style: starts constructing <code>SELECT.from(Books,201)</code>.' },
  { label: 'srv.run(SELECT.from(Books,201))', values: { style: 'query' }, expect: 'READ Books: 1 row', note: 'The same query, written out.' },
  { label: "srv.send('GET','/Books/201')", values: { style: 'rest' }, expect: 'READ Books: 1 row', note: 'A path request, processed by the same READ handlers.' },
  { label: 'srv.get(Books)', values: { style: 'restq', op: 'readAll' }, expect: 'READ Books: 3 rows', note: 'Without a leading slash, REST-style methods construct bound cds.ql queries.' },
  { label: 'srv.update(Books,201)', values: { op: 'update' }, expect: 'UPDATE Books: row 201', note: 'CRUD-style update.' },
  { label: 'srv.run(UPDATE(Books,201))', values: { style: 'query', op: 'update' }, expect: 'UPDATE Books: row 201', note: 'Equivalent query-style update.' },
  { label: 'srv.patch(Books,201)', values: { style: 'restq', op: 'update' }, expect: 'UPDATE Books: row 201', note: 'REST-style with an entity, equivalent too.' },
  { label: "srv.send('POST','/Books')", values: { style: 'rest', op: 'create' }, expect: 'CREATE Books: row 252', note: 'capire\'s POST example, with an ID added.' },
  { label: "srv.emit('SomeEvent')", values: { op: 'emit' }, expect: 'Event emitted: nothing returned', note: 'An event, not a request: listeners run concurrently and nothing comes back.' },
];

const SCEN = {
  crud: { ...LAB_DEFAULTS },
  query: { ...LAB_DEFAULTS, style: 'query' },
  rest: { ...LAB_DEFAULTS, style: 'rest' },
  update: { ...LAB_DEFAULTS, op: 'update' },
  emit: { ...LAB_DEFAULTS, op: 'emit' },
};

export function mountCdsService(stage) {
  const choices = stage.querySelector('#sv-choices');
  const flow = new Flow(stage.querySelector('#sv-flow'), { actors: ACTORS, label: 'A call to BooksService through dispatch and handle' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#sv-code'), [{ id: 'impl', label: 'consumer.js', lang: 'js', code: S.crud.code }], { label: 'The calling code' });
  let run = S.crud;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show('impl', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Service call flow' });
  const load = (r) => { run = r; code.setCode('impl', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Pick an API style and an operation',
    intro: 'Choose how to call the service and what to do. Compare runs: the styles differ in the call, not in what reaches the handlers.',
    fields: [
      { id: 'style', label: 'API style', type: 'select', options: [['crud', 'CRUD-style: srv.read(), srv.update() ...'], ['query', 'Query-style: srv.run(query)'], ['rest', "REST-style with a path: srv.send('GET','/Books')"], ['restq', 'REST-style with an entity: srv.get(Books) ...']] },
      { id: 'op', label: 'Operation', type: 'select', options: [['readOne', 'Read one book'], ['readAll', 'Read all books'], ['update', 'Update stock'], ['create', 'Create book 252'], ['delete', 'Delete one book'], ['emit', "Emit the event 'SomeEvent'"]] },
      { id: 'key', label: 'Book', type: 'select', options: [['201', '201 Wuthering Heights'], ['251', '251 The Raven'], ['271', '271 Catweazle']] },
      { id: 'stock', label: 'New stock (for update)', type: 'number' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'sv-query', title: 'Write the update as a query',
        task: 'Make a query-style call with the same effect as <code>srv.update(Books,201).with({stock:111})</code>.',
        start: { style: 'crud', op: 'update' }, outcome: 'UPDATE Books: row 201',
        check: (v) => (v.style === 'query' && v.stock === 111 ? true : 'Use the query style, with stock 111.'),
        hint: 'Which method takes a cds.ql query object?', solution: { style: 'query', op: 'update', stock: 111 },
        done: 'capire lists <code>srv.update(Books,201).with({stock:111})</code> as equivalent to <code>srv.run( UPDATE(Books,201).with({stock:111}) )</code>.' },
      { id: 'sv-all', title: 'Read all books, REST-style with an entity',
        task: 'Get all three books with a REST-style method that takes the entity, not a path.',
        start: { style: 'rest', op: 'readOne' }, outcome: 'READ Books: 3 rows',
        check: (v) => (v.style === 'restq' ? true : 'Use REST-style with an entity.'),
        hint: 'Omitting the leading slash, or passing an entity, constructs a bound query.', solution: { style: 'restq', op: 'readAll' },
        done: '<code>srv.get(Books)</code> constructs a bound <code>cds.ql</code> query, equivalent to the CRUD-style API.' },
      { id: 'sv-emit', title: 'Fire and forget',
        task: 'Send something to the service that gets nothing back and leaves the table alone.',
        start: {}, outcome: 'Event emitted: nothing returned',
        hint: 'Asynchronous messages have no reply.', solution: { op: 'emit' },
        done: '<code>srv.emit()</code> constructs a <code>cds.Event</code>. All listeners run concurrently, and the method returns nothing.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="crud"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>srv.read(Books,201)</code> start constructing?', options: ['SELECT.from(Books,201)', "srv.send('GET','/Books/201')", 'A cds.Event'], answer: 0,
      why: 'capire: <code>srv.read(\'Books\',...)</code> starts constructing <code>SELECT.from(\'Books\',...)</code>, a bound <code>cds.ql</code> query run through <code>this.run()</code>.' },
    { q: 'How do <code>.on</code> handlers run for an event sent with <code>srv.emit()</code>?', options: ['In sequence, through next()', 'All concurrently'], answer: 1,
      why: 'For <code>cds.Event</code> instances, all matching on handlers run concurrently. For <code>cds.Request</code> instances, they run sequentially.' },
    { q: 'Which API does capire call platform-agnostic to a very large extent?', options: ['REST-style srv.send()', 'cds.ql-based CRUD-style srv.run()'], answer: 1,
      why: 'REST-style APIs tend to become protocol-specific; the <code>cds.ql</code>-based APIs can be translated to local calls, remote calls or SQL.' },
    { q: 'Which method is the central one that all requests and events go through?', options: ['srv.dispatch()', 'srv.init()', 'srv.prepend()'], answer: 0,
      why: '<code>srv.dispatch()</code> is the central method handling all requests or event messages; it ends by calling <code>srv.handle()</code>.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#sv-flow'));
  }
  return { flow, player };
}
