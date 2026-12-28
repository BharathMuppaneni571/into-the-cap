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

// Scene: Serving OData APIs. An OData URL with system query options is parsed by the OData
// adapter into a query, served by the generic handler, run on the database and returned as JSON.
// Source: capire guides/protocols/odata (feature overview, data aggregation, Node.js columns only).

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/protocols/odata`;

const CDS = `using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService {
  entity Books as projection on my.Books;
  entity Authors as projection on my.Authors;
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101, stock: 12, price: 11.11 },
  { ID: 207, title: 'Jane Eyre', author_ID: 107, stock: 11, price: 12.34 },
  { ID: 251, title: 'The Raven', author_ID: 150, stock: 333, price: 13.13 },
  { ID: 252, title: 'Eleonora', author_ID: 150, stock: 555, price: 14 },
  { ID: 271, title: 'Catweazle', author_ID: 170, stock: 22, price: 150 },
];
const AUTHORS = [
  { ID: 101, name: 'Emily Brontë' }, { ID: 107, name: 'Charlotte Brontë' },
  { ID: 150, name: 'Edgar Allan Poe' }, { ID: 170, name: 'Richard Carpenter' },
];
const COLS = ['ID', 'title', 'author_ID', 'stock', 'price'];
const NUM = ['ID', 'author_ID', 'stock', 'price'];
const BASE = '/odata/v4/catalog/Books';

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Client', sub: 'browser or Fiori app', outCaption: 'Sends a URL', inCaption: 'Gets JSON', grow: 1.15, min: 210,
    info: { what: 'An OData client. It shapes what it wants in the URL, with system query options like <code>$select</code>, <code>$filter</code> or <code>$expand</code>.', like: 'A customer filling in a standard order form instead of writing a letter.' } },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'served via OData V4', grow: 2.3,
    info: { what: 'Your service, served over OData V4, the default protocol. CAP covers the standard query options out of the box.',
      like: 'A shop that understands the standard order form.',
      capire: 'OData is an OASIS standard that enhances plain REST with standardized system query options like <code>$select</code>, <code>$expand</code>, <code>$filter</code>, and others.', href: `${G}#overview` },
    stations: [
      { id: 'adapter', title: 'OData adapter', code: 'URL → query', does: 'Parses the query options',
        info: { what: 'The protocol adapter reads the URL and its system query options and turns them into a query, which handlers see as <code>req.query</code>. The table in the docs below lists which options Node.js supports.',
          like: 'A clerk who reads the order form and types it into the shop system.',
          capire: '<code>$filter</code>: Like SQL where clause', href: `${G}#overview` } },
      { id: 'gen', title: 'on', code: 'generic READ', does: 'Runs the query on the database',
        info: { what: 'CAP\'s generic handler serves the read by running the query on the database.', like: 'The stockroom worker who fetches what the form asks for.', href: `${CAP}guides/services/served-ootb` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.9, min: 300, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database with the bookshop\'s <code>Books</code> and <code>Authors</code>.', like: 'The stockroom.' },
    table: { name: 'Books', key: 'ID', columns: COLS, rows: BOOKS, info: { what: 'Five books from the bookshop sample. <code>author_ID</code> is the foreign key of the <code>author</code> association.', like: 'Index cards, one per book.' } } },
];
const EXTRA = { name: 'Authors', key: 'ID', columns: ['ID', 'name'], rows: AUTHORS, info: { what: 'The authors. <code>$expand=author</code> and <code>author/name</code> reach them through the association.', like: 'A second box of cards, one per author.' } };

const NOT_NODE = {
  search: '<code>search</code> in <code>$apply</code>', compute: '<code>compute</code> in <code>$apply</code>', expand: '<code>expand</code> in <code>$apply</code>',
  topcount: '<code>topcount</code>', bottomcount: '<code>bottomcount</code>', toppercent: '<code>toppercent</code>', bottompercent: '<code>bottompercent</code>', topsum: '<code>topsum</code>', bottomsum: '<code>bottomsum</code>',
};
class NotNode extends Error {}

