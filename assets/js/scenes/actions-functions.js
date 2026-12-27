// Scene: call one of capire's Sue actions or functions and follow it as an actor flow:
// the caller (a browser over HTTP, or your code with srv.send or the typed API) -> service Sue
// (the declaration in the model, then the this.on handler) -> the stocks data -> back.
// Model, handlers and calls are copied from capire, guides/services/custom-actions.
// capire's handlers use a stocks object it doesn't define; the stage shows three sample values.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const CDS = `service Sue {
  // unbound actions & functions
  function sum (x:Integer, y:Integer) returns Integer;
  function stock (id : Foo:ID) returns Integer;
  action add (x:Integer, to: Integer) returns Integer;

  // bound actions & functions
  entity Foo { key ID:Integer } actions {
    function getStock() returns Integer;
    action order (x:Integer) returns Integer;
    // bound to the collection and not a specific instance of Foo
    action customCreate (in: many $self, x: String) returns Foo;
    // All parameters are optional by default, unless marked with \`not null\`:
    action discard (reason: String not null);
  }
}`;

const IMPL = `module.exports = function Sue(){
  this.on('sum', ({data:{x,y}}) => x+y)
  this.on('add', ({data:{x,to}}) => stocks[to] += x)
  this.on('stock', ({data:{id}}) => stocks[id])
  this.on('getStock','Foo', ({params:[id]}) => stocks[id])
  this.on('order','Foo', ({params:[id],data:{x}}) => stocks[id] -= x)
}`;

const HTTP = `GET .../sue/sum(x=1,y=2)              // unbound function
GET .../sue/stock(id=2)               // unbound function
POST .../sue/add {"x":11,"to":2}      // unbound action
GET .../sue/Foo(2)/Sue.getStock()     // bound function
POST .../sue/Foo(2)/Sue.order {"x":3} // bound action`;

const SEND = `const srv = await cds.connect.to('Sue')
// unbound actions/functions
await srv.send('sum',{x:1,y:2})
await srv.send('stock',{id:2})
await srv.send('add',{x:11,to:2})
// actions/functions bound to collection
await srv.send('getStock','Foo',{id:2})
// for actions/functions bound to entity instance, use this syntax
await srv.send({ event: 'order', entity: 'Foo', data: {x:3}, params: [{id:2}]})`;

const TYPED = `const srv = await cds.connect.to(Sue)
// unbound actions/functions
srv.sum(1,2)
srv.stock(2)
srv.add(11,2)
// bound actions/functions
srv.getStock('Foo',2)
srv.order('Foo',2,3)`;

const STOCKS = [{ id: 1, stock: 10 }, { id: 2, stock: 20 }, { id: 3, stock: 30 }];

