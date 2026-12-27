// Scene: a few of capire's Node.js best practices at work in one small server. Requests go
// from the client through the bootstrap middlewares (CORS, /health) and a custom handler to
// the Books table. Code follows capire node.js/best-practices: custom CORS, anonymous ping,
// Decimals and Int64 as strings, custom $count. The restock action is an example around
// capire's UPDATE ... set('stock = stock + 1').

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/best-practices';
const BIG = '9007199254740993'; // Number.MAX_SAFE_INTEGER + 2

function serverJs(o) {
  const L = ['// local ./server.js', "const cds = require('@sap/cds')"];
  if (o.cors) L.push('', "const ORIGINS = { 'https://example.com': 1 }", "cds.on('bootstrap', app => app.use ((req, res, next) => {", '  if (req.headers.origin in ORIGINS) {', "    res.set('access-control-allow-origin', req.headers.origin)", "    if (req.method === 'OPTIONS') // preflight request", "      return res.set('access-control-allow-methods', 'GET,HEAD,PUT,PATCH,POST,DELETE').end()", '  }', '  next()', '}))');
  if (o.health) L.push('', "cds.on('bootstrap', app => app.get('/health', (_, res) => {", "  res.status(200).send(`I'm fine, thanks.`)", '}))');
  if (!o.cors && !o.health) L.push('', '// no custom middlewares: the built-in ones apply');
  L.push('', 'module.exports = cds.server // > delegate to default server.js');
  return L.join('\n');
}
function serviceJs(o) {
  const L = ["const cds = require('@sap/cds')", 'module.exports = class CatalogService extends cds.ApplicationService { init() {', '  const { Books } = this.entities', ''];
  if (o.count) L.push("  this.on('READ', 'Books', function (req) {", "    // simple '/$count' request", "    if (req.query.SELECT.columns?.length === 1 && req.query.SELECT.columns[0].as === '$count')", '      return [{ $count: 100 }]', '    const resultSet = [ ... ]', '    // request contains $count=true', '    if (req.query.SELECT.count === true) resultSet.$count = 100', '    return resultSet', '  })', '');
  else L.push("  this.on('READ', 'Books', function (req) {", '    const resultSet = [ ... ]', '    return resultSet // $count requests not handled', '  })', '');
  L.push("  this.on('restock', async () => {");
  if (o.math === 'db') L.push('    // arithmetic in the database', "    await UPDATE(Books).set('stock = stock + 1').where({ ID: 1 })");
  else L.push('    // arithmetic in JavaScript', '    const { stock } = await SELECT.one.from(Books).where({ ID: 1 })', '    await UPDATE(Books).set({ stock: Number(stock) + 1 }).where({ ID: 1 })');
  L.push('  })', '  return super.init()', '}}');
  return L.join('\n');
}

