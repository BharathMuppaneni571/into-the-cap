// Scene: call one of capire's Sue actions or functions and follow it as an actor flow:
// the caller (a browser over HTTP, or your code with srv.send or the typed API) -> service Sue
// (the declaration in the model, then the this.on handler) -> the stocks data -> back.
// Model, handlers and calls are copied from capire, guides/services/custom-actions.
// capire's handlers use a stocks object it doesn't define; the stage shows three sample values.
// The lab lets the reader change the operation, the arguments, the stocks values, the call style
// and, for HTTP, capire's convenience forms (no service prefix, no (), query options).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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

const HREF = {
  define: 'https://cap.cloud.sap/docs/guides/services/custom-actions#defining-custom-actions',
  kinds: 'https://cap.cloud.sap/docs/guides/services/custom-actions#kinds-of-actions',
  impl: 'https://cap.cloud.sap/docs/guides/services/custom-actions#implementing-actions',
  call: 'https://cap.cloud.sap/docs/guides/services/custom-actions#calling-actions-functions',
};
const STOCKS = [{ id: 1, stock: 10 }, { id: 2, stock: 20 }, { id: 3, stock: 30 }];
const META = {
  sum: { kind: 'function', bound: false, decl: 'function sum (', impl: "this.on('sum'," },
  stock: { kind: 'function', bound: false, decl: 'function stock (', impl: "this.on('stock'," },
  add: { kind: 'action', bound: false, decl: 'action add (', impl: "this.on('add'," },
  getStock: { kind: 'function', bound: true, decl: 'function getStock()', impl: "this.on('getStock','Foo'" },
  order: { kind: 'action', bound: true, decl: 'action order (', impl: "this.on('order','Foo'" },
};

// a: { x, y, id } ; form: 'standard' | 'convenience' -> one call description
function callOf(op, a, form = 'standard') {
  const conv = form === 'convenience';
  const pre = conv ? '' : 'Sue.';
  const C = {
    sum: { data: `{x:${a.x}, y:${a.y}}`, http: ['GET', '.../sue/', conv ? `sum?x=${a.x}&y=${a.y}` : `sum(x=${a.x},y=${a.y})`], send: ['srv.send(', "  'sum',", `  {x:${a.x},y:${a.y}})`], typed: [`srv.sum(${a.x},${a.y})`],
      httpLine: 'GET .../sue/sum', sendLine: "srv.send('sum'", typedLine: 'srv.sum(' },
    stock: { data: `{id:${a.id}}`, http: ['GET', '.../sue/', conv ? `stock?id=${a.id}` : `stock(id=${a.id})`], send: ['srv.send(', "  'stock',", `  {id:${a.id}})`], typed: [`srv.stock(${a.id})`],
      httpLine: 'GET .../sue/stock', sendLine: "srv.send('stock'", typedLine: 'srv.stock(' },
    add: { data: `{x:${a.x}, to:${a.id}}`, http: ['POST', '.../sue/add', `{"x":${a.x},"to":${a.id}}`], send: ['srv.send(', "  'add',", `  {x:${a.x},to:${a.id}})`], typed: [`srv.add(${a.x},${a.id})`],
      httpLine: 'POST .../sue/add', sendLine: "srv.send('add'", typedLine: 'srv.add(' },
    getStock: { params: `[${a.id}]`, http: ['GET', `.../sue/Foo(${a.id})/`, conv ? 'getStock' : `${pre}getStock()`], send: ['srv.send(', "  'getStock',", `  'Foo',{id:${a.id}})`], typed: ['srv.getStock(', `  'Foo',${a.id})`],
      httpLine: 'Sue.getStock()', sendLine: "srv.send('getStock'", typedLine: 'srv.getStock(' },
    order: { data: `{x:${a.x}}`, params: `[${a.id}]`, http: ['POST', `.../sue/Foo(${a.id})/`, `${pre}order`, `{"x":${a.x}}`], send: ['srv.send({', "  event: 'order',", "  entity: 'Foo',", `  data: {x:${a.x}},`, `  params: [{id:${a.id}}]})`], typed: ['srv.order(', `  'Foo',${a.id},${a.x})`],
      httpLine: 'Sue.order', sendLine: "event: 'order'", typedLine: 'srv.order(' },
  };
  return { ...META[op], ...C[op] };
}

