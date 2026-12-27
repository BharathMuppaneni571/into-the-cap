// Scene: a CXL expression in a query travels from your code to the Books table and back.
// cds.ql parses it into CXN, the database service renders it into SQL, the database
// evaluates it row by row (matching rows light up, or the cells it reads), and the
// result comes back.
// CXN representations follow capire's Expression Notation (CXN) page (cds/cxn):
// {val}, {ref}, {xpr}, {func, args}, {list}, {ref, param:true}; operators as plain strings;
// parentheses as nested xpr; the ternary ?: converted to a CASE expression.
// Example expressions are capire's (cds/cxl). The parser and the row evaluator below handle
// a subset of CXL in the browser; for other input they follow the same rules.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/';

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


// ---------- the Books table (sample data, not from capire)
const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', price: 11.11, stock: 12 },
  { ID: 207, title: 'Jane Eyre', price: 9.5, stock: 11 },
  { ID: 251, title: 'The Raven', price: 13.13, stock: 333 },
  { ID: 252, title: 'Eleonora', price: 14, stock: 555 },
  { ID: 271, title: 'Catweazle', price: null, stock: 22 },
];
const COLS = ['ID', 'title', 'price', 'stock'];
const SHOWN = BOOKS.map((b) => ({ ...b, price: b.price ?? 'null' }));

const PRESETS = [
  { x: 'price > 10', alias: null },
  { x: 'price * stock', alias: 'total' },
  { x: 'substring(title, 1, 3)', alias: 'shortTitle' },
  { x: 'price is null', alias: null },
  { x: "stock > 100 ? 'many' : 'few'", alias: 'supply' },
];

// ---------- evaluating an expression on one row (SQL-style nulls)
const BOOL_OPS = new Set(['<', '>', '<=', '>=', '=', '==', '!=', '<>', 'and', 'or', 'not', 'is', 'like', 'between', 'in', 'exists']);
const BIN = { or: 1, and: 2, '=': 4, '==': 4, '!=': 4, '<>': 4, '<': 4, '>': 4, '<=': 4, '>=': 4, is: 4, like: 4, between: 4, in: 4, '||': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7 };
class NotHere extends Error {}

function isBool(n) {
  if (n.k === 'val') return typeof n.v === 'boolean';
  if (n.k !== 'xpr') return false;
  if (n.items[0]?.k === 'op' && n.items[0].v === 'case') return false;
  return n.items.some((it) => it.k === 'op' && BOOL_OPS.has(it.v)) || (n.paren && n.items.length === 1 && isBool(n.items[0]));
}

function evalNode(n, row) {
  switch (n.k) {
    case 'val': if (n.lit) throw new NotHere('Date and time literals are not evaluated on this page.'); return n.v;
    case 'ref': {
      if (n.segs.length !== 1 || n.segs[0].where) throw new NotHere('Paths and infix filters need associations, which this Books table doesn\'t have.');
      const c = n.segs[0].id;
      if (!COLS.includes(c)) throw new NotHere(`Books has no element ${c}. Try ID, title, price or stock.`);
      return row[c];
    }
    case 'xpr': return evalSeq(n.items, row);
    case 'list': return n.items.map((x) => evalNode(x, row));
    case 'func': return evalFunc(n, row);
    case 'param': throw new NotHere('Binding parameters need values, which aren\'t given here.');
    default: throw new NotHere('That expression isn\'t evaluated on this page.');
  }
}

function evalFunc(n, row) {
  const f = n.name.toLowerCase();
  if (n.named) throw new NotHere('Named arguments aren\'t evaluated on this page.');
  if (f === 'count') throw new NotHere('count() aggregates rows and is only evaluated on its own here.');
  const a = n.args.map((x) => evalNode(x, row));
  if (a.some((v) => v === null)) return f === 'coalesce' ? (a.find((v) => v !== null) ?? null) : null;
  switch (f) {
    case 'substring': return String(a[0]).substr(Number(a[1]) - 1, a[2] === undefined ? undefined : Number(a[2]));
    case 'upper': case 'toupper': return String(a[0]).toUpperCase();
    case 'lower': case 'tolower': return String(a[0]).toLowerCase();
    case 'length': return String(a[0]).length;
    case 'concat': return a.join('');
    case 'abs': return Math.abs(a[0]);
    case 'round': return Number(Number(a[0]).toFixed(a[1] ?? 0));
    case 'coalesce': return a[0];
    default: throw new NotHere(`The function ${n.name} isn't evaluated on this page.`);
  }
}