/* ----- a small OData URL reader for this example ----- */
function lit(v) {
  v = v.trim();
  if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v === 'null') return null;
  throw new LabError(`"${v}" isn't a literal this example reads: use a number or a 'quoted string'.`);
}
const authorOf = (b) => AUTHORS.find((a) => a.ID === b.author_ID);
function val(b, f) {
  if (f === 'author/name') return authorOf(b)?.name ?? null;
  if (!COLS.includes(f)) throw new LabError(`Books has ${COLS.join(', ')} here, and author/name through the association, not ${f}.`);
  return b[f];
}
function cond(str) {
  const s = str.trim();
  let m = s.match(/^(contains|startswith|endswith)\(\s*([\w/]+)\s*,\s*('(?:[^']|'')*')\s*\)$/);
  if (m) { const [, fn, f, v] = m; const x = lit(v); return { test: (b) => { const y = String(val(b, f) ?? ''); return fn === 'contains' ? y.includes(x) : fn === 'startswith' ? y.startsWith(x) : y.endsWith(x); }, cql: `${fn}(${f.replace('/', '.')}, '${x}')` }; }
  m = s.match(/^([\w/]+)\s+(eq|ne|gt|ge|lt|le)\s+(.+)$/);
  if (!m) throw new LabError(`Couldn't read "${s}". Use field op value (eq, ne, gt, ge, lt, le) or contains(field,'text'). Parentheses and other functions aren't modelled here.`);
  const [, f, op, v] = m; const x = lit(v);
  val(BOOKS[0], f);
  const OPS = { eq: (a, c) => a === c, ne: (a, c) => a !== c, gt: (a, c) => a > c, ge: (a, c) => a >= c, lt: (a, c) => a < c, le: (a, c) => a <= c };
  const SQL = { eq: '=', ne: '!=', gt: '>', ge: '>=', lt: '<', le: '<=' };
  return { test: (b) => OPS[op](val(b, f), x), cql: `${f.replace('/', '.')} ${SQL[op]} ${typeof x === 'string' ? `'${x}'` : x}` };
}
function filterExpr(str) {
  if (/\b(any|all)\(/.test(str)) throw new LabError('Lambda operators are supported by Node.js, but they aren\'t modelled in this example.');
  const ors = str.split(/\s+or\s+/);
  const parts = ors.map((o) => o.split(/\s+and\s+/).map(cond));
  return { test: (b) => parts.some((ands) => ands.every((c) => c.test(b))), cql: parts.map((a) => a.map((c) => c.cql).join(' and ')).join(' or ') };
}

function parseQuery(q) {
  const opts = {};
  String(q).replace(/^\?/, '').split('&').filter(Boolean).forEach((p) => {
    const i = p.indexOf('=');
    if (i < 0) throw new LabError(`"${p}" needs a value, like $top=2.`);
    const k = p.slice(0, i).trim(), v = decodeURIComponent(p.slice(i + 1));
    if (!k.startsWith('$')) throw new LabError(`"${k}" isn't a system query option. They start with $.`);
    opts[k] = v;
  });
  const known = ['$select', '$filter', '$orderby', '$top', '$skip', '$count', '$expand', '$apply', '$search', '$compute'];
  Object.keys(opts).forEach((k) => { if (!known.includes(k)) throw new LabError(`${k} isn't modelled here. Try ${known.slice(0, 8).join(', ')}.`); });
  if (opts.$compute !== undefined) throw new LabError('Node.js only supports a limited subset of $compute, and capire doesn\'t list it, so it isn\'t simulated.');
  if (opts.$search !== undefined) throw new LabError('$search searches the elements specified with @cds.search (see Served Out-of-the-Box). It isn\'t simulated here.');
  return opts;
}

function applyPipeline(str, rows) {
  const steps = str.split('/').reduce((acc, part) => {
    // re-join path segments like author/name inside parentheses
    if (acc.length && (acc[acc.length - 1].split('(').length > acc[acc.length - 1].split(')').length)) acc[acc.length - 1] += `/${part}`; else acc.push(part);
    return acc;
  }, []);
  let cur = rows.map((b) => ({ ...b })), shape = 'rows', out = null, cql = [];
  steps.forEach((t) => {
    const name = t.split('(')[0].trim();
    if (NOT_NODE[name]) throw new NotNode(name);
    if (name === 'concat') throw new LabError('concat is supported by Node.js but not simulated here.');
    if (name === 'filter') { const f = filterExpr(t.slice(7, -1)); cur = cur.filter(f.test); cql.push(`where ${f.cql}`); return; }
    if (name === 'orderby' || name === 'skip' || name === 'top') throw new LabError(`capire lists ${name} as a transformation in the table; it isn't simulated here.`);
    const agg = (spec, group) => spec.split(',').map((a) => {
      const m = a.trim().match(/^(\w+)\s+with\s+(min|max|sum|average|countdistinct)\s+as\s+(\w+)$/) || a.trim().match(/^(\$count)\s+as\s+(\w+)$/);
      if (!m) throw new LabError(`Couldn't read "${a.trim()}". Use stock with sum as total, or $count as n.`);
      if (m[1] === '$count') return { as: m[2], v: group.length, cql: `count(*) as ${m[2]}` };
      const [, f, meth, as] = m; if (!NUM.includes(f)) throw new LabError(`Aggregate a number: ${NUM.join(', ')}.`);
      const xs = group.map((b) => b[f]);
      const v = meth === 'sum' ? xs.reduce((x, y) => x + y, 0) : meth === 'min' ? Math.min(...xs) : meth === 'max' ? Math.max(...xs) : meth === 'average' ? xs.reduce((x, y) => x + y, 0) / xs.length : new Set(xs).size;
      return { as, v: Math.round(v * 100) / 100, cql: `${{ average: 'avg', countdistinct: 'count distinct' }[meth] ?? meth}(${f}) as ${as}` };
    });
    if (name === 'aggregate') { const a = agg(t.slice(10, -1), cur); out = [Object.fromEntries(a.map((x) => [x.as, x.v]))]; shape = 'agg'; cql.push(`columns ${a.map((x) => x.cql).join(', ')}`); return; }
    if (name === 'groupby') {
      const m = t.match(/^groupby\(\(([^)]*)\)(?:\s*,\s*aggregate\((.*)\))?\)$/);
      if (!m) throw new LabError('Write groupby((author/name),aggregate(stock with sum as total)).');
      const dims = m[1].split(',').map((d) => d.trim());
      dims.forEach((d) => val(BOOKS[0], d));
      const groups = new Map();
      cur.forEach((b) => { const k = dims.map((d) => val(b, d)).join('|'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); });
      out = [...groups.values()].map((g) => { const r = {}; dims.forEach((d) => { r[d] = val(g[0], d); }); if (m[2]) agg(m[2], g).forEach((x) => { r[x.as] = x.v; }); return r; });
      shape = 'agg'; cql.push(`groupBy ${dims.map((d) => d.replace('/', '.')).join(', ')}${m[2] ? `, ${agg(m[2], cur).map((x) => x.cql).join(', ')}` : ''}`); return;
    }
    throw new LabError(`"${name}" isn't a transformation this example reads. Try filter, groupby or aggregate.`);
  });
  return { rows: shape === 'agg' ? out : cur, shape, used: cur.map((b) => b.ID), cql };
}

function simulate(o) {
  let opts;
  try { opts = parseQuery(o.query); } catch (e) { throw e; }
  const url = `${BASE}${String(o.query).trim() ? `?${String(o.query).trim().replace(/^\?/, '')}` : ''}`;
  const reqTok = { title: 'HTTP request', meta: 'GET', pill: 'GET /Books', lines: ['GET …/catalog/Books', ...Object.entries(opts).map(([k, v], i) => `${i ? '&' : '?'}${k}=${v}`)] };
  const g = { user: { ...reqTok, title: 'Sent' } };
  const T = (db = {}, extra = {}) => ({ db: { rows: BOOKS, ...db }, extra: { rows: AUTHORS, ...extra } });
  const steps = [{ at: 'user', token: reqTok, tables: T(), code: ['entity Books'], cap: `The client sends <code>GET ${esc(url)}</code>.`, simple: 'The client asks for books, with some wishes written into the address.' }];
  // aggregation
  if (opts.$apply !== undefined) {
    let r;
    try { r = applyPipeline(opts.$apply, BOOKS); } catch (e) {
      if (!(e instanceof NotNode)) throw e;
      steps.push({ at: 'adapter', token: { title: '$apply', meta: 'not in Node.js', pill: e.message, lines: [['transformation', e.message], ['Node.js', 'not supported']], em: [1] }, ghosts: g, notes: { adapter: 'Not supported' }, tables: T(), code: [],
        cap: `capire's table of transformations marks ${NOT_NODE[e.message]} as not supported in Node.js.`, simple: 'The Node.js runtime doesn\'t offer this kind of calculation.' });
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'not supported', pill: 'error', lines: ['{ "error": { … } }'] }, ghosts: g, dim: ['gen'], notes: { adapter: 'Not supported', gen: 'Not reached' }, tables: T(), code: [],
        cap: 'The request never reaches the database. The exact error isn\'t shown here.', simple: 'The client gets an error back; the database is never asked.' });
      return { steps, outcome: 'Not supported in Node.js' };
    }
    if (Object.keys(opts).some((k) => !['$apply'].includes(k))) throw new LabError('This example simulates $apply alone. capire says the standard options apply to its result set, but that isn\'t modelled here.');
    const cqlTxt = [`SELECT.from(Books)`, ...r.cql.map((c) => `  .${c}`)];
    steps.push({ at: 'adapter', token: { title: 'req.query', meta: 'from $apply', pill: 'query', lines: cqlTxt }, ghosts: g, notes: { adapter: 'Reads $apply' }, tables: T(), code: [],
      cap: '<code>$apply</code> defines a pipeline of transformations applied to the input set. The adapter turns it into a query with grouping and aggregates.', simple: 'The clerk turns "group and add up" into a database question.' });
    steps.push({ at: 'gen', token: { title: 'req.query', meta: 'aggregated', pill: 'query', lines: cqlTxt.slice(0, 3) }, ghosts: g, notes: { adapter: 'Parsed', gen: 'Serves READ' }, tables: T(), code: [], cap: 'The generic handler runs it.', simple: 'CAP\'s built-in handler runs it.' });
    const hiA = [...new Set(BOOKS.filter((b) => r.used.includes(b.ID)).map((b) => b.author_ID))];
    steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT …', 'FROM Books', ...(/author\/name/.test(opts.$apply) ? ['LEFT JOIN Authors …'] : []), ...(/groupby/.test(opts.$apply) ? ['GROUP BY …'] : [])] }, ghosts: g, active: ['gen'], tables: T({ hi: r.used }, { hi: /author\/name/.test(opts.$apply) ? hiA : [] }), code: [],
      cap: `${r.used.length} book${r.used.length === 1 ? '' : 's'} go into the aggregation.`, simple: 'The database gathers the rows and adds them up.' });
    const fmt = (v) => (typeof v === 'string' ? `'${v}'` : v);
    const lines = r.rows.map((x) => Object.entries(x).map(([k, v]) => (k.includes('/') ? `${k.split('/')[0]}: { ${k.split('/')[1]}: ${fmt(v)} }` : `${k}: ${fmt(v)}`)).join(', '));
    steps.push({ at: 'db:back', token: { title: 'rows', meta: `${r.rows.length} rows`, pill: `${r.rows.length} rows`, lines }, ghosts: g, active: ['gen'], tables: T(), code: [], cap: 'One row per group comes back.', simple: 'The totals come back.' });
    steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['{ "value": [', ...lines.map((l) => `  { ${l} }`), '] }'] }, ghosts: g, tables: T(), code: [], cap: 'The client gets the aggregated result set.', simple: 'The client gets the totals.' });
    return { steps, outcome: `200 OK: ${r.rows.length} row${r.rows.length === 1 ? '' : 's'}` };
  }
  // standard options
  const sel = opts.$select ? opts.$select.split(',').map((s) => s.trim()) : null;
  sel?.forEach((s) => { if (!COLS.includes(s)) throw new LabError(`$select: Books has ${COLS.join(', ')} here, not ${s}.`); });
  const f = opts.$filter ? filterExpr(opts.$filter) : null;
  let order = [];
  if (opts.$orderby) order = opts.$orderby.split(',').map((x) => { const [k, d = 'asc'] = x.trim().split(/\s+/); if (!COLS.includes(k) && k !== 'author/name') throw new LabError(`$orderby: can't sort by ${k}.`); if (!['asc', 'desc'].includes(d)) throw new LabError('Sort with asc or desc.'); return [k, d]; });
  const int = (k) => { if (opts[k] === undefined) return null; if (!/^\d+$/.test(opts[k])) throw new LabError(`${k} takes a whole number.`); return Number(opts[k]); };
  const top = int('$top'), skip = int('$skip');
  if (opts.$count !== undefined && !['true', 'false'].includes(opts.$count)) throw new LabError('$count takes true or false.');
  const count = opts.$count === 'true';
  let exp = null;
  if (opts.$expand) {
    const m = opts.$expand.trim().match(/^author(?:\((.*)\))?$/);
    if (!m) throw new LabError('Books has one association here: $expand=author, optionally author($select=name).');
    let es = ['ID', 'name'];
    if (m[1]) {
      const n = m[1].match(/^\$(\w+)=(.*)$/);
      if (!n) throw new LabError('Inside $expand, use one option like author($select=name).');
      if (n[1] === 'count') throw new LabError('capire marks $count inside $expand as not supported in Node.js.');
      if (n[1] === 'search') throw new LabError('capire marks $search inside $expand as not supported, in Node.js and Java.');
      if (n[1] !== 'select') throw new LabError('Nested $filter, $orderby, $top and $skip are supported, but this example only simulates a nested $select.');
      es = n[2].split(',').map((x) => x.trim()); es.forEach((x) => { if (!['ID', 'name'].includes(x)) throw new LabError('Authors has ID and name here.'); });
    }
    exp = es;
  }
  let rows = BOOKS.filter((b) => (f ? f.test(b) : true));
  const matched = rows.map((b) => b.ID);
  if (order.length) rows = [...rows].sort((a, b) => { for (const [k, d] of order) { const x = val(a, k), y = val(b, k); if (x !== y) return (x < y ? -1 : 1) * (d === 'desc' ? -1 : 1); } return 0; });
  const total = rows.length;
  rows = rows.slice(skip ?? 0, top != null ? (skip ?? 0) + top : undefined);
  const cols = sel || (exp ? COLS : COLS);
  const cq = ['SELECT.from(Books)'];
  if (sel || exp) cq.push(`  .columns(${[...(sel || []).map((s) => `'${s}'`), ...(exp ? [`author{${exp.join(',')}}`] : [])].join(', ') || '*'})`);
  if (f) cq.push(`  .where(\`${f.cql}\`)`);
  if (order.length) cq.push(`  .orderBy(${order.map(([k, d]) => `'${k.replace('/', '.')} ${d}'`).join(', ')})`);
  if (top != null || skip != null) cq.push(`  .limit(${top ?? 'null'}${skip != null ? `, ${skip}` : ''})`);
  const em = cq.map((_, i) => i).slice(1);
  steps.push({ at: 'adapter', token: { title: 'req.query', meta: 'cds.ql', pill: 'query', lines: cq, em }, ghosts: g, notes: { adapter: `${Object.keys(opts).length} option${Object.keys(opts).length === 1 ? '' : 's'} read` }, tables: T(), code: exp ? ['entity Books', 'entity Authors'] : ['entity Books'],
    cap: `The adapter turns ${Object.keys(opts).length ? Object.keys(opts).map((k) => `<code>${k}</code>`).join(', ') : 'the plain URL'} into a query: ${[sel && '<code>$select</code> like a SQL select clause', f && '<code>$filter</code> like a where clause', order.length && '<code>$orderby</code> like order by', (top != null || skip != null) && '<code>$top</code>/<code>$skip</code> for paginated results', exp && '<code>$expand</code> to deep-read the author', count && '<code>$count</code> for the number of rows'].filter(Boolean).join(', ') || 'all books'}.`,
    simple: 'The clerk reads the wishes in the address and writes them as one database question.' });
  steps.push({ at: 'gen', token: { title: 'req.query', meta: 'cds.ql', pill: 'query', lines: cq.slice(0, 3) }, ghosts: g, notes: { adapter: 'Parsed', gen: 'Serves READ' }, tables: T(), code: [], cap: 'The generic handler serves the read with that query.', simple: 'CAP\'s built-in handler runs it.' });
  const sql = [`SELECT ${(sel || ['*']).join(', ')}`, 'FROM Books', ...(f ? [`WHERE ${f.cql}`] : []), ...(order.length ? [`ORDER BY ${order.map(([k, d]) => `${k} ${d.toUpperCase()}`).join(', ')}`] : []), ...(top != null ? [`LIMIT ${top}${skip ? ` OFFSET ${skip}` : ''}`] : [])];
  const outIds = rows.map((b) => b.ID);
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: sql, em: sql.map((_, i) => i).slice(2) }, ghosts: g, active: ['gen'],
    tables: T({ hi: outIds }, { hi: exp ? [...new Set(rows.map((b) => b.author_ID))] : [] }), code: [],
    cap: `${matched.length} of 5 books match${f ? ' the filter' : ''}${outIds.length !== matched.length ? `; after ${order.length ? 'sorting and ' : ''}paging, ${outIds.length} remain` : ''}.${exp ? ' Their authors are read too.' : ''}`,
    simple: `The database finds ${outIds.length} book${outIds.length === 1 ? '' : 's'}${exp ? ' and their authors' : ''}.` });
  const show = (b) => {
    const parts = cols.map((c) => `${c}: ${typeof b[c] === 'string' ? `'${b[c]}'` : b[c]}`);
    if (exp) { const a = authorOf(b); parts.push(`author: { ${exp.map((e) => `${e}: ${typeof a[e] === 'string' ? `'${a[e]}'` : a[e]}`).join(', ')} }`); }
    return parts.join(', ');
  };
  const lines = rows.map(show);
  steps.push({ at: 'db:back', token: { title: 'rows', meta: `${rows.length} rows`, pill: `${rows.length} rows`, lines }, ghosts: g, active: ['gen'], tables: T(), code: [], cap: 'The rows come back.', simple: 'The rows come back.' });
  const res = ['{ "@odata.context": "$metadata#Books…",', ...(count ? [`  "@odata.count": ${total},`] : []), '  "value": [', ...lines.map((l) => `    { ${l} },`), '] }'];
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res, em: count ? [1] : [] }, ghosts: g, tables: T(), code: [],
    cap: count ? `With <code>$count=true</code>, the response carries the number of rows for paged results: ${total}.` : 'The client gets the rows as OData JSON.', simple: 'The client gets exactly the books it asked for.' });
  return { steps, outcome: `200 OK: ${rows.length} row${rows.length === 1 ? '' : 's'}${count ? `, count ${total}` : ''}` };
}