const CALLER = {
  http: { id: 'caller', kind: 'user', title: 'User', sub: 'browser, over HTTP', outCaption: 'Sends a request', inCaption: 'Gets the result',
    info: { what: 'A browser calling the operation over HTTP. Functions are called with <code>GET</code> and their arguments in <code>()</code>; actions with <code>POST</code> and a JSON body.',
      like: 'A customer at the counter who asks a question (function) or places an order (action).',
      capire: 'You always need to add the <code>()</code> for functions, even if no arguments are required.', code: HTTP, href: HREF.call } },
  send: { id: 'caller', kind: 'app', title: 'Your code', sub: 'srv.send', outCaption: 'Calls the service', inCaption: 'Gets the result',
    info: { what: 'Your own Node.js code calling the service with the generic <code>srv.send</code>: the event name, the entity for bound ones, then the data.',
      like: 'A colleague phoning the shop from the back office: same request, no counter in between.',
      capire: 'Always pass the target entity name as second argument for bound actions/functions.', code: SEND, href: HREF.call } },
  typed: { id: 'caller', kind: 'app', title: 'Your code', sub: 'typed API', outCaption: 'Calls the service', inCaption: 'Gets the result',
    info: { what: 'Your own Node.js code calling a method that CAP generated from the model, like <code>srv.order(\'Foo\',2,3)</code>.',
      like: 'A speed-dial button with the shop\'s order already filled in: you just add the numbers.',
      capire: 'Even with that typed APIs, always pass the target entity name as second argument for bound actions/functions.', code: TYPED, href: HREF.call } },
};

const actors = (via) => [
  { ...CALLER[via], grow: 1.15, min: 210 },
  { id: 'srv', kind: 'service', title: 'service Sue', sub: 'srv/sue.cds + srv/sue.js', grow: 2.1,
    info: { what: 'The service with custom operations next to its entity <code>Foo</code>. CAP can\'t guess what they do, so <code>srv/sue.js</code> implements each one.',
      like: 'A shop with special services on top of the usual buying and selling, each with its own clerk.',
      capire: 'These custom operations always need custom implementations in corresponding events handlers.', href: HREF.define },
    stations: [
      { id: 'model', title: 'model', code: 'srv/sue.cds', does: 'Declares the operation and its parameters',
        info: { what: 'The declaration of the operation: action or function, bound to <code>Foo</code> or unbound, its parameters and what it returns.',
          like: 'The menu that lists each special service and what you have to tell the clerk.',
          capire: 'Bound actions/functions always receive the bound entity\'s primary key as implicit first argument, similar to <code>this</code> pointers in Java or JavaScript.', code: CDS, href: HREF.kinds } },
      { id: 'on', title: 'on', code: 'srv/sue.js', does: 'Your handler does the work',
        info: { what: 'The handler registered with <code>this.on(\'name\', ...)</code>. It reads the arguments from <code>req.data</code>, and for bound ones the key from <code>req.params</code>.',
          like: 'The clerk who actually does the job and hands back the answer.',
          capire: 'Event handlers for actions or functions are very similar to those for CRUD events, with the name of the action/function replacing the name of the CRUD operations.', code: IMPL, href: HREF.impl } },
      { id: 'ret', title: 'result', code: 'returns Integer', lane: 'out', does: 'Returns the handler\'s value as result',
        info: { what: 'What the handler returns becomes the result of the call, of the type the declaration names with <code>returns</code>.',
          like: 'The receipt the clerk hands you at the end.', href: HREF.define } },
    ] },
  { id: 'db', kind: 'db', title: 'stocks', sub: 'sample data', grow: 1.2, min: 220, inCaption: 'Handler reads or writes', outCaption: 'Value out',
    info: { what: 'The data the handlers use. capire\'s sample handlers refer to a <code>stocks</code> object without defining it; here it is a small table.',
      like: 'The shelf count on the stockroom wall.' },
    table: { name: 'stocks', key: 'id', columns: ['id', 'stock'], rows: STOCKS,
      info: { what: 'One row per <code>Foo</code> id with its stock. Functions only read it; actions change it.',
        like: 'A tally sheet: asking how many are left doesn\'t change it, selling some does.',
        capire: 'Functions retrieve data', href: HREF.kinds } } },
];