const like = (s, p) => new RegExp(`^${String(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')}$`, 's').test(String(s));

function evalSeq(items, row) {
  let i = 0;
  const isOp = (it, v) => it && it.k === 'op' && it.v === v;
  function primary() {
    const it = items[i];
    if (!it) throw new NotHere('Incomplete expression.');
    if (it.k === 'op') {
      if (it.v === 'not') { i++; const v = expr(2); return v === null ? null : !v; }
      if (it.v === '-') { i++; const v = expr(7); return v === null ? null : -v; }
      if (it.v === '+') { i++; return expr(7); }
      if (it.v === 'case') {
        i++;
        let res = null, done = false;
        while (isOp(items[i], 'when')) {
          i++; const c = expr(0);
          if (!isOp(items[i], 'then')) throw new NotHere('Expected then.');
          i++; const r = expr(0);
          if (!done && c) { res = r; done = true; }
        }
        if (isOp(items[i], 'else')) { i++; const r = expr(0); if (!done) { res = r; done = true; } }
        if (!isOp(items[i], 'end')) throw new NotHere('Expected end.');
        i++;
        return res;
      }
      throw new NotHere(`The operator ${it.v} isn't evaluated on this page.`);
    }
    i++;
    return evalNode(it, row);
  }
  function expr(minP) {
    let left = primary();
    for (;;) {
      const it = items[i];
      if (!it || it.k !== 'op') break;
      let op = it.v, neg = false;
      if (op === 'not' && items[i + 1]?.k === 'op' && ['like', 'between', 'in'].includes(items[i + 1].v)) { neg = true; op = items[i + 1].v; }
      const p = BIN[op];
      if (p === undefined || p <= minP) break;
      i += neg ? 2 : 1;
      if (op === 'is') {
        let not = false;
        if (isOp(items[i], 'not')) { not = true; i++; }
        if (!isOp(items[i], 'null')) throw new NotHere('Only is null and is not null are evaluated here.');
        i++;
        left = not ? left !== null : left === null;
        continue;
      }
      if (op === 'between') {
        const lo = expr(4);
        if (!isOp(items[i], 'and')) throw new NotHere('Expected and.');
        i++;
        const hi = expr(4);
        const r = left === null || lo === null || hi === null ? null : left >= lo && left <= hi;
        left = r === null ? null : neg ? !r : r;
        continue;
      }
      if (op === 'in') {
        const list = primary();
        const arr = Array.isArray(list) ? list : [list];
        const r = left === null ? null : arr.includes(left);
        left = r === null ? null : neg ? !r : r;
        continue;
      }
      const right = expr(p);
      if (op === 'and') { left = left === false || right === false ? false : left === null || right === null ? null : true; continue; }
      if (op === 'or') { left = left === true || right === true ? true : left === null || right === null ? null : false; continue; }
      // CXL's == and != are bivalent: null == null is true, 1 != null is true (capire, guides/databases/cap-level-dbs)
      if (op === '==') { left = left === right; continue; }
      if (op === '!=') { left = left !== right; continue; }
      if (left === null || right === null) { left = null; continue; }
      switch (op) {
        case 'like': { const r = like(left, right); left = neg ? !r : r; break; }
        case '=': left = left === right; break;
        case '<>': left = left !== right; break;
        case '<': left = left < right; break;
        case '>': left = left > right; break;
        case '<=': left = left <= right; break;
        case '>=': left = left >= right; break;
        case '||': left = String(left) + String(right); break;
        case '+': left = left + right; break;
        case '-': left = left - right; break;
        case '*': left = left * right; break;
        case '/': left = left / right; break;
        case '%': left = left % right; break;
        default: throw new NotHere(`The operator ${op} isn't evaluated on this page.`);
      }
    }
    return left;
  }
  const v = expr(0);
  if (i < items.length) throw new NotHere('That expression isn\'t evaluated on this page.');
  return v;
}

