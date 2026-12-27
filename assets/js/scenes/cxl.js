// Scene: a CXL expression parsed into its CXN tree, node by node.
// Representations follow capire's Expression Notation (CXN) page (cds/cxn):
// {val}, {ref}, {xpr}, {func, args}, {list}, {ref, param:true}; operators as plain strings;
// parentheses as nested xpr; the ternary ?: converted to a CASE expression.
// The parser below handles a subset of CXL in the browser. For capire's own examples its
// output equals capire's; other input follows the same rules.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const KW = new Set(['and', 'or', 'not', 'is', 'like', 'between', 'in', 'exists', 'case', 'when', 'then', 'else', 'end', 'escape']);

// ---------- tokenizer
function tokenize(src) {
  const T = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const s = i;
    if (c === "'") {
      let v = ''; i++;
      for (;;) {
        if (i >= src.length) throw new Error('A string literal is not closed.');
        if (src[i] === "'" && src[i + 1] === "'") { v += "'"; i += 2; continue; }
        if (src[i] === "'") { i++; break; }
        v += src[i++];
      }
      T.push({ t: 'str', v, s, e: i }); continue;
    }
    if (/\d/.test(c)) {
      const m = /^\d+(\.\d+)?(e[+-]?\d+)?/i.exec(src.slice(i));
      i += m[0].length; T.push({ t: 'num', v: Number(m[0]), s, e: i }); continue;
    }
    if (c === '!' && src[i + 1] === '[') {
      const j = src.indexOf(']', i);
      if (j < 0) throw new Error('A delimited identifier is not closed.');
      T.push({ t: 'id', v: src.slice(i + 2, j), s, e: j + 1, delim: true }); i = j + 1; continue;
    }
    if (/[$A-Za-z_]/.test(c)) {
      const m = /^[$A-Za-z_]\w*/.exec(src.slice(i));
      i += m[0].length; T.push({ t: 'id', v: m[0], s, e: i }); continue;
    }
    const two = src.slice(i, i + 2);
    if (['<=', '>=', '<>', '!=', '==', '||', '=>'].includes(two)) { T.push({ t: 'p', v: two, s, e: i + 2 }); i += 2; continue; }
    if ('<>=+-*/%()[],.?:'.includes(c)) { T.push({ t: 'p', v: c, s, e: i + 1 }); i++; continue; }
    throw new Error(`Unexpected character ${c}`);
  }
  T.push({ t: 'eof', v: '', s: src.length, e: src.length });
  return T;
}

