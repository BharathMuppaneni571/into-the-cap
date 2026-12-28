// Scene: a query is captured as CQN, a plain JavaScript object, whether it was parsed from
// CQL, built with cds.ql, or written by hand; cds.run hands the object to the database.
// CQN shapes follow capire (cds/cqn) and were checked against @sap/cds 10.2.3:
// cds.parse.cql / cds.ql builders produce exactly the objects shown here.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/cds/cqn';

/* ----- a small CXL parser: a subset of cds.parse.expr, checked against @sap/cds 10.2.3 ----- */
const KEYWORDS = ['and', 'or', 'not', 'in', 'like', 'between', 'is', 'exists'];
const SYMBOLS = ['<=', '>=', '!=', '<>', '==', '||', '=', '<', '>', '+', '-', '*', '/'];
function tokenize(src, Err) {
  const t = []; let i = 0; const s = String(src);
  const prevIsOperand = () => { const p = t[t.length - 1]; return p && (p.k === 'val' || p.k === 'id' || p.k === ')' || p.k === 'param' || p.k === 'sym' || (p.k === 'kw' && p.v === 'null')); };
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    let m;
    const rest = s.slice(i);
    if ((m = rest.match(/^(date|time|timestamp)'([^']*)'/))) { t.push({ k: 'val', v: { val: m[2], literal: m[1] } }); i += m[0].length; continue; }
    if (c === "'") {
      let j = i + 1, out = '';
      for (;;) {
        if (j >= s.length) throw new Err('A string is missing its closing quote.');
        if (s[j] === "'" && s[j + 1] === "'") { out += "'"; j += 2; continue; }
        if (s[j] === "'") break;
        out += s[j++];
      }
      t.push({ k: 'val', v: { val: out } }); i = j + 1; continue;
    }
    if ((m = rest.match(/^\d+(\.\d+)?[eE]/))) throw new Err('Numbers with an exponent aren\'t modelled here.');
    if (c === '-' && /^-\d/.test(rest) && !prevIsOperand()) { m = rest.match(/^-(\d+(\.\d+)?|\.\d+)/); t.push({ k: 'val', v: { val: -Number(m[1]) } }); i += m[0].length; continue; }
    if ((m = rest.match(/^(\d+(\.\d+)?|\.\d+)/))) { t.push({ k: 'val', v: { val: Number(m[1]) } }); i += m[0].length; continue; }
    if ((m = rest.match(/^!\[([^\]]+)\]/))) { t.push({ k: 'id', v: m[1] }); i += m[0].length; continue; }
    if ((m = rest.match(/^[$A-Za-z_][\w$]*/))) {
      const w = m[0];
      if (KEYWORDS.includes(w)) t.push({ k: 'kw', v: w });
      else if (w === 'null') t.push({ k: 'kw', v: 'null' });
      else if (w === 'true' || w === 'false') t.push({ k: 'val', v: { val: w === 'true' } });
      else if (['case', 'when', 'then', 'else', 'end', 'distinct', 'over'].includes(w)) throw new Err(`'${w}' isn't modelled in this lab. Try the ternary form a ? b : c instead of case.`);
      else t.push({ k: 'id', v: w });
      i += w.length; continue;
    }
    if (c === '#' && (m = rest.match(/^#([A-Za-z_]\w*)/))) { t.push({ k: 'sym', v: { '#': m[1] } }); i += m[0].length; continue; }
    if (c === ':' && !prevIsOperand() && (m = rest.match(/^:(\d+|[A-Za-z_]\w*)/))) { t.push({ k: 'param', v: { ref: [/^\d+$/.test(m[1]) ? Number(m[1]) : m[1]], param: true } }); i += m[0].length; continue; }
    if (c === '?' && !prevIsOperand()) { t.push({ k: 'param', v: { ref: ['?'], param: true } }); i++; continue; }
    if (c === '?' || c === ':') { t.push({ k: c }); i++; continue; }
    if (c === '=' && s[i + 1] === '>') { t.push({ k: '=>' }); i += 2; continue; }
    const sym = SYMBOLS.find((x) => rest.startsWith(x));
    if (sym) { t.push({ k: 'op', v: sym }); i += sym.length; continue; }
    if ('(),.'.includes(c)) { t.push({ k: c }); i++; continue; }
    if (c === '[') throw new Err('Infix filters like books[...] aren\'t modelled in this lab.');
    throw new Err(`Unexpected character ${c}.`);
  }
  return t;
}
function parseExpr(src, Err) {
  const t = tokenize(src, Err); let p = 0;
  if (!t.length) throw new Err('Type an expression, like stock > 100.');
  const peek = () => t[p];
  const isOperand = (x) => x && typeof x === 'object' && !x.op;
  function operand(afterIn) {
    const x = t[p];
    if (x.k === 'val' || x.k === 'param' || x.k === 'sym') { p++; return x.v; }
    if (x.k === 'id') {
      const segs = [x.v]; p++;
      while (peek()?.k === '.' && t[p + 1]?.k === 'id') { segs.push(t[p + 1].v); p += 2; }
      if (peek()?.k === '.') throw new Err('A path must continue with a name after the dot.');
      if (peek()?.k === '(') {
        if (segs.length > 1) throw new Err('Method-style calls like a.b() aren\'t modelled here.');
        p++;
        if (peek()?.k === ')') { p++; return { func: segs[0], args: [] }; }
        if (peek()?.k === 'op' && peek().v === '*' && t[p + 1]?.k === ')') { p += 2; return { func: segs[0], args: ['*'] }; }
        if (peek()?.k === 'id' && t[p + 1]?.k === '=>') {
          const named = {};
          for (;;) {
            if (peek()?.k !== 'id' || t[p + 1]?.k !== '=>') throw new Err('Use name => value for every named argument.');
            const n = t[p].v; p += 2;
            named[n] = wrap(seq([',', ')']));
            if (peek()?.k === ',') { p++; continue; }
            if (peek()?.k === ')') { p++; break; }
            throw new Err('A function call is missing its closing parenthesis.');
          }
          return { func: segs[0], args: named };
        }
        const args = [];
        for (;;) {
          args.push(wrap(seq([',', ')'])));
          if (peek()?.k === ',') { p++; continue; }
          if (peek()?.k === ')') { p++; break; }
          throw new Err('A function call is missing its closing parenthesis.');
        }
        return { func: segs[0], args };
      }
      return { ref: segs };
    }
    if (x.k === '(') {
      p++;
      const parts = [seq([',', ')'])];
      while (peek()?.k === ',') { p++; parts.push(seq([',', ')'])); }
      if (peek()?.k !== ')') throw new Err('A parenthesis isn\'t closed.');
      p++;
      if (parts.length > 1) return { list: parts.map(wrap) };
      if (afterIn) return { xpr: parts[0] };
      return wrap(parts[0]);
    }
    if (x.k === 'kw' && x.v === 'null') { p++; return { val: null }; }
    throw new Err(`Unexpected ${x.v ?? x.k}.`);
  }
  function seq(stop) {
    const items = [];
    while (p < t.length && !stop.includes(t[p].k)) {
      const x = t[p];
      if (x.k === 'kw') {
        if (x.v === 'null' && (items[items.length - 1] === 'is' || items[items.length - 1] === 'not')) { items.push('null'); p++; continue; }
        if (x.v !== 'null') { items.push(x.v); p++; continue; }
      }
      if (x.k === 'op') {
        const prev = items[items.length - 1];
        if ((typeof prev === 'string' && prev !== 'null' && x.v !== '-') || (!items.length && x.v !== '-')) throw new Err(`${x.v} needs a value before it.`);
        items.push(x.v); p++; continue;
      }
      if (x.k === '?' || x.k === ':') { items.push({ op: x.k }); p++; continue; }
      if (x.k === ')' || x.k === ',' || x.k === '=>') throw new Err(`Unexpected ${x.k}.`);
      const o = operand(items[items.length - 1] === 'in');
      if (isOperand(items[items.length - 1])) throw new Err('Two values follow each other without an operator between them.');
      items.push(o);
    }
    if (!items.length) throw new Err('Something is missing: an empty expression or list entry.');
    const last = items[items.length - 1];
    if (typeof last === 'string' && last !== 'null') throw new Err(`The expression can't end with ${last}.`);
    return ternary(items);
  }
  function ternary(items) {
    const q = items.findIndex((x) => x && x.op === '?');
    if (q < 0) { if (items.some((x) => x && x.op === ':')) throw new Err('A : needs a ? before it.'); return items; }
    const c = items.findIndex((x, i) => i > q && x && x.op === ':');
    if (c < 0) throw new Err('A ? needs a matching :.');
    const cond = items.slice(0, q), then = items.slice(q + 1, c), els = items.slice(c + 1);
    if (!cond.length || !then.length || !els.length) throw new Err('Write the ternary as condition ? value : other.');
    if (then.some((x) => x && x.op)) throw new Err('A nested ternary in the middle part isn\'t modelled here.');
    const rest = ternary(els);
    const tail = rest[0] === 'case' ? rest.slice(1, -1) : ['else', ...rest];
    return ['case', 'when', ...cond, 'then', ...then, ...tail, 'end'];
  }
  const wrap = (items) => (items.length === 1 ? items[0] : { xpr: items });
  const items = seq([]);
  if (p < t.length) throw new Err(`Unexpected ${t[p].v ?? t[p].k}.`);
  if (items[0] === 'case') return { xpr: items };
  return wrap(items);
}

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 207, title: 'Jane Eyre', stock: 11 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 22 },
];
const COLS = ['ID', 'title', 'stock'];