const SC = {
  filter: '$select=ID,title&$filter=stock gt 100',
  expand: '$select=title&$expand=author($select=name)&$top=2',
  order: '$orderby=price desc&$top=2&$count=true',
  apply: '$apply=groupby((author/name),aggregate(stock with sum as total))',
};
const S = Object.fromEntries(Object.entries(SC).map(([k, q]) => [k, simulate({ query: q }).steps]));
const DEF = { query: SC.filter };
const PRESETS = [
  { label: '$filter stock gt 100', values: {}, expect: '200 OK: 2 rows' },
  { label: '$expand the author', values: { query: SC.expand }, expect: '200 OK: 2 rows' },
  { label: '$orderby, $top, $count', values: { query: SC.order }, expect: '200 OK: 2 rows, count 5' },
  { label: 'contains() and or', values: { query: "$filter=contains(title,'ea') or price lt 12" }, expect: '200 OK: 2 rows' },
  { label: '$apply groupby', values: { query: SC.apply }, expect: '200 OK: 4 rows' },
  { label: '$apply aggregate $count', values: { query: '$apply=aggregate($count as n)' }, expect: '200 OK: 1 row' },
  { label: '$apply compute', values: { query: '$apply=compute(stock mul price as value)' }, expect: 'Not supported in Node.js', note: 'capire\'s table marks <code>compute</code> in <code>$apply</code> as not supported in Node.js.' },
  { label: '$apply topcount', values: { query: '$apply=topcount(2,stock)' }, expect: 'Not supported in Node.js' },
];
const CHALLENGES = [
  { id: 'od-poe', title: 'Only Poe\'s books',
    task: 'Change <code>$filter</code> so that exactly the two books by Edgar Allan Poe come back, using the author\'s name.',
    start: {}, outcome: '200 OK: 2 rows',
    check: (v, r) => { const t = r.steps.find((s) => s.at === 'db'); return /author\/name/.test(v.query) && (t?.tables?.db?.hi || []).join() === '251,252' ? true : 'Filter on author/name, and get 251 and 252.'; },
    hint: 'A path like <code>author/name</code> follows the association.', solution: { query: "$select=ID,title&$filter=author/name eq 'Edgar Allan Poe'" },
    done: 'Path expressions follow the association; the database joins <code>Authors</code> for you.' },
  { id: 'od-page2', title: 'The second page',
    task: 'Sort by <code>ID</code> and get the second page of two books (207 is on the first page, so the page should be 251 and 252), with the total count.',
    start: { query: '$orderby=ID&$top=2&$count=true' }, outcome: '200 OK: 2 rows, count 5',
    check: (v, r) => ((r.steps.find((s) => s.at === 'db')?.tables?.db?.hi || []).join() === '251,252' ? true : 'The page should hold 251 and 252.'),
    hint: '<code>$top</code> and <code>$skip</code> request paginated results.', solution: { query: '$orderby=ID&$top=2&$skip=2&$count=true' },
    done: '<code>$skip=2</code> skips the first page; <code>$count</code> still reports all 5 rows.' },
  { id: 'od-sum', title: 'Highest price per author',
    task: 'Using <code>$apply</code>, get the highest price per author instead of the summed stock.',
    start: { query: SC.apply }, outcome: '200 OK: 4 rows',
    check: (v) => (/with\s+max\s+as/.test(v.query) && /price/.test(v.query) ? true : 'Aggregate price with max.'),
    hint: 'The aggregation methods are min, max, sum, average and countdistinct.', solution: { query: '$apply=groupby((author/name),aggregate(price with max as maxPrice))' },
    done: '<code>max</code> is one of the aggregation methods Node.js supports.' },
];

