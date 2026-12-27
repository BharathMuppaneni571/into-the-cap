// Scene: one HTTP request travels through the generic service provider to the database, with no custom code.
// Request lines, ORDER BY rules, PATCH semantics and the association rule are from capire,
// guides/services/served-ootb; the served path rule is from node.js/cds-serve.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const SERVICE = `using { sap.capire.bookshop as my } from '../db/schema';

service CatalogService {
  entity Books as projection on my.Books;
}`;

// Sample rows (IDs and titles from capire's bookshop sample).
const ROWS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101, stock: 12 },
  { ID: 251, title: 'The Raven', author_ID: 150, stock: 333 },
  { ID: 252, title: 'Eleonora', author_ID: 150, stock: 555 },
  { ID: 271, title: 'Catweazle', author_ID: 170, stock: 22 },
];
const COLS = ['ID', 'title', 'author_ID', 'stock'];

const REQS = {
  one: { m: 'GET', url: 'GET .../Books/201', event: 'READ', what: 'reading single data entities' },
  list: { m: 'GET', url: 'GET .../Books?$orderby=title', event: 'READ', what: 'reading data entity sets with advanced query options' },
  create: { m: 'POST', url: 'POST .../Books', event: 'CREATE', what: 'creating new data entities' },
  patch: { m: 'PATCH', url: 'PATCH .../Books/201', event: 'UPDATE', what: 'updating data entities' },
  del: { m: 'DELETE', url: 'DELETE .../Books/201', event: 'DELETE', what: 'deleting data entities' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const q = (s) => `'${String(s).replace(/'/g, "\\'")}'`;