// capire's five calls. key: the stocks row touched; next: the new value for actions.
const OPS = {
  sum: { kind: 'function', bound: false, decl: 'function sum (', impl: "this.on('sum',", data: '{x:1, y:2}', result: 3,
    http: ['GET', '.../sue/', 'sum(x=1,y=2)'], send: ['srv.send(', "  'sum',", '  {x:1,y:2})'], typed: ['srv.sum(1,2)'],
    httpLine: 'GET .../sue/sum', sendLine: "srv.send('sum'", typedLine: 'srv.sum(' },
  stock: { kind: 'function', bound: false, decl: 'function stock (', impl: "this.on('stock',", data: '{id:2}', key: 2, result: 20,
    http: ['GET', '.../sue/', 'stock(id=2)'], send: ['srv.send(', "  'stock',", '  {id:2})'], typed: ['srv.stock(2)'],
    httpLine: 'GET .../sue/stock', sendLine: "srv.send('stock'", typedLine: 'srv.stock(' },
  add: { kind: 'action', bound: false, decl: 'action add (', impl: "this.on('add',", data: '{x:11, to:2}', key: 2, next: 31, result: 31, expr: 'stocks[2] += 11',
    http: ['POST', '.../sue/add', '{"x":11,"to":2}'], send: ['srv.send(', "  'add',", '  {x:11,to:2})'], typed: ['srv.add(11,2)'],
    httpLine: 'POST .../sue/add', sendLine: "srv.send('add'", typedLine: 'srv.add(' },
  getStock: { kind: 'function', bound: true, decl: 'function getStock()', impl: "this.on('getStock','Foo'", params: '[2]', key: 2, result: 20,
    http: ['GET', '.../sue/Foo(2)/', 'Sue.getStock()'], send: ['srv.send(', "  'getStock',", "  'Foo',{id:2})"], typed: ['srv.getStock(', "  'Foo',2)"],
    httpLine: 'Sue.getStock()', sendLine: "srv.send('getStock'", typedLine: 'srv.getStock(' },
  order: { kind: 'action', bound: true, decl: 'action order (', impl: "this.on('order','Foo'", data: '{x:3}', params: '[2]', key: 2, next: 17, result: 17, expr: 'stocks[2] -= 3',
    http: ['POST', '.../sue/Foo(2)/', 'Sue.order', '{"x":3}'], send: ['srv.send({', "  event: 'order',", "  entity: 'Foo',", '  data: {x:3},', '  params: [{id:2}]})'], typed: ['srv.order(', "  'Foo',2,3)"],
    httpLine: 'Sue.order', sendLine: "event: 'order'", typedLine: 'srv.order(' },
};

const CALLER = {
  http: { id: 'caller', kind: 'user', title: 'User', sub: 'browser, over HTTP', outCaption: 'Sends a request', inCaption: 'Gets the result' },
  send: { id: 'caller', kind: 'app', title: 'Your code', sub: 'srv.send', outCaption: 'Calls the service', inCaption: 'Gets the result' },
  typed: { id: 'caller', kind: 'app', title: 'Your code', sub: 'typed API', outCaption: 'Calls the service', inCaption: 'Gets the result' },
};

