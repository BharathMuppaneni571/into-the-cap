// Scene: a cds.ql query is captured as CQN, then translated to SQL with binding parameters.
// CQN shapes follow capire (node.js/cds-ql, cds/cqn) and the cds.ql builders in @sap/cds 10.2.
// The pipeline follows capire's "Avoiding SQL Injection" and "Executing Queries" sections.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', author_id: 101, stock: 12 },
  { ID: 251, title: 'The Raven', author_id: 150, stock: 333 },
  { ID: 271, title: 'Catweazle', author_id: 170, stock: 222 },
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lit = (v) => (typeof v === 'string' ? `'${v}'` : String(v));

// Render a CQN value in the style of capire's printed cds.ql objects.
function show(v, indent = 0) {
  const pad = '  '.repeat(indent);
  if (Array.isArray(v)) {
    const inner = v.map((x) => show(x, indent + 1));
    const flat = `[ ${inner.join(', ')} ]`;
    return flat.length < 60 && !flat.includes('\n') ? flat : `[\n${inner.map((x) => pad + '  ' + x).join(',\n')}\n${pad}]`;
  }
  if (v && typeof v === 'object') {
    const inner = Object.entries(v).map(([k, x]) => `${k}: ${show(x, indent + 1)}`);
    const flat = `{ ${inner.join(', ')} }`;
    return flat.length < 60 && !flat.includes('\n') ? flat : `{\n${inner.map((x) => pad + '  ' + x).join(',\n')}\n${pad}}`;
  }
  return lit(v);
}

const qbe = (col, op, val) => [{ ref: [col] }, op, { val }];

function buildQuery(o) {
  // returns { lines: [{ code, key, cqn }], kind, final, sql, params, rows }
  const lines = [];
  if (o.kind === 'SELECT') {
    const S = {};
    S.from = { ref: ['Books'] };
    lines.push({ code: "let q = SELECT.from ('Books')", key: 'from', snap: { SELECT: { ...S } } });
    if (o.columns) { S.columns = [{ ref: ['title'] }, { ref: ['stock'] }]; lines.push({ code: "  .columns ('title', 'stock')", key: 'columns', snap: { SELECT: { ...S } } }); }
    if (o.where) { S.where = qbe('stock', o.op, o.val); lines.push({ code: `  .where ({ stock: { '${o.op}': ${o.val} } })`, key: 'where', snap: { SELECT: { ...S } } }); }
    if (o.orderBy) { S.orderBy = [{ ref: ['title'], sort: 'desc' }]; lines.push({ code: "  .orderBy ('title desc')", key: 'orderBy', snap: { SELECT: { ...S } } }); }
    if (o.limit) { S.limit = { rows: { val: 25 } }; lines.push({ code: '  .limit (25)', key: 'limit', snap: { SELECT: { ...S } } }); }
    const cols = o.columns ? 'title, stock' : '*';
    const params = [];
    let sql = `SELECT ${cols} FROM Books`;
    if (o.where) { sql += ` WHERE stock ${o.op} ?`; params.push(o.val); }
    if (o.orderBy) sql += ' ORDER BY title DESC';
    if (o.limit) { sql += ' LIMIT ?'; params.push(25); }
    let rows = BOOKS.filter((b) => !o.where || (o.op === '>' ? b.stock > o.val : o.op === '<' ? b.stock < o.val : b.stock === o.val));
    if (o.orderBy) rows = rows.slice().sort((a, b) => (a.title < b.title ? 1 : -1));
    if (o.limit) rows = rows.slice(0, 25);
    rows = rows.map((b) => (o.columns ? { title: b.title, stock: b.stock } : { ...b }));
    return { lines, final: { SELECT: S }, sql, params, rows, result: `${rows.length} row${rows.length === 1 ? '' : 's'}` };
  }
  if (o.kind === 'INSERT') {
    const entry = { ID: 201, title: 'Wuthering Heights', author_id: 101, stock: 12 };
    lines.push({ code: "let q = INSERT.into ('Books')", key: 'into', snap: { INSERT: { into: { ref: ['Books'] } } } });
    lines.push({ code: "  .entries ({ ID:201, title:'Wuthering Heights', author_id:101, stock:12 })", key: 'entries', snap: { INSERT: { into: { ref: ['Books'] }, entries: [entry] } } });
    return { lines, final: lines[1].snap, sql: 'INSERT INTO Books (ID, title, author_id, stock) VALUES (?, ?, ?, ?)', params: [201, 'Wuthering Heights', 101, 12], rows: null, result: '1 row inserted' };
  }
  if (o.kind === 'UPDATE') {
    const U = { entity: { ref: ['Books'] } };
    lines.push({ code: "let q = UPDATE ('Books')", key: 'entity', snap: { UPDATE: { ...U } } });
    if (o.expr) {
      U.with = { stock: { xpr: [{ ref: ['stock'] }, '-', { val: 1 }] } };
      lines.push({ code: "  .with ({ stock: {'-=': 1} })", key: 'with', snap: { UPDATE: { ...U } } });
    } else {
      U.data = { title: 'Sturmhöhe' };
      lines.push({ code: "  .with ({ title: 'Sturmhöhe' })", key: 'data', snap: { UPDATE: { ...U } } });
    }
    U.where = qbe('ID', '=', 201);
    lines.push({ code: '  .where ({ ID: 201 })', key: 'where', snap: { UPDATE: { ...U } } });
    return {
      lines, final: { UPDATE: U },
      sql: o.expr ? 'UPDATE Books SET stock = stock - ? WHERE ID = ?' : 'UPDATE Books SET title = ? WHERE ID = ?',
      params: o.expr ? [1, 201] : ['Sturmhöhe', 201], rows: null, result: '1 row updated',
    };
  }
  // DELETE
  lines.push({ code: "let q = DELETE.from ('Books')", key: 'from', snap: { DELETE: { from: { ref: ['Books'] } } } });
  lines.push({ code: "  .where ({ stock: {'<': 1} })", key: 'where', snap: { DELETE: { from: { ref: ['Books'] }, where: qbe('stock', '<', 1) } } });
  return { lines, final: lines[1].snap, sql: 'DELETE FROM Books WHERE stock < ?', params: [1], rows: null, result: '0 rows deleted (every sample book has stock)' };
}