export function mountOdata(stage) {
  return runStage(stage, {
    ns: 'od', actors: ACTORS, label: 'An OData request with query options', name: 'OData flow', first: 'filter', S,
    files: [{ id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: CDS }],
    decorate: (flow, st) => { const h = st.querySelector('#od-flow'); wrapTables(h); addExtraTable(h, flow, EXTRA); },
    lab: {
      summary: 'Write your own query options',
      intro: 'Edit the query string after <code>/odata/v4/catalog/Books?</code>, then run it. The flow shows the query, the rows that match and the JSON.',
      fields: [{ id: 'query', label: 'Query options', type: 'textarea', rows: 2, wide: true, hint: "For example $filter=stock gt 100&$orderby=price desc, or $apply=groupby((author/name),aggregate(stock with sum as total))" }],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Which query option is like an SQL where clause?', options: ['$select', '$filter', '$orderby'], answer: 1, why: 'capire\'s overview: <code>$filter</code> is like SQL where clause; <code>$select</code> like the select clause.' },
      { q: 'Does Node.js support <code>compute</code> inside <code>$apply</code>?', options: ['Yes', 'No'], answer: 1, why: 'The transformations table marks <code>compute</code> as not supported for Node.js; <code>filter</code>, <code>groupby</code>, <code>aggregate</code>, <code>concat</code> are.' },
      { q: 'How do you address a singleton?', options: ['By its key, like MySingleton(1)', 'By its name, without keys'], answer: 1, why: 'A singleton is a one-element entity you address directly by its name from the service root, without the entity\'s keys.' },
      { q: 'What does CDS do with a qualifier like <code>@Common.Label#Legal</code>?', options: ['It interprets the qualifier', 'Nothing special: you write it as the vocabulary specifies'], answer: 1, why: 'CDS provides no interpretation and no special handling for these qualifiers. You must write and apply them exactly as your chosen OData vocabularies specify them.' },
      { q: 'Can a client <code>DELETE</code> a singleton annotated with <code>@odata.singleton</code>?', options: ['Yes', 'No, only with @odata.singleton.nullable'], answer: 1, why: 'A <code>DELETE</code> request to a singleton is possible only if you annotate it with <code>@odata.singleton.nullable</code>; otherwise it results in an error.' },
      { q: 'What does <code>UUID</code> map to in OData V4 by default?', options: ['Edm.String', 'Edm.Guid'], answer: 1, why: '<code>UUID</code> maps to <code>Edm.Guid</code>; you can change it with <code>@odata.Type:\'Edm.String\'</code>.' },
    ],
    quizHref: G,
  });
}