const BOOKS = [{ ID: 1, title: 'Wuthering Heights', stock: BIG }, { ID: 2, title: 'Jane Eyre', stock: '11' }];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Client', sub: 'browser or monitor', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.05, min: 190,
    info: { what: 'Whoever calls the app: a UI in the browser, another origin, or an availability monitor.', like: 'Visitors at the shop door, and the inspector who checks it is open.' } },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'server.js and CatalogService', grow: 2.7,
    info: { what: 'A CAP Node.js app. The runtime doesn\'t mount extra express middlewares by itself; you add them in the <code>bootstrap</code> event.',
      like: 'The shop, with the door rules you chose.',
      capire: 'To keep builds as small as possible, the Node.js runtime doesn\'t bring any potentially unnecessary dependencies and, hence, doesn\'t automatically mount any express middlewares, such as the popular <code>helmet</code>.', href: `${CAPIRE}#securing-your-application` },
    stations: [
      { id: 'mw', title: 'bootstrap', code: 'app.use(...)', does: 'Your express middlewares, like CORS',
        info: { what: 'Middlewares you mount in <code>cds.on(\'bootstrap\')</code>. For production, add CORS here, or override <code>/health</code>.',
          like: 'The door rules: who may come in from where.',
          capire: 'For production, you can add CORS to your CAP server as follows', code: "const ORIGINS = { 'https://example.com': 1 }\ncds.on('bootstrap', app => app.use ((req, res, next) => {\n  if (req.headers.origin in ORIGINS) {\n    res.set('access-control-allow-origin', req.headers.origin)\n    ...\n  }\n  next()\n}))", href: `${CAPIRE}#cross-origin-resource-sharing-cors` } },
      { id: 'health', title: '/health', code: 'built-in', does: 'Answers availability pings',
        info: { what: 'The built-in anonymous ping endpoint. It uses no authentication and answers <code>{ status: \'UP\' }</code> with status 200.',
          like: 'A light by the door that says "open".',
          capire: 'From <code>@sap/cds^7.8</code> onwards, the Node.js runtime provides such an endpoint for availability monitoring out of the box at <code>/health</code> that returns <code>{ status: \'UP\' }</code> (with status code 200).', href: `${CAPIRE}#anonymous-ping` } },
      { id: 'on', title: 'srv.on', code: "'READ' / 'restock'", does: 'Your custom handlers',
        info: { what: 'Your own <code>on</code> handlers. A custom <code>READ</code> should also support <code>$count</code> requests. <code>restock</code> changes an <code>Int64</code> value, which is safest done in the database.',
          like: 'The clerk who handles the special requests.',
          capire: 'When you write custom <code>READ</code> on-handlers, you should also support requests that contain <code>$count</code>, such as <code>GET /Books/$count</code> or <code>GET /Books?$count=true</code>.', href: `${CAPIRE}#custom-count` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.4, min: 250, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database. <code>Decimal</code> and <code>Int64</code> values come back as strings, on HANA, PostgreSQL and SQLite alike.',
      like: 'The storeroom, where big numbers are counted exactly.',
      capire: '<code>Decimal</code> and <code>Int64</code> values are always returned as <strong>strings</strong>, not JavaScript numbers.', href: `${CAPIRE}#decimals-int64` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'Books, with <code>stock</code> typed <code>Int64</code>. Book 1 has a value above <code>Number.MAX_SAFE_INTEGER</code>, to show what JavaScript arithmetic does to it.', like: 'Index cards with very long numbers on them.' } } },
];

const REQ = {
  health: ['GET', '/health'],
  count: ['GET', '/odata/v4/catalog/Books/$count'],
  countTrue: ['GET', '/odata/v4/catalog/Books?$count=true'],
  restock: ['POST', '/odata/v4/catalog/restock'],
  cors: ['OPTIONS', '/odata/v4/catalog/Books'],
};