// ---------- parser to an internal tree (k: val ref xpr func list param op star)
function parse(src) {
  const T = tokenize(src);
  let p = 0, uid = 0;
  const peek = (o = 0) => T[p + o];
  const take = () => T[p++];
  const isP = (v, o = 0) => peek(o).t === 'p' && peek(o).v === v;
  const node = (o) => ({ id: uid++, ...o });
  const expect = (v) => { if (!isP(v)) throw new Error(`Expected ${v}`); return take(); };

  function wrap(items, s, e) {
    if (items.length === 1 && items[0].k !== 'op') return items[0];
    return node({ k: 'xpr', items, s, e });
  }

  function seq(stops) {
    const items = [];
    let operand = true;
    for (;;) {
      const tk = peek();
      if (tk.t === 'eof' || (tk.t === 'p' && stops.has(tk.v))) break;
      if (tk.t === 'id' && !tk.delim && KW.has(tk.v.toLowerCase())) {
        const v = take().v.toLowerCase();
        items.push(node({ k: 'op', v, s: tk.s, e: tk.e }));
        operand = v !== 'end';
        continue;
      }
      if (tk.t === 'id' && tk.v.toLowerCase() === 'null' && items.length && items[items.length - 1].k === 'op' && ['is', 'not'].includes(items[items.length - 1].v)) {
        take(); items.push(node({ k: 'op', v: 'null', s: tk.s, e: tk.e })); operand = false; continue;
      }
      if (!operand) {
        if (isP('?')) { // ternary, converted to case when then else end
          const q = take();
          const cond = items.splice(0, items.length);
          const thenItems = seq(new Set([...stops, ':']));
          const c = expect(':');
          const elseItems = seq(stops);
          const op = (v, t) => node({ k: 'op', v, s: t.s, e: t.e, synth: true });
          items.push(op('case', q), op('when', q), ...cond, op('then', q), ...thenItems, op('else', c), ...elseItems, op('end', c));
          return items;
        }
        if (tk.t === 'p' && ['<', '>', '<=', '>=', '=', '==', '!=', '<>', '+', '-', '*', '/', '%', '||'].includes(tk.v)) {
          take(); items.push(node({ k: 'op', v: tk.v, s: tk.s, e: tk.e })); operand = true; continue;
        }
        throw new Error(`Unexpected ${tk.v || tk.t} at position ${tk.s + 1}`);
      }
      if (isP('-') || isP('+')) { take(); items.push(node({ k: 'op', v: tk.v, s: tk.s, e: tk.e })); continue; }
      items.push(operandNode());
      operand = false;
    }
    if (operand && items.length && items[items.length - 1].k === 'op' && items[items.length - 1].v !== 'end') throw new Error('The expression ends with an operator.');
    return items;
  }

  function operandNode() {
    const tk = peek();
    if (tk.t === 'str') { take(); return node({ k: 'val', v: tk.v, s: tk.s, e: tk.e }); }
    if (tk.t === 'num') { take(); return node({ k: 'val', v: tk.v, s: tk.s, e: tk.e }); }
    if (isP('(')) {
      const open = take();
      if (peek().t === 'id' && peek().v.toLowerCase() === 'select') throw new Error('Subqueries are not drawn on this page.');
      const first = seq(new Set([',', ')']));
      if (isP(',')) {
        const parts = [wrap(first)];
        while (isP(',')) { take(); parts.push(wrap(seq(new Set([',', ')'])))); }
        const close = expect(')');
        return node({ k: 'list', items: parts, s: open.s, e: close.e });
      }
      const close = expect(')');
      if (!first.length) throw new Error('Empty parentheses.');
      return node({ k: 'xpr', items: first, s: open.s, e: close.e, paren: true });
    }
    if (isP(':') && (peek(1).t === 'num' || peek(1).t === 'id')) {
      const c = take(); const n = take();
      return node({ k: 'param', v: n.v, s: c.s, e: n.e });
    }
    if (isP('?')) { take(); return node({ k: 'param', v: '?', s: tk.s, e: tk.e }); }
    if (tk.t === 'id') {
      const low = tk.v.toLowerCase();
      if (!tk.delim && ['true', 'false', 'null'].includes(low)) { take(); return node({ k: 'val', v: low === 'null' ? null : low === 'true', s: tk.s, e: tk.e }); }
      if (!tk.delim && ['date', 'time', 'timestamp'].includes(low) && peek(1).t === 'str' && peek(1).s === tk.e) {
        take(); const str = take();
        return node({ k: 'val', v: str.v, lit: low, s: tk.s, e: str.e });
      }
      if (!tk.delim && isP('(', 1)) { // function call
        take(); take();
        const args = []; let named = null;
        if (!isP(')')) {
          for (;;) {
            if (isP('*') && (isP(',', 1) || isP(')', 1))) { const st = take(); args.push(node({ k: 'star', s: st.s, e: st.e })); }
            else if (peek().t === 'id' && isP('=>', 1)) { const n = take(); take(); named ??= {}; named[n.v] = wrap(seq(new Set([',', ')']))); }
            else args.push(wrap(seq(new Set([',', ')']))));
            if (isP(',')) { take(); continue; }
            break;
          }
        }
        const close = expect(')');
        return node({ k: 'func', name: tk.v, args, named, s: tk.s, e: close.e });
      }
      // path expression
      const segs = [];
      let e = tk.e;
      for (;;) {
        const id = take();
        if (id.t !== 'id') throw new Error('Expected an identifier after the dot.');
        const seg = { id: id.v, s: id.s, e: id.e };
        if (isP('[')) {
          take();
          const where = seq(new Set([']']));
          const close = expect(']');
          if (!where.length) throw new Error('Empty infix filter.');
          seg.where = where; seg.e = close.e;
        }
        segs.push(seg); e = seg.e;
        if (isP('.') && peek(1).t === 'id') { take(); continue; }
        break;
      }
      return node({ k: 'ref', segs, s: tk.s, e });
    }
    throw new Error(`Unexpected ${tk.v || 'end of input'}`);
  }

  const items = seq(new Set());
  if (peek().t !== 'eof') throw new Error(`Unexpected ${peek().v}`);
  if (!items.length) throw new Error('Type an expression.');
  return wrap(items, 0, src.length);
}