const INFO = {
  app: { what: 'Your JavaScript. It writes a query in CQL, builds it with the <code>cds.ql</code> APIs, or writes the object directly.',
    like: 'Three ways to fill in the same order form: say it, tick boxes, or type the form yourself.',
    capire: 'Such query objects can be obtained by parsing CQL, by using the query builder APIs, or by simply constructing respective objects directly in your code.', href: `${CAP}#introduction` },
  srv: { what: 'CAP turns your query into CQN and runs it with <code>cds.run</code>. A query is just data until it is run.',
    like: 'A clerk who writes your order on a standard form, then hands it to the storeroom.',
    capire: 'CQN is a canonical plain object representation of CDS queries.', href: `${CAP}#introduction` },
  build: { what: 'Parsing CQL or calling the builder gives a plain object with one key, <code>SELECT</code>, <code>INSERT</code>, <code>UPSERT</code>, <code>UPDATE</code> or <code>DELETE</code>, and the query\'s parts inside.',
    like: 'Writing the order on the standard form: every order looks the same, however you placed it.',
    capire: 'For example, the following three snippets all construct the same query object:', code: "let query = cds.ql `SELECT from Foo`\nlet query = SELECT.from (ref`Foo`)\nlet query = {SELECT:{from:[{ref:['Foo']}]}}", href: `${CAP}#introduction` },
  run: { what: 'The query object is executed. Here it goes to the primary database, which turns it into SQL.',
    like: 'The storeroom reads the form and fetches what it asks for.',
    capire: 'Such queries can be executed with <code>cds.run</code>:', code: 'let results = await cds.run (query)', href: 'https://cap.cloud.sap/docs/node.js/core-services#srv-run-query' },
  db: { what: 'The primary database with a <code>Books</code> table.', like: 'The storeroom.' },
  table: { what: 'Sample rows from the bookshop\'s <code>Books</code>.', like: 'A shelf of index cards.' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'srv/cat-service.js', outCaption: 'Writes a query', inCaption: 'Gets the result', grow: 1.05, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds', sub: 'cds.ql and cds.run', grow: 2.2, info: INFO.srv, stations: [
    { id: 'build', title: 'capture', code: 'CQL, cds.ql, object', does: 'Captures the query as a CQN object', info: INFO.build },
    { id: 'run', title: 'cds.run', code: 'await cds.run(query)', does: 'Runs the object on the database', info: INFO.run },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.8, min: 250, inCaption: 'Query in', outCaption: 'Result out', info: INFO.db,
    table: { name: 'Books', key: 'ID', columns: COLS, rows: BOOKS, info: INFO.table } },
];