function simulate(o) {
  const [method, path] = REQ[o.request];
  const origin = String(o.origin || '').trim();
  if (o.request === 'cors' && !/^https?:\/\/[\w.-]+(:\d+)?$/.test(origin)) throw new LabError('Give the origin as a scheme and host, like https://example.com.');
  const steps = [];
  const tables = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const req = { title: 'HTTP request', meta: method, pill: `${method} ${path.replace('/odata/v4/catalog', '')}`, lines: [`${method} ${path}`, ...(o.request === 'cors' ? [`Origin: ${origin}`] : [])] };
  const g = { user: { ...req, title: 'Sent' } };
  const prod = o.production;
  steps.push({ at: 'user', token: req, tables: tables(), code: [], file: 'server', cap: `The client sends <code>${method} ${path}</code>${o.request === 'cors' ? ` from <code>${origin}</code>, a preflight request` : ''}${prod ? ', to the app running in production' : ''}.`, simple: { health: 'A monitor asks: are you up?', count: 'The browser asks how many books there are.', countTrue: 'The browser asks for the books and their count.', restock: 'The browser asks to add one to the stock.', cors: 'A page from another website asks if it may talk to this app.' }[o.request] });
  const end = (tok, outcome, cap, simple, extra = {}) => { steps.push({ at: 'user:back', route: 'direct', token: tok, ghosts: g, tables: tables(), code: [], file: 'server', cap, simple, ...extra }); return { steps, outcome, code: { server: serverJs(o), service: serviceJs(o) } }; };

  if (o.request === 'cors') {
    if (!prod) {
      steps.push({ at: 'mw', token: { title: 'CORS', meta: 'not production', pill: 'allowed', lines: ['built-in server.js:', 'all origins allowed'] }, ghosts: g, notes: { mw: 'All origins allowed', health: 'Not for this path, skipped', on: 'Not run' }, tables: tables(), code: o.cors ? ['req.headers.origin in ORIGINS'] : [], file: 'server',
        cap: 'Not running in production, CAP\'s built-in <code>server.js</code> allows all origins.', simple: 'While you develop, every website is let in.' });
      return end({ title: 'Response', meta: 'CORS allowed', pill: 'allowed', lines: ['preflight ok', '(development)'] }, 'CORS: allowed', 'The browser may go on with the cross-origin request.', 'The other website may talk to the app.');
    }
    const ok = o.cors && origin === 'https://example.com';
    steps.push({ at: 'mw', token: { title: 'CORS', meta: o.cors ? 'your middleware' : 'none mounted', pill: ok ? 'allowed' : 'no header', lines: ok ? ['access-control-allow-origin:', `  ${origin}`, 'access-control-allow-methods:', '  GET,HEAD,PUT,PATCH,POST,DELETE'] : [o.cors ? `${origin} not in ORIGINS` : 'no CORS middleware', 'no CORS headers set'] },
      ghosts: g, notes: { mw: ok ? 'Sets CORS headers' : 'No CORS headers', health: 'Not for this path, skipped', on: 'Not run' }, tables: tables(), code: o.cors ? (ok ? ["res.set('access-control-allow-origin'", "if (req.method === 'OPTIONS')", "return res.set('access-control-allow-methods'"] : ['if (req.headers.origin in ORIGINS)', 'next()']) : [], file: 'server',
      cap: ok ? 'In production, your CORS middleware finds the origin in <code>ORIGINS</code>, sets <code>access-control-allow-origin</code>, and answers the preflight with the allowed methods.' : o.cors ? `The origin <code>${origin}</code> isn't in <code>ORIGINS</code>, so no CORS header is set.` : 'In production, the built-in server doesn\'t allow all origins any more, and no CORS middleware is mounted, so no CORS header is set.',
      simple: ok ? 'The door rule knows this website and lets it in.' : 'No rule lets this website in.' });
    return end({ title: 'Response', meta: ok ? 'CORS allowed' : 'no CORS headers', pill: ok ? 'allowed' : 'no header', lines: ok ? ['preflight ok'] : ['no access-control-allow-origin'] }, ok ? 'CORS: allowed' : 'CORS: no header',
      ok ? 'The browser may go on with the cross-origin request.' : 'Without <code>access-control-allow-origin</code>, the browser doesn\'t let the page from the other origin use the response.', ok ? 'The other website may talk to the app.' : 'The browser keeps the other website out.');
  }

  if (o.request === 'health') {
    if (o.health) {
      steps.push({ at: 'mw', token: { title: 'your /health', meta: 'custom middleware', pill: '200', lines: ["I'm fine, thanks."] }, ghosts: g, notes: { mw: 'Answers /health', health: 'Overridden, skipped', on: 'Not run' }, tables: tables(), code: ["app.get('/health'", "res.status(200).send"], file: 'server',
        cap: 'Your middleware, registered during bootstrapping, overrides the default implementation of <code>/health</code>.', simple: 'Your own door light answers.' });
      return end({ title: 'Response', meta: '200', pill: '200', lines: ["I'm fine, thanks."] }, "200 I'm fine, thanks.", 'The ping is answered without authentication and without touching the database.', 'The monitor hears the app is fine.');
    }
    steps.push({ at: 'mw', token: { ...req, title: 'request' }, ghosts: g, notes: { mw: o.cors ? 'Passes: next()' : 'Nothing mounted', on: 'Not run' }, tables: tables(), code: o.cors ? ['next()'] : [], file: 'server', cap: 'No custom middleware handles <code>/health</code>.', simple: 'Nothing special happens at the door.' });
    steps.push({ at: 'health', token: { title: 'built-in /health', meta: 'no auth', pill: '200', lines: ["{ status: 'UP' }"] }, ghosts: g, notes: { health: 'Answers', on: 'Not run' }, tables: tables(), code: [], file: 'server',
      cap: 'The built-in endpoint answers <code>{ status: \'UP\' }</code> with status 200. An anonymous ping uses no authentication or authorization, with the least overhead possible.', simple: 'The built-in light says: open.' });
    return end({ title: 'Response', meta: '200', pill: '200', lines: ["{ status: 'UP' }"] }, "200 { status: 'UP' }", 'More sophisticated health checks, like database availability, should use authentication to prevent Denial of Service attacks.', 'The monitor hears the app is up.');
  }

  steps.push({ at: 'mw', token: { ...req, title: 'request' }, ghosts: g, notes: { mw: o.cors ? 'Passes: next()' : 'Nothing mounted', health: 'Not for this path, skipped' }, tables: tables(), code: o.cors ? ['next()'] : [], file: 'server', cap: 'The middlewares let the request through to the service.', simple: 'The door lets the request in.' });

  if (o.request === 'count' || o.request === 'countTrue') {
    if (!o.count) throw new LabError('Without $count support, capire doesn\'t say what the client gets back, so this simulation doesn\'t guess. Switch on $count support in the handler.');
    const simple = o.request === 'count';
    steps.push({ at: 'on', token: { title: 'req.query', meta: 'SELECT', pill: simple ? '$count' : 'count: true', lines: simple ? ["columns: [{ as: '$count' }]", '→ [{ $count: 100 }]'] : ['count: true', '→ resultSet.$count = 100'] }, ghosts: g, notes: { on: simple ? 'Returns the count' : 'Adds $count' }, tables: tables(), code: simple ? ["req.query.SELECT.columns[0].as === '$count'", 'return [{ $count: 100 }]'] : ['if (req.query.SELECT.count === true)'], file: 'service',
      cap: simple ? 'The custom <code>READ</code> handler sees a simple <code>/$count</code> request: one column, <code>as: \'$count\'</code>. It returns <code>[{ $count: 100 }]</code>.' : 'The request contains <code>$count=true</code>, so <code>req.query.SELECT.count</code> is true and the handler sets <code>resultSet.$count</code>.',
      simple: simple ? 'Your clerk notices the question is only "how many?" and answers with a number.' : 'Your clerk adds the total count to the list.' });
    return end({ title: 'Response', meta: '200 OK', pill: '200', lines: simple ? ['100'] : ['@odata.count: 100', 'value: [ … ]'] }, simple ? '[{ $count: 100 }]' : 'rows with $count: 100',
      'The custom handler answers without asking the database here: the count of 100 is capire\'s example value.', 'The browser gets its answer.');
  }

  // restock
  const before = BIG;
  const after = o.math === 'db' ? (BigInt(BIG) + 1n).toString() : String(Number(BIG) + 1);
  steps.push({ at: 'on', token: { title: 'restock', meta: o.math === 'db' ? 'in the database' : 'in JavaScript', pill: 'restock', lines: o.math === 'db' ? ["UPDATE(Books)", ".set('stock = stock + 1')"] : [`stock = '${BIG}'`, `Number(stock) + 1`, `= ${after}`], em: o.math === 'db' ? [] : [2] },
    ghosts: g, notes: { on: o.math === 'db' ? 'Arithmetic in the DB' : 'Arithmetic in JS' }, tables: tables(), code: o.math === 'db' ? ["set('stock = stock + 1')"] : ['Number(stock) + 1'], file: 'service',
    cap: o.math === 'db' ? 'The handler leaves the arithmetic to the database: <code>set(\'stock = stock + 1\')</code>.' : `The handler reads <code>stock</code>, a string <code>'${BIG}'</code>, and adds 1 in JavaScript. The number is beyond <code>Number.MAX_SAFE_INTEGER</code>, so <code>Number(stock) + 1</code> gives <code>${after}</code>: precision is lost, silently.`,
    simple: o.math === 'db' ? 'Your clerk asks the storeroom to add one.' : 'Your clerk does the sum by hand, and the very long number comes out wrong.' });
  const sql = o.math === 'db' ? ['UPDATE Books', 'SET stock = stock + 1', 'WHERE ID = 1'] : ['UPDATE Books', 'SET stock = ?', 'WHERE ID = 1', `[${after}]`];
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: sql }, ghosts: g, active: ['on'], tables: { db: { rows: BOOKS.map((b) => (b.ID === 1 ? { ...b, stock: after } : b)), cells: { 1: ['stock'] }, old: { 1: { stock: before } } } }, code: [], file: 'service',
    cap: o.math === 'db' ? `The database computes <code>${after}</code> exactly.` : `The database stores what JavaScript computed: <code>${after}</code>, which is 1 less than before, not 1 more.`, simple: o.math === 'db' ? 'The storeroom adds one, exactly.' : 'The wrong number is saved.' });
  steps.push({ at: 'db:back', token: { title: 'stock', meta: 'Int64, as a string', pill: 'string', lines: [`'${after}'`] }, ghosts: g, active: ['on'], tables: { db: { rows: BOOKS.map((b) => (b.ID === 1 ? { ...b, stock: after } : b)) } }, code: [], file: 'service',
    cap: '<code>Int64</code> values come back as strings, not JavaScript numbers.', simple: 'The number comes back as text, so nothing gets rounded.' });
  return end({ title: 'Response', meta: '204', pill: '204', lines: [`stock is now ${after}`] }, `stock ${after}`,
    o.math === 'db' ? 'Calculations on <code>Decimal</code> / <code>Int64</code> fields should be done in the database.' : 'Doing such calculations in JavaScript risks silently losing precision: do them in the database instead.',
    o.math === 'db' ? 'Done: one more in stock.' : 'Done, but the stock is wrong and nobody got an error.', { tables: { db: { rows: BOOKS.map((b) => (b.ID === 1 ? { ...b, stock: after } : b)) } } });
}

