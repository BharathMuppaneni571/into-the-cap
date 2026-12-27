// Scene: call one of capire's Sue actions or functions and follow it from the CDS declaration
// through the request to the handler and back. Model, handlers and calls are copied from capire,
// guides/services/custom-actions; only the argument values change with the inputs.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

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

const IMPL_ON = `module.exports = function Sue(){
  this.on('sum', ({data:{x,y}}) => x+y)
  this.on('add', ({data:{x,to}}) => stocks[to] += x)
  this.on('stock', ({data:{id}}) => stocks[id])
  this.on('getStock','Foo', ({params:[id]}) => stocks[id])
  this.on('order','Foo', ({params:[id],data:{x}}) => stocks[id] -= x)
}`;

const IMPL_CLASS = `module.exports = class Sue extends cds.Service {
  sum(x,y) { return x+y }
  add(x,to) { return stocks[to] += x }
  stock(id) { return stocks[id] }
  getStock(Foo,id) { return stocks[id] }
  order(Foo,id,x) { return stocks[id] -= x }
}`;

// a: argument names shown in the form (k = bound entity key)
const OPS = {
  sum: { kind: 'function', bound: false, a: [['x', 1], ['y', 2]], decl: 'function sum (' },
  stock: { kind: 'function', bound: false, a: [['id', 2]], decl: 'function stock (' },
  add: { kind: 'action', bound: false, a: [['x', 11], ['to', 2]], decl: 'action add (' },
  getStock: { kind: 'function', bound: true, a: [['k', 2]], decl: 'function getStock()' },
  order: { kind: 'action', bound: true, a: [['k', 2], ['x', 3]], decl: 'action order (' },
};
const START = { 1: 10, 2: 20, 3: 30 };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function mountActionsFunctions(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const opSeg = stage.querySelector('#af-op');
  const viaSeg = stage.querySelector('#af-via');
  const implSeg = stage.querySelector('#af-impl');
  const argsBox = stage.querySelector('#af-args');
  const hint = stage.querySelector('#af-hint');
  let op = 'sum', via = 'http', impl = 'on', vals = {}, steps, code, player, els;

  const v = (n) => vals[n] ?? Object.fromEntries(OPS[op].a)[n];

  function calls() {
    const w = (k, n) => (k === op ? v(n) : Object.fromEntries(OPS[k].a)[n]);
    const http = {
      sum: `GET .../sue/sum(x=${w('sum','x')},y=${w('sum','y')})`,
      stock: `GET .../sue/stock(id=${w('stock','id')})`,
      add: `POST .../sue/add {"x":${w('add','x')},"to":${w('add','to')}}`,
      getStock: `GET .../sue/Foo(${w('getStock','k')})/Sue.getStock()`,
      order: `POST .../sue/Foo(${w('order','k')})/Sue.order {"x":${w('order','x')}}`,
    };
    const send = {
      sum: `await srv.send('sum',{x:${w('sum','x')},y:${w('sum','y')}})`,
      stock: `await srv.send('stock',{id:${w('stock','id')}})`,
      add: `await srv.send('add',{x:${w('add','x')},to:${w('add','to')}})`,
      getStock: `await srv.send('getStock','Foo',{id:${w('getStock','k')}})`,
      order: `await srv.send({ event: 'order', entity: 'Foo', data: {x:${w('order','x')}}, params: [{id:${w('order','k')}}]})`,
    };
    const typed = {
      sum: `srv.sum(${w('sum','x')},${w('sum','y')})`,
      stock: `srv.stock(${w('stock','id')})`,
      add: `srv.add(${w('add','x')},${w('add','to')})`,
      getStock: `srv.getStock('Foo',${w('getStock','k')})`,
      order: `srv.order('Foo',${w('order','k')},${w('order','x')})`,
    };
    return { http, send, typed };
  }

  function callFile() {
    const c = calls();
    const order = ['sum', 'stock', 'add', 'getStock', 'order'];
    if (via === 'http') {
      const cm = { sum: '// unbound function', stock: '// unbound function', add: '// unbound action', getStock: '// bound function', order: '// bound action' };
      return order.map((k) => `${c.http[k]}  ${cm[k]}`).join('\n');
    }
    if (via === 'send') {
      return [`const srv = await cds.connect.to('Sue')`, '// unbound actions/functions',
        c.send.sum, c.send.stock, c.send.add, '// actions/functions bound to collection', c.send.getStock,
        '// for actions/functions bound to entity instance, use this syntax', c.send.order].join('\n');
    }
    return [`const srv = await cds.connect.to(Sue)`, '// unbound actions/functions', c.typed.sum, c.typed.stock, c.typed.add,
      '// bound actions/functions', c.typed.getStock, c.typed.order].join('\n');
  }

  function implLine() {
    return impl === 'on'
      ? (op === 'getStock' || op === 'order' ? `this.on('${op}','Foo'` : `this.on('${op}',`)
      : `  ${op}(`;
  }
  function implText() {
    const src = impl === 'on' ? IMPL_ON : IMPL_CLASS;
    const line = src.split('\n').find((l) => l.includes(implLine()));
    return line.trim();
  }

  function compute() {
    const s = { ...START };
    let result, touched = [];
    if (op === 'sum') result = v('x') + v('y');
    if (op === 'stock') { result = s[v('id')]; touched = [v('id')]; }
    if (op === 'add') { s[v('to')] = (s[v('to')] ?? NaN) + v('x'); result = s[v('to')]; touched = [v('to')]; }
    if (op === 'getStock') { result = s[v('k')]; touched = [v('k')]; }
    if (op === 'order') { s[v('k')] = (s[v('k')] ?? NaN) - v('x'); result = s[v('k')]; touched = [v('k')]; }
    return { s, result, touched };
  }

  function reqData() {
    const o = OPS[op];
    const data = o.a.filter(([n]) => n !== 'k').map(([n]) => `${n}:${v(n)}`);
    return { data: data.length ? `{ ${data.join(', ')} }` : '{}', params: o.bound ? `[ ${v('k')} ]` : '' };
  }

  // ---------- DOM
  function build() {
    const opChip = (name) => `<span class="af-op" data-op="${name}"><code>${name}</code><span class="af-kind">${OPS[name] ? OPS[name].kind : name === 'customCreate' || name === 'discard' ? 'action' : ''}</span></span>`;
    visual.querySelector('.af-body').innerHTML = `
      <div class="af-top">
        <div class="ghost-card af-client">
          <div class="af-label">Caller</div>
          <span class="af-method"></span>
          <span class="chip af-call"></span>
          <div class="af-res" aria-live="polite"></div>
        </div>
        <div class="card af-service">
          <div class="card-title"><code>service Sue</code><span>served at .../sue</span></div>
          <div class="af-group"><span class="af-gh">unbound</span>${['sum', 'stock', 'add'].map(opChip).join('')}</div>
          <div class="af-group af-foo"><span class="af-gh">bound to <code>entity Foo</code></span>${['getStock', 'order', 'customCreate', 'discard'].map(opChip).join('')}</div>
        </div>
      </div>
      <div class="af-bottom">
        <div class="card af-handler">
          <div class="card-title"><code>srv/sue.js</code><span class="af-impl-kind"></span></div>
          <span class="chip af-hcode"></span>
          <dl class="af-req">
            <div data-k="data"><dt>req.data</dt><dd></dd></div>
            <div data-k="params"><dt>req.params</dt><dd></dd></div>
          </dl>
        </div>
        <div class="card af-stocks">
          <div class="card-title"><code>stocks</code><span>sample values</span></div>
          <table><tbody>${Object.keys(START).map((k) => `<tr data-k="${k}"><th scope="row">stocks[${k}]</th><td><span class="v"></span><span class="old"></span></td></tr>`).join('')}</tbody></table>
        </div>
      </div>`;
    els = {
      method: visual.querySelector('.af-method'),
      call: visual.querySelector('.af-call'),
      res: visual.querySelector('.af-res'),
      service: visual.querySelector('.af-service'),
      op: (n) => visual.querySelector(`.af-op[data-op="${n}"]`),
      hcode: visual.querySelector('.af-hcode'),
      implKind: visual.querySelector('.af-impl-kind'),
      data: visual.querySelector('.af-req [data-k="data"]'),
      params: visual.querySelector('.af-req [data-k="params"]'),
      row: (k) => visual.querySelector(`.af-stocks tr[data-k="${k}"]`),
      stocks: visual.querySelector('.af-stocks'),
    };
  }

  // ---------- Steps
  function buildSteps() {
    const o = OPS[op];
    const c = calls();
    const callLine = { http: c.http[op], send: c.send[op], typed: c.typed[op] }[via];
    const { s, result, touched } = compute();
    const what = o.kind === 'action' ? 'Actions modify data in the server' : 'Functions retrieve data';
    const S = [];
    S.push({
      caption: o.bound
        ? `<code>${op}</code> is a bound ${o.kind} of <code>Foo</code>. ${what}; bound ones always receive the bound entity's primary key as implicit first argument.`
        : `<code>${op}</code> is an unbound ${o.kind}. ${what}; unbound ones are like plain unbound functions in JavaScript.`,
      file: 'cds', lines: [o.decl],
      st: { decl: true },
    });
    let callCap;
    if (via === 'http') {
      callCap = o.kind === 'function'
        ? (o.bound ? 'A bound function call: <code>GET</code>, prefixed with the service\'s name as <code>Sue.getStock</code>, with the <code>()</code> you always need for functions.' : 'A function call: <code>GET</code>, with the arguments inside the <code>()</code> you always need to add for functions.')
        : (o.bound ? 'A bound action call: <code>POST</code> on <code>Foo(' + v('k') + ')</code>, prefixed with the service\'s name as <code>Sue.order</code>, with the arguments in the JSON body.' : 'An action call: <code>POST</code>, with the arguments in the JSON body.');
    } else if (via === 'send') {
      callCap = o.bound ? 'Programmatic call with the generic <code>srv.send</code>. For bound actions and functions, always pass the target entity name as second argument.' : 'Programmatic call with the generic <code>srv.send</code>: the event name, then the data.';
    } else {
      callCap = o.bound ? 'Typed API: the generated method <code>srv.' + op + '</code>. Even here, always pass the target entity name as second argument.' : 'Typed API: Node.js equips the service instance with a method matching the definition, <code>srv.' + op + '</code>.';
    }
    S.push({ caption: callCap, file: 'call', lines: [callLine], st: { decl: true, called: true }, anim: 'call' });
    const rd = reqData();
    S.push({
      caption: impl === 'on'
        ? `The handler registered with <code>this.on('${op}'${o.bound ? ",'Foo'" : ''}, ...)</code> serves it.` + (o.bound ? ' The key of <code>Foo(' + v('k') + ')</code> arrives in <code>req.params</code>.' : ' No entity is specific for unbound actions/functions.')
        : `Method-style: the method <code>${op}</code> of the <code>cds.Service</code> subclass serves it, with the arguments as plain parameters.`,
      file: 'impl', lines: [implLine()],
      st: { decl: true, called: true, handler: true, rd },
      anim: 'handler',
    });
    S.push({
      caption: op === 'sum' ? `It adds <code>x</code> and <code>y</code>: no stored data is touched.`
        : o.kind === 'action' ? `The action changes <code>stocks[${touched[0]}]</code>.` : `The function reads <code>stocks[${touched[0]}]</code>.`,
      file: 'impl', lines: [implLine()],
      st: { decl: true, called: true, handler: true, rd, stocks: s, touched, changed: o.kind === 'action' },
      anim: op === 'sum' ? null : 'stocks',
    });
    S.push({
      caption: Number.isFinite(result) ? `The result <code>${result}</code> goes back to the caller.` : `There is no <code>stocks[${touched[0]}]</code> in this sample, so the handler returns no number.`,
      file: 'call', lines: [callLine],
      st: { decl: true, called: true, handler: true, rd, stocks: s, touched, result },
      anim: 'back',
    });
    return S;
  }

  // ---------- Draw
  function draw(i) {
    const st = steps[i].st;
    const o = OPS[op];
    const c = calls();
    const callLine = { http: c.http[op], send: c.send[op], typed: c.typed[op] }[via];
    els.method.textContent = via === 'http' ? (o.kind === 'function' ? 'GET' : 'POST') : via === 'send' ? 'srv.send' : 'typed API';
    els.call.textContent = callLine.replace(/^(GET|POST) /, '');
    els.call.classList.toggle('is-active', i === 1);
    els.call.classList.toggle('is-dim', !st.called);
    visual.querySelectorAll('.af-op').forEach((e) => {
      const me = e.dataset.op === op;
      e.classList.toggle('is-target', me);
      e.classList.toggle('is-active', me && i === 0);
    });
    els.implKind.textContent = impl === 'on' ? 'this.on handlers' : 'method-style';
    els.hcode.textContent = implText();
    els.hcode.classList.toggle('is-active', i === 2);
    els.hcode.classList.toggle('is-dim', !st.handler);
    els.data.querySelector('dd').textContent = st.rd ? st.rd.data : '';
    els.params.querySelector('dd').textContent = st.rd ? (st.rd.params || 'none') : '';
    els.data.classList.toggle('is-active', i === 2 && !o.bound);
    els.params.classList.toggle('is-active', i === 2 && o.bound);
    const shown = st.stocks || START;
    Object.keys(START).forEach((k) => {
      const tr = els.row(k);
      tr.querySelector('.v').textContent = shown[k];
      const hot = (st.touched || []).map(String).includes(k);
      tr.classList.toggle('is-active', hot && i === 3);
      tr.querySelector('.old').textContent = st.stocks && hot && shown[k] !== START[k] ? START[k] : '';
    });
    els.res.innerHTML = st.result !== undefined
      ? `<span class="outcome ${Number.isFinite(st.result) ? 'ok' : 'err'}">${Number.isFinite(st.result) ? `returns ${st.result}` : 'returns no number'}</span>` : '';
    code.show(steps[i].file, steps[i].lines);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && step.anim) {
      draw(i - 1);
      code.show(step.file, step.lines);
      const o = OPS[op];
      let p;
      if (step.anim === 'call') p = travel(layer, els.call, els.op(op), esc(op));
      if (step.anim === 'handler') p = travel(layer, els.op(op), o.bound ? els.params : els.data, esc(reqData()[o.bound ? 'params' : 'data']));
      if (step.anim === 'stocks') p = travel(layer, els.hcode, els.row(compute().touched[0]) || els.stocks, `stocks[${compute().touched[0]}]`);
      if (step.anim === 'back') p = travel(layer, els.hcode, els.res, esc(String(compute().result)));
      await p;
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate && step.anim === 'stocks') pulse(els.row(compute().touched[0]));
    if (animate && step.anim === 'back') appear(els.res.firstElementChild);
  }

  // ---------- Form
  function buildArgs() {
    const label = (n) => (n === 'k' ? 'Foo key (ID)' : n);
    argsBox.innerHTML = OPS[op].a.map(([n, d]) => `
      <div class="field af-num">
        <label for="af-a-${n}">${label(n)}</label>
        <input id="af-a-${n}" data-n="${n}" type="text" inputmode="numeric" value="${vals[n] ?? d}" spellcheck="false" autocomplete="off" maxlength="5">
      </div>`).join('');
  }
  function readArgs() {
    let ok = true;
    argsBox.querySelectorAll('input').forEach((inp) => {
      const good = /^-?\d{1,4}$/.test(inp.value.trim());
      inp.setAttribute('aria-invalid', String(!good));
      if (good) vals[inp.dataset.n] = parseInt(inp.value.trim(), 10); else ok = false;
    });
    hint.textContent = ok ? '' : 'Integer parameters: use whole numbers, up to four digits.';
    return ok;
  }

  function setup() {
    build();
    steps = buildSteps();
    const f = [
      { id: 'cds', label: 'srv/sue.cds', lang: 'cds', code: CDS, caption: 'Service Sue from capire\'s Custom Actions and Functions guide.' },
      { id: 'impl', label: 'srv/sue.js', lang: 'js', code: impl === 'on' ? IMPL_ON : IMPL_CLASS, caption: 'capire\'s handlers. stocks is not defined in capire\'s sample; the stage uses sample values.' },
      { id: 'call', label: 'calls', lang: 'js', code: callFile(), caption: 'Calls as capire shows them, with your arguments.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#af-code'), f, { label: 'Model, implementation and calls' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Action call' });
    else player.setSteps(steps);
  }

  function press(segEl, attr, val) { segEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === val))); }

  opSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-op]'); if (!b) return;
    op = b.dataset.op; vals = {}; press(opSeg, 'op', op); buildArgs(); readArgs(); setup();
  });
  viaSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-via]'); if (!b) return;
    via = b.dataset.via; press(viaSeg, 'via', via); setup();
  });
  implSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-impl]'); if (!b) return;
    impl = b.dataset.impl; press(implSeg, 'impl', impl); setup();
  });
  let timer;
  argsBox.addEventListener('input', () => { clearTimeout(timer); if (readArgs()) timer = setTimeout(setup, 300); });
  buildArgs();
  setup();
}