const actors = (via) => [
  { ...CALLER[via], grow: 1.15, min: 210 },
  { id: 'srv', kind: 'service', title: 'service Sue', sub: 'srv/sue.cds + srv/sue.js', grow: 2.1, stations: [
    { id: 'model', title: 'model', code: 'srv/sue.cds' },
    { id: 'on', title: 'on', code: 'srv/sue.js' },
    { id: 'ret', title: 'result', code: 'returns Integer', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'stocks', sub: 'sample data', grow: 1.2, min: 220, inCaption: 'Handler reads or writes', outCaption: 'Value out',
    table: { name: 'stocks', key: 'id', columns: ['id', 'stock'], rows: STOCKS } },
];

function steps(opKey, via) {
  const o = OPS[opKey];
  const what = o.kind === 'action' ? 'Actions modify data in the server' : 'Functions retrieve data';
  const T = (x = {}) => ({ db: { rows: STOCKS, ...x } });
  const changed = o.next !== undefined ? STOCKS.map((r) => (r.id === o.key ? { ...r, stock: o.next } : r)) : STOCKS;
  const callCode = via === 'http' ? [o.httpLine] : via === 'send' ? [o.sendLine] : [o.typedLine];

  let call;
  if (via === 'http') {
    const [method, ...rest] = o.http;
    call = { title: 'HTTP request', meta: method, pill: `${method} ${opKey}`, lines: rest };
  } else {
    call = { title: via === 'send' ? 'srv.send' : 'typed API', meta: 'call', pill: opKey, lines: o[via] };
  }
  const sent = { ...call, title: 'Sent' };
  const reqLines = [['event', `'${opKey}'`]];
  if (o.bound) reqLines.push(['target', 'Foo'], ['params', o.params]);
  if (o.data) reqLines.push(['data', o.data]);
  const req = { title: 'req', meta: 'cds.Request', pill: 'req', lines: reqLines };
  const reqEm = (rows) => ({ ...req, em: rows });
  const dataIdx = reqLines.findIndex((l) => l[0] === 'data');
  const paramIdx = reqLines.findIndex((l) => l[0] === 'params');
  const emIdx = o.bound ? [paramIdx] : [dataIdx];

  const callCap = via === 'http'
    ? (o.kind === 'function'
      ? (o.bound ? 'The browser calls a bound function: <code>GET</code> on <code>Foo(2)</code>, prefixed with the service\'s name as <code>Sue.getStock</code>, with the <code>()</code> you always need for functions.' : 'The browser calls a function with <code>GET</code>. The arguments go inside the <code>()</code>, which you always need to add for functions.')
      : (o.bound ? 'The browser calls a bound action: <code>POST</code> on <code>Foo(2)</code>, prefixed with the service\'s name as <code>Sue.order</code>, with the arguments in the JSON body.' : 'The browser calls an action with <code>POST</code>, with the arguments in the JSON body.'))
    : via === 'send'
      ? (o.bound ? 'Your code calls it with the generic <code>srv.send</code>. For bound actions and functions, always pass the target entity name as second argument.' : 'Your code calls it with the generic <code>srv.send</code>: the event name, then the data.')
      : (o.bound ? `Your code calls the generated method <code>srv.${opKey}</code>. Even with the typed APIs, always pass the target entity name as second argument.` : `Node.js equips the service instance with a method matching the definition, so your code calls <code>srv.${opKey}</code>.`);

  const S = [
    { at: 'caller', token: call, tables: T(), file: 'call', code: callCode, cap: callCap },
    { at: 'model', token: reqEm(emIdx), ghosts: { caller: sent }, tables: T(), file: 'cds', code: [o.decl],
      notes: { model: o.bound ? `Bound ${o.kind} of Foo` : `Unbound ${o.kind}` },
      cap: o.bound
        ? `<code>${opKey}</code> is declared as ${o.kind === 'action' ? 'an' : 'a'} ${o.kind} bound to <code>Foo</code>. ${what}. Bound ones always receive the bound entity's primary key as implicit first argument: here <code>2</code>, in <code>req.params</code>.`
        : `<code>${opKey}</code> is declared as an unbound ${o.kind}. ${what}. Unbound ones are like plain unbound functions in JavaScript: the arguments arrive in <code>req.data</code>.` },
    { at: 'on', token: reqEm(emIdx), ghosts: { caller: sent }, tables: T(), file: 'impl', code: [o.impl],
      notes: { on: `this.on('${opKey}'${o.bound ? ",'Foo'" : ''})` },
      cap: `Custom operations always need custom implementations. The handler registered with <code>this.on('${opKey}'${o.bound ? ",'Foo'" : ''}, ...)</code> serves it${o.bound ? ', reading the key from <code>params</code>' : ''}.` },
  ];
  if (opKey === 'sum') {
    S.push({ at: 'ret', route: 'direct', token: { title: 'returns', meta: 'Integer', pill: '3', lines: ['1 + 2 = 3'] }, ghosts: { caller: sent }, tables: T(), file: 'impl', code: [o.impl],
      notes: { on: 'Returned x+y' },
      cap: '<code>sum</code> just adds <code>x</code> and <code>y</code>. No stored data is touched: the return value <code>3</code> is the result, an <code>Integer</code> as declared.' });
    S.push({ at: 'caller:back', token: { title: 'Result', meta: via === 'http' ? 'response' : 'resolved', pill: '3', lines: ['3'] }, ghosts: { caller: sent }, tables: T(), file: 'call', code: callCode,
      cap: via === 'http' ? '<code>3</code> goes back to the browser in the response.' : 'The call resolves with <code>3</code>, and your code carries on.' });
    return S;
  }
  if (o.next !== undefined) {
    S.push({ at: 'db', token: { title: o.expr, meta: 'write', pill: o.expr, lines: [`20 ${o.next > 20 ? '+' : '-'} ${Math.abs(o.next - 20)} = ${o.next}`] }, ghosts: { caller: sent }, active: ['on'], file: 'impl', code: [o.impl],
      tables: T({ rows: changed, cells: { [o.key]: ['stock'] }, old: { [o.key]: { stock: 20 } } }),
      cap: `The action changes data in the server: <code>stocks[2]</code> goes from 20 to ${o.next}.` });
  } else {
    S.push({ at: 'db', token: { title: 'stocks[2]', meta: 'read', pill: 'stocks[2]', lines: ['read stocks[2]'] }, ghosts: { caller: sent }, active: ['on'], file: 'impl', code: [o.impl],
      tables: T({ hi: [o.key] }),
      cap: 'The function only retrieves data: it reads <code>stocks[2]</code> and changes nothing.' });
  }
  S.push({ at: 'db:back', token: { title: o.next !== undefined ? 'new value' : 'value', meta: 'stocks[2]', pill: String(o.result), lines: [String(o.result)] }, ghosts: { caller: sent }, active: ['on'], file: 'impl', code: [o.impl],
    tables: T({ rows: changed }),
    cap: o.next !== undefined ? `The assignment <code>${o.expr}</code> evaluates to the new value, <code>${o.result}</code>, which the arrow function returns.` : `The arrow function returns the value it read, <code>${o.result}</code>.` });
  S.push({ at: 'ret', token: { title: 'returns', meta: 'Integer', pill: String(o.result), lines: [String(o.result)] }, ghosts: { caller: sent }, file: 'cds', code: [o.decl],
    tables: T({ rows: changed }),
    cap: `The handler's return value is the result of <code>${opKey}</code>: an <code>Integer</code>, as the declaration says with <code>returns Integer</code>.` });
  S.push({ at: 'caller:back', token: { title: 'Result', meta: via === 'http' ? 'response' : 'resolved', pill: String(o.result), lines: [String(o.result)] }, ghosts: { caller: sent }, file: 'call', code: callCode,
    tables: T({ rows: changed }),
    cap: via === 'http' ? `<code>${o.result}</code> goes back to the browser in the response.` : `The call resolves with <code>${o.result}</code>, and your code carries on.` });
  return S;
}

export function mountActionsFunctions(stage) {
  const opSeg = stage.querySelector('#af-op');
  const viaSeg = stage.querySelector('#af-via');
  const host = stage.querySelector('#af-flow');
  const codeHost = stage.querySelector('#af-code');
  let op = 'order', via = 'http', flow, S, player;
  const callFile = () => ({ id: 'call', label: via === 'http' ? 'HTTP calls' : via === 'send' ? 'srv.send calls' : 'typed API calls', lang: 'js', code: via === 'http' ? HTTP : via === 'send' ? SEND : TYPED });
  const code = codePanel(codeHost, [
    callFile(),
    { id: 'cds', label: 'srv/sue.cds', lang: 'cds', code: CDS },
    { id: 'impl', label: 'srv/sue.js', lang: 'js', code: IMPL },
  ], { label: 'Calls, model and implementation' });

  function buildFlow() {
    flow?.ro?.disconnect();
    flow = new Flow(host, { actors: actors(via), label: 'A call to service Sue and back' });
    flow.reserve(Object.keys(OPS).flatMap((k) => steps(k, via)));
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(autoplay) {
    S = steps(op, via);
    flow.state = null;
    const caps = S.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'Action call' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  const press = (seg, b) => seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  opSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-op]');
    if (!b) return;
    op = b.dataset.op; press(opSeg, b); setup(true);
  });
  viaSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-via]');
    if (!b) return;
    via = b.dataset.via; press(viaSeg, b);
    const f = callFile();
    code.setCode('call', f.code);
    codeHost.querySelector(`#${codeHost.id}-tab-call`).textContent = f.label;
    buildFlow(); setup(true);
  });

  buildFlow();
  setup(false);
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