/* ----- CQN as readable lines ----- */
const lit = (v) => (typeof v === 'string' ? `'${v.replace(/'/g, "\\'")}'` : String(v));
function inline(x) {
  if (x === null || typeof x !== 'object') return lit(x);
  if (Array.isArray(x)) return `[${x.map(inline).join(', ')}]`;
  return `{${Object.entries(x).map(([k, v]) => `${/^\w+$/.test(k) ? k : `'${k}'`}:${inline(v)}`).join(', ')}}`;
}
function lines(x, ind = '') {
  // one line per property; arrays of expressions one item per line
  const out = [];
  const walk = (v, pad, key) => {
    const head = key ? `${pad}${key}: ` : pad;
    const one = inline(v);
    if (head.length + one.length <= 28 || v === null || typeof v !== 'object') { out.push(head + one); return; }
    if (Array.isArray(v)) { out.push(`${head}[`); v.forEach((e) => walk(e, pad + '  ')); out.push(`${pad}]`); return; }
    out.push(`${head}{`); Object.entries(v).forEach(([k, e]) => walk(e, pad + '  ', k)); out.push(`${pad}}`);
  };
  walk(x, ind);
  return out;
}
const cqnText = (q) => lines(q).join('\n');

/* ----- evaluate where clauses on the sample rows ----- */
function evalXpr(items, row) {
  let i = 0;
  const peek = () => items[i];
  const val = (x) => {
    if (x && typeof x === 'object') {
      if ('val' in x) { if (x.literal) throw new LabError('Typed literals aren\'t compared in this lab.'); return x.val; }
      if (x.ref) { if (x.param) throw new LabError('Binding parameters need values at runtime; this lab doesn\'t run them.'); if (x.ref.length !== 1 || !COLS.includes(x.ref[0])) throw new LabError(`Books has ${COLS.join(', ')} in this example, not ${x.ref.join('.')}.`); return row[x.ref[0]]; }
      if (x.xpr) return evalXpr(x.xpr, row);
      if (x.func) throw new LabError('Functions in where clauses aren\'t evaluated in this lab.');
      if (x.list) return x.list.map(val);
    }
    throw new LabError('This expression isn\'t modelled here.');
  };
  const prim = () => {
    const x = items[i++];
    if (x === '-') return -prim();
    if (x === 'not') return !cmp();
    if (x === 'exists') throw new LabError('exists isn\'t modelled in this lab.');
    if (typeof x === 'string') throw new LabError(`Unexpected ${x}.`);
    return val(x);
  };
  const mul = () => { let a = prim(); while (peek() === '*' || peek() === '/') { const o = items[i++]; const b = prim(); a = o === '*' ? a * b : a / b; } return a; };
  const add = () => { let a = mul(); while (peek() === '+' || peek() === '-' || peek() === '||') { const o = items[i++]; const b = mul(); a = o === '+' ? a + b : o === '-' ? a - b : `${a}${b}`; } return a; };
  const like = (s, p) => new RegExp(`^${String(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')}$`).test(String(s));
  function cmp() {
    const a = add();
    const o = peek();
    if (['=', '==', '!=', '<>', '<', '<=', '>', '>='].includes(o)) { i++; const b = add(); return { '=': a === b, '==': a === b, '!=': a !== b, '<>': a !== b, '<': a < b, '<=': a <= b, '>': a > b, '>=': a >= b }[o]; }
    let neg = false;
    if (o === 'not' && ['in', 'like', 'between'].includes(items[i + 1])) { neg = true; i++; }
    const k = peek();
    if (k === 'like') { i++; return neg !== like(a, add()); }
    if (k === 'in') { i++; const l = items[i++]; const vs = l?.list ? l.list.map(val) : l?.xpr ? [evalXpr(l.xpr, row)] : null; if (!vs) throw new LabError('in needs a list, like (201, 271).'); return neg !== vs.includes(a); }
    if (k === 'between') { i++; const lo = add(); if (items[i++] !== 'and') throw new LabError('between needs ... and ...'); const hi = add(); return neg !== (a >= lo && a <= hi); }
    if (k === 'is') { i++; let n = false; if (peek() === 'not') { n = true; i++; } if (items[i++] !== 'null') throw new LabError('Use is null or is not null.'); return n !== (a === null || a === undefined); }
    return a;
  }
  const and = () => { let a = cmp(); while (peek() === 'and') { i++; const b = cmp(); a = a && b; } return a; };
  const or = () => { let a = and(); while (peek() === 'or') { i++; const b = and(); a = a || b; } return a; };
  const r = or();
  if (i < items.length) throw new LabError(`This part isn't evaluated here: ${items.slice(i).map(inline).join(' ')}.`);
  return r;
}