export function mountCdsQl(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const seg = stage.querySelector('#ql-kind');
  const opts = stage.querySelector('#ql-opts');
  let o = { kind: 'SELECT', columns: true, where: true, orderBy: true, limit: false, op: '>', val: 111, expr: false };
  let Q, steps, code, player;

  visual.querySelector('.ql-body').innerHTML = `
    <div class="ql-cqn card">
      <div class="card-title"><code>q</code><span>captured as CQN</span></div>
      <pre class="ql-tree"></pre>
    </div>
    <div class="ql-down">
      <div class="card ql-sql">
        <div class="card-title"><code>SQL</code><span>with binding parameters</span></div>
        <pre class="ql-sqltext"></pre>
        <div class="ql-params"></div>
      </div>
      <div class="card ql-res">
        <div class="card-title"><code>Result</code><span class="ql-db">cds.db</span></div>
        <div class="ql-rows"></div>
      </div>
    </div>`;
  const tree = visual.querySelector('.ql-tree');
  const sqlEl = visual.querySelector('.ql-sqltext');
  const paramsEl = visual.querySelector('.ql-params');
  const rowsEl = visual.querySelector('.ql-rows');
  const sqlCard = visual.querySelector('.ql-sql');
  const resCard = visual.querySelector('.ql-res');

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
    } else opts.innerHTML = '<p class="ql-fixed">capire\'s example query, as is.</p>';
  }

  function buildSteps() {
    Q = buildQuery(o);
    const S = [];
    Q.lines.forEach((l, i) => S.push({
      caption: i === 0
        ? 'Constructing a query doesn\'t execute it. It just captures the query information as a CQN object.'
        : `<code>${esc(l.code.trim())}</code> adds <code>${l.key}</code> to the CQN.`
          + (l.key === 'data' ? ' Simple values go to <code>data</code>.' : l.key === 'with' ? ' The qbe expression <code>-=</code> becomes an <code>xpr</code> under <code>with</code>; <code>.set</code> and <code>.with</code> are aliases.' : '')
          + (l.key === 'where' ? ' Values become <code>{val}</code> entries.' : ''),
      line: i + 1, snap: l.snap, key: l.key, phase: 'build',
    }));
    const last = Q.lines.length + 2;
    S.push({ caption: 'Queries are thenables: awaiting one passes it to <code>cds.db.run()</code>, the primary database.', line: last, snap: Q.final, phase: 'run' });
    S.push({ caption: 'The database service translates the CQN to a plain SQL string with binding parameters.', line: last, snap: Q.final, phase: 'sql' });
    S.push({ caption: 'It executes with binding parameters provided from the <code>{val}</code> entries in CQN. That\'s how the APIs avoid SQL injection by default.', line: last, snap: Q.final, phase: 'params' });
    S.push({ caption: `Done: ${esc(Q.result)}.`, line: last, snap: Q.final, phase: 'done' });
    return S;
  }

  function codeText() {
    return Q.lines.map((l) => l.code).join('\n') + `\n\nlet ${o.kind === 'SELECT' ? 'books' : 'result'} = await q`;
  }

  function treeHtml(snap, activeKey) {
    const [kind, body] = Object.entries(snap)[0];
    const keys = Object.keys(body);
    return `{ ${kind}: {\n${keys.map((k) => `<span class="ql-node${k === activeKey ? ' is-active' : ''}" data-k="${k}">  ${k}: ${esc(show(body[k], 1))}</span>`).join(',\n')}\n} }`;
  }

  function draw(i) {
    const st = steps[i];
    tree.innerHTML = treeHtml(st.snap, st.phase === 'build' ? st.key : null);
    const order = ['build', 'run', 'sql', 'params', 'done'];
    const p = order.indexOf(st.phase);
    visual.querySelector('.ql-cqn').classList.toggle('is-running', st.phase === 'run');
    sqlCard.classList.toggle('is-dim', p < 2);
    resCard.classList.toggle('is-dim', p < 4);
    sqlEl.innerHTML = p >= 2 ? `<span class="${st.phase === 'sql' ? 'is-active' : ''}">${esc(Q.sql)}</span>` : 'Not translated yet';
    paramsEl.innerHTML = p >= 3
      ? `<code class="${st.phase === 'params' ? 'is-active' : ''}">dbc.run (sql, [${Q.params.map((x) => esc(lit(x))).join(', ')}])</code>`
      : '';
    if (p >= 4) {
      rowsEl.innerHTML = Q.rows
        ? (Q.rows.length ? `<table><thead><tr>${Object.keys(Q.rows[0]).map((k) => `<th>${k}</th>`).join('')}</tr></thead><tbody>${Q.rows.map((r) => `<tr>${Object.values(r).map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="ql-note">No rows match.</p>')
        : `<p class="ql-note">${esc(Q.result)}.</p>`;
    } else rowsEl.innerHTML = '<p class="ql-note">Sample data: the three books from capire\'s INSERT example.</p>';
    code.show('q', [st.line]);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    if (animate && direction === 1 && i > 0) {
      draw(i - 1);
      code.show('q', [st.line]);
      const lineEl = stage.querySelector(`#ql-code-file-q .l[data-n="${st.line}"]`);
      if (st.phase === 'build') {
        draw(i);
        const node = tree.querySelector(`[data-k="${st.key}"]`);
        node?.classList.add('is-landing');
        await travel(layer, lineEl, node, esc(st.key));
        node?.classList.remove('is-landing');
        if (!isCurrent()) return;
      } else if (st.phase === 'sql') {
        await travel(layer, tree, sqlEl, 'CQN', { duration: 700 });
      } else if (st.phase === 'params') {
        const vals = tree.querySelectorAll('.ql-node');
        await travel(layer, vals[vals.length - 1] || tree, paramsEl, `[${Q.params.map((x) => esc(lit(x))).join(', ')}]`);
      } else if (st.phase === 'done') {
        await travel(layer, paramsEl, rowsEl, esc(Q.result.replace(/ \(.*\)$/, '')));
      }
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate && st.phase === 'done') appear(rowsEl);
  }

  function setup() {
    steps = buildSteps();
    const file = [{ id: 'q', label: 'query.js', lang: 'js', code: codeText() }];
    if (!code) code = codePanel(stage.querySelector('#ql-code'), file, { label: 'Query' });
    else code.setCode('q', file[0].code);
    if (!player) player = new Player(stage, { steps, render, name: 'Query to SQL' });
    else player.setSteps(steps);
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-kind]');
    if (!b) return;
    o.kind = b.dataset.kind;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderOpts();
    setup();
  });
  opts.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.opt) { o[t.dataset.opt] = t.checked; renderOpts(); setup(); opts.querySelector(`[data-opt="${t.dataset.opt}"]`)?.focus(); }
    if (t.id === 'ql-op') { o.op = t.value; setup(); }
    if (t.id === 'ql-val') { const v = parseInt(t.value, 10); if (!Number.isNaN(v)) { o.val = v; setup(); } }
  });
  opts.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-expr]');
    if (!b) return;
    o.expr = b.dataset.expr === '1';
    renderOpts();
    setup();
  });
  renderOpts();
  setup();
}