const fmt = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(Number.isInteger(v) ? v : +v.toFixed(2)) : typeof v === 'string' ? `'${v}'` : String(v));

// ---------- the expression as SQL
const UP = new Set(['and', 'or', 'not', 'is', 'null', 'like', 'between', 'in', 'exists', 'case', 'when', 'then', 'else', 'end', 'escape']);
function toSql(n) {
  switch (n.k) {
    case 'op': return UP.has(n.v) ? n.v.toUpperCase() : n.v;
    case 'star': return '*';
    case 'val': return n.lit ? `${n.lit}'${n.v}'` : n.v === null ? 'NULL' : typeof n.v === 'string' ? `'${n.v.replace(/'/g, "''")}'` : String(n.v);
    case 'param': return '?';
    case 'ref': return n.segs.map((s) => (s.where ? `${s.id}[${s.where.map(toSql).join(' ')}]` : s.id)).join('.');
    case 'xpr': { const t = n.items.map(toSql).join(' '); return n.paren ? `(${t})` : t; }
    case 'list': return `(${n.items.map(toSql).join(', ')})`;
    case 'func': return `${n.name}(${n.named ? Object.entries(n.named).map(([k, v]) => `${k} => ${toSql(v)}`).join(', ') : n.args.map(toSql).join(', ')})`;
    default: return '';
  }
}

// split a long SQL text into card lines of up to ~24 characters
function wrapText(t, max = 20) {
  const words = t.split(' ');
  const out = [];
  let cur = '';
  words.forEach((w) => {
    if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = `  ${w}`; } else cur = cur ? `${cur} ${w}` : w;
  });
  if (cur) out.push(cur);
  return out;
}

const SIMPLE_KIND = {
  xpr: 'The expression is cut into pieces, in the same order you wrote them: names, values and operators.',
  ternary: 'The short form <code>a ? b : c</code> is turned into a CASE: when a is true, then b, else c.',
  op: 'Operators like <code>&gt;</code> or <code>*</code> are kept as plain text.',
  ref: 'A name like <code>price</code> points to a column of each book.',
  val: 'A fixed value, like <code>10</code>, is kept as a value.',
  func: 'A function call keeps its name and its inputs.',
  list: 'A list in brackets is kept as a list.',
  param: 'A placeholder is kept, to be filled in later.',
  star: 'The <code>*</code> in <code>count(*)</code> is kept as text.',
};

const KIND_ORDER = ['xpr', 'op', 'ref', 'val', 'func', 'list', 'param', 'star'];