// Steps for one call. o: callOf(...) ; stocks: rows ; returns { steps, result, before, after }
function steps(op, via, a = { x: 3, y: 2, id: 2 }, stocks = STOCKS, form = 'standard') {
  const o = callOf(op, a, form);
  const what = o.kind === 'action' ? 'Actions modify data in the server' : 'Functions retrieve data';
  const T = (x = {}) => ({ db: { rows: stocks, ...x } });
  const key = op === 'sum' ? null : a.id;
  const row = key === null ? null : stocks.find((r) => r.id === key);
  const before = row ? row.stock : null;
  const result = op === 'sum' ? a.x + a.y : op === 'add' ? before + a.x : op === 'order' ? before - a.x : before;
  const writes = op === 'add' || op === 'order';
  const changed = writes ? stocks.map((r) => (r.id === key ? { ...r, stock: result } : r)) : stocks;
  const expr = op === 'add' ? `stocks[${key}] += ${a.x}` : op === 'order' ? `stocks[${key}] -= ${a.x}` : '';
  const callCode = via === 'http' ? [o.httpLine] : via === 'send' ? [o.sendLine] : [o.typedLine];

  let call;
  if (via === 'http') {
    const [method, ...rest] = o.http;
    call = { title: 'HTTP request', meta: method, pill: `${method} ${op}`, lines: rest };
  } else {
    call = { title: via === 'send' ? 'srv.send' : 'typed API', meta: 'call', pill: op, lines: o[via] };
  }
  const sent = { ...call, title: 'Sent' };
  const reqLines = [['event', `'${op}'`]];
  if (o.bound) reqLines.push(['target', 'Foo'], ['params', o.params]);
  if (o.data) reqLines.push(['data', o.data]);
  const req = { title: 'req', meta: 'cds.Request', pill: 'req', lines: reqLines };
  const reqEm = (rows) => ({ ...req, em: rows });
  const emIdx = o.bound ? [reqLines.findIndex((l) => l[0] === 'params')] : [reqLines.findIndex((l) => l[0] === 'data')];
  const conv = via === 'http' && form === 'convenience';

  const callCap = via === 'http'
    ? (o.kind === 'function'
      ? (o.bound ? (conv ? 'The browser calls a bound function with <code>GET</code> on <code>Foo(' + key + ')</code>, using capire\'s conveniences: no <code>Sue.</code> prefix, and no <code>()</code> since no parameter is required.' : `The browser calls a bound function: <code>GET</code> on <code>Foo(${key})</code>, prefixed with the service's name as <code>Sue.getStock</code>, with the <code>()</code> you always need for functions.`)
        : (conv ? 'The browser calls a function with <code>GET</code>, passing the parameters as query options, one of capire\'s conveniences.' : 'The browser calls a function with <code>GET</code>. The arguments go inside the <code>()</code>, which you always need to add for functions.'))
      : (o.bound ? (conv ? `The browser calls a bound action: <code>POST</code> on <code>Foo(${key})/order</code>, without the service-name prefix, as capire allows for convenience.` : `The browser calls a bound action: <code>POST</code> on <code>Foo(${key})</code>, prefixed with the service's name as <code>Sue.order</code>, with the arguments in the JSON body.`) : 'The browser calls an action with <code>POST</code>, with the arguments in the JSON body.'))
    : via === 'send'
      ? (o.bound ? 'Your code calls it with the generic <code>srv.send</code>. For bound actions and functions, always pass the target entity name as second argument.' : 'Your code calls it with the generic <code>srv.send</code>: the event name, then the data.')
      : (o.bound ? `Your code calls the generated method <code>srv.${op}</code>. Even with the typed APIs, always pass the target entity name as second argument.` : `Node.js equips the service instance with a method matching the definition, so your code calls <code>srv.${op}</code>.`);
  const callSimple = {
    sum: `${via === 'http' ? 'The browser' : 'Your code'} asks Sue: what is ${a.x} plus ${a.y}?`,
    stock: `${via === 'http' ? 'The browser' : 'Your code'} asks Sue: how many are in stock for id ${key}?`,
    add: `${via === 'http' ? 'The browser' : 'Your code'} tells Sue: add ${a.x} to the stock of id ${key}.`,
    getStock: `${via === 'http' ? 'The browser' : 'Your code'} asks Foo ${key}: how many do you have in stock?`,
    order: `${via === 'http' ? 'The browser' : 'Your code'} tells Foo ${key}: take ${a.x} out of your stock.`,
  }[op];

  const S = [
    { at: 'caller', token: call, tables: T(), file: 'call', code: callCode, cap: callCap, simple: callSimple },
    { at: 'model', token: reqEm(emIdx), ghosts: { caller: sent }, tables: T(), file: 'cds', code: [o.decl],
      notes: { model: o.bound ? `Bound ${o.kind} of Foo` : `Unbound ${o.kind}` },
      cap: o.bound
        ? `<code>${op}</code> is declared as ${o.kind === 'action' ? 'an' : 'a'} ${o.kind} bound to <code>Foo</code>. ${what}. Bound ones always receive the bound entity's primary key as implicit first argument: here <code>${key}</code>, in <code>req.params</code>.`
        : `<code>${op}</code> is declared as an unbound ${o.kind}. ${what}. Unbound ones are like plain unbound functions in JavaScript: the arguments arrive in <code>req.data</code>.`,
      simple: o.bound ? `The menu says this ${o.kind} belongs to one Foo, so Sue is told which one: number ${key}.` : `The menu says this is a free-standing ${o.kind}. The numbers travel along as its data.` },
    { at: 'on', token: reqEm(emIdx), ghosts: { caller: sent }, tables: T(), file: 'impl', code: [o.impl],
      notes: { on: `this.on('${op}'${o.bound ? ",'Foo'" : ''})` },
      cap: `Custom operations always need custom implementations. The handler registered with <code>this.on('${op}'${o.bound ? ",'Foo'" : ''}, ...)</code> serves it${o.bound ? ', reading the key from <code>params</code>' : ''}.`,
      simple: 'The handler you wrote for it takes over, because CAP can\'t guess what a custom operation does.' },
  ];
  if (op === 'sum') {
    S.push({ at: 'ret', route: 'direct', token: { title: 'returns', meta: 'Integer', pill: String(result), lines: [`${a.x} + ${a.y} = ${result}`] }, ghosts: { caller: sent }, tables: T(), file: 'impl', code: [o.impl],
      notes: { on: 'Returned x+y' },
      cap: `<code>sum</code> just adds <code>x</code> and <code>y</code>. No stored data is touched: the return value <code>${result}</code> is the result, an <code>Integer</code> as declared.`,
      simple: `It adds the two numbers: ${result}. Nothing on the shelf is touched.` });
    S.push({ at: 'caller:back', token: { title: 'Result', meta: via === 'http' ? 'response' : 'resolved', pill: String(result), lines: [String(result)] }, ghosts: { caller: sent }, tables: T(), file: 'call', code: callCode,
      cap: via === 'http' ? `<code>${result}</code> goes back to the browser in the response.` : `The call resolves with <code>${result}</code>, and your code carries on.`,
      simple: `The answer, ${result}, comes back.` });
    return { steps: S, result, before, writes };
  }
  if (writes) {
    S.push({ at: 'db', token: { title: expr, meta: 'write', pill: expr, lines: [`${before} ${op === 'add' ? '+' : '-'} ${a.x} = ${result}`] }, ghosts: { caller: sent }, active: ['on'], file: 'impl', code: [o.impl],
      tables: T({ rows: changed, cells: { [key]: ['stock'] }, old: { [key]: { stock: before } } }),
      cap: `The action changes data in the server: <code>stocks[${key}]</code> goes from ${before} to ${result}.`,
      simple: `The stock of id ${key} changes from ${before} to ${result}.` });
  } else {
    S.push({ at: 'db', token: { title: `stocks[${key}]`, meta: 'read', pill: `stocks[${key}]`, lines: [`read stocks[${key}]`] }, ghosts: { caller: sent }, active: ['on'], file: 'impl', code: [o.impl],
      tables: T({ hi: [key] }),
      cap: `The function only retrieves data: it reads <code>stocks[${key}]</code> and changes nothing.`,
      simple: `It looks up the stock of id ${key}, without changing anything.` });
  }
  S.push({ at: 'db:back', token: { title: writes ? 'new value' : 'value', meta: `stocks[${key}]`, pill: String(result), lines: [String(result)] }, ghosts: { caller: sent }, active: ['on'], file: 'impl', code: [o.impl],
    tables: T({ rows: changed }),
    cap: writes ? `The assignment <code>${expr}</code> evaluates to the new value, <code>${result}</code>, which the arrow function returns.` : `The arrow function returns the value it read, <code>${result}</code>.`,
    simple: `The handler hands back ${result}.` });
  S.push({ at: 'ret', token: { title: 'returns', meta: 'Integer', pill: String(result), lines: [String(result)] }, ghosts: { caller: sent }, file: 'cds', code: [o.decl],
    tables: T({ rows: changed }),
    cap: `The handler's return value is the result of <code>${op}</code>: an <code>Integer</code>, as the declaration says with <code>returns Integer</code>.`,
    simple: `${result} becomes the answer, a whole number as the menu promised.` });
  S.push({ at: 'caller:back', token: { title: 'Result', meta: via === 'http' ? 'response' : 'resolved', pill: String(result), lines: [String(result)] }, ghosts: { caller: sent }, file: 'call', code: callCode,
    tables: T({ rows: changed }),
    cap: via === 'http' ? `<code>${result}</code> goes back to the browser in the response.` : `The call resolves with <code>${result}</code>, and your code carries on.`,
    simple: `The answer, ${result}, comes back.` });
  return { steps: S, result, before, writes };
}