const DEF = { request: 'health', production: false, cors: true, origin: 'https://example.com', health: false, count: true, math: 'db' };
const SCEN = {
  health: { ...DEF },
  count: { ...DEF, request: 'count' },
  countTrue: { ...DEF, request: 'countTrue' },
  restock: { ...DEF, request: 'restock', math: 'js' },
  cors: { ...DEF, request: 'cors', production: true },
};

export function mountBestPractices(stage) {
  const choices = stage.querySelector('#bp-choices');
  const flow = new Flow(stage.querySelector('#bp-flow'), { actors: ACTORS, label: 'Requests through a CAP server built with capire\'s best practices' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#bp-code'), [
    { id: 'server', label: 'server.js', lang: 'js', code: serverJs(DEF) },
    { id: 'service', label: 'srv/cat-service.js', lang: 'js', code: serviceJs(DEF) },
  ], { label: 'Server and service code' });
  let run = S.health;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'server', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Request flow' });
  const load = (r) => { run = r; code.setCode('server', r.code.server); code.setCode('service', r.code.service); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Switch each practice on or off and see the symptom',
    intro: 'Pick a request, then turn the practices on or off: CORS for production, your own <code>/health</code>, <code>$count</code> support, and where arithmetic happens.',
    fields: [
      { id: 'request', label: 'Request', type: 'select', options: [['health', 'GET /health'], ['count', 'GET /Books/$count'], ['countTrue', 'GET /Books?$count=true'], ['restock', 'POST /restock (stock + 1)'], ['cors', 'OPTIONS preflight from another origin']] },
      { id: 'origin', label: 'Origin of the preflight', type: 'text', hint: 'ORIGINS allows https://example.com' },
      { id: 'production', label: 'Running in production', type: 'toggle' },
      { id: 'cors', label: 'Mount the custom CORS middleware', type: 'toggle' },
      { id: 'health', label: "Override <code>/health</code> with your own middleware", type: 'toggle' },
      { id: 'count', label: 'Custom READ handler supports <code>$count</code>', type: 'toggle' },
      { id: 'math', label: 'Do the <code>Int64</code> arithmetic', type: 'select', options: [['db', 'in the database'], ['js', 'in JavaScript']] },
    ],
    defaults: DEF,
    presets: [
      { label: 'Built-in /health', values: {}, expect: "200 { status: 'UP' }", note: 'Out of the box from <code>@sap/cds^7.8</code>.' },
      { label: 'Your own /health', values: { health: true }, expect: "200 I'm fine, thanks.", note: 'A middleware registered during bootstrapping overrides the default.' },
      { label: 'Simple $count', values: { request: 'count' }, expect: '[{ $count: 100 }]', note: 'One column, named <code>$count</code>.' },
      { label: '$count=true', values: { request: 'countTrue' }, expect: 'rows with $count: 100', note: '<code>req.query.SELECT.count</code> is true.' },
      { label: 'Arithmetic in the database', values: { request: 'restock' }, expect: 'stock 9007199254740994', note: 'Exact.' },
      { label: 'Arithmetic in JavaScript', values: { request: 'restock', math: 'js' }, expect: 'stock 9007199254740992', note: 'Beyond <code>Number.MAX_SAFE_INTEGER</code>, precision is silently lost.' },
      { label: 'CORS in development', values: { request: 'cors', cors: false }, expect: 'CORS: allowed', note: 'Not in production, the built-in server.js allows all origins.' },
      { label: 'CORS in production, no middleware', values: { request: 'cors', cors: false, production: true }, expect: 'CORS: no header', note: 'In production you add CORS yourself.' },
      { label: 'Unknown origin', values: { request: 'cors', production: true, origin: 'https://other.example' }, expect: 'CORS: no header', note: 'Only origins in <code>ORIGINS</code> get the header.' },
    ],
    challenges: [
      { id: 'bp-exact', title: 'Keep the big number exact',
        task: 'The restock makes book 1\'s stock go <em>down</em>. Fix it so the stock goes up by exactly one.',
        start: { request: 'restock', math: 'js' }, outcome: 'stock 9007199254740994',
        check: (v) => (v.request === 'restock' ? true : 'Keep the restock request.'),
        hint: 'Where does capire want calculations on Int64 fields to happen?', solution: { request: 'restock', math: 'db' },
        done: 'Calculations on <code>Decimal</code> / <code>Int64</code> fields should be done in the database. JavaScript\'s <code>Number</code> can\'t represent these values exactly.' },
      { id: 'bp-cors', title: 'Let example.com in, in production',
        task: 'A UI on <code>https://example.com</code> sends a preflight to the app in production and gets no CORS header. Let it in, still in production.',
        start: { request: 'cors', production: true, cors: false }, outcome: 'CORS: allowed',
        check: (v) => (v.production && v.origin.trim() === 'https://example.com' ? true : 'Stay in production, with the origin https://example.com.'),
        hint: 'The built-in server only allows all origins when not in production.', solution: { request: 'cors', production: true, cors: true },
        done: 'For production, you add CORS to your CAP server in the <code>bootstrap</code> event, or configure it in the App Router, but not in both.' },
      { id: 'bp-health', title: 'Answer the ping your way',
        task: 'Make <code>GET /health</code> answer <code>I\'m fine, thanks.</code>',
        start: { request: 'health' }, outcome: "200 I'm fine, thanks.",
        check: (v) => (v.request === 'health' ? true : 'Keep GET /health.'),
        hint: 'You can override the default implementation during bootstrapping.', solution: { request: 'health', health: true },
        done: 'A custom express middleware registered during bootstrapping overrides the built-in <code>/health</code>.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="health"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which version range does capire recommend for dependencies during development?', options: ['Exact versions like 7.2.0', 'Caret ranges like ^7.2.0'], answer: 1,
      why: 'Always use the latest minor releases, for example <code>^7.2.0</code>. The caret form is the default for <code>npm install</code>.' },
    { q: 'When do you freeze dependencies with a package-lock.json?', options: ['When publishing a reuse package', 'Before deploying to end consumers'], answer: 1,
      why: 'Lock dependencies before deploying. When publishing for reuse, keep open ranges and don\'t do <code>npm shrinkwrap</code>.' },
    { q: 'How are <code>Decimal</code> and <code>Int64</code> values returned?', options: ['As JavaScript numbers', 'As strings'], answer: 1,
      why: 'They are always returned as strings, because JavaScript\'s <code>Number</code> type can\'t represent them without risk of losing precision.' },
    { q: 'An unexpected error happens in your handler. What does capire advise?', options: ['Catch it and keep running', 'Let it crash: fail loudly'], answer: 1,
      why: 'Never attempt to catch and handle unexpected errors. Fail loudly, and don\'t keep an app running after such an event.' },
    { q: 'What does <code>req.timestamp</code> hold during one request?', options: ['The same Date everywhere', 'A new Date on each access'], answer: 0,
      why: 'It holds the current time (<code>new Date()</code>) and stays the same until the request finished.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#bp-flow'));
  }
  return { flow, player };
}