const ACTORS = (rows = SHOWN) => [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'query.js', outCaption: 'Sends the query', inCaption: 'Gets the rows', grow: 1.2, min: 210,
    info: { what: 'Your code writes the expression inside a query with <code>cds.ql</code>. Parsing turns the text into CXN: plain objects for values, names, operators and functions.',
      like: 'Writing a question on a card, then cutting it into word tiles so a machine can read each tile.',
      capire: '<code>CXL</code> is based on the SQL expression language, so many syntax elements from SQL are also available in <code>CXL</code>.', code: 'let q = cds.ql `SELECT from Books where price > 10`\nlet rows = await q', href: `${CAP}cds/cxl` } },
  { id: 'srv', kind: 'service', title: 'cds.db', sub: 'database service', grow: 2.2,
    info: { what: 'The primary database service. It takes the query with the expression in it and turns it into SQL for the database.',
      like: 'A librarian who takes your question card and looks it up in the catalogue for you.',
      capire: 'No matter where <code>CXL</code> is used, it always manifests in queries.', href: `${CAP}cds/cxl#preliminaries` },
    stations: [
      { id: 'run', title: 'run', code: 'cds.db.run (q)', does: 'Hands the query to the database service',
        info: { what: 'Awaiting the query hands it to <code>cds.db.run()</code>. The expression travels inside the query as CXN.',
          like: 'Handing your card over the counter.',
          capire: 'Alternatively, you can just <code>await</code> a constructed query, which by default passes the query to <code>cds.db.run()</code>.', href: `${CAP}node.js/cds-ql` } },
      { id: 'sql', title: 'render', code: 'CXN to SQL', does: 'Renders the expression as SQL',
        info: { what: 'The CXN is written back as SQL text. Operators stay as written; functions are translated for the database where needed.',
          like: 'Translating your tiles back into a sentence in the library\'s own language.',
          capire: 'The CAP compiler, and the CAP runtimes, automatically translate these functions to database-specific native equivalents', href: `${CAP}cds/cxl` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.75, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database evaluates the expression on every row. As in SQL, anything combined with null gives null, and a null condition doesn\'t match.',
      like: 'A clerk who checks every card in a box against your question.' },
    table: { name: 'Books', key: 'ID', columns: COLS, rows,
      info: { what: 'Five sample books. Catweazle has no price (null), which shows how expressions treat missing values.', like: 'A box of index cards, one per book, one of them with a blank price.' } } },
];

function refsOf(n, out = new Set()) {
  if (n.k === 'ref' && n.segs.length === 1) out.add(n.segs[0].id);
  (n.items || []).forEach((c) => refsOf(c, out));
  (n.args || []).forEach((c) => refsOf(c, out));
  return out;
}

export function mountCxl(stage) {
  const input = stage.querySelector('#cxl-expr');
  const hint = stage.querySelector('#cxl-hint');
  const presets = stage.querySelector('#cxl-presets');
  const flow = new Flow(stage.querySelector('#cxl-flow'), { actors: ACTORS(), label: 'A CXL expression travelling from your code to the Books table and back' });
  let code, player, S;

  function build(src, tree, alias, books = BOOKS, strict = false) {
    const shown = books.map((b) => ({ ...b, price: b.price ?? 'null' }));
    const where = isBool(tree);
    const isCount = tree.k === 'func' && tree.name.toLowerCase() === 'count';
    const as = alias || (isCount ? 'count' : 'value');
    const cql = where ? `SELECT from Books where ${src}` : `SELECT from Books { ID, ${src} as ${as} }`;
    const outLines = lines(tree);
    const repl = [`> cds.parse.expr(\`${src}\`)`, ...outLines.map((l) => l.t)].join('\n');
    const js = `let q = cds.ql \`${isCount ? `SELECT from Books { ${src} as ${as} }` : cql}\`\nlet rows = await q`;
    const files = [
      { id: 'js', label: 'query.js', lang: 'js', code: js },
      { id: 'repl', label: 'cds repl', lang: 'text', code: repl, caption: 'CXN in capire\'s notation, as printed on the Expression Notation page.' },
    ];
    const cxnLines = outLines.map((l) => l.t);
    const steps = [];
    const tables = (x = {}) => ({ db: { rows: shown, ...x } });
    steps.push({ at: 'app', token: { title: 'CQL', meta: 'string', pill: 'CQL', lines: wrapText(isCount ? `SELECT from Books { ${src} as ${as} }` : cql) }, tables: tables(), file: 'js', code: [1],
      cap: where
        ? `Your code uses the expression <code>${esc(src)}</code> as the <code>where</code> condition of a query.`
        : `Your code uses the expression <code>${esc(src)}</code> as a column of a query, named <code>${esc(as)}</code>.`,
      simple: where
        ? `Your code asks for the books where <code>${esc(src)}</code> is true.`
        : `Your code asks for every book plus a computed value called <code>${esc(as)}</code>.` });
    // one step per kind of CXN node, in order of first appearance
    const nodes = walk(tree).map((w) => w.n);
    const kinds = [];
    nodes.forEach((n) => { if (!kinds.find((k) => k.k === n.k)) kinds.push({ k: n.k, n }); });
    kinds.sort((a, b) => KIND_ORDER.indexOf(a.k) - KIND_ORDER.indexOf(b.k));
    const ternary = nodes.find((n) => n.k === 'op' && n.synth);
    if (ternary) kinds.splice(1, 0, { k: 'ternary', n: ternary });
    kinds.slice(0, 5).forEach(({ k, n }) => {
      const ofKind = nodes.filter((x) => (k === 'ternary' ? x.k === 'op' && x.synth : x.k === k));
      const idSet = new Set(ofKind.map((x) => x.id));
      const em = []; outLines.forEach((l, j) => { if ([...l.ids].some((id) => idSet.has(id)) && (k !== 'xpr' || l.ids.size === 1 || j === 0)) em.push(j); });
      steps.push({ at: 'app', token: { title: 'CXN', meta: 'cds.parse.expr', pill: 'CXN', lines: cxnLines, em: em.length ? em : [0], tree: true }, tables: tables(), file: 'repl', code: em.map((j) => j + 2),
        cap: caption(n, null, tree), simple: SIMPLE_KIND[k] });
    });
    const cxnGhost = { title: 'CXN', meta: where ? 'where' : 'column', lines: cxnLines.length > 6 ? [...cxnLines.slice(0, 5), '…'] : cxnLines, tree: true };
    const g = { app: cxnGhost };
    steps.push({ at: 'run', token: { title: 'q', meta: 'CQN', pill: 'await q', lines: ['{ SELECT: {', `  from: {ref:['Books']},`, where ? '  where: [ …CXN ]' : '  columns: [ …CXN ]', '} }'], em: [2] }, ghosts: g, notes: { run: 'Receives q' }, tables: tables(), file: 'js', code: [2],
      cap: `Inside the query, the expression is CXN under <code>${where ? 'where' : 'columns'}</code>. Awaiting <code>q</code> passes it to <code>cds.db.run()</code>.`,
      simple: 'The whole query, with the expression inside it, goes to the database service.' });
    const exprSql = toSql(tree);
    const sql = where ? ['SELECT * FROM Books', ...wrapText(`WHERE ${exprSql}`)] : [`SELECT ID,`, ...wrapText(`  ${exprSql} AS ${as}`), 'FROM Books'];
    const sqlEm = sql.map((_, j) => j).filter((j) => (where ? j >= 1 : j >= 1 && j < sql.length - 1));
    steps.push({ at: 'sql', token: { title: 'SQL', pill: 'SQL', lines: sql, em: sqlEm }, ghosts: g, notes: { sql: 'Renders the expression' }, tables: tables(), file: 'js', code: [2],
      cap: `The database service renders the CXN into SQL: <code>${esc(exprSql)}</code>${ternary ? ', with the ternary already a <code>CASE</code> expression' : ''}.`,
      simple: 'The service writes the expression back as text in the database\'s own language, SQL.' });
    const sqlGhost = { title: 'SQL', lines: sql };
    // evaluate
    let res = null, why = '';
    try {
      if (isCount) {
        if (!(tree.args.length === 1 && tree.args[0].k === 'star')) throw new NotHere('Only count(*) is evaluated here.');
        res = { count: books.length };
      } else {
        const vals = books.map((r) => evalNode(tree, r));
        res = { vals };
      }
    } catch (e) { if (e instanceof NotHere) why = e.message; else throw e; }
    if (!res && strict) throw new LabError(why);
    if (!res) {
      steps.push({ at: 'db', token: { title: 'SQL', meta: 'not run here', pill: 'SQL', lines: sql }, ghosts: { ...g, sql: sqlGhost }, active: ['sql'], tables: tables(), file: 'js', code: [2],
        cap: `This page stops here: ${esc(why)}`, simple: 'This page can\'t work out the answer for this expression, so it stops here.' });
      return { steps, files };
    }
    const refs = [...refsOf(tree)].filter((c) => COLS.includes(c));
    let dbStep, rowsOut, n;
    if (isCount) {
      n = 1;
      rowsOut = ['count', String(res.count)];
      dbStep = { tables: tables({ hi: books.map((b) => b.ID) }), simple: `The database counts the rows: ${books.length}.`, cap: `<code>count(*)</code> counts the rows: all ${books.length} rows of <code>Books</code> light up and become one number.` };
    } else if (where) {
      const t = books.filter((_, j) => res.vals[j] === true);
      const nul = books.filter((_, j) => res.vals[j] === null);
      n = t.length;
      rowsOut = ['ID, title', ...t.map((b) => `${b.ID}  ${b.title}`)];
      dbStep = { tables: tables({ hi: t.map((b) => b.ID) }),
        simple: `The database checks every book. ${n} of them pass${nul.length ? `; for ${nul.length === 1 ? 'one' : nul.length} the answer is \'unknown\' because a value is missing, so ${nul.length === 1 ? 'it doesn\'t' : 'they don\'t'} pass either` : ''}.`,
        cap: `The database evaluates the condition on every row. It is true for ${n} row${n === 1 ? '' : 's'}, which light up${nul.length ? `; for ${nul.map((b) => esc(b.title)).join(', ')} it is null, because <code>price</code> is null there, so ${nul.length === 1 ? 'that row doesn\'t' : 'those rows don\'t'} match either` : ''}.` };
    } else {
      n = books.length;
      rowsOut = [`ID, ${as}`, ...books.map((b, j) => `${b.ID}  ${fmt(res.vals[j])}`)];
      const cells = Object.fromEntries(books.map((b) => [b.ID, refs]));
      const nul = books.filter((_, j) => res.vals[j] === null && refs.some((c) => books[j][c] === null));
      dbStep = { tables: tables({ cells }),
        simple: `The database works out <code>${esc(as)}</code> for every book${nul.length ? '. Where a value it needs is missing, the answer is missing too' : ''}.`,
        cap: `The database computes <code>${esc(as)}</code> for every row from the cells it reads${refs.length ? `: <code>${refs.map(esc).join('</code> and <code>')}</code>` : ''}.${nul.length ? ` Where an operand is null, as <code>price</code> for ${esc(nul[0].title)}, the result is null.` : ''}` };
    }
    steps.push({ at: 'db', token: { title: 'SQL', meta: 'runs', pill: 'SQL', lines: sql }, ghosts: { ...g, sql: sqlGhost }, active: ['sql'], ...dbStep, file: 'js', code: [2] });
    const tok = (title, meta) => ({ title, meta, pill: n ? `${n} row${n === 1 ? '' : 's'}` : 'no rows', lines: n || isCount ? rowsOut : ['[ ]'] });
    const g2 = { ...g, sql: sqlGhost };
    steps.push({ at: 'db:back', token: tok('result', 'rows'), ghosts: g2, tables: tables(), file: 'js', code: [2],
      cap: n ? 'The result rows come back out of the database.' : 'No row matches, so an empty result comes back.',
      simple: n ? 'The answers come back out of the database.' : 'Nothing matched, so an empty list comes back.' });
    steps.push({ at: 'app:back', token: tok('rows', 'array'), ghosts: g2, tables: tables(), file: 'js', code: [2],
      cap: '<code>await q</code> resolves with the rows. The table is unchanged: an expression only reads.',
      simple: 'Your code gets the rows. Nothing in the table changed: an expression only reads.' });
    const outcome = isCount ? `OK: count = ${res.count}` : where ? `OK: ${n} of ${books.length} rows match` : `OK: ${books.length} values, ${res.vals.filter((x) => x === null).length} null`;
    return { steps, files, outcome };
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(autoplay) {
    const src = input.value.trim();
    let tree;
    try { tree = parse(src); } catch (err) {
      input.setAttribute('aria-invalid', 'true');
      hint.textContent = err.message;
      return;
    }
    input.setAttribute('aria-invalid', 'false');
    hint.textContent = '';
    const preset = PRESETS.find((p) => p.x === src);
    presets.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.x === src)));
    const built = build(src, tree, preset?.alias);
    S = built.steps;
    flow.state = null;
    flow.reserve(S);
    if (!code) code = codePanel(stage.querySelector('#cxl-code'), built.files, { label: 'Query and CXN' });
    else built.files.forEach((f) => code.setCode(f.id, f.code));
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2400, name: 'Expression in a query' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    if (input.value.length > 90) { input.setAttribute('aria-invalid', 'true'); hint.textContent = 'Keep it under 90 characters.'; return; }
    timer = setTimeout(() => setup(false), 400);
  });
  presets.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-x]');
    if (!b) return;
    input.value = b.dataset.x;
    setup(true);
  });
  setup(false);

  // manual controls: the expression, its alias, and two values in the table
  const labRun = (v) => {
    const src = String(v.expr).trim();
    if (!src) throw new LabError('Type an expression, like price > 10.');
    if (src.length > 90) throw new LabError('Keep the expression under 90 characters.');
    let tree;
    try { tree = parse(src); } catch (err) { throw new LabError(`That isn't CXL this page can read: ${err.message}`); }
    const alias = String(v.alias).trim();
    if (alias && !/^[$A-Za-z_]\w*$/.test(alias)) throw new LabError('An alias is an identifier, like total. Or leave it empty.');
    if (alias && isBool(tree)) throw new LabError('This expression is a condition, so it is used in where and gets no column name. Clear the alias.');
    const p = String(v.price).trim();
    if (!/^(null|\d{1,4}(\.\d{1,2})?)$/.test(p)) throw new LabError('Give Catweazle\'s price as a number up to 9999.99, like 20, or null.');
    if (!Number.isInteger(v.stock) || v.stock < 0 || v.stock > 99999) throw new LabError('Give The Raven\'s stock as a whole number from 0 to 99999.');
    const books = BOOKS.map((b) => (b.ID === 271 ? { ...b, price: p === 'null' ? null : Number(p) } : b.ID === 251 ? { ...b, stock: v.stock } : b));
    const r = build(src, tree, alias || null, books, true);
    return { ...r, code: r.files };
  };
  mountLab(stage, {
    summary: 'Change the expression, its name and the data',
    intro: 'Type any expression over ID, title, price and stock, name the column, and change two values in the table. Conditions become a <code>where</code>; anything else becomes a column.',
    fields: [
      { id: 'expr', label: 'Expression (CXL)', type: 'text', wide: true },
      { id: 'alias', label: 'Column name (as …)', type: 'text', hint: 'For columns only. Empty: value' },
      { id: 'price', label: 'Price of Catweazle (271)', type: 'text', hint: 'A number, or null' },
      { id: 'stock', label: 'Stock of The Raven (251)', type: 'number' },
    ],
    defaults: { expr: 'price > 10', alias: '', price: 'null', stock: 333 },
    presets: [
      { label: 'price > 10', values: {}, expect: 'OK: 3 of 5 rows match', note: 'Catweazle\'s price is null, so <code>null &gt; 10</code> is null, not true: the row doesn\'t match.' },
      { label: 'Give Catweazle a price', values: { price: '20' }, expect: 'OK: 4 of 5 rows match', note: 'With a price of 20 the condition is true for Catweazle too.' },
      { label: 'price is null', values: { expr: 'price is null' }, expect: 'OK: 1 of 5 rows match', note: '<code>is null</code> is the way to test for a missing value.' },
      { label: 'price * stock', values: { expr: 'price * stock', alias: 'total' }, expect: 'OK: 5 values, 1 null', note: 'Arithmetic with a null operand gives null.' },
      { label: 'coalesce first', values: { expr: 'coalesce(price, 0) * stock', alias: 'total' }, expect: 'OK: 5 values, 0 null', note: '<code>coalesce</code> replaces the missing price with 0 before multiplying.' },
      { label: 'Ternary', values: { expr: "stock > 100 ? 'many' : 'few'", alias: 'supply', stock: 50 }, expect: 'OK: 5 values, 0 null', note: 'The ternary becomes a CASE expression. With stock 50, The Raven is \'few\' now.' },
      { label: 'count(*)', values: { expr: 'count(*)' }, expect: 'OK: count = 5', note: '<code>count(*)</code> aggregates all rows into one number.' },
      { label: "title like 'W%'", values: { expr: "title like 'W%'" }, expect: 'OK: 1 of 5 rows match', note: 'Only Wuthering Heights starts with W.' },
    ],
    challenges: [
      { id: 'cxl-bivalent', title: 'Find the missing price with ==', task: 'Write a condition with an equality operator, not <code>is null</code>, that finds the one book without a price.',
        start: {}, outcome: 'OK: 1 of 5 rows match',
        check: (v) => (/==|!=/.test(v.expr) && !/is\s+(not\s+)?null/i.test(v.expr) && String(v.price).trim() === 'null') || 'Use == or != and keep Catweazle\'s price null.',
        hint: 'With <code>=</code>, a comparison with null is null for every row. CXL has a second equality operator with two-valued logic.',
        solution: { expr: 'price == null' },
        done: 'CXL supports <code>==</code> and <code>!=</code> as bivalent variants of SQL\'s <code>=</code> and <code>&lt;&gt;</code>: <code>x == null</code> is true if <code>x</code> is null, otherwise false.' },
      { id: 'cxl-total', title: 'A total that is never null', task: 'Compute a column <code>total</code> from price and stock that has a value for every book, also the one without a price.',
        start: { expr: 'price * stock', alias: 'total' }, outcome: 'OK: 5 values, 0 null',
        check: (v) => (String(v.alias).trim() === 'total' && /price/.test(v.expr) && /stock/.test(v.expr) && String(v.price).trim() === 'null') || 'Name it total, use price and stock, and keep Catweazle\'s price null.',
        hint: 'Replace a missing price with 0 before multiplying.',
        solution: { expr: 'coalesce(price, 0) * stock' },
        done: '<code>CXL</code> is based on the SQL expression language: arithmetic with a null operand gives null. <code>coalesce</code> is one of the portable functions that CAP translates for each database.' },
      { id: 'cxl-data', title: 'Let Catweazle match', task: 'Make Catweazle match <code>price &gt; 10</code> without changing the expression.',
        start: {}, outcome: 'OK: 4 of 5 rows match',
        check: (v) => String(v.expr).trim() === 'price > 10' || 'Keep the expression price > 10.',
        hint: 'The expression is fine. Look at the data.',
        solution: { price: '20' },
        done: 'A comparison with null is null, not true, so a row with a missing price never matches <code>price &gt; 10</code>. With a price, the same expression is true.' },
    ],
    run: labRun,
    onRun(r) {
      presets.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      r.files.forEach((f) => code.setCode(f.id, f.code));
      S = r.steps;
      flow.state = null;
      flow.reserve(S);
      player.setSteps(S.map((s) => ({ caption: s.cap, simple: s.simple })));
      if (!reducedMotion()) player.play();
    },
    onReset() { input.value = 'price > 10'; setup(false); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Catweazle\'s <code>price</code> is null. Does it match <code>where price &gt; 10</code>?', options: ['Yes', 'No', 'It causes an error'], answer: 1,
      why: '<code>CXL</code> is based on the SQL expression language: a comparison with null is null, not true, so the row isn\'t selected. Use <code>price is null</code> to find it.' },
    { q: 'How does CXN represent the operator in <code>price &gt; 10</code>?', options: ['As a plain string <code>\'&gt;\'</code>', 'As <code>{op:\'gt\'}</code>', 'As a function call'], answer: 0,
      why: 'Operators are represented as plain strings, like <code>\'=\'</code> or <code>\'and\'</code>, inside an <code>{xpr:[…]}</code> sequence.' },
    { q: 'What happens to <code>stock &gt; 100 ? \'many\' : \'few\'</code>?', options: ['It stays a ternary in SQL', 'It is converted to a CASE expression', 'It is evaluated in JavaScript'], answer: 1,
      why: 'capire: CDS supports the ternary conditional operator on source level, but immediately converts it to the corresponding CASE expression in CXN.' },
    { q: 'Where does a CXL expression in a query get evaluated?', options: ['In your code, row by row', 'In the database, as part of the SQL'], answer: 1,
      why: 'No matter where CXL is used, it always manifests in queries. The database service renders it into SQL, and the database evaluates it.' },
  ], { href: `${CAP}cds/cxl` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player?.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cxl-flow'));
  }
}

export { parse, inline };
