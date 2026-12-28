import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Shared wiring for this page: scenario buttons, the flow, the code panel, the player, the lab and the quiz.
function runStage(stage, { ns, actors, label, files, S, first, name, lab, quiz, quizHref, decorate, scFiles = {} }) {
  const choices = stage.querySelector(`#${ns}-choices`);
  const flow = new Flow(stage.querySelector(`#${ns}-flow`), { actors, label });
  if (decorate) decorate(flow, stage);
  const code = codePanel(stage.querySelector(`#${ns}-code`), files, { label: 'Code' });
  const original = Object.fromEntries(files.map((f) => [f.id, f.code]));
  Object.entries(scFiles[first] || {}).forEach(([id, c]) => code.setCode(id, c));
  let steps = S[first];
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    Object.entries(original).forEach(([id, c]) => code.setCode(id, scFiles[b.dataset.sc]?.[id] ?? c));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  if (lab) {
    mountLab(stage, {
      ...lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        Object.entries(original).forEach(([id, c]) => code.setCode(id, (r.files && r.files[id]) ?? c));
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { Object.entries(original).forEach(([id, c]) => code.setCode(id, c)); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (quiz) mountQuiz(document.querySelector('article.doc'), quiz, { href: quizHref });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${ns}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}

// A second table in the database card, drawn with the flow's own table look.
// States carry its rows in tables.extra: { rows, hi, fresh, struck }.
function addExtraTable(host, flow, spec) {
  const db = host.querySelector('.fl-db');
  const el = document.createElement('div');
  el.className = 'fl-table as-extra';
  const key = `db:${spec.name}:table`;
  const name = spec.info
    ? `<button type="button" class="fl-tap fl-table-btn" data-info="${key}" aria-haspopup="dialog" aria-label="Table ${esc(spec.name)}: what it holds"><code>${esc(spec.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>`
    : `<code>${esc(spec.name)}</code>`;
  if (spec.info) flow.info[key] = { title: spec.name, sub: 'table', ...spec.info };
  el.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
    <div class="fl-scroll" tabindex="0" role="region" aria-label="Table ${esc(spec.name)}, scrolls sideways"><table><thead><tr>${spec.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  db.appendChild(el);
  const render = (ts = {}) => {
    const rows = ts.rows ?? spec.rows;
    const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
    el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
      const k = String(spec.keyOf ? spec.keyOf(r) : r[spec.key]);
      const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
      return `<tr${cls ? ` class="${cls}"` : ''}>${spec.columns.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`;
    }).join('') : `<tr class="fl-empty"><td colspan="${spec.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
    const n = rows.filter((r) => !struck.includes(String(spec.keyOf ? spec.keyOf(r) : r[spec.key]))).length;
    el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
  };
  const set = flow.set.bind(flow);
  flow.set = (st) => { set(st); render(st.tables?.extra); };
  render();
}

// Let a table scroll sideways inside its card, while the table name stays put.
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

// Scene: CAP-Level Database Support. A CQL query with a portable operator or function is compiled
// to the target database's SQL, and returns the same rows everywhere. Only the translations capire
// states are shown (!= and ?:); other functions show the portable call, translated by CAP.
// Source: capire guides/databases/cap-level-dbs.

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/databases/cap-level-dbs`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', genre: 'Drama', price: 11.11 },
  { ID: 207, title: 'Jane Eyre', genre: 'Drama', price: 12.34 },
  { ID: 251, title: 'The Raven', genre: 'Mystery', price: 13.13 },
  { ID: 252, title: 'Eleonora', genre: 'Romance', price: 14 },
  { ID: 271, title: 'Catweazle', genre: null, price: 150 },
];
const COLS = ['ID', 'title', 'genre', 'price'];
const DB = { sqlite: 'SQLite', postgres: 'PostgreSQL', hana: 'SAP HANA' };
const STRF = ['concat', 'length', 'trim', 'tolower', 'toupper', 'contains', 'startswith', 'endswith', 'indexof', 'substring', 'matchespattern'];
const NUMF = ['ceil', 'ceiling', 'floor', 'round'];
const DATEF = ['date', 'time', 'year', 'month', 'day', 'hour', 'minute', 'second', 'years_between', 'months_between', 'days_between', 'seconds_between'];
const AGGF = ['avg', 'average', 'min', 'max', 'sum', 'count'];
const ALL = [...STRF, ...NUMF, ...DATEF, ...AGGF];

const ACTORS = [
  { id: 'user', kind: 'app', title: 'Your code', sub: 'srv/cat-service.js', outCaption: 'Runs a query', inCaption: 'Gets rows', grow: 1.15, min: 210,
    info: { what: 'Your service code, running a CQL query with <code>cds.ql</code>. The same query could sit in a CDS view definition.', like: 'Writing one shopping list that every shop understands.',
      capire: 'You can safely use these in CDS view definitions and runtime queries expressed in CQL.', href: G } },
  { id: 'srv', kind: 'service', title: 'CAP database layer', sub: 'compiler and runtime', grow: 2.2,
    info: { what: 'CAP\'s compiler and database services. They translate portable CQL functions and operators to the best-possible native SQL of the target database.', like: 'A translator who knows each shop\'s dialect.',
      capire: 'CAP supports a number of portable functions and operators in CQL. The compiler automatically translates these to the best-possible database-specific native SQL equivalents.', href: G },
    stations: [
      { id: 'cql', title: 'CQL', code: 'portable', does: 'Checks the function or operator',
        info: { what: 'The query as you wrote it. Standard functions must be written exactly as capire lists them: <code>toupper</code> is valid, <code>toUpper</code> isn\'t guaranteed to be portable.',
          like: 'Checking the list uses words every shop knows.',
          capire: 'The names for standardized functions must be written exactly as listed below.', href: `${G}#portable-functions` } },
      { id: 'sql', title: 'native SQL', code: 'per database', does: 'Translates it for the target database',
        info: { what: 'The translation for the target database. For <code>!=</code>, capire says it becomes <code>IS NOT</code> on SQLite, <code>IS DISTINCT FROM</code> in standard SQL and an equivalent polyfill on SAP HANA; the ternary <code>?:</code> becomes <code>CASE WHEN</code>, or <code>IF(...)</code> on SAP HANA.',
          like: 'The translator rewriting the list in the local dialect.',
          capire: 'It is implemented in database by, the translation of <code>!=</code> to <code>IS NOT</code> in SQLite, or to <code>IS DISTINCT FROM</code> in standard SQL, and to an equivalent polyfill in SAP HANA.', href: `${G}#bivalent--and--operators` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'any supported', grow: 1.9, min: 300, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'SQLite in development, SAP HANA or PostgreSQL in production. The portable functions are guaranteed to work across all of them with feature parity.', like: 'Different shops, same goods.',
      capire: 'This chapter lists standardized operators supported by CAP, and guaranteed to work across all supported databases with feature parity.', href: `${G}#standard-operators` },
    table: { name: 'Books', key: 'ID', columns: COLS, rows: BOOKS, info: { what: 'Five books. <code>Catweazle</code> has no genre: <code>null</code>, which is where <code>!=</code> and <code>&lt;&gt;</code> differ.', like: 'A shelf where one book has no genre label.' } } },
];

/* ----- evaluation, following capire's definitions ----- */
const fmt = (v) => (v === null ? 'null' : typeof v === 'string' ? `'${v}'` : String(v));
function arg(a, b) {
  a = a.trim();
  if (/^'.*'$/.test(a)) return a.slice(1, -1);
  if (/^-?\d+(\.\d+)?$/.test(a)) return Number(a);
  if (a === 'null') return null;
  if (COLS.includes(a)) return b[a];
  throw new LabError(`"${a}" isn't a column (${COLS.join(', ')}), a number or a 'quoted string'.`);
}
function splitArgs(s) { const out = []; let d = 0, q = false, cur = ''; for (const c of s) { if (c === "'") q = !q; if (!q && c === '(') d++; if (!q && c === ')') d--; if (!q && !d && c === ',') { out.push(cur); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur); return out; }
function callFn(name, args, b) {
  const v = args.map((x) => arg(x, b));
  if (v.some((x) => x === null)) throw new LabError(`${name}() meets a null value here (${b.title} has no genre). capire doesn't say what the standard functions return for null, so the picture doesn't guess: use title or price.`);
  const s = (x) => (x === null ? null : String(x));
  switch (name) {
    case 'toupper': return v[0] === null ? null : s(v[0]).toUpperCase();
    case 'tolower': return v[0] === null ? null : s(v[0]).toLowerCase();
    case 'length': return v[0] === null ? null : s(v[0]).length;
    case 'trim': return v[0] === null ? null : s(v[0]).trim();
    case 'concat': return v.some((x) => x === null) ? null : v.map(s).join('');
    case 'contains': return v[0] === null ? null : s(v[0]).includes(s(v[1]));
    case 'startswith': return v[0] === null ? null : s(v[0]).startsWith(s(v[1]));
    case 'endswith': return v[0] === null ? null : s(v[0]).endsWith(s(v[1]));
    case 'indexof': return v[0] === null ? null : s(v[0]).indexOf(s(v[1]));
    case 'substring': { if (v[0] === null) return null; const str = s(v[0]); let st = v[1]; if (st < 0) st = str.length + st; return v[2] === undefined ? str.slice(st) : str.substr(st, v[2]); }
    case 'ceil': case 'ceiling': return Math.ceil(v[0]);
    case 'floor': return Math.floor(v[0]);
    case 'round': if (v.length > 1) throw new LabError('round() with more than one argument isn\'t portable: it may behave differently depending on the database.'); return Math.round(v[0]);
    default: throw new LabError(`${name}() is a portable function, but this example has no dates and computes only string and numeric functions in rows.`);
  }
}

function parseWhere(w) {
  w = w.trim();
  let m = w.match(/^(\w+)\s+is\s+(not\s+)?null$/i);
  if (m) return { kind: 'isnull', col: m[1], not: !!m[2], test: (b) => (m[2] ? b[m[1]] !== null : b[m[1]] === null) };
  m = w.match(/^(\w+)\((.*)\)$/);
  if (m) { const name = m[1]; return { kind: 'fn', name, args: splitArgs(m[2]), test: (b) => callFn(name, splitArgs(m[2]), b) === true }; }
  m = w.match(/^(\w+)\s*(==|!=|<>|<=|>=|=|<|>)\s*(.+)$/);
  if (!m) throw new LabError('Write a condition like genre != \'Drama\', price > 100, contains(title,\'ea\') or genre is null.');
  const [, col, op, rhs] = m;
  if (!COLS.includes(col)) throw new LabError(`Books has ${COLS.join(', ')}, not ${col}.`);
  const tv = (b) => { const x = b[col], y = arg(rhs, b);
    if (op === '==') return x === y; if (op === '!=') return x !== y;
    if (x === null || y === null) return null; // SQL three-valued logic
    return { '=': x === y, '<>': x !== y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[op]; };
  return { kind: 'op', col, op, rhs: rhs.trim(), test: (b) => tv(b) === true, tv };
}

function nativeWhere(p, d) {
  if (p.kind === 'op' && p.op === '!=') return d === 'sqlite' ? [`WHERE ${p.col} IS NOT ${p.rhs}`] : d === 'postgres' ? [`WHERE ${p.col} IS DISTINCT FROM ${p.rhs}`] : ['WHERE …an equivalent polyfill', `   for ${p.col} != ${p.rhs}`];
  if (p.kind === 'op' && p.op === '==') return [`WHERE ${p.col} == ${p.rhs}`, '-- translated by CAP for', `-- ${DB[d]}, not shown on capire`];
  if (p.kind === 'fn') return [`WHERE ${p.name}(${p.args.join(',')})`, `-- native equivalent for ${DB[d]},`, '-- chosen by the compiler'];
  if (p.kind === 'isnull') return [`WHERE ${p.col} IS ${p.not ? 'NOT ' : ''}NULL`];
  return [`WHERE ${p.col} ${p.op} ${p.rhs}`];
}

function simulate(o) {
  const d = o.db, mode = o.mode, expr = String(o.expr).trim();
  if (!expr) throw new LabError('Type a condition or a column expression.');
  if (/\bover\s*\(/i.test(expr)) throw new LabError('Window functions with OVER clauses are supported, but this example doesn\'t compute them.');
  const fnName = (expr.match(/^(\w+)\s*\(/) || [])[1];
  let portable = true, native = false, wrongCase = null;
  if (fnName && !ALL.includes(fnName)) {
    const lc = fnName.toLowerCase();
    if (ALL.includes(lc)) { wrongCase = lc; portable = false; } else { native = true; portable = false; }
  }
  const q = mode === 'where' ? `SELECT from Books where ${expr}` : `SELECT from Books { ID, ${expr} as x }`;
  const tok = { title: 'cds.ql', meta: 'CQL', pill: 'SELECT', lines: [`await cds.run \``, `  ${q}\``] };
  const g = { user: { ...tok, title: 'Ran' } };
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const files = { js: `const { Books } = cds.entities\nawait cds.run \`${q}\`` };
  const S = [{ at: 'user', token: tok, tables: T(), code: ['await cds.run'], file: 'js', cap: `Your code runs <code>${esc(q)}</code> on ${DB[d]}.`, simple: 'Your code asks the database a question, in CAP\'s portable query language.' }];
  if (wrongCase || native) {
    const name = wrongCase ? fnName : fnName;
    S.push({ at: 'cql', token: { title: 'function', meta: wrongCase ? 'wrong case' : 'native', pill: `${name}()`, lines: wrongCase ? [`${name} isn't listed`, `the portable name is ${wrongCase}`] : [`${name} isn't a standard function`, 'passed to SQL generically'] }, ghosts: g, notes: { cql: wrongCase ? 'Not guaranteed portable' : 'Native, less portable' }, tables: T(), code: ['await cds.run'],
      cap: wrongCase ? `Function names are case-sensitive: <code>${esc(wrongCase)}</code> is valid, <code>${esc(name)}</code> is not. Differently cased names might work if they match native functions of a database, but they are not guaranteed to be portable.` : `The compiler doesn't "understand" <code>${esc(name)}</code>, but translates it to SQL generically, since it follows the call syntax <code>fn(x,y,...)</code>. Native functions make your models database-specific.`,
      simple: wrongCase ? 'The function name has the wrong capital letters, so it may not work everywhere.' : 'This is a function of one particular database, so it may not work on the others.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'result', meta: 'depends on the database', pill: 'not portable', lines: [wrongCase ? `use ${wrongCase}(…) instead` : 'prefer a portable function'] }, ghosts: g, dim: ['sql'], notes: { cql: wrongCase ? 'Not guaranteed portable' : 'Native, less portable', sql: 'Not shown' }, tables: T(), code: [],
      cap: 'Whether it runs depends on the database, so the picture stops: capire doesn\'t say what each database returns.', simple: 'It might work on one database and fail on another.' });
    return { steps: S, outcome: wrongCase ? 'Not portable: names are case-sensitive' : 'Native function: less portable', tone: 'fail', files };
  }
  let sql, out, hi, cap2, simple2, outcome, rows;
  if (mode === 'where') {
    const p = parseWhere(expr);
    if (p.kind === 'fn' && !['contains', 'startswith', 'endswith'].includes(p.name)) throw new LabError(`In a where clause, use a function that returns true or false, like contains, startswith or endswith. ${p.name}() fits a column better.`);
    rows = BOOKS.filter(p.test);
    hi = rows.map((b) => b.ID);
    sql = ['SELECT * FROM Books', ...nativeWhere(p, d)];
    out = rows.map((b) => `${b.ID}  ${b.title}  ${fmt(b.genre)}`);
    const nullRow = BOOKS.find((b) => b.genre === null);
    if (p.kind === 'op' && (p.op === '!=' || p.op === '==')) cap2 = `<code>${p.op}</code> is bivalent: <code>${esc(p.col)} ${p.op} ${esc(p.rhs)}</code> is plain true or false, also for <code>null</code>.${p.col === 'genre' ? ` Catweazle, with no genre, ${p.test(nullRow) ? 'is included' : 'is not included'}.` : ''}`;
    else if (p.kind === 'op' && (p.op === '=' || p.op === '<>' ) && p.col === 'genre') cap2 = `<code>${p.op}</code> follows SQL's three-valued logic: for Catweazle, <code>null ${p.op} ${esc(p.rhs)}</code> is <code>null</code>, not true, so it is excluded.`;
    else cap2 = `${rows.length} of 5 books match.`;
    simple2 = `The database finds ${rows.length} book${rows.length === 1 ? '' : 's'}.`;
    outcome = `${rows.length} row${rows.length === 1 ? '' : 's'}`;
    S.push({ at: 'cql', token: { title: 'condition', meta: p.kind === 'op' ? p.op : p.kind, pill: p.kind === 'fn' ? `${p.name}()` : p.kind === 'op' ? p.op : 'is null', lines: [expr] }, ghosts: g, notes: { cql: 'Portable' }, tables: T(), code: ['await cds.run'],
      cap: p.kind === 'op' && p.op === '!=' ? 'CQL\'s <code>!=</code> is the bivalent variant of SQL\'s <code>&lt;&gt;</code>: <code>x != null</code> is false if <code>x</code> is <code>null</code>, otherwise true.' : p.kind === 'op' && p.op === '<>' ? 'SQL\'s <code>&lt;&gt;</code> uses three-valued logic: <code>x &lt;&gt; null</code> is <code>null</code> for all <code>x</code>.' : p.kind === 'fn' ? `<code>${esc(p.name)}</code> is one of the standard string functions.` : 'A standard SQL operator, supported in CQL as-is.',
      simple: p.kind === 'op' && p.op === '!=' ? '"Not equal" in CAP treats a missing value like any other value.' : 'The condition uses words every database understands.' });
  } else {
    const t = expr.match(/^(\w+)\s*(>|<|>=|<=|==|!=)\s*([\d.]+)\s*\?\s*('[^']*')\s*:\s*('[^']*')$/);
    let calc;
    if (t) {
      const [, col, op, n, a, b2] = t;
      if (!COLS.includes(col)) throw new LabError(`Books has ${COLS.join(', ')}, not ${col}.`);
      calc = (b) => ({ '>': b[col] > +n, '<': b[col] < +n, '>=': b[col] >= +n, '<=': b[col] <= +n, '==': b[col] === +n, '!=': b[col] !== +n }[op] ? a.slice(1, -1) : b2.slice(1, -1));
      sql = d === 'hana' ? [`SELECT ID, IF(${col} ${op} ${n}, ${a}, ${b2})`, '  as x FROM Books'] : ['SELECT ID, CASE', `  WHEN ${col} ${op} ${n} THEN ${a}`, `  ELSE ${b2}`, 'END as x FROM Books'];
      cap2 = d === 'hana' ? 'On SAP HANA, the ternary operator becomes <code>IF(..., ..., ...)</code>.' : `In standard SQL, as on ${DB[d]}, the ternary operator becomes <code>CASE WHEN ... THEN ... ELSE ... END</code>.`;
    } else if (/\|\|/.test(expr)) {
      const parts = expr.split('||').map((x) => x.trim());
      calc = (b) => { const v = parts.map((x) => arg(x, b)); if (v.some((x) => x === null)) throw new LabError(`|| meets a null value here (${b.title} has no genre). capire doesn't say what concatenation returns for null, so the picture doesn't guess: use title or price.`); return v.join(''); };
      sql = [`SELECT ID, ${expr} as x`, 'FROM Books'];
      cap2 = 'CAP also supports the common <code>||</code> operator for string concatenation, same as in SQL.';
    } else {
      const m = expr.match(/^(\w+)\((.*)\)$/);
      if (!m) throw new LabError('Write a function call like toupper(title), a ternary like price > 100 ? \'expensive\' : \'affordable\', or title || \' \' || genre.');
      if (AGGF.includes(m[1])) throw new LabError(`${m[1]}() is a portable aggregate function. This example computes one value per row, so it isn't simulated here.`);
      const a = splitArgs(m[2]);
      calc = (b) => callFn(m[1], a, b);
      sql = [`SELECT ID, ${m[1]}(${a.join(',')}) as x`, 'FROM Books', `-- ${m[1]}: native equivalent for`, `-- ${DB[d]}, chosen by the compiler`];
      cap2 = `The compiler translates <code>${esc(m[1])}()</code> to the best-possible native equivalent for ${DB[d]}; capire doesn't list the native SQL, but the result is the same on every supported database.${m[1] === 'indexof' || m[1] === 'substring' ? ' Indexes are zero-based.' : ''}`;
    }
    rows = BOOKS.map((b) => ({ ID: b.ID, x: calc(b) }));
    hi = BOOKS.map((b) => b.ID);
    out = rows.map((r) => `${r.ID}  ${fmt(r.x)}`);
    simple2 = 'The database works the value out for every book.';
    outcome = `${expr.split('(')[0].split(' ')[0]} → ${fmt(rows[0].x)} for 201`;
    S.push({ at: 'cql', token: { title: 'expression', meta: t ? 'ternary' : 'function', pill: t ? '?:' : (expr.match(/^(\w+)/) || [])[1], lines: [expr] }, ghosts: g, notes: { cql: 'Portable' }, tables: T(), code: ['await cds.run'],
      cap: t ? 'CQL supports the ternary conditional operator <code>condition ? expr1 : expr2</code>, like JavaScript and Java.' : 'A standard function, guaranteed to work across all supported databases with feature parity.', simple: 'The expression uses words every database understands.' });
  }
  S.push({ at: 'sql', token: { title: 'native SQL', meta: DB[d], pill: DB[d], lines: sql, em: [sql.length > 1 ? 1 : 0] }, ghosts: g, notes: { cql: 'Portable', sql: `For ${DB[d]}` }, tables: T(), code: ['await cds.run'], cap: cap2.split('.')[0].includes('bivalent') ? `${cap2}` : cap2, simple: `The query is rewritten for ${DB[d]}.` });
  S.push({ at: 'db', token: { title: 'SQL', meta: DB[d], pill: 'SELECT', lines: sql.filter((l) => !l.startsWith('--')) }, ghosts: g, active: ['sql'], tables: T({ hi }), code: [], cap: mode === 'where' ? `${rows.length} of 5 rows match on ${DB[d]}.` : `The value is computed for each of the 5 rows.`, simple: simple2 });
  S.push({ at: 'db:back', token: { title: 'rows', meta: `${rows.length} rows`, pill: `${rows.length} rows`, lines: out.length ? out : ['(no rows)'] }, ghosts: g, active: ['sql'], tables: T(), code: [], cap: 'The rows come back.', simple: 'The answer comes back.' });
  S.push({ at: 'user:back', token: { title: 'result', meta: 'same on every database', pill: outcome.split(' ')[0], lines: out.length ? out : ['[]'] }, ghosts: g, tables: T(), code: [],
    cap: `The same rows come back on ${Object.values(DB).join(', ')}.`, simple: 'Whatever the database, your code gets the same answer.' });
  return { steps: S, outcome, tone: 'ok', files };
}

const DEF = { mode: 'where', expr: "genre != 'Drama'", db: 'sqlite' };
const SC = {
  neq: {}, sqlneq: { expr: "genre <> 'Drama'" },
  ternary: { mode: 'column', expr: "price > 100 ? 'expensive' : 'affordable'", db: 'hana' },
  fn: { mode: 'where', expr: "contains(title,'ea')", db: 'postgres' },
};
const RES = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate({ ...DEF, ...v })]));
const S = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.steps]));
const scFiles = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.files]));
const JS = `const { Books } = cds.entities
// a bivalent comparison, a ternary, a portable function
await cds.run \`SELECT from Books where genre != 'Drama'\`
await cds.run \`SELECT from Books {
  price > 100 ? 'expensive' : 'affordable' as priceCategory
}\`
await cds.run \`SELECT from Books where contains(title,'ea')\``;
const PRESETS = [
  { label: "genre != 'Drama'", values: {}, expect: '3 rows', note: 'Includes Catweazle, which has no genre.' },
  { label: "genre <> 'Drama'", values: SC.sqlneq, expect: '2 rows', note: 'SQL\'s three-valued logic excludes the null genre.' },
  { label: 'genre == null', values: { expr: 'genre == null' }, expect: '1 row' },
  { label: 'genre = null', values: { expr: 'genre = null' }, expect: '0 rows', note: 'SQL\'s <code>x = null</code> is <code>null</code> for all <code>x</code>, even if <code>x</code> is <code>null</code>.' },
  { label: 'Ternary on SAP HANA', values: SC.ternary, expect: "price → 'affordable' for 201" },
  { label: "indexof(title,'e')", values: { mode: 'column', expr: "indexof(title,'e')" }, expect: 'indexof → 4 for 201', note: 'Zero-based: the first e, in Wuthering, is at index 4.' },
  { label: "substring(title,-6)", values: { mode: 'column', expr: 'substring(title,-6)' }, expect: "substring → 'eights' for 201", note: 'A negative start counts from the end; without length, to the end of the string.' },
  { label: 'toUpper(title)', values: { mode: 'column', expr: 'toUpper(title)' }, expect: 'Not portable: names are case-sensitive' },
  { label: 'ifnull(genre, title)', values: { mode: 'column', expr: 'ifnull(genre, title)', db: 'hana' }, expect: 'Native function: less portable' },
];
const CHALLENGES = [
  { id: 'cl-null', title: 'Keep the book without a genre',
    task: 'This query drops Catweazle, which has no genre. Get every book that isn\'t Drama, Catweazle included, by changing only the operator.',
    start: SC.sqlneq, outcome: '3 rows', check: (v) => (/genre\s*\S+\s*'Drama'/.test(v.expr) && v.mode === 'where' ? true : "Keep comparing genre with 'Drama'."),
    hint: 'CQL has a two-valued variant of SQL\'s <code>&lt;&gt;</code>.', solution: { expr: "genre != 'Drama'" },
    done: 'capire: prefer <code>==</code> and <code>!=</code> in most cases to avoid unexpected <code>null</code> results.' },
  { id: 'cl-upper', title: 'Make it portable',
    task: '<code>toUpper(title)</code> isn\'t guaranteed to work everywhere. Fix it so it is portable and returns the upper-case titles.',
    start: { mode: 'column', expr: 'toUpper(title)' }, outcome: "toupper → 'WUTHERING HEIGHTS' for 201",
    hint: 'Function names are case-sensitive.', solution: { mode: 'column', expr: 'toupper(title)' },
    done: '<code>toupper</code> is the listed name; always use the exact casing.' },
  { id: 'cl-cheap', title: 'Label the prices',
    task: 'Add a column that says <code>\'cheap\'</code> for books under 13 and <code>\'pricey\'</code> otherwise, portable on every database.',
    start: { mode: 'column', expr: 'price' }, outcome: "price → 'cheap' for 201",
    check: (v) => (/\?/.test(v.expr) && /cheap/.test(v.expr) && /pricey/.test(v.expr) ? true : "Use the ternary operator with 'cheap' and 'pricey'."),
    hint: "Use <code>condition ? 'a' : 'b'</code>.", solution: { mode: 'column', expr: "price < 13 ? 'cheap' : 'pricey'" },
    done: 'The compiler turns <code>?:</code> into <code>CASE WHEN</code>, or <code>IF(...)</code> on SAP HANA.' },
];

export function mountCapLevelDbs(stage) {
  return runStage(stage, {
    ns: 'cl', actors: ACTORS, label: 'A portable CQL query on any database', name: 'Portable query flow', first: 'neq', S, scFiles,
    files: [{ id: 'js', label: 'srv/cat-service.js', lang: 'js', code: RES.neq.files.js }],
    lab: {
      summary: 'Write a condition or a column, pick a database',
      intro: 'Type a <code>where</code> condition or a column expression, pick the database, and run it. The flow shows the translation where capire states it, and the rows.',
      fields: [
        { id: 'mode', label: 'Where it goes', type: 'select', options: [['where', 'where … (a condition)'], ['column', '{ ID, … as x } (a column)']] },
        { id: 'expr', label: 'Expression', type: 'text', wide: true, hint: "genre != 'Drama', contains(title,'ea'), toupper(title), price > 100 ? 'a' : 'b'" },
        { id: 'db', label: 'Database', type: 'select', options: Object.entries(DB) },
      ],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'What is <code>null != null</code> in CQL?', options: ['true', 'false', 'null'], answer: 1, why: 'CQL\'s two-valued logic: <code>SELECT 1 == null, 1 != null, null == null, null != null</code> gives false, true, true, false.' },
      { q: 'What does the ternary operator become on SAP HANA?', options: ['CASE WHEN', 'IF(..., ..., ...)', 'DECODE'], answer: 1, why: 'The compiler translates it to <code>CASE WHEN ... THEN ... ELSE ... END</code> in standard SQL, or <code>IF(..., ..., ...)</code> in SAP HANA.' },
      { q: 'Is <code>toUpper(x)</code> a portable function?', options: ['Yes', 'No, the name is toupper'], answer: 1, why: 'Function names are case-sensitive: <code>toUpper</code> is invalid, while <code>toupper</code> is valid.' },
      { q: "What does <code>indexof('abc','x')</code> return?", options: ['0', '-1', 'null'], answer: 1, why: 'The return value of <code>indexof()</code> is zero-based; if the substring is not found, it returns <code>-1</code>.' },
      { q: 'What does the portable <code>date(x)</code> function return?', options: ['A yyyy-MM-dd string', 'A JavaScript Date object', 'An integer'], answer: 0, why: 'capire lists <code>date(x)</code> as returning <code>yyyy-MM-dd</code> strings and <code>time(x)</code> <code>HH:mm:ss</code> strings; <code>year(x)</code> and the others return integers.' },
    ],
    quizHref: G,
  });
}