/* ----- the lab ----- */
const LAB_DEFAULTS = { op: 'order', via: 'http', form: 'standard', x: 3, y: 2, id: 2, stocks: '{ "1": 10, "2": 20, "3": 30 }' };
function labRun(v) {
  const int = (n, name) => {
    if (n === '' || !Number.isInteger(n)) throw new LabError(`Make ${name} a whole number: the parameters are declared as Integer.`);
    if (Math.abs(n) > 1000000) throw new LabError(`Keep ${name} between -1000000 and 1000000. Integer overflow isn't modelled here.`);
    return n;
  };
  const st = parseJson(v.stocks, 'The stocks JSON');
  if (!st || typeof st !== 'object' || Array.isArray(st)) throw new LabError('Give stocks as one JSON object of id to stock, like { "1": 10, "2": 20 }.');
  const ids = Object.keys(st);
  if (!ids.length || ids.length > 5) throw new LabError('Give stocks 1 to 5 entries.');
  const rows = ids.map((k) => {
    if (!/^\d{1,4}$/.test(k)) throw new LabError(`Use whole-number ids in stocks, like "1", not "${k}".`);
    if (!Number.isInteger(st[k]) || Math.abs(st[k]) > 1000000) throw new LabError(`Make the stock of ${k} a whole number.`);
    return { id: Number(k), stock: st[k] };
  });
  const a = { x: v.op === 'stock' || v.op === 'getStock' ? 0 : int(v.x, 'x'), y: v.op === 'sum' ? int(v.y, 'y') : 0, id: v.op === 'sum' ? 0 : int(v.id, 'the id') };
  if (v.op !== 'sum' && !rows.some((r) => r.id === a.id)) throw new LabError(`stocks has no entry for id ${a.id}, so capire's handler would compute with undefined. That isn't modelled here: pick one of ${rows.map((r) => r.id).join(', ')}.`);
  if (v.form === 'convenience' && v.via !== 'http') throw new LabError('capire\'s conveniences (no service prefix, no (), query options) are for HTTP calls. Pick HTTP, or the standard form.');
  if (v.form === 'convenience' && v.op === 'add') throw new LabError('add is an unbound action with a JSON body: capire\'s conveniences don\'t change its call. Pick the standard form.');
  const r = steps(v.op, v.via, a, rows, v.form);
  const res = r.writes ? `OK · returns ${r.result} · stocks[${a.id}] ${r.before} → ${r.result}` : `OK · returns ${r.result}${v.op === 'sum' ? '' : ' · stocks unchanged'}`;
  return { steps: r.steps, outcome: res, rows, a, summary: r.writes ? 'The action changed the data.' : 'The function only read data.' };
}
const PRESETS = [
  { label: 'Order 3 from Foo(2)', values: {}, expect: 'OK · returns 17 · stocks[2] 20 → 17', note: 'A bound action: the key 2 arrives in <code>req.params</code>, x in <code>req.data</code>.' },
  { label: 'getStock of Foo(3)', values: { op: 'getStock', id: 3 }, expect: 'OK · returns 30 · stocks unchanged', note: 'A function only retrieves data.' },
  { label: 'sum 1 + 2', values: { op: 'sum', x: 1, y: 2 }, expect: 'OK · returns 3', note: 'Unbound and touching no data, like a plain JavaScript function.' },
  { label: 'add 11 to 2, srv.send', values: { op: 'add', via: 'send', x: 11 }, expect: 'OK · returns 31 · stocks[2] 20 → 31', note: 'The same handler serves the call, whoever makes it.' },
  { label: 'Order more than in stock', values: { x: 25 }, expect: 'OK · returns -5 · stocks[2] 20 → -5', note: 'capire\'s handler just subtracts: nothing in the sample checks the stock.' },
  { label: 'Convenience: sum?x=1&y=2', values: { op: 'sum', x: 1, y: 2, form: 'convenience' }, expect: 'OK · returns 3', note: 'For convenience you may use query options to provide function parameters.' },
  { label: 'Typed order with other stocks', values: { via: 'typed', stocks: '{ "1": 10, "2": 50 }', x: 5 }, expect: 'OK · returns 45 · stocks[2] 50 → 45', note: '<code>srv.order(\'Foo\',2,5)</code>: the entity name comes second, then the key, then x.' },
];