// ---------- CXN in capire's notation
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
function lit(v) { return typeof v === 'string' ? q(v) : String(v); }
function inline(n) {
  switch (n.k) {
    case 'op': return q(n.v);
    case 'star': return "'*'";
    case 'val': return `{val:${lit(n.v)}${n.lit ? `, literal:${q(n.lit)}` : ''}}`;
    case 'param': return `{ref:[${typeof n.v === 'number' ? n.v : q(n.v)}], param:true}`;
    case 'ref': return `{ref:[${n.segs.map((s) => (s.where ? `{id:${q(s.id)}, where:[${s.where.map(inline).join(', ')}]}` : q(s.id))).join(', ')}]}`;
    case 'xpr': return `{xpr:[${n.items.map(inline).join(', ')}]}`;
    case 'list': return `{list:[${n.items.map(inline).join(', ')}]}`;
    case 'func': return n.named
      ? `{func:${q(n.name)}, args:{${Object.entries(n.named).map(([k, v]) => `${k}:${inline(v)}`).join(', ')}}}`
      : `{func:${q(n.name)}, args:[${n.args.map(inline).join(', ')}]}`;
    default: return '';
  }
}
function ids(n, out = new Set()) {
  out.add(n.id);
  (n.items || []).forEach((c) => ids(c, out));
  (n.args || []).forEach((c) => ids(c, out));
  if (n.named) Object.values(n.named).forEach((c) => ids(c, out));
  (n.segs || []).forEach((s) => (s.where || []).forEach((c) => ids(c, out)));
  return out;
}
function lines(n, ind = 0, tail = '') {
  const pad = ' '.repeat(ind);
  const one = inline(n);
  const kids = n.k === 'xpr' || n.k === 'list' ? n.items : n.k === 'func' && !n.named ? n.args : null;
  if (pad.length + one.length + tail.length <= 50 || !kids || !kids.length) return [{ t: pad + one + tail, ids: ids(n) }];
  const open = n.k === 'func' ? `{func:${q(n.name)}, args:[` : `{${n.k}:[`;
  const out = [{ t: pad + open, ids: new Set([n.id]) }];
  kids.forEach((c, i) => out.push(...lines(c, ind + 2, i < kids.length - 1 ? ',' : '')));
  out.push({ t: `${pad}]}${tail}`, ids: new Set([n.id]) });
  return out;
}

// ---------- steps: pre-order walk
function walk(n, out = [], parent = null) {
  out.push({ n, parent });
  const kids = [...(n.items || []), ...(n.args || []), ...(n.named ? Object.values(n.named) : [])];
  (n.segs || []).forEach((s) => (s.where || []).forEach((c) => kids.push(c)));
  // keep source order inside refs with filters
  kids.forEach((c) => walk(c, out, n));
  return out;
}

function caption(n, parent, root) {
  const code = (s) => `<code>${esc(s)}</code>`;
  switch (n.k) {
    case 'xpr':
      if (n === root && !n.paren) return `Operators join operands into complex expressions, represented as ${code('{xpr:[…]}')}: a sequence of operands and operators in the same lexical order as written.`;
      if (n.paren) return `Parentheses ${code('( … )')} around sub-expressions are represented as nested ${code('xpr')}.`;
      return `An operand of the sequence is itself an operator expression, ${code('{xpr:[…]}')}.`;
    case 'op':
      if (n.synth && n.v === 'case') return `The ternary ${code('?:')} operator is supported on source level, but immediately converted to the corresponding CASE expression: ${code("'case'")}.`;
      if (n.synth) return `…${code(q(n.v))}, part of the CASE expression the ternary operator was converted to.`;
      return `Operators are represented as plain strings: ${code(q(n.v))}. CXN doesn't aim to understand them.`;
    case 'val': return n.lit
      ? `A ${esc(n.lit)} literal: ${code(inline(n))}, the value as a string plus ${code(`literal:${q(n.lit)}`)}.`
      : `Literal values are represented as ${code('{val:…}')}: ${code(inline(n))}.`;
    case 'ref': return n.segs.some((s) => s.where)
      ? `A reference with an infix filter: that segment becomes an object ${code('{ id, where }')}; the others stay plain strings.`
      : `A reference holds an array of segments as plain identifier strings: ${code(inline(n))}.`;
    case 'func': return n.named
      ? `A function call with named arguments: ${code('{func, args:{…}}')}.`
      : `Function calls are represented as ${code(`{func:${q(n.name)}, args:[…]}`)}.`;
    case 'star': return `In ${code('count(*)')}, the ${code('*')} is passed as the string ${code("'*'")}.`;
    case 'list': return `Lists or tupels are represented as ${code('{list:[…]}')}.`;
    case 'param': return `Binding parameters are represented as ${code(inline(n))}.`;
    default: return '';
  }
}