export function mountServedOotb(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const seg = stage.querySelector('#oo-req');
  const title = stage.querySelector('#oo-title');
  const titleField = stage.querySelector('#oo-title-field');
  const hint = stage.querySelector('#oo-title-hint');
  let kind = 'list', steps, code, player, els;

  const t = () => title.value.trim() || 'Jane Eyre';

  function payload() {
    if (kind === 'create') return `{ ID:121, title: ${q(t())}, author: {ID:12} }`;
    if (kind === 'patch') return `{ title: ${q(t())} }`;
    return '';
  }

  function requestFile() {
    const r = REQS[kind];
    const p = payload();
    return p ? `${r.url}\n${p}` : r.url;
  }

  function sqlFile() {
    if (kind === 'one') return 'SELECT ... from my_Books\nWHERE ID = 201;';
    if (kind === 'list') return `SELECT ... from my_Books ORDER BY\n  title,      -- request-specific order has precedence\n  ID;         -- default order still applied in addition`;
    if (kind === 'create') return `INSERT into my_Books\n  (ID, title, author_ID)\n  VALUES (121, ${q(t())}, 12);`;
    if (kind === 'patch') return `UPDATE my_Books\n  SET title = ${q(t())}\n  WHERE ID = 201;`;
    return 'DELETE from my_Books\n  WHERE ID = 201;';
  }

  // ---------- DOM
  function build() {
    visual.querySelector('.oo-body').innerHTML = `
      <div class="oo-top">
        <div class="ghost-card oo-client">
          <div class="oo-label">Client</div>
          <span class="chip oo-req"></span>
          <span class="chip oo-payload"></span>
          <div class="oo-res" aria-live="polite"></div>
        </div>
        <div class="card oo-runtime">
          <div class="card-title"><code>CatalogService</code><span>generic service provider</span></div>
          <div class="oo-impl"><span class="oo-file">srv/cat-service.cds</span><span class="oo-file is-missing">srv/cat-service.js</span></div>
          <div class="oo-event"><span>event</span><code class="oo-ev"></code></div>
          <ol class="oo-log"></ol>
        </div>
      </div>
      <div class="oo-db">
        <div class="oo-db-label"><span>Table <code>my_Books</code></span><span class="oo-count"></span></div>
        <div class="oo-scroll" tabindex="0" role="region" aria-label="Table my_Books, scrollable">
          <table class="oo-table">
            <thead><tr>${COLS.map((c) => `<th scope="col" data-col="${c}">${c}</th>`).join('')}</tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </div>`;
    els = {
      req: visual.querySelector('.oo-req'),
      payload: visual.querySelector('.oo-payload'),
      res: visual.querySelector('.oo-res'),
      runtime: visual.querySelector('.oo-runtime'),
      ev: visual.querySelector('.oo-ev'),
      impl: visual.querySelector('.oo-impl'),
      log: visual.querySelector('.oo-log'),
      tbody: visual.querySelector('tbody'),
      count: visual.querySelector('.oo-count'),
      table: visual.querySelector('.oo-table'),
    };
  }

  // ---------- Steps: each has st = { sent, served, log[], rows, hiRows[], hiCells[], order, res, activeLog }
  function buildSteps() {
    const r = REQS[kind];
    const S = [];
    const base = ROWS.map((x) => ({ ...x }));
    const p = payload();

    S.push({
      caption: `The client sends <code>${esc(r.url)}</code>${p ? ' with a payload' : ''}: ${r.what}.`,
      file: 'req', lines: p ? [1, 2] : [1],
      st: { sent: true, rows: base },
      anim: 'send',
    });
    S.push({
      caption: `No custom code: there is no <code>srv/cat-service.js</code> next to the service model, so the generic handler serves the <code>${r.event}</code> event.`,
      file: 'srv', lines: ['entity Books as projection on my.Books'],
      st: { sent: true, served: true, rows: base, log: [`${r.event} Books: generic handler`], activeLog: 0, hiImpl: true },
      anim: 'serve',
    });

    if (kind === 'one') {
      S.push({
        caption: 'The generic handler reads the single entity with key <code>201</code> from the primary database.',
        file: 'sql', lines: [1, 2],
        st: { sent: true, served: true, rows: base, log: ['READ Books: generic handler', 'SELECT by key 201'], activeLog: 1, hiRows: [201] },
        anim: 'db',
      });
      S.push({
        caption: 'The record is returned to the client.',
        file: 'req', lines: [1],
        st: { sent: true, served: true, rows: base, log: ['READ Books: generic handler', 'SELECT by key 201'], hiRows: [201], res: '{ ID: 201, title: \'Wuthering Heights\', ... }' },
        anim: 'back',
      });
    }

    if (kind === 'list') {
      const sorted = base.slice().sort((a, b) => a.title.localeCompare(b.title) || a.ID - b.ID);
      S.push({
        caption: 'Paging requires implied sorting. The request\'s <code>$orderby=title</code> comes first, and the entity\'s primary key <code>ID</code> is still applied in addition.',
        file: 'sql', lines: [2, 3, 4],
        st: { sent: true, served: true, rows: base, log: ['READ Books: generic handler', 'ORDER BY title, ID'], activeLog: 1, hiCols: ['title', 'ID'] },
      });
      S.push({
        caption: 'The database returns the rows in that order.',
        file: 'sql', lines: [1],
        st: { sent: true, served: true, rows: sorted, log: ['READ Books: generic handler', 'ORDER BY title, ID'], hiRows: sorted.map((x) => x.ID), order: true },
        anim: 'db',
      });
      S.push({
        caption: 'Result sets are truncated to 1,000 records max by default. These 4 fit on one page, so the response carries no <code>@odata.nextLink</code>.',
        file: 'req', lines: [1],
        st: { sent: true, served: true, rows: sorted, log: ['READ Books: generic handler', 'ORDER BY title, ID', 'limit 1,000 (default max): 4 rows, no nextLink'], activeLog: 2, res: '{ value: [ 4 records ] }' },
        anim: 'back',
      });
    }

    if (kind === 'create') {
      const added = [...base, { ID: 121, title: t(), author_ID: 12, stock: null }].sort((a, b) => a.ID - b.ID);
      S.push({
        caption: '<code>author</code> is an association, so the runtime fills in the foreign key to an existing target entry: <code>{ID:12}</code> becomes <code>author_ID</code> 12.',
        file: 'req', lines: ['author:'],
        st: { sent: true, served: true, rows: base, log: ['CREATE Books: generic handler', 'author: {ID:12} to author_ID = 12'], activeLog: 1, fk: true, hiCols: ['author_ID'] },
      });
      S.push({
        caption: `The new row is inserted into <code>my_Books</code>.`,
        file: 'sql', lines: [1, 2, 3],
        st: { sent: true, served: true, rows: added, log: ['CREATE Books: generic handler', 'author: {ID:12} to author_ID = 12', 'INSERT into my_Books'], activeLog: 2, hiRows: [121], newRow: 121, fk: true },
        anim: 'db',
      });
      S.push({
        caption: 'The client gets <code>201 Created</code>, with the new entity.',
        file: 'req', lines: [1],
        st: { sent: true, served: true, rows: added, log: ['CREATE Books: generic handler', 'author: {ID:12} to author_ID = 12', 'INSERT into my_Books'], hiRows: [121], res: '201 Created', fk: true },
        anim: 'back',
      });
    }

    if (kind === 'patch') {
      const upd = base.map((x) => (x.ID === 201 ? { ...x, title: t(), _old: { title: x.title } } : x));
      S.push({
        caption: `<code>title</code> of row 201 is updated to <code>${esc(q(t()))}</code>.`,
        file: 'sql', lines: [1, 2, 3],
        st: { sent: true, served: true, rows: upd, log: ['UPDATE Books: generic handler', 'UPDATE my_Books SET title'], activeLog: 1, hiCells: ['201:title'] },
        anim: 'db',
      });
      S.push({
        caption: 'Omitted fields are left untouched for <code>PATCH</code> requests: <code>author_ID</code> and <code>stock</code> keep their values.',
        file: 'req', lines: [2],
        st: { sent: true, served: true, rows: upd, log: ['UPDATE Books: generic handler', 'UPDATE my_Books SET title', 'author_ID, stock: untouched'], activeLog: 2, hiCells: ['201:author_ID', '201:stock'] },
      });
    }

    if (kind === 'del') {
      const gone = base.map((x) => (x.ID === 201 ? { ...x, _gone: true } : x));
      S.push({
        caption: 'Row 201 is deleted from <code>my_Books</code>.',
        file: 'sql', lines: [1, 2],
        st: { sent: true, served: true, rows: gone, log: ['DELETE Books: generic handler', 'DELETE from my_Books'], activeLog: 1, hiRows: [201] },
        anim: 'db',
      });
      S.push({
        caption: 'Deleting a root of a composition hierarchy results in a cascaded delete of all nested children. <code>Books</code> has no compositions here, so one row goes.',
        file: 'srv', lines: ['entity Books as projection on my.Books'],
        st: { sent: true, served: true, rows: base.filter((x) => x.ID !== 201), log: ['DELETE Books: generic handler', 'DELETE from my_Books', 'no compositions to cascade'], activeLog: 2 },
      });
    }
    return S;
  }

  // ---------- Draw
  function draw(i) {
    const st = steps[i].st;
    const r = REQS[kind];
    els.req.textContent = r.url;
    els.req.classList.toggle('is-active', i === 0);
    const p = payload();
    els.payload.hidden = !p;
    els.payload.innerHTML = st.fk
      ? esc(p).replace('author: {ID:12}', '<span class="oo-fk">author: {ID:12}</span>')
      : esc(p);
    els.payload.classList.toggle('is-active', i === 0 && !!p);
    els.payload.querySelector('.oo-fk')?.classList.toggle('is-on', !!(st.fk && st.activeLog === 1));
    els.res.innerHTML = st.res ? `<span class="outcome ok">${esc(st.res)}</span>` : '';
    els.runtime.classList.toggle('is-idle', !st.served);
    els.impl.classList.toggle('is-active', !!st.hiImpl);
    els.ev.textContent = st.served ? r.event : '';
    els.ev.classList.toggle('is-active', !!st.hiImpl);
    els.log.innerHTML = (st.log || []).map((l, k) => `<li class="${k === st.activeLog ? 'is-active' : ''}">${esc(l)}</li>`).join('');
    els.table.querySelectorAll('th').forEach((th) => th.classList.toggle('is-active', (st.hiCols || []).includes(th.dataset.col)));
    els.tbody.innerHTML = st.rows.map((row) => `
      <tr data-id="${row.ID}" class="${row._gone ? 'is-gone' : ''}${(st.hiRows || []).includes(row.ID) ? ' is-active' : ''}${st.newRow === row.ID ? ' is-new' : ''}">
        ${COLS.map((c) => {
          const hot = (st.hiCells || []).includes(`${row.ID}:${c}`);
          const v = row[c];
          const old = row._old && row._old[c] != null ? `<span class="old">${esc(row._old[c])}</span>` : '';
          return `<td data-col="${c}" class="${hot ? 'is-active' : ''}${v == null ? ' is-null' : ''}">${v == null ? 'null' : esc(v)}${old}</td>`;
        }).join('')}
      </tr>`).join('');
    const n = st.rows.filter((x) => !x._gone).length;
    els.count.textContent = `${n} rows`;
    code.show(steps[i].file, steps[i].lines);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && step.anim) {
      // draw the previous state with the new highlight in the code, then fly a token
      if (i > 0) draw(i - 1);
      code.show(step.file, step.lines);
      let from, to, html;
      if (step.anim === 'send') { from = els.req; to = els.runtime; html = esc(REQS[kind].url); }
      if (step.anim === 'serve') { from = els.impl; to = els.ev; html = REQS[kind].event; }
      if (step.anim === 'db') {
        from = els.log;
        const id = step.st.newRow || (step.st.hiRows || [])[0] || (step.st.hiCells ? 201 : null);
        to = els.tbody.querySelector(`tr[data-id="${id}"]`) || els.tbody;
        html = { one: 'SELECT', list: 'SELECT', create: 'INSERT', patch: 'UPDATE', del: 'DELETE' }[kind];
      }
      if (step.anim === 'back') { from = els.runtime; to = els.res; html = esc(step.st.res); }
      if (step.anim !== 'send' || i > 0) await travel(layer, from, to, html);
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) {
      const st = step.st;
      if (st.newRow) appear(els.tbody.querySelector(`tr[data-id="${st.newRow}"]`), { from: 'translateY(-14px)' });
      if (st.order) els.tbody.querySelectorAll('tr').forEach((tr, k) => appear(tr, { delay: k * 60, from: 'translateY(-6px)' }));
      (st.hiCells || []).forEach((c) => { const [id, col] = c.split(':'); pulse(els.tbody.querySelector(`tr[data-id="${id}"] td[data-col="${col}"]`)); });
    }
  }

  function setup() {
    build();
    steps = buildSteps();
    const f = [
      { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: SERVICE, caption: 'Service definition from capire\'s Implicit Sorting example. No .js file, no custom handlers.' },
      { id: 'req', label: 'request', lang: 'http', code: requestFile(), caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
      { id: 'sql', label: 'SQL', lang: 'sql', code: sqlFile(), caption: 'ORDER BY follows capire\'s implicit sorting example. Other statements are illustrative and differ per database.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#oo-code'), f, { label: 'Service, request and SQL' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Generic request' });
    else player.setSteps(steps);
  }

  function syncForm() {
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.req === kind)));
    const on = kind === 'create' || kind === 'patch';
    title.disabled = !on;
    titleField.classList.toggle('is-off', !on);
    hint.textContent = on ? '' : 'Used by POST and PATCH.';
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-req]');
    if (!b) return;
    kind = b.dataset.req;
    syncForm();
    setup();
  });
  let timer;
  title.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(setup, 300); });
  syncForm();
  setup();
}
