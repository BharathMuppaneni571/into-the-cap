// Scene: cds.parse.expr turns a CXL expression into CXN, plain objects: {val}, {ref},
// {func}, {list}, {xpr} and binding parameters. Operators stay plain strings in the order
// they're written; the ternary operator becomes a CASE expression.
// Examples are capire's (cds/cxn). The lab's parser covers a subset of CXL and was checked
// against cds.parse.expr of @sap/cds 10.2.3 on all of capire's examples and more.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/cds/cxn';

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
      else if (w === 'new') throw new Err('The instantiation syntax for spatial functions, new ST_Point(…), isn\'t modelled in this lab.');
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
        if (peek()?.k === 'id' && t[p + 1]?.k === ':') throw new Err('Arguments in references, like foo(p:x).bar, aren\'t modelled in this lab. Named function arguments use =>.');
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

const INFO = {
  app: { what: 'Your JavaScript, or <code>cds repl</code>. It hands an expression written in CXL, the human-readable syntax, to <code>cds.parse.expr</code>.',
    like: 'Saying a sum out loud: "x is less than nine".',
    capire: 'Parses a source string in CQL expression syntax and returns it as a parsed expression according to the CQN Expressions spec.', code: 'let cxn1 = cds.parse.expr (`foo.bar > 9`)\nlet cxn2 = cds.parse.expr `foo.bar > 9`', href: 'https://cap.cloud.sap/docs/node.js/cds-compile#parse-cxl' },
  srv: { what: 'The expression parser. Every part of the text becomes a small plain object, or a plain string for operators and keywords.',
    like: 'Someone who writes down what you said as separate cards, one per word or number.',
    capire: 'Expressions in CDS definitions and queries can be one of:', code: 'expr = // one of...\n  val    |   // literal values\n  ref    |   // references or functions\n  xpr    |   // operator expressions\n  func   |   // function calls\n  list   |   // lists/tupels\n  param  |   // binding parameters\n  sym    |   // enum symbol\n  SELECT     // subqueries', href: CAP },
  read: { what: 'The text is read part by part: literals, names, function calls, parentheses, operators and keywords.',
    like: 'Listening to the sentence and noting each word.',
    capire: 'CQN intentionally doesn\'t aim to understand the individual operators and related expressions. It captures them as arbitrary sequences, in the same lexical structure and order they\'re written in the source.', href: `${CAP}#operators` },
  nodes: { what: 'Each part becomes a node: <code>{val}</code> for literals, <code>{ref}</code> for names, <code>{func}</code> for calls, <code>{list}</code> for lists, <code>{xpr}</code> for operator sequences. Parentheses become nested <code>xpr</code>.',
    like: 'Putting every card into a labelled envelope, and envelopes inside envelopes for parentheses.',
    capire: 'Parentheses <code>( ... )</code> around sub-expressions are represented as nested <code>xpr</code>.', href: `${CAP}#operators` },
  db: { what: 'The CXN result, one row per node, nested nodes indented.', like: 'The envelopes laid out on a table.' },
  table: { what: 'Every node of the CXN in order. <code>operator</code> and <code>keyword</code> rows are plain strings in the <code>xpr</code> array.', like: 'A list of the envelopes and their labels.' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'cds repl', outCaption: 'Parses CXL', inCaption: 'Gets CXN', grow: 1, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds.parse.expr', sub: 'CXL to CXN', grow: 2.2, info: INFO.srv, stations: [
    { id: 'read', title: 'read', code: 'CXL text', does: 'Finds the values and the operators', info: INFO.read },
    { id: 'nodes', title: 'nodes', code: 'val, ref, func, xpr, …', does: 'Writes each part as a plain object', info: INFO.nodes },
  ] },
  { id: 'db', kind: 'db', title: 'CXN', sub: 'plain objects', grow: 1.8, min: 250, inCaption: 'Written out', outCaption: 'Returned', info: INFO.db,
    table: { name: 'nodes', key: 'n', columns: ['n', 'node', 'kind'], rows: [], info: INFO.table } },
];

