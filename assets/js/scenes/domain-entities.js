// Scene: an entity definition with a key, typed elements and a default value becomes a table; a CREATE fills the row.
// Model lines from capire guides/domain (Domain Entities, Primary Keys, Prefer Canonic Keys), cds/cdl (Default Values),
// SQL types from cds/types, key filling from guides/services/served-ootb (Auto-Generated Keys).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TABLE = 'sap_capire_bookshop_Books';

export function mountDomainEntities(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const keyBtns = [...stage.querySelectorAll('#de-key button')];
  const titleIn = stage.querySelector('#de-title');
  const titleHint = stage.querySelector('#de-title-hint');
  const stockBox = stage.querySelector('#de-stock');
  let o, steps, code, player;

  const read = () => ({
    key: keyBtns.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.key,
    title: (titleIn.value.trim() || 'Jane Eyre').slice(0, 40),
    stock: stockBox.checked,
  });

  // element model: name, CDS declaration, SQL column
  function elements() {
    const id = o.key === 'cuid'
      ? { n: 'ID', decl: 'key ID : UUID', sql: 'NVARCHAR(36)', from: 'cuid', key: true }
      : { n: 'ID', decl: 'key ID : Integer', sql: 'INTEGER', from: '', key: true };
    return [
      id,
      { n: 'title', decl: 'title : String(111)', sql: 'NVARCHAR(111)' },
      { n: 'stock', decl: 'stock : Integer default 0', sql: 'INTEGER DEFAULT 0', def: true },
    ];
  }

  function files() {
    const schema = o.key === 'cuid'
      ? `using { cuid } from '@sap/cds/common';\nnamespace sap.capire.bookshop;\n\nentity Books : cuid {\n  title : String(111);\n  stock : Integer default 0;\n}`
      : `namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  title  : String(111);\n  stock  : Integer default 0;\n}`;
    const sql = [`CREATE TABLE ${TABLE} (`, ...elements().map((e) => `  ${e.n} ${e.sql},`), '  PRIMARY KEY(ID)', ');'].join('\n');
    const body = {};
    if (o.key !== 'cuid') body.ID = 201;
    body.title = o.title;
    if (o.stock) body.stock = 12;
    const req = `POST /Books\n${JSON.stringify(body).replace(/,"/g, ', "').replace(/":/g, '": ').replace(/^\{/, '{ ').replace(/\}$/, ' }')}`;
    return [
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
      { id: 'common', label: '@sap/cds/common', lang: 'cds', code: '// @sap/cds/common\naspect cuid { key ID : UUID }', caption: 'As capire shows it under Prefer Canonic Keys.' },
      { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
      { id: 'req', label: 'requests', lang: 'http', code: req, caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
    ];
  }

  function payloadPairs() {
    const p = [];
    if (o.key !== 'cuid') p.push(['ID', '201']);
    p.push(['title', `"${o.title}"`]);
    if (o.stock) p.push(['stock', '12']);
    return p;
  }

  // ---------- DOM
  function build() {
    const els = elements();
    visual.querySelector('.de-body').innerHTML = `
      <div class="de-top">
        <div class="card de-aspect${o.key === 'cuid' ? '' : ' is-off'}">
          <div class="card-title"><code>aspect cuid</code><span>${o.key === 'cuid' ? 'included' : 'not used'}</span></div>
          <span class="chip" data-h="asp">key ID : UUID</span>
          <p class="de-note">${o.key === 'cuid' ? 'From <code>@sap/cds/common</code>' : 'The key is declared in the entity'}</p>
        </div>
        <div class="card de-entity">
          <div class="card-title"><code>entity Books${o.key === 'cuid' ? ' : cuid' : ''}</code><span>elements</span></div>
          ${els.map((e) => `
            <div class="de-erow" data-el="${e.n}">
              <span class="de-badge${e.key ? '' : ' is-empty'}">${e.key ? 'key' : ''}</span>
              <span class="chip" data-h="el:${e.n}"><b>${e.n}</b> <span class="de-type">${esc(e.decl.replace(/^key \w+ : |^\w+ : /, ''))}</span></span>
            </div>`).join('')}
        </div>
      </div>
      <div class="de-flow">
        <div class="ghost-card de-client">
          <div class="de-label">Client</div>
          <span class="chip de-req" data-h="req">POST /Books</span>
        </div>
        <div class="card de-runtime" data-anchor="runtime">
          <div class="card-title"><code>Generic service provider</code><span>CREATE</span></div>
          <div class="de-payload"></div>
          <ol class="de-log"></ol>
        </div>
      </div>
      <div class="de-db">
        <div class="de-db-label"><span>Table <code>${TABLE}</code></span><span class="de-count"></span></div>
        <div class="de-scroll" tabindex="0" aria-label="Database table, scrollable">
          <table class="de-table">
            <thead><tr>${els.map((e) => `<th data-h="th:${e.n}" data-col="${e.n}"><span>${e.n}</span><small>${e.sql}</small></th>`).join('')}</tr></thead>
            <tbody><tr>${els.map((e) => `<td data-h="td:${e.n}" data-col="${e.n}"></td>`).join('')}</tr></tbody>
          </table>
        </div>
      </div>`;
  }

  // ---------- Steps (each step carries a full state snapshot)
  function buildSteps() {
    const uuid = (crypto.randomUUID && crypto.randomUUID()) || '3f1c6e9a-2b7d-4c55-9e0a-8d1f4b6a2c71';
    const S = [];
    let cur = { landed: ['title', 'stock'], cols: false, row: null, vals: {}, payload: false, log: [], hi: [] };
    const add = (caption, file, lines, patch, anim) => { cur = { ...cur, hi: [], ...patch }; S.push({ caption, file, lines, st: cur, anim }); };
    const cuid = o.key === 'cuid';

    add('Entity definitions declare structured types with named and typed elements, plus the primary key elements used to identify entries.',
      'schema', ['entity Books'], { hi: ['el:title', 'el:stock'] });
    if (cuid) {
      add('<code>Books : cuid</code> includes the canonical primary key from <code>@sap/cds/common</code>: <code>key ID : UUID</code>.',
        'common', ['aspect cuid'], { landed: ['ID', 'title', 'stock'], hi: ['asp', 'el:ID'] },
        () => travel(layer, q('[data-h="asp"]'), q('[data-h="el:ID"]'), 'key ID : UUID'));
    } else {
      add('The keyword <code>key</code> signifies the element that forms the primary key: <code>key ID : Integer</code>.',
        'schema', ['key ID'], { landed: ['ID', 'title', 'stock'], hi: ['el:ID'] });
    }
    add('<code>stock : Integer default 0</code>: as in SQL, the default value is filled in upon INSERTs if no value is specified.',
      'schema', ['stock'], { hi: ['el:stock'] });
    add(`Translated to a relational persistence model, the entity becomes a table and each element a column${cuid ? '. The aspect\'s <code>ID</code> comes first' : ''}.`,
      'sql', ['  ID ', '  title ', '  stock ', 'PRIMARY KEY'], { cols: true, hi: ['th:ID', 'th:title', 'th:stock'] },
      () => Promise.all(elements().map((e, k) => travel(layer, q(`[data-h="el:${e.n}"]`), q(`[data-h="th:${e.n}"]`), `${e.n} ${e.sql}`, { delay: k * 90, duration: 680 }))));
    add('A client creates an entry with <code>POST /Books</code>. The payload reaches the generic service provider.',
      'req', ['POST /Books', '{ '], { payload: true, row: 'pending', vals: { title: o.title }, hi: ['req', 'td:title'] },
      () => travel(layer, q('[data-h="req"]'), q('.de-payload'), esc(payloadPairs().map(([k, v]) => `"${k}": ${v}`).join(', '))));
    if (cuid) {
      add('On CREATE operations, key elements of type UUID are filled in automatically.',
        'common', ['aspect cuid'], { vals: { ...cur.vals, ID: uuid }, log: ['ID: new UUID'], hi: ['td:ID', 'log:0', 'el:ID'] },
        () => travel(layer, q('[data-anchor="runtime"]'), q('[data-h="td:ID"]'), esc(uuid)));
    } else {
      add('Only key elements of type UUID are filled in automatically. This <code>Integer</code> key comes from the payload: <code>ID: 201</code>.',
        'req', ['{ '], { vals: { ...cur.vals, ID: '201' }, log: ['ID: 201 from payload'], hi: ['td:ID', 'log:0', 'el:ID'] },
        () => travel(layer, q('.de-payload'), q('[data-h="td:ID"]'), 'ID: 201'));
    }
    if (o.stock) {
      add('The payload provides <code>stock: 12</code>. Provided values for <code>default</code> elements are written to the database.',
        'req', ['{ '], { vals: { ...cur.vals, stock: '12' }, log: [...cur.log, 'stock: 12 from payload'], hi: ['td:stock', `log:${cur.log.length}`, 'el:stock'] },
        () => travel(layer, q('.de-payload'), q('[data-h="td:stock"]'), 'stock: 12'));
    } else {
      add('No value for <code>stock</code> in the payload, so the default <code>0</code> is filled in.',
        'schema', ['stock'], { vals: { ...cur.vals, stock: '0' }, log: [...cur.log, 'stock: default 0'], hi: ['td:stock', `log:${cur.log.length}`, 'el:stock'] },
        () => travel(layer, q('[data-h="el:stock"]'), q('[data-h="td:stock"]'), 'default 0'));
    }
    add(`The row is written to table <code>${TABLE}</code>, identified by its primary key <code>ID</code>.`,
      'sql', ['PRIMARY KEY'], { row: 'stored', hi: ['td:ID', 'th:ID'], done: true });
    return S;
  }

  const q = (sel) => visual.querySelector(sel);

  // ---------- Draw
  function draw(st) {
    elements().forEach((e) => {
      const row = q(`.de-erow[data-el="${e.n}"]`);
      row.classList.toggle('is-pending', !st.landed.includes(e.n));
      const td = q(`[data-h="td:${e.n}"]`);
      td.textContent = st.vals[e.n] ?? '';
    });
    q('.de-db').classList.toggle('has-columns', !!st.cols);
    const tr = q('.de-table tbody tr');
    tr.classList.toggle('is-hidden', !st.row);
    tr.classList.toggle('is-pending', st.row === 'pending');
    q('.de-count').textContent = st.cols ? (st.row === 'stored' ? '1 row' : '0 rows') : '';
    q('.de-payload').innerHTML = st.payload
      ? `<span class="chip">{ ${payloadPairs().map(([k, v]) => `"${k}": ${esc(v)}`).join(', ')} }</span>`
      : '<span class="de-idle">Waiting for a request</span>';
    q('.de-log').innerHTML = st.log.map((l, i) => `<li data-h="log:${i}">${esc(l)}</li>`).join('');
    visual.querySelectorAll('[data-h]').forEach((el) => el.classList.toggle('is-active', st.hi.includes(el.dataset.h)));
  }

  function keepVisible(st) {
    const td = st.hi.map((h) => h.startsWith('td:') && q(`[data-h="${h}"]`)).find(Boolean);
    if (!td) return;
    const sc = q('.de-scroll'), r = td.getBoundingClientRect(), b = sc.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) sc.scrollLeft += r.left - b.left - 24;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && i > 0 && step.anim) {
      draw({ ...steps[i - 1].st, hi: step.st.hi.filter((h) => !h.startsWith('td:') && !h.startsWith('log:')) });
      code.show(step.file, step.lines);
      keepVisible(step.st);
      await step.anim();
      if (!isCurrent()) return;
    }
    const prev = i > 0 ? steps[i - 1].st : null;
    draw(step.st);
    code.show(step.file, step.lines);
    keepVisible(step.st);
    if (animate) {
      if (step.st.cols && !(prev && prev.cols)) visual.querySelectorAll('.de-table th').forEach((th, k) => appear(th, { delay: k * 40 }));
      if (step.st.row === 'stored' && prev && prev.row !== 'stored') appear(q('.de-table tbody tr'), { from: 'translateY(-14px)', duration: 460 });
      step.st.hi.filter((h) => h.startsWith('td:')).forEach((h) => pulse(q(`[data-h="${h}"]`)));
    }
  }

  function setup() {
    o = read();
    build();
    steps = buildSteps();
    const f = files();
    if (!code) code = codePanel(stage.querySelector('#de-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Entity to table' });
    else player.setSteps(steps);
  }

  keyBtns.forEach((b) => b.addEventListener('click', () => {
    keyBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  }));
  let timer;
  titleIn.addEventListener('input', () => {
    const v = titleIn.value;
    const ok = v.trim().length > 0 && v.length <= 40;
    titleIn.setAttribute('aria-invalid', String(!ok));
    titleHint.textContent = ok ? '' : (v.length > 40 ? 'Up to 40 characters here.' : 'Type a title.');
    clearTimeout(timer);
    if (ok) timer = setTimeout(setup, 350);
  });
  stockBox.addEventListener('change', setup);
  setup();
}