export function mountCxl(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const input = stage.querySelector('#cxl-expr');
  const hint = stage.querySelector('#cxl-hint');
  const presets = stage.querySelector('#cxl-presets');
  let code, player, steps, tree, src, outLines;

  function box(n) {
    const k = n.k;
    if (k === 'op') return `<span class="cx-op" data-id="${n.id}">${esc(n.v)}</span>`;
    if (k === 'star') return `<span class="cx-op" data-id="${n.id}">*</span>`;
    let inner = '';
    if (k === 'val') inner = `<span class="cx-v">${esc(lit(n.v))}</span>${n.lit ? `<span class="cx-tag">literal: ${n.lit}</span>` : ''}`;
    if (k === 'param') inner = `<span class="cx-v">${esc(String(n.v))}</span><span class="cx-tag">param</span>`;
    if (k === 'ref') inner = n.segs.map((s) => (s.where
      ? `<span class="cx-seg cx-seg-f"><span class="cx-seg-id">id: ${esc(s.id)}</span><span class="cx-where"><span class="cx-tag">where</span>${s.where.map(box).join('')}</span></span>`
      : `<span class="cx-seg">${esc(s.id)}</span>`)).join('<span class="cx-dot" aria-hidden="true"></span>');
    if (k === 'xpr' || k === 'list') inner = n.items.map(box).join('');
    if (k === 'func') inner = `<span class="cx-fn">${esc(n.name)}</span>${n.named ? Object.entries(n.named).map(([a, v]) => `<span class="cx-named"><span class="cx-tag">${esc(a)}</span>${box(v)}</span>`).join('') : n.args.map(box).join('')}`;
    return `<div class="cx-node cx-${k}" data-id="${n.id}"><span class="cx-k">${k}</span><div class="cx-c">${inner}</div></div>`;
  }

  function build() {
    visual.querySelector('.cxl-body').innerHTML = `
      <div class="cxl-src" aria-label="Expression"><span class="cxl-src-h">CXL</span><code></code></div>
      <div class="cxl-tree" aria-label="CXN tree">${box(tree)}</div>`;
  }

  function drawSrc(n) {
    const c = visual.querySelector('.cxl-src code');
    if (!n) { c.textContent = src; return; }
    c.innerHTML = `${esc(src.slice(0, n.s))}<mark>${esc(src.slice(n.s, n.e))}</mark>${esc(src.slice(n.e))}`;
  }

  function draw(i, active = true) {
    const seen = new Set(steps.slice(0, i + 1).map((s) => s.n.id));
    const cur = steps[i].n.id;
    visual.querySelectorAll('[data-id]').forEach((el) => {
      const id = Number(el.dataset.id);
      el.classList.toggle('is-pending', !seen.has(id));
      el.classList.toggle('is-active', active && id === cur);
    });
    drawSrc(active ? steps[i].n : null);
  }

  function codeLines(i) {
    const id = steps[i].n.id;
    const out = [];
    outLines.forEach((l, k) => { if (l.ids.has(id)) out.push(k + 2); });
    return out;
  }

  async function render(i, { animate, direction, isCurrent }) {
    code.show('repl', codeLines(i));
    if (animate && direction === 1 && i > 0) {
      draw(i - 1, false);
      drawSrc(steps[i].n);
      const from = visual.querySelector('.cxl-src mark');
      const to = visual.querySelector(`[data-id="${steps[i].n.id}"]`);
      const text = inline(steps[i].n);
      await travel(layer, from, to, esc(text.length > 40 ? text.slice(0, 38) + '…' : text), { duration: 620 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) appear(visual.querySelector('.cxl-tree .is-active'), { from: 'scale(.96)', duration: 300 });
  }

  function setup() {
    src = input.value.trim();
    try {
      tree = parse(src);
    } catch (err) {
      input.setAttribute('aria-invalid', 'true');
      hint.textContent = err.message;
      return;
    }
    input.setAttribute('aria-invalid', 'false');
    hint.textContent = '';
    build();
    steps = walk(tree).slice(0, 40).map(({ n, parent }) => ({ n, caption: caption(n, parent, tree) }));
    outLines = lines(tree);
    const repl = [`> cds.parse.expr(\`${src}\`)`, ...outLines.map((l) => l.t)].join('\n');
    const files = [{ id: 'repl', label: 'cds repl', lang: 'text', code: repl, caption: 'CXN in capire\'s notation, as printed on the Expression Notation page.' }];
    if (!code) code = codePanel(stage.querySelector('#cxl-code'), files, { label: 'cds repl' });
    else code.setCode('repl', repl);
    if (!player) player = new Player(stage, { steps, render, name: 'Expression to CXN', hold: 1500 });
    else player.setSteps(steps);
    presets.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.x === src)));
  }

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    if (input.value.length > 90) { input.setAttribute('aria-invalid', 'true'); hint.textContent = 'Keep it under 90 characters.'; return; }
    timer = setTimeout(setup, 400);
  });
  presets.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-x]');
    if (!b) return;
    input.value = b.dataset.x;
    setup();
  });
  setup();
}

export { parse, inline };
