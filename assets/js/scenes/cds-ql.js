// Scene: a cds.ql query is built in your code as a CQN object, handed to cds.db,
// translated to SQL with binding parameters, executed on the Books table, and the
// result travels back. CQN shapes follow capire (node.js/cds-ql, cds/cqn) and the
// cds.ql builders in @sap/cds 10.2. The pipeline follows capire's "Avoiding SQL
// Injection" and "Executing Queries" sections.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', author_id: 101, stock: 12 },
  { ID: 251, title: 'The Raven', author_id: 150, stock: 333 },
  { ID: 271, title: 'Catweazle', author_id: 170, stock: 222 },
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lit = (v) => (typeof v === 'string' ? `'${v}'` : String(v));

// a CQN value printed on one line, in the style of capire's printed cds.ql objects
function show(v) {
  if (Array.isArray(v)) return `[${v.map(show).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${k}:${show(x)}`).join(', ')}}`;
  return lit(v);
}
const qbe = (col, op, val) => [{ ref: [col] }, op, { val }];
const test = (op, a, b) => (op === '>' ? a > b : op === '<' ? a < b : a === b);

function buildQuery(o) {
  const lines = [];
  if (o.kind === 'SELECT') {
    const S = { from: { ref: ['Books'] } };
    lines.push({ code: "let q = SELECT.from ('Books')", key: 'from', snap: { SELECT: { ...S } } });
    if (o.columns) { S.columns = [{ ref: ['title'] }, { ref: ['stock'] }]; lines.push({ code: "  .columns ('title', 'stock')", key: 'columns', snap: { SELECT: { ...S } } }); }
    if (o.where) { S.where = qbe('stock', o.op, o.val); lines.push({ code: `  .where ({ stock: { '${o.op}': ${o.val} } })`, key: 'where', snap: { SELECT: { ...S } } }); }
    if (o.orderBy) { S.orderBy = [{ ref: ['title'], sort: 'desc' }]; lines.push({ code: "  .orderBy ('title desc')", key: 'orderBy', snap: { SELECT: { ...S } } }); }
    if (o.limit) { S.limit = { rows: { val: 2 } }; lines.push({ code: '  .limit (2)', key: 'limit', snap: { SELECT: { ...S } } }); }
    const sql = [`SELECT ${o.columns ? 'title, stock' : '*'}`, 'FROM Books'];
    const params = [];
    if (o.where) { sql.push(`WHERE stock ${o.op} ?`); params.push(o.val); }
    if (o.orderBy) sql.push('ORDER BY title DESC');
    if (o.limit) { sql.push('LIMIT ?'); params.push(2); }
    let rows = BOOKS.filter((b) => !o.where || test(o.op, b.stock, o.val));
    if (o.orderBy) rows = rows.slice().sort((a, b) => (a.title < b.title ? 1 : -1));
    if (o.limit) rows = rows.slice(0, 2);
    const hi = rows.map((r) => r.ID);
    const out = rows.map((b) => (o.columns ? { title: b.title, stock: b.stock } : { ...b }));
    return { lines, final: { SELECT: S }, sql, params, before: BOOKS, table: { rows: BOOKS, hi }, after: BOOKS, out, result: `${out.length} row${out.length === 1 ? '' : 's'}` };
  }
  if (o.kind === 'INSERT') {
    lines.push({ code: "let q = INSERT.into ('Books') .entries (", key: 'into', snap: { INSERT: { into: { ref: ['Books'] } } } });
    const entries = BOOKS.map((b) => ({ ...b }));
    lines.push({ code: `  { ID:201, title:'Wuthering Heights', author_id:101, stock:12 },
  { ID:251, title:'The Raven', author_id:150, stock:333 },
  { ID:271, title:'Catweazle', author_id:170, stock:222 }
)`, key: 'entries', snap: { INSERT: { into: { ref: ['Books'] }, entries } } });
    return {
      lines, final: lines[1].snap, sql: ['INSERT INTO Books', '(ID, title,', ' author_id, stock)', 'VALUES (?, ?, ?, ?)'],
      params: BOOKS.map((b) => `[${b.ID}, '${b.title}', ${b.author_id}, ${b.stock}]`), multi: true,
      before: [], table: { rows: BOOKS, fresh: BOOKS.map((b) => b.ID) }, after: BOOKS, out: null, result: '3 rows inserted',
    };
  }
  if (o.kind === 'UPDATE') {
    const U = { entity: { ref: ['Books'] } };
    lines.push({ code: "let q = UPDATE ('Books')", key: 'entity', snap: { UPDATE: { ...U } } });
    let rows, cells, old;
    if (o.expr) {
      U.with = { stock: { xpr: [{ ref: ['stock'] }, '-', { val: 1 }] } };
      lines.push({ code: "  .with ({ stock: {'-=': 1} })", key: 'with', snap: { UPDATE: { ...U } } });
      rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: b.stock - 1 } : b)); cells = { 201: ['stock'] }; old = { 201: { stock: 12 } };
    } else {
      U.data = { title: 'Sturmhöhe' };
      lines.push({ code: "  .with ({ title: 'Sturmhöhe' })", key: 'data', snap: { UPDATE: { ...U } } });
      rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, title: 'Sturmhöhe' } : b)); cells = { 201: ['title'] }; old = { 201: { title: 'Wuthering Heights' } };
    }
    U.where = qbe('ID', '=', 201);
    lines.push({ code: '  .where ({ ID: 201 })', key: 'where', snap: { UPDATE: { ...U } } });
    return {
      lines, final: { UPDATE: U },
      sql: o.expr ? ['UPDATE Books', 'SET stock = stock - ?', 'WHERE ID = ?'] : ['UPDATE Books', 'SET title = ?', 'WHERE ID = ?'],
      params: o.expr ? [1, 201] : ['Sturmhöhe', 201], before: BOOKS, table: { rows, cells, old }, after: rows, out: null, result: '1 row updated',
    };
  }
  // DELETE
  lines.push({ code: "let q = DELETE.from ('Books')", key: 'from', snap: { DELETE: { from: { ref: ['Books'] } } } });
  lines.push({ code: `  .where ({ stock: {'<': ${o.del}} })`, key: 'where', snap: { DELETE: { from: { ref: ['Books'] }, where: qbe('stock', '<', o.del) } } });
  const gone = BOOKS.filter((b) => b.stock < o.del).map((b) => b.ID);
  return {
    lines, final: lines[1].snap, sql: ['DELETE FROM Books', 'WHERE stock < ?'], params: [o.del],
    before: BOOKS, table: { rows: BOOKS, struck: gone }, after: BOOKS.filter((b) => !gone.includes(b.ID)), out: null,
    result: `${gone.length} row${gone.length === 1 ? '' : 's'} deleted`,
  };
}

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'query.js', outCaption: 'Builds the query q', inCaption: 'Gets the result', grow: 1.5, min: 230 },
  { id: 'srv', kind: 'service', title: 'cds.db', sub: 'primary database service', grow: 2.3, stations: [
    { id: 'run', title: 'run', code: 'cds.db.run (q)' },
    { id: 'sql', title: 'to SQL', code: 'binding parameters' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.6, min: 270, inCaption: 'SQL and values in', outCaption: 'Result out',
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'author_id', 'stock'], rows: BOOKS } },
];

export function mountCdsQl(stage) {
  const seg = stage.querySelector('#ql-kind');
  const opts = stage.querySelector('#ql-opts');
  const flow = new Flow(stage.querySelector('#ql-flow'), { actors: ACTORS, label: 'A query travelling from your code to the database and back' });
  const o = { kind: 'SELECT', columns: true, where: true, orderBy: true, limit: false, op: '>', val: 111, expr: false, del: 20 };
  let Q, steps, code, player;

  function renderOpts() {
    if (o.kind === 'SELECT') {
      opts.innerHTML = `
        <div class="toggles">
          ${['columns', 'where', 'orderBy', 'limit'].map((k) => `<label class="toggle"><input type="checkbox" data-opt="${k}"${o[k] ? ' checked' : ''}><span class="box"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 6.5l2.2 2.2 4.8-5"/></svg></span>.${k}()</label>`).join('')}
        </div>
        <div class="ql-where"${o.where ? '' : ' hidden'}>
          <label for="ql-op">stock</label>
          <select id="ql-op">${['>', '<', '='].map((x) => `<option${x === o.op ? ' selected' : ''}>${x}</option>`).join('')}</select>
          <label for="ql-val" class="visually-hidden">Value</label>
          <input id="ql-val" type="number" inputmode="numeric" value="${o.val}" min="0" max="9999">
        </div>`;
    } else if (o.kind === 'UPDATE') {
      opts.innerHTML = `<div class="seg" role="group" aria-label="Value for .with">
        <button type="button" data-expr="0" aria-pressed="${!o.expr}">simple value</button>
        <button type="button" data-expr="1" aria-pressed="${o.expr}">qbe expression</button></div>`;
    } else if (o.kind === 'DELETE') {
      opts.innerHTML = `<div class="ql-where"><label for="ql-del">stock &lt;</label>
        <input id="ql-del" type="number" inputmode="numeric" value="${o.del}" min="0" max="9999"></div>
        <p class="ql-fixed">capire's example uses 1, which deletes nothing here.</p>`;
    } else opts.innerHTML = '<p class="ql-fixed">capire\'s example query, as is: three entries into an empty table.</p>';
  }

  const resVar = () => (o.kind === 'SELECT' ? 'books' : 'result');

  function treeLines(snap) {
    const [kind, body] = Object.entries(snap)[0];
    const keys = Object.keys(body);
    return [`{ ${kind}: {`, ...keys.map((k, i) => `  ${k}: ${show(body[k])}${i < keys.length - 1 ? ',' : ''}`), '} }'];
  }

  function buildSteps() {
    Q = buildQuery(o);
    const S = [];
    const before = { rows: Q.before, empty: 'Empty table' };
    const finalTree = treeLines(Q.final);
    const qGhost = { title: 'q', meta: 'CQN', lines: finalTree, tree: true };
    const runLine = Q.lines.reduce((n, l) => n + l.code.split('\n').length, 0) + 2;
    let line = 0;
    Q.lines.forEach((l, i) => {
      const first = line + 1;
      line += l.code.split('\n').length;
      const t = treeLines(l.snap);
      const keyIdx = Object.keys(Object.values(l.snap)[0]).indexOf(l.key) + 1;
      S.push({
        at: 'app', token: { title: 'q', meta: 'CQN object', pill: 'q', lines: t, tree: true, em: [keyIdx] },
        tables: { db: before }, code: Array.from({ length: line - first + 1 }, (_, k) => first + k),
        notes: {},
        cap: i === 0
          ? 'Constructing a query doesn\'t execute it. It just captures the query information as a CQN object, <code>q</code>.'
          : `<code>${esc(l.code.trim().split('\n')[0])}</code> adds <code>${l.key}</code> to the CQN.`
            + (l.key === 'data' ? ' Simple values go to <code>data</code>.' : l.key === 'with' ? ' The qbe expression <code>-=</code> becomes an <code>xpr</code> under <code>with</code>.' : '')
            + (l.key === 'where' ? ' Values become <code>{val}</code> entries.' : ''),
      });
    });
    const sqlTok = { title: 'SQL', pill: 'SQL', lines: Q.sql };
    const vals = Q.multi ? Q.params : [`[${Q.params.map(lit).join(', ')}]`];
    const sqlVals = { ...sqlTok, lines: [...Q.sql, ['values', Q.multi ? `${Q.params.length} entries` : vals[0]]], em: [Q.sql.length] };
    S.push({ at: 'run', token: { title: 'q', meta: 'CQN', pill: 'await q', lines: [`{ ${Object.keys(Q.final)[0]}: {`, `  ${Object.keys(Object.values(Q.final)[0]).join(', ')}`, '} }'] },
      ghosts: { app: qGhost }, notes: { run: 'Receives q' }, tables: { db: before }, code: [runLine],
      cap: 'Awaiting <code>q</code> passes it to <code>cds.db.run()</code>, the primary database. Only now does anything run.' });
    S.push({ at: 'sql', token: sqlTok, ghosts: { app: qGhost }, notes: { sql: 'Translates CQN' }, tables: { db: before }, code: [runLine],
      cap: 'The database service translates the CQN to a plain SQL string with binding parameters: a <code>?</code> where each value goes.' });
    S.push({ at: 'sql', token: sqlVals, ghosts: { app: qGhost }, notes: { sql: 'Takes values from {val}' }, tables: { db: before }, code: [runLine],
      cap: 'The values come from the <code>{val}</code> entries in the CQN. They travel next to the SQL, never inside it.' });
    S.push({ at: 'db', token: { title: 'executes', meta: 'dbc.run', pill: 'SQL + values', lines: Q.multi ? ['dbc.run (sql, …)', ...vals] : [`dbc.run (sql, ${vals[0]})`] },
      ghosts: { app: qGhost, sql: { ...sqlVals, em: [] } }, active: ['sql'], tables: { db: { ...Q.table, empty: 'Empty table' } }, code: [runLine],
      cap: o.kind === 'SELECT'
        ? `It executes with the binding parameters. ${Q.out.length ? `Matching rows light up: ${esc(Q.result)}.` : 'No row matches.'} That's how the APIs avoid SQL injection by default.`
        : `It executes with the binding parameters: ${esc(Q.result)} in <code>Books</code>. That's how the APIs avoid SQL injection by default.` });
    const ghosts2 = { app: qGhost, sql: { ...sqlVals, em: [] }, db: { title: 'executed', lines: ['dbc.run (sql, values)'] } };
    const after = { rows: Q.after, empty: 'Empty table' };
    if (o.kind === 'SELECT') {
      const rowLines = Q.out.map((r) => show(r));
      S.push({ at: 'db:back', token: { title: 'rows', meta: Q.result, pill: Q.result, lines: rowLines.length ? rowLines : ['(none)'] },
        ghosts: ghosts2, tables: { db: after }, code: [runLine],
        cap: `The matching rows come back out of the table${o.orderBy ? ', sorted by title, descending' : ''}${o.limit ? ', at most 2 of them' : ''}.` });
      S.push({ at: 'app:back', token: { title: 'books', meta: 'array', pill: Q.result, lines: rowLines.length ? ['[', ...rowLines.map((x) => `  ${x}`), ']'] : ['[]'] },
        ghosts: ghosts2, tables: { db: after }, code: [runLine],
        cap: `<code>await q</code> resolves: <code>books</code> holds ${esc(Q.result)} as plain JavaScript objects.` });
    } else {
      S.push({ at: 'db:back', token: { title: 'done', meta: Q.result, pill: 'done', lines: [`Books: ${Q.result}`] },
        ghosts: ghosts2, tables: { db: after }, code: [runLine],
        cap: `The database is done: <code>Books</code> now shows ${esc(Q.result)}.` });
      S.push({ at: 'app:back', token: { title: 'await q', meta: 'resolved', pill: 'done', lines: [`Books: ${Q.result}`] },
        ghosts: ghosts2, tables: { db: after }, code: [runLine],
        cap: '<code>await q</code> resolves once the database has run the statement, and your code carries on.' });
    }
    return S;
  }

  function codeText() {
    return Q.lines.map((l) => l.code).join('\n') + `\n\nlet ${resVar()} = await q`;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show('q', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(autoplay) {
    steps = buildSteps();
    flow.state = null;
    flow.reserve(steps);
    const file = [{ id: 'q', label: 'query.js', lang: 'js', code: codeText() }];
    if (!code) code = codePanel(stage.querySelector('#ql-code'), file, { label: 'Query' });
    else code.setCode('q', file[0].code);
    const caps = steps.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2400, name: 'Query to SQL' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-kind]');
    if (!b) return;
    o.kind = b.dataset.kind;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderOpts();
    setup(true);
  });
  opts.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.opt) { o[t.dataset.opt] = t.checked; renderOpts(); setup(false); opts.querySelector(`[data-opt="${t.dataset.opt}"]`)?.focus(); }
    if (t.id === 'ql-op') { o.op = t.value; setup(false); }
    if (t.id === 'ql-val') { const v = parseInt(t.value, 10); if (!Number.isNaN(v)) { o.val = v; setup(false); } }
    if (t.id === 'ql-del') { const v = parseInt(t.value, 10); if (!Number.isNaN(v)) { o.del = v; setup(false); } }
  });
  opts.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-expr]');
    if (!b) return;
    o.expr = b.dataset.expr === '1';
    renderOpts();
    setup(true);
  });
  renderOpts();
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ql-flow'));
  }
}