/* ----- a CQL SELECT subset: SELECT [distinct] cols from Books [{cols}] where … order by … limit … ----- */
function splitTop(s) {
  const out = []; let d = 0, q = false, cur = '';
  for (const c of s) {
    if (c === "'") q = !q;
    if (!q && (c === '(' || c === '{')) d++;
    if (!q && (c === ')' || c === '}')) d--;
    if (!q && !d && c === ',') { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function column(c) {
  if (c === '*') return '*';
  const m = c.match(/^(.*?)\s+as\s+([A-Za-z_]\w*)$/i);
  const e = parseExpr(m ? m[1] : c, LabError);
  if (e.xpr && !m) return { xpr: e.xpr };
  if (e.ref && e.ref.length === 1 && !COLS.includes(e.ref[0])) throw new LabError(`Books has ${COLS.join(', ')} here, not ${e.ref[0]}.`);
  if (e.ref && e.ref.length > 1) throw new LabError('Paths into associations aren\'t modelled here.');
  return m ? { ...e, as: m[2] } : e;
}
function parseCql(src) {
  const s = String(src).trim().replace(/;$/, '').replace(/\s+/g, ' ');
  const m = s.match(/^SELECT(?: (distinct))?(?: (.*?))? from ([A-Za-z_][\w.]*)(?: ?\{(.*?)\})?(?: where (.*?))?(?: order by (.*?))?(?: limit (\d+)(?: offset (\d+))?)?$/i);
  if (!m) throw new LabError('This lab reads SELECT queries like: SELECT from Books { ID, title } where stock > 100 order by title limit 2.');
  const [, distinct, pre, from, post, where, order, limit, offset] = m;
  if (from !== 'Books') throw new LabError('This example only has the Books entity.');
  if (pre && post) throw new LabError('Give the columns either before from or in { } after the entity, not both.');
  const q = { SELECT: { from: { ref: [from] } } };
  if (distinct) q.SELECT.distinct = true;
  const cols = pre ?? post;
  if (cols !== undefined) { if (!cols.trim()) throw new LabError('The column list is empty.'); q.SELECT.columns = splitTop(cols).map(column); }
  if (where !== undefined) { const e = parseExpr(where, LabError); q.SELECT.where = e.xpr && e.xpr[0] !== 'case' ? e.xpr : [e]; }
  if (order !== undefined) q.SELECT.orderBy = splitTop(order).map((o) => { const mm = o.match(/^([A-Za-z_]\w*)(?: (asc|desc))?$/i); if (!mm) throw new LabError('order by takes element names, with asc or desc.'); if (!COLS.includes(mm[1])) throw new LabError(`Books has ${COLS.join(', ')} here.`); return mm[2] ? { ref: [mm[1]], sort: mm[2].toLowerCase() } : { ref: [mm[1]] }; });
  if (limit !== undefined) q.SELECT.limit = offset !== undefined ? { rows: { val: Number(limit) }, offset: { val: Number(offset) } } : { rows: { val: Number(limit) } };
  return q;
}
function runSelect(q) {
  const S = q.SELECT;
  let rows = BOOKS.filter((r) => (S.where ? !!evalXpr(S.where, r) : true));
  const matched = rows.map((r) => r.ID);
  if (S.orderBy) rows = [...rows].sort((a, b) => { for (const o of S.orderBy) { const k = o.ref[0]; const d = o.sort === 'desc' ? -1 : 1; if (a[k] < b[k]) return -d; if (a[k] > b[k]) return d; } return 0; });
  if (S.limit) rows = rows.slice(S.limit.offset?.val ?? 0, (S.limit.offset?.val ?? 0) + S.limit.rows.val);
  const proj = (r) => {
    if (!S.columns || S.columns.includes('*')) return r;
    const o = {};
    S.columns.forEach((c) => {
      if (c.ref) o[c.as || c.ref[0]] = r[c.ref[0]];
      else if (c.func) { if (c.func === 'count') throw new LabError('Aggregations like count() aren\'t run in this lab.'); if (!['upper', 'lower'].includes(c.func)) throw new LabError(`${c.func}() isn't run in this lab; upper() and lower() are.`); const v = evalXpr([c.args[0]], r); o[c.as || c.func] = c.func === 'upper' ? String(v).toUpperCase() : String(v).toLowerCase(); } else if (c.xpr) { if (!c.as) throw new LabError('Give an expression column an alias with as.'); o[c.as] = evalXpr(c.xpr, r); }
    });
    return o;
  };
  let out = rows.map(proj);
  if (S.distinct) { const seen = new Set(); out = out.filter((r) => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; }); }
  return { out, matched, picked: rows.map((r) => r.ID) };
}

const rowLine = (r) => Object.entries(r).map(([k, v]) => `${k} ${typeof v === 'string' ? `'${v}'` : v}`).join(', ');

function selectSteps(q, how) {
  const { out, matched, picked } = runSelect(q);
  const cqnLines = lines(q);
  const tok = { title: how.title, meta: how.meta, pill: how.pill, lines: how.lines };
  const g = { app: { ...tok, title: 'Sent' } };
  const n = out.length;
  const steps = [
    { at: 'app', token: tok, tables: { db: { rows: BOOKS } }, code: how.code, cap: how.cap, simple: how.simple },
    { at: 'build', token: { title: 'query', meta: 'CQN object', pill: 'CQN', lines: cqnLines, tree: true }, ghosts: g, notes: { build: 'A plain object' }, tables: { db: { rows: BOOKS } }, code: how.code, file: 'cqn',
      cap: `The query is captured as CQN: <code>SELECT</code> with ${Object.keys(q.SELECT).map((k) => `<code>${k}</code>`).join(', ')}. ${q.SELECT.where ? 'Operators in <code>where</code> are plain strings in a flat sequence: CQN by intent does not understand expressions.' : '<code>from</code> is the only mandatory property, equivalent to SQL\'s <code>SELECT * from</code>.'}`,
      simple: 'The question is written down as a plain object. Nothing has been asked yet.' },
    { at: 'run', token: { title: 'query', meta: 'CQN object', pill: 'cds.run', lines: cqnLines, tree: true }, ghosts: g, notes: { run: 'Runs it' }, tables: { db: { rows: BOOKS } }, code: ['await cds.run'], cap: 'Such queries can be executed with <code>cds.run</code>. It hands the object to the primary database.', simple: 'Now the object is sent to the database.' },
    { at: 'db', token: { title: 'query', meta: 'on Books', pill: 'Books', lines: cqnLines, tree: true }, ghosts: g, active: ['run'], tables: { db: { rows: BOOKS, hi: picked } }, code: [],
      cap: `${q.SELECT.where ? `${matched.length} of ${BOOKS.length} rows match the <code>where</code> clause` : 'All rows are read'}${q.SELECT.orderBy || q.SELECT.limit ? `, ${[q.SELECT.orderBy && 'sorted', q.SELECT.limit && `limited to ${q.SELECT.limit.rows.val}`].filter(Boolean).join(' and ')}` : ''}: ${picked.length} row${picked.length === 1 ? '' : 's'} light${picked.length === 1 ? 's' : ''} up.`,
      simple: `The database finds ${picked.length} book${picked.length === 1 ? '' : 's'}.` },
    { at: 'db:back', token: { title: 'results', meta: `${n} row${n === 1 ? '' : 's'}`, pill: `${n} rows`, lines: out.length ? out.map(rowLine) : ['(none)'] }, ghosts: g, active: ['run'], tables: { db: { rows: BOOKS } }, code: [], cap: `${q.SELECT.columns ? 'Only the requested columns come back.' : 'All columns come back.'}`, simple: 'The answer comes out of the table.' },
    { at: 'app:back', token: { title: 'results', meta: `${n} row${n === 1 ? '' : 's'}`, pill: `${n} rows`, lines: out.length ? out.map(rowLine) : ['(none)'] }, ghosts: g, tables: { db: { rows: BOOKS } }, code: ['let results'], cap: `<code>results</code> holds ${n} row${n === 1 ? '' : 's'}.`, simple: 'Your code has the answer.' },
  ];
  return { steps, outcome: `${n} row${n === 1 ? '' : 's'}`, cqn: cqnText(q) };
}

const IMPL = `// Parsing CQL tagged template strings
let query = cds.ql \`SELECT from Books where stock > 100\`

// Query building
let query = SELECT.from (ref\`Books\`) .where ({ stock: {'>':100} })

// Constructing plain CQN objects
let query = {SELECT:{ from: {ref:['Books']},
  where: [ {ref:['stock']}, '>', {val:100} ] }}

let results = await cds.run (query)`;

const Q100 = { SELECT: { from: { ref: ['Books'] }, where: [{ ref: ['stock'] }, '>', { val: 100 }] } };

function scenarios() {
  const S = {};
  S.cql = selectSteps(Q100, { title: 'cds.ql`…`', meta: 'CQL', pill: 'CQL', lines: ['SELECT from Books', 'where stock > 100'], code: ['let query = cds.ql'],
    cap: 'Your code writes the query in CQL, as a tagged template string.', simple: 'Your code asks for books with more than 100 in stock, written like a sentence.' }).steps;
  S.builder = selectSteps(Q100, { title: 'SELECT.from()', meta: 'cds.ql builder', pill: 'builder', lines: ['SELECT.from (ref`Books`)', ".where ({ stock: {'>':100} })"], code: ['let query = SELECT.from'],
    cap: 'Your code builds the same query with the <code>cds.ql</code> query builder APIs.', simple: 'Your code builds the same question step by step.' }).steps;
  S.plain = selectSteps(Q100, { title: 'plain object', meta: 'CQN', pill: 'object', lines: ['{SELECT:{ from: {ref:[…]},', '  where: [ … ] }}'], code: ['let query = {SELECT'],
    cap: 'Your code constructs the plain CQN object directly. It is the same object the other two produce.', simple: 'Your code writes the object by hand. It ends up exactly the same.' }).steps;
  {
    const q = { INSERT: { into: { ref: ['Books'] }, entries: [{ ID: 252, title: 'Eleonora' }] } };
    const tok = { title: 'INSERT', meta: 'CQN object', pill: 'INSERT', lines: lines(q), tree: true };
    const g = { app: { ...tok, title: 'Sent' } };
    const rows = [...BOOKS, { ID: 252, title: 'Eleonora', stock: null }];
    S.insert = [
      { at: 'app', token: tok, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Your code constructs an <code>INSERT</code> with <code>entries</code>: records with name-value pairs.', simple: 'Your code describes a new book to add.' },
      { at: 'build', token: tok, ghosts: g, notes: { build: 'INSERT with entries' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: '<code>into</code> is a <code>ref</code> to the target. CQN representations for <code>INSERT</code> and <code>UPSERT</code> are essentially identical.', simple: 'The order form says: put this record into Books.' },
      { at: 'run', token: tok, ghosts: g, notes: { run: 'Runs it' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: '<code>cds.run</code> hands it to the database.', simple: 'The form goes to the database.' },
      { at: 'db', token: { ...tok, pill: 'Books' }, ghosts: g, active: ['run'], tables: { db: { rows, fresh: [252] } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Row 252 is inserted. Elements not in the entry stay empty.', simple: 'A new row appears in the table.' },
      { at: 'app:back', route: 'direct', token: { title: 'done', meta: '1 row', pill: 'inserted', lines: ['1 row inserted'] }, ghosts: g, tables: { db: { rows } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'The insert is done.', simple: 'Your code hears that it worked.' },
    ];
  }
  {
    const q = { UPDATE: { entity: { ref: ['Books'] }, data: { stock: 5 }, where: [{ ref: ['ID'] }, '=', { val: 201 }] } };
    const tok = { title: 'UPDATE', meta: 'CQN object', pill: 'UPDATE', lines: lines(q), tree: true };
    const g = { app: { ...tok, title: 'Sent' } };
    const rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 5 } : b));
    S.update = [
      { at: 'app', token: tok, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Your code builds <code>UPDATE(\'Books\').with({stock:5}).where({ID:201})</code>; plain values end up in <code>data</code>.', simple: 'Your code asks to change the stock of one book to 5.' },
      { at: 'build', token: tok, ghosts: g, notes: { build: 'UPDATE with data' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: '<code>UPDATE</code> has an <code>entity</code>, the <code>data</code> to set as name-value pairs, and a <code>where</code> clause. <code>with</code> would also allow expressions as values.', simple: 'The form says which book and what to change.' },
      { at: 'run', token: tok, ghosts: g, notes: { run: 'Runs it' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: '<code>cds.run</code> hands it to the database.', simple: 'The form goes to the database.' },
      { at: 'db', token: { ...tok, pill: 'Books' }, ghosts: g, active: ['run'], tables: { db: { rows, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Row 201 matches the <code>where</code> clause; its <code>stock</code> changes from 12 to 5.', simple: 'Book 201 now has 5 in stock instead of 12.' },
      { at: 'app:back', route: 'direct', token: { title: 'done', meta: '1 row', pill: 'updated', lines: ['1 row updated'] }, ghosts: g, tables: { db: { rows } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'The update is done.', simple: 'Your code hears that it worked.' },
    ];
  }
  {
    const q = { UPDATE: { entity: { ref: ['Books'] }, with: { stock: { xpr: [{ ref: ['stock'] }, '-', { val: 1 }] } }, where: [{ ref: ['ID'] }, '=', { val: 201 }] } };
    const tok = { title: 'UPDATE', meta: 'CQN object', pill: 'UPDATE', lines: lines(q), tree: true };
    const g = { app: { ...tok, title: 'Sent' } };
    const rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 11 } : b));
    S.with = [
      { at: 'app', token: tok, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Your code builds <code>UPDATE(\'Books\').with(\'stock = stock - 1\').where({ID:201})</code>. The new value is an expression, not a plain value.', simple: 'Your code asks to take one off the stock of book 201.' },
      { at: 'build', token: tok, ghosts: g, notes: { build: 'UPDATE with with' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'The change goes into <code>with</code>, not <code>data</code>: property <code>with</code> is very similar to <code>data</code>, with the difference to also allow expressions as values. Here the value is an <code>xpr</code>.', simple: 'The form says: new stock is the old stock minus one.' },
      { at: 'run', token: tok, ghosts: g, notes: { run: 'Runs it' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: '<code>cds.run</code> hands it to the database.', simple: 'The form goes to the database.' },
      { at: 'db', token: { ...tok, pill: 'Books' }, ghosts: g, active: ['run'], tables: { db: { rows, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Row 201 matches; the expression is worked out on its own <code>stock</code>: 12 becomes 11.', simple: 'Book 201 now has 11 in stock instead of 12.' },
      { at: 'app:back', route: 'direct', token: { title: 'done', meta: '1 row', pill: 'updated', lines: ['1 row updated'] }, ghosts: g, tables: { db: { rows } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'The update is done.', simple: 'Your code hears that it worked.' },
    ];
  }
  {
    const q = { DELETE: { from: { ref: ['Books'] }, where: [{ ref: ['ID'] }, '=', { val: 271 }] } };
    const tok = { title: 'DELETE', meta: 'CQN object', pill: 'DELETE', lines: lines(q), tree: true };
    const g = { app: { ...tok, title: 'Sent' } };
    S.delete = [
      { at: 'app', token: tok, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Your code builds <code>DELETE.from(\'Books\').where({ID:271})</code>.', simple: 'Your code asks to remove book 271.' },
      { at: 'build', token: tok, ghosts: g, notes: { build: 'DELETE with where' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: '<code>DELETE</code> has <code>from</code>, a <code>ref</code>, and an optional <code>where</code>.', simple: 'The form says which book to remove.' },
      { at: 'run', token: tok, ghosts: g, notes: { run: 'Runs it' }, tables: { db: { rows: BOOKS } }, code: [], file: 'cqn', cqn: cqnText(q), cap: '<code>cds.run</code> hands it to the database.', simple: 'The form goes to the database.' },
      { at: 'db', token: { ...tok, pill: 'Books' }, ghosts: g, active: ['run'], tables: { db: { rows: BOOKS, struck: [271] } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'Row 271 matches and is deleted.', simple: 'Book 271 is taken out of the table.' },
      { at: 'app:back', route: 'direct', token: { title: 'done', meta: '1 row', pill: 'deleted', lines: ['1 row deleted'] }, ghosts: g, tables: { db: { rows: BOOKS.filter((b) => b.ID !== 271) } }, code: [], file: 'cqn', cqn: cqnText(q), cap: 'The delete is done.', simple: 'Your code hears that it worked.' },
    ];
  }
  return S;
}

const LAB_DEFAULTS = { cql: 'SELECT from Books { ID, title } where stock > 100' };
const PRESETS = [
  { label: 'All books', values: { cql: 'SELECT from Books' }, expect: '4 rows', note: 'Only <code>from</code>: equivalent to SQL\'s <code>SELECT * from</code>.' },
  { label: 'Columns and where', values: {}, expect: '1 row' },
  { label: 'like', values: { cql: "SELECT from Books where title like '%a%'" }, expect: '3 rows', note: '<code>like</code> is a keyword string in the flat sequence.' },
  { label: 'in a list', values: { cql: 'SELECT title from Books where ID in (201, 271)' }, expect: '2 rows', note: 'The list becomes <code>{list:[…]}</code>.' },
  { label: 'and, or, parentheses', values: { cql: 'SELECT from Books where stock < 20 and (ID = 201 or ID = 207)' }, expect: '2 rows', note: 'Parentheses become a nested <code>xpr</code>.' },
  { label: 'Order and limit', values: { cql: 'SELECT from Books { title, stock } order by stock desc limit 2' }, expect: '2 rows', note: '<code>orderBy</code> with <code>sort:\'desc\'</code>, <code>limit</code> with <code>rows</code>.' },
  { label: 'Alias and offset', values: { cql: 'SELECT from Books { title as name } order by title limit 2 offset 1' }, expect: '2 rows', note: 'A column with <code>as</code>, a limit with <code>offset</code>.' },
  { label: 'between', values: { cql: 'SELECT from Books where stock between 10 and 20' }, expect: '2 rows' },
];

export function mountCqn(stage) {
  const choices = stage.querySelector('#cq-choices');
  const flow = new Flow(stage.querySelector('#cq-flow'), { actors: ACTORS, label: 'A query captured as CQN and run' });
  const code = codePanel(stage.querySelector('#cq-code'), [
    { id: 'impl', label: 'your code', lang: 'js', code: IMPL },
    { id: 'cqn', label: 'CQN', lang: 'js', code: cqnText(Q100), caption: 'The query object, as @sap/cds 10.2.3 produces it.' },
  ], { label: 'Your code and the CQN' });
  const S = scenarios();
  let steps = S.cql;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.cqn) code.setCode('cqn', st.cqn);
    if (st.file === 'cqn') code.show('cqn', []); else code.show('impl', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Query flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    code.setCode('impl', IMPL); code.setCode('cqn', cqnText(Q100));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Write a CQL query, see its CQN',
    intro: 'Type a <code>SELECT</code> in CQL. The lab parses it into CQN, exactly as <code>cds.parse.cql</code> does for these forms, and runs it on the sample rows.',
    fields: [{ id: 'cql', label: 'CQL query', type: 'textarea', rows: 2, wide: true, hint: 'SELECT [distinct] [columns] from Books [{ columns }] [where …] [order by …] [limit n [offset m]]' }],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'cq-low', title: 'Books running low',
        task: 'Select the books with a <code>stock</code> below 20.', start: { cql: 'SELECT from Books' }, outcome: '2 rows',
        check: (v, r) => (/where/i.test(v.cql) && r.steps.find((s) => s.at === 'db').tables.db.hi.every((id) => BOOKS.find((b) => b.ID === id).stock < 20) ? true : 'Use a where clause that keeps only stock below 20.'),
        hint: 'Add <code>where stock &lt; 20</code>.', solution: { cql: 'SELECT from Books where stock < 20' },
        done: 'The <code>where</code> property holds <code>[{ref:[\'stock\']}, \'&lt;\', {val:20}]</code>.' },
      { id: 'cq-top', title: 'The best stocked book',
        task: 'Get exactly one row: the book with the most stock, using order by and limit.', start: { cql: 'SELECT from Books { title, stock }' }, outcome: '1 row',
        check: (v, r) => (/order by stock desc/i.test(v.cql) && /limit 1\b/i.test(v.cql) ? true : 'Sort by stock, highest first, and keep one row.'),
        hint: 'Sort with <code>desc</code>, then <code>limit 1</code>.', solution: { cql: 'SELECT from Books { title, stock } order by stock desc limit 1' },
        done: 'CQN: <code>orderBy:[{ref:[\'stock\'],sort:\'desc\'}]</code> and <code>limit:{rows:{val:1}}</code>.' },
      { id: 'cq-list', title: 'A list in CQN',
        task: 'Write a query whose CQN contains a <code>list</code>, and that returns three rows.', start: { cql: 'SELECT from Books where ID = 201' }, outcome: '3 rows',
        check: (v, r) => (/list/.test(r.cqn) ? true : 'The CQN has no list yet.'),
        hint: 'A list comes from <code>in ( … , … )</code>.', solution: { cql: 'SELECT from Books where ID in (201, 207, 251)' },
        done: 'Lists are represented as <code>{list:[…]}</code>, one expression per entry.' },
    ],
    run: (v) => {
      const q = parseCql(v.cql);
      const r = selectSteps(q, { title: 'cds.ql`…`', meta: 'CQL', pill: 'CQL', lines: String(v.cql).trim().split(/\s+(?=from |where |order by |limit |\{)/i), code: [], cap: 'Your code writes the query in CQL.', simple: 'Your code writes a question.' });
      r.steps.forEach((s) => { s.cqn = r.cqn; s.file = s.at === 'app' ? 'impl' : 'cqn'; });
      r.impl = `let query = cds.ql \`${String(v.cql).trim()}\`\nlet results = await cds.run (query)`;
      return r;
    },
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('impl', r.impl);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="cql"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which property is the only mandatory one in a CQN <code>SELECT</code>?', options: ['columns', 'from', 'where'], answer: 1,
      why: '<code>SELECT</code> statements with <code>from</code> as the only mandatory property are allowed, which is equivalent to SQL\'s <code>SELECT * from ...</code>.' },
    { q: 'How is the operator <code>&gt;</code> represented in a <code>where</code> clause?', options: ["As a plain string '>'", 'As an object {op:">"}'], answer: 0,
      why: 'CQN by intent does not understand expressions, so keywords and operators are just represented as plain strings in flat <code>xo</code> sequences.' },
    { q: 'Do <code>cds.ql`SELECT from Foo`</code> and <code>SELECT.from(ref`Foo`)</code> give different objects?', options: ['Yes', 'No, the same query object'], answer: 1,
      why: 'capire: the three snippets, parsed CQL, the query builder and a plain object, all construct the same query object.' },
    { q: 'Which INSERT property takes records with name-value pairs, including deep inserts?', options: ['values', 'rows', 'entries'], answer: 2,
      why: '<code>entries</code> allows input data to be specified as records with name-value pairs, including deep inserts. <code>values</code> and <code>rows</code> need <code>columns</code>.' },
    { q: 'An <code>UPDATE</code> sets <code>stock</code> to <code>stock - 1</code>. Which property holds that change?', options: ['data', 'with'], answer: 1,
      why: 'Property <code>with</code> specifies the changes to be applied to the data, very similar to property <code>data</code> with the difference to also allow expressions as values.' },
    { q: 'What does the <code>one</code> property of a <code>SELECT</code> do?', options: ['Limits the database to one table', 'Reads a single row object instead of an array'], answer: 1,
      why: 'The <code>one</code> property causes a single row object to be read instead of an array.' },
  ], { href: CAP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cq-flow'));
  }
  return { flow, player };
}