export function mountActionsFunctions(stage) {
  const opSeg = stage.querySelector('#af-op');
  const viaSeg = stage.querySelector('#af-via');
  const host = stage.querySelector('#af-flow');
  const codeHost = stage.querySelector('#af-code');
  let op = 'order', via = 'http', flow, S, player, flowVia = null;
  const callFile = () => ({ id: 'call', label: via === 'http' ? 'HTTP calls' : via === 'send' ? 'srv.send calls' : 'typed API calls', lang: 'js', code: via === 'http' ? HTTP : via === 'send' ? SEND : TYPED });
  const code = codePanel(codeHost, [
    callFile(),
    { id: 'cds', label: 'srv/sue.cds', lang: 'cds', code: CDS },
    { id: 'impl', label: 'srv/sue.js', lang: 'js', code: IMPL },
  ], { label: 'Calls, model and implementation' });
  // capire's own five calls use these arguments
  const CAPIRE_ARGS = { sum: { x: 1, y: 2, id: 0 }, stock: { x: 0, y: 0, id: 2 }, add: { x: 11, y: 0, id: 2 }, getStock: { x: 0, y: 0, id: 2 }, order: { x: 3, y: 0, id: 2 } };

  function buildFlow() {
    if (flow && flowVia === via) return;
    flow?.ro?.disconnect();
    flowVia = via;
    flow = new Flow(host, { actors: actors(via), label: 'A call to service Sue and back' });
    flow.reserve(Object.keys(META).flatMap((k) => steps(k, via, CAPIRE_ARGS[k]).steps));
  }
  function syncCall() {
    const f = callFile();
    code.setCode('call', f.code);
    codeHost.querySelector(`#${codeHost.id}-tab-call`).textContent = f.label;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap, simple: s.simple }));

  function setup(autoplay, custom) {
    S = custom || steps(op, via, CAPIRE_ARGS[op]).steps;
    flow.reserve(S);
    flow.state = null;
    if (!player) player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Action call' });
    else player.setSteps(caps());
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
    syncCall();
    buildFlow(); setup(true);
  });

  buildFlow();
  setup(false);

  mountLab(stage, {
    summary: 'Change the operation, the arguments, the stocks and the call style',
    intro: 'Pick an operation of <code>Sue</code> and who calls it, type the arguments, edit the <code>stocks</code> values, or try capire\'s HTTP conveniences. Then run it.',
    fields: [
      { id: 'op', label: 'Operation', type: 'select', options: [['sum', 'sum (unbound function)'], ['stock', 'stock (unbound function)'], ['add', 'add (unbound action)'], ['getStock', 'Foo.getStock (bound function)'], ['order', 'Foo.order (bound action)']] },
      { id: 'via', label: 'Called via', type: 'select', options: [['http', 'HTTP'], ['send', 'srv.send'], ['typed', 'typed API']] },
      { id: 'x', label: 'x', type: 'number', hint: 'sum, add, order' },
      { id: 'y', label: 'y', type: 'number', hint: 'sum only' },
      { id: 'id', label: 'id / to / Foo key', type: 'number', hint: 'stock, add, getStock, order' },
      { id: 'form', label: 'HTTP form', type: 'select', options: [['standard', 'standard, as capire prints it'], ['convenience', 'convenience form']] },
      { id: 'stocks', label: 'stocks (JSON)', type: 'json', rows: 2, wide: true, hint: 'id to stock. Every call starts from these values.' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'af-zero', title: 'Sell out Foo(2)',
        task: 'With one call of the bound action <code>order</code>, bring the stock of <code>Foo(2)</code> to exactly 0. Leave the stocks JSON as it is.',
        start: {}, outcome: 'OK · returns 0 · stocks[2] 20 → 0',
        check: (v) => (v.op === 'order' ? true : 'Use the bound action order.'),
        hint: 'The handler does <code>stocks[id] -= x</code>, and stocks[2] is 20.', solution: { x: 20 },
        done: 'A bound action receives the key 2 in <code>req.params</code> and <code>x</code> in <code>req.data</code>. Actions modify data in the server: 20 - 20 is 0.' },
      { id: 'af-add', title: 'Fill id 3 up to 50',
        task: 'Use the unbound action <code>add</code> to bring the stock of id 3 from 30 to 50.',
        start: { op: 'add', x: 11, id: 2 }, outcome: 'OK · returns 50 · stocks[3] 30 → 50',
        check: (v) => (v.op === 'add' ? true : 'Use the unbound action add.'),
        hint: '<code>add (x:Integer, to: Integer)</code>: <code>to</code> picks the entry, <code>x</code> is added.', solution: { op: 'add', x: 20, id: 3 },
        done: 'Unbound actions are like plain unbound functions in JavaScript: <code>x</code> and <code>to</code> both arrive in <code>req.data</code>, and the handler does <code>stocks[to] += x</code>.' },
      { id: 'af-short', title: 'The shortest getStock URL',
        task: 'Call <code>Foo.getStock</code> for <code>Foo(2)</code> over HTTP in the shortest form capire allows.',
        start: { op: 'getStock', id: 2 }, outcome: 'OK · returns 20 · stocks unchanged',
        check: (v) => (v.op !== 'getStock' ? 'Call getStock.' : v.via !== 'http' ? 'Call it over HTTP.' : v.form !== 'convenience' ? 'The standard form works, but there is a shorter one.' : true),
        hint: 'OData wants the <code>Sue.</code> prefix and the <code>()</code>. capire lists conveniences for both.', solution: { op: 'getStock', id: 2, form: 'convenience' },
        done: 'For convenience you may call bound actions/functions without prefixing them with the service name, and omit the <code>()</code> if no parameter is required: <code>GET .../sue/Foo(2)/getStock</code>.' },
    ],
    run: labRun,
    onRun(r, v) {
      op = v.op; via = v.via;
      opSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.op === op)));
      viaSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.via === via)));
      syncCall();
      buildFlow();
      setup(true, r.steps);
    },
    onReset() { opSeg.querySelector('[data-op="order"]').click(); viaSeg.querySelector('[data-via="http"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which kind should <code>getStock()</code> be, since it only reads a value?', options: ['An action', 'A function'], answer: 1,
      why: 'capire: actions modify data in the server; functions retrieve data.' },
    { q: 'In <code>this.on(\'order\',\'Foo\', ({params:[id],data:{x}}) => ...)</code>, where does the Foo key come from?', options: ['req.data', 'req.params'], answer: 1,
      why: 'Bound actions and functions always receive the bound entity\'s primary key as implicit first argument; capire\'s handler reads it from <code>params</code>.' },
    { q: 'You declare an action but write no handler for it. Does CAP\'s generic handler do something?', options: ['Yes, a default implementation', 'No, custom operations always need custom implementations'], answer: 1,
      why: 'These custom operations always need custom implementations in corresponding events handlers.' },
    { q: 'Calling a bound action with <code>srv.send</code>, what goes second?', options: ['The data', 'The target entity name'], answer: 1,
      why: 'Always pass the target entity name as second argument for bound actions/functions, with the generic and with the typed API.' },
  ], { href: 'https://cap.cloud.sap/docs/guides/services/custom-actions' });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