const lit = (v) => (typeof v === 'string' ? `'${v.replace(/'/g, "\\'")}'` : String(v));
function inline(x) {
  if (x === null || typeof x !== 'object') return lit(x);
  if (Array.isArray(x)) return `[${x.map(inline).join(', ')}]`;
  return `{${Object.entries(x).map(([k, v]) => `${/^\w+$/.test(k) ? k : `'${k}'`}:${inline(v)}`).join(', ')}}`;
}
function lines(x) {
  const out = [];
  const walk = (v, pad, key) => {
    const head = key ? `${pad}${key}: ` : pad;
    const one = inline(v);
    if (head.length + one.length <= 28 || v === null || typeof v !== 'object') { out.push(head + one); return; }
    if (Array.isArray(v)) { out.push(`${head}[`); v.forEach((e) => walk(e, pad + '  ')); out.push(`${pad}]`); return; }
    out.push(`${head}{`); Object.entries(v).forEach(([k, e]) => walk(e, pad + '  ', k)); out.push(`${pad}}`);
  };
  walk(x, '');
  return out;
}
const kindOf = (x) => {
  if (typeof x === 'string') return /^[a-z]+$/.test(x) ? 'keyword' : x === '*' ? 'star' : 'operator';
  if (x.param) return 'param';
  if ('#' in x) return 'sym';
  return ['val', 'ref', 'func', 'list', 'xpr'].find((k) => k in x);
};
function nodeRows(cxn) {
  const rows = [];
  const short = (x) => { const s = inline(x); return s.length > 26 ? `${s.slice(0, 25)}…` : s; };
  const add = (x, d) => {
    const k = kindOf(x);
    const pad = '· '.repeat(d);
    if (k === 'xpr') { rows.push({ node: `${pad}{xpr:[…]}`, kind: 'xpr' }); x.xpr.forEach((e) => add(e, d + 1)); return; }
    if (k === 'list') { rows.push({ node: `${pad}{list:[…]}`, kind: 'list' }); x.list.forEach((e) => add(e, d + 1)); return; }
    if (k === 'func') { rows.push({ node: `${pad}{func:'${x.func}'}`, kind: 'func' }); (Array.isArray(x.args) ? x.args : Object.values(x.args)).forEach((e) => add(e, d + 1)); return; }
    rows.push({ node: pad + short(x), kind: k === 'val' && x.literal ? `val, ${x.literal}` : k });
  };
  add(cxn, 0);
  return rows.map((r, i) => ({ n: String(i + 1), ...r }));
}
function partsOf(src) {
  // the pieces as the reader sees them, for the "read" card
  return String(src).match(/'(?:[^']|'')*'|(?:date|time|timestamp)'[^']*'|![^\]]+\]|[$A-Za-z_][\w$.]*\s*\(|[$A-Za-z_#][\w$.]*|:\w+|\d*\.?\d+|<=|>=|!=|<>|==|\|\||=>|[-+*/=<>(),?:]/g) || [];
}

function simulate(src) {
  const text = String(src).trim();
  if (!text) throw new LabError('Type an expression, like stock > 100.');
  if (text.length > 120) throw new LabError('Keep it under 120 characters here.');
  const cxn = parseExpr(text, LabError);
  const rows = nodeRows(cxn);
  const top = kindOf(cxn);
  const isCase = top === 'xpr' && cxn.xpr[0] === 'case';
  const outcome = top === 'xpr' ? `xpr with ${cxn.xpr.length} items` : top === 'val' && cxn.literal ? `val, ${cxn.literal} literal` : top;
  const tok = { title: 'cds.parse.expr', meta: 'CXL', pill: 'CXL', lines: [`\`${text}\``] };
  const g = { app: { ...tok, title: 'Sent' } };
  const cx = lines(cxn);
  const parts = partsOf(text).map((p) => p.replace(/\s+/g, ''));
  const steps = [
    { at: 'app', token: tok, tables: { db: { rows: [], empty: 'Nothing yet' } }, cap: `Your code parses <code>${text.replace(/</g, '&lt;')}</code> with <code>cds.parse.expr</code>.`, simple: 'Your code hands CAP an expression written as text.' },
    { at: 'read', token: { title: 'parts', meta: `${parts.length} found`, pill: 'parts', lines: [parts.join('  ')] }, ghosts: g, notes: { read: `${parts.length} parts` }, tables: { db: { rows: [], empty: 'Nothing yet' } },
      cap: top === 'xpr' ? `The text has operators or keywords, so the result will be an operator expression. They are captured in the same lexical structure and order they're written in the source.` : `A single ${top === 'val' ? 'literal value' : top === 'ref' ? 'reference' : top === 'func' ? 'function call' : top === 'list' ? 'list' : top === 'param' ? 'binding parameter' : 'symbol'}, with no operator around it.`,
      simple: 'CAP reads the text and finds each piece: names, numbers, and operators.' },
    { at: 'nodes', token: { title: 'CXN', meta: outcome, pill: top, lines: cx, tree: true }, ghosts: g, notes: { nodes: isCase ? 'Ternary becomes CASE' : `Top node: ${top}` }, tables: { db: { rows: [], empty: 'Nothing yet' } },
      cap: isCase ? 'The ternary conditional operator is supported on source level, but immediately converted to the corresponding <code>CASE</code> expression in CXN.'
        : { val: `Literal values are represented as <code>{val:...}</code>${cxn.literal ? `, typed ones with <code>literal:'${cxn.literal}'</code>` : ''}.`, ref: 'A reference is represented as <code>{ ref: … }</code>, an array of reference segments as plain identifier strings.', func: 'Function calls are represented as <code>{ func, args }</code>; named arguments become an object.', list: 'Lists or tupels are represented as <code>{list:...}</code>, with property <code>list</code> holding an array of the list entries.', param: 'Binding parameters are represented as <code>{ref:..., param:true}</code>.', sym: 'An enum symbol.', xpr: 'Operators join expressions into complex ones, represented as <code>{xpr:...}</code>: operands are expressions, operators are plain strings, and parentheses become nested <code>xpr</code>.' }[top],
      simple: isCase ? 'The a ? b : c form is rewritten as a case, when, then, else, end sequence.' : 'Each piece becomes a small labelled object. Operators stay plain text.' },
    { at: 'db', token: { title: 'CXN', meta: `${rows.length} nodes`, pill: top, lines: cx, tree: true }, ghosts: g, active: ['nodes'], tables: { db: { rows, fresh: rows.map((r) => r.n) } }, cap: `The result has ${rows.length} node${rows.length === 1 ? '' : 's'}. Operators and keywords are plain strings inside the <code>xpr</code> array.`, simple: 'Here are all the pieces, laid out in order.' },
    { at: 'app:back', route: 'direct', token: { title: 'cxn', meta: outcome, pill: top, lines: cx, tree: true }, ghosts: g, tables: { db: { rows } }, cap: `Your code gets the CXN: ${outcome}.`, simple: 'Your code gets the expression back as plain objects.' },
  ];
  return { steps, outcome, cxn, code: `cds.parse.expr (\`${text}\`)\n//> ${inline(cxn)}` };
}

const SC = {
  literal: "date'2023-04-15'",
  ref: 'foo.bar',
  func: 'sum(x)',
  list: '(1, 2, 3)',
  xpr: 'x<9 and (y=1 or z=2)',
  ternary: 'x<10 ? y : z',
  param: 'x=:y',
};

const IMPL = `let cqn4 = cds.parse.expr
cqn4(\`date'2023-04-15'\`)  == {val: '2023-04-15', literal: 'date'}
cqn4(\`foo.bar\`) == {ref:['foo','bar']}
cqn4(\`sum(x)\`)   == {func:'sum', args:[{ref:['x']}]}
cqn4(\`(1, 2, 3)\`) == {list: [{val: 1}, {val: 2}, {val: 3}]}
cqn4(\`x<9 and (y=1 or z=2)\`)  ==
{xpr:[
  {ref:['x']}, '<', {val:9}, 'and', {xpr:[
    {ref:['y']}, '=', {val:1}, 'or', {ref:['z']}, '=', {val:2}
  ]}
]}
cqn4(\`x<10 ? y : z\`)  ==
{xpr:['case', 'when', {ref:['x']}, '<', {val:10},
      'then', {ref:['y']}, 'else', {ref:['z']}, 'end']}
cqn4(\`x=:y\`) //> [{ref:['x']}, '=', {ref:['y'], param:true}]`;
const LINE = { literal: "cqn4(`date'", ref: 'cqn4(`foo.bar`)', func: 'cqn4(`sum(x)`)', list: 'cqn4(`(1, 2, 3)`)', xpr: 'cqn4(`x<9 and', ternary: 'cqn4(`x<10 ?', param: 'cqn4(`x=:y`)' };

export function mountCxn(stage) {
  const choices = stage.querySelector('#cx-choices');
  const flow = new Flow(stage.querySelector('#cx-flow'), { actors: ACTORS, label: 'An expression parsed into CXN' });
  const code = codePanel(stage.querySelector('#cx-code'), [{ id: 'impl', label: 'cds repl', lang: 'js', code: IMPL }], { label: 'capire\'s examples' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps.map((s) => ({ ...s, code: [LINE[k]] }))]));
  let steps = S.xpr;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show('impl', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Parse flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    code.setCode('impl', IMPL);
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Type any expression, see its CXN',
    intro: 'Type an expression in CXL. The lab parses it as <code>cds.parse.expr</code> does: literals, references, function calls, lists, operators, parentheses, the ternary operator and binding parameters.',
    fields: [{ id: 'expr', label: 'CXL expression', type: 'text', wide: true, hint: "For example stock > 100 and title like '%Raven%'" }],
    defaults: { expr: 'stock > 100 and price < 20' },
    presets: [
      { label: 'Two conditions', values: {}, expect: 'xpr with 7 items', note: 'A flat sequence: operands and operator strings.' },
      { label: 'Parentheses', values: { expr: 'x<9 and (y=1 or z=2)' }, expect: 'xpr with 5 items', note: 'The parentheses become one nested <code>xpr</code>.' },
      { label: 'Ternary', values: { expr: 'x<10 ? y : z' }, expect: 'xpr with 10 items', note: 'Converted to <code>case when … then … else … end</code>.' },
      { label: 'A list', values: { expr: '(foo, bar)' }, expect: 'list' },
      { label: 'count(*)', values: { expr: 'count(*)' }, expect: 'func', note: '<code>args:[\'*\']</code>.' },
      { label: 'Named argument', values: { expr: 'foo(p=>x)' }, expect: 'func', note: '<code>args:{p:{ref:[\'x\']}}</code>.' },
      { label: 'A string literal', values: { expr: "'a string'" }, expect: 'val' },
      { label: 'A date literal', values: { expr: "date'2023-04-15'" }, expect: 'val, date literal' },
      { label: 'Parameter ?', values: { expr: 'x=?' }, expect: 'xpr with 3 items', note: '<code>{ref:[\'?\'], param:true}</code>.' },
    ],
    challenges: [
      { id: 'cx-list', title: 'A list of three',
        task: 'Write an expression whose CXN is a <code>list</code> with three entries.', start: { expr: '1' },
        check: (v, r) => (r.cxn.list?.length === 3 ? true : 'The result isn\'t a list of three yet.'),
        hint: 'Lists are written in parentheses, separated by commas.', solution: { expr: '(1, 2, 3)' },
        done: 'Lists or tupels are represented as <code>{list:...}</code>.' },
      { id: 'cx-case', title: 'Make a CASE without writing case',
        task: 'Get a CXN that starts with <code>\'case\'</code>, without typing the word case.', start: { expr: 'x < 10' },
        check: (v, r) => (r.cxn.xpr?.[0] === 'case' && !/\bcase\b/i.test(v.expr) ? true : 'The CXN doesn\'t start with case yet.'),
        hint: 'One operator is converted to a CASE expression.', solution: { expr: 'x<10 ? y : z' },
        done: 'The ternary conditional operator is immediately converted to the corresponding CASE expression in CXN.' },
      { id: 'cx-nested', title: 'Nest an xpr',
        task: 'Write an expression whose CXN has an <code>xpr</code> inside an <code>xpr</code>.', start: { expr: 'a = 1 or b = 2' },
        check: (v, r) => (r.cxn.xpr?.some((e) => e && e.xpr) ? true : 'No nested xpr yet.'),
        hint: 'What do parentheses around a sub-expression become?', solution: { expr: 'c = 3 and (a = 1 or b = 2)' },
        done: 'Parentheses around sub-expressions are represented as nested <code>xpr</code>.' },
    ],
    run: (v) => simulate(v.expr),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('impl', r.code);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="xpr"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'How is the literal <code>11</code> represented?', options: ['11', '{val:11}', "{ref:['11']}"], answer: 1,
      why: 'Literal values are represented as <code>{val:...}</code> with property <code>val</code> holding the actual literal value.' },
    { q: 'What does <code>cds.parse.expr(`x&lt;10 ? y : z`)</code> return?', options: ["An xpr with '?' and ':'", 'An xpr with case, when, then, else, end'], answer: 1,
      why: 'CDS supports the ternary conditional operator on source level, but immediately converts it to the corresponding CASE expression in CXN.' },
    { q: 'How are parentheses around a sub-expression represented?', options: ["As '(' and ')' strings", 'As a nested xpr'], answer: 1,
      why: 'Parentheses <code>( ... )</code> around sub-expressions are represented as nested <code>xpr</code>.' },
    { q: 'Why are operators plain strings in CXN?', options: ['To stay open to any kind of operators and keywords', 'Because CAP evaluates them later'], answer: 0,
      why: 'This \'ignorance\' allows us to stay open to any kind of operators and keywords. For example, we can easily express native extensions of underlying database dialects.' },
    { q: 'How does <code>cds.parse.expr</code> represent the method style call <code>shape.ST_Area()</code>?', options: ["As {ref:['shape','ST_Area']}", "As an xpr with '.' as operator"], answer: 1,
      why: 'Method style function calls and instantiation syntax for spatial functions are represented as <code>{xpr:...}</code> with <code>.</code> and <code>new</code> as operators.' },
  ], { href: CAP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cx-flow'));
  }
  return { flow, player };
}
