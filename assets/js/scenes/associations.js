// Scene: managed and unmanaged to-one associations, to-many associations with a backlink, and a composition deep insert.
// Models from capire guides/domain (Associations, Compositions) and cds/cdl (Unmanaged / Managed Associations);
// requests and runtime behaviour from guides/services/served-ootb (Deep INSERT, Auto-Generated Keys).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const NS = 'http://www.w3.org/2000/svg';

const AUTHORS = [{ ID: '12', name: 'Charlotte Brontë' }, { ID: '13', name: 'Emily Brontë' }];
const BOOKS = [{ ID: '201', title: 'Wuthering Heights', author_ID: '13' }, { ID: '207', title: 'Villette', author_ID: '12' }];

const MODEL = {
  managed: `entity Books {
  key ID : Integer;
  title  : String;
  author : Association to Authors;
}

entity Authors {
  key ID : Integer;
  name   : String;
}`,
  unmanaged: `entity Books {
  key ID : Integer;
  title  : String;
  author : Association to Authors on author.ID = author_ID;
  author_ID : type of Authors:ID;
}

entity Authors {
  key ID : Integer;
  name   : String;
}`,
  tomany: `entity Books {
  key ID : Integer;
  title  : String;
  author : Association to Authors;
}

entity Authors {
  key ID : Integer;
  name   : String;
  books  : Association to many Books on books.author = $self;
}`,
  composition: `entity Orders {
  key ID : UUID;
  title : String;
  Items : Composition of many OrderItems on Items.order = $self;
}

entity OrderItems {
  key order : Association to Orders;
  key pos : Integer;
  descr: String;
}`,
};

const SQL_BOOKS = `CREATE TABLE Books (
  ID INTEGER,
  title NVARCHAR(255),
  author_ID INTEGER,
  PRIMARY KEY(ID)
);

CREATE TABLE Authors (
  ID INTEGER,
  name NVARCHAR(255),
  PRIMARY KEY(ID)
);`;
const SQL_ORDERS = `CREATE TABLE Orders (
  ID NVARCHAR(36),
  title NVARCHAR(255),
  PRIMARY KEY(ID)
);

CREATE TABLE OrderItems (
  order_ID NVARCHAR(36),
  pos INTEGER,
  descr NVARCHAR(255),
  PRIMARY KEY(order_ID, pos)
);`;

const MODES = {
  managed: { pick: 'author' },
  unmanaged: { pick: 'author' },
  tomany: { pick: 'author' },
  composition: { pick: 'items' },
};

export function mountAssociations(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const modeBtns = [...stage.querySelectorAll('#as-mode button')];
  const authorField = stage.querySelector('#as-author-f');
  const itemsField = stage.querySelector('#as-items-f');
  const authorBtns = [...stage.querySelectorAll('#as-author button')];
  const itemBtns = [...stage.querySelectorAll('#as-items button')];
  let o, steps, code, player, current;

  const pressed = (list, attr) => list.find((b) => b.getAttribute('aria-pressed') === 'true').dataset[attr];
  const read = () => ({ mode: pressed(modeBtns, 'mode'), author: pressed(authorBtns, 'author'), items: +pressed(itemBtns, 'items') });
  const q = (sel) => visual.querySelector(sel);
  const cell = (t, r, c) => q(`[data-h="${t}:${r}:${c}"]`);

  function request() {
    if (o.mode === 'managed') return `POST .../Books {\n  ID:121, title: 'Jane Eyre', author: {ID:${o.author}}\n}`;
    if (o.mode === 'unmanaged') return `POST .../Books {\n  ID:121, title: 'Jane Eyre', author_ID: ${o.author}\n}`;
    if (o.mode === 'tomany') return `GET .../Authors(${o.author})?$expand=books`;
    const items = [...Array(o.items)].map((_, i) => `    { pos:${i + 1}, descr: 'Item #${i + 1}' }`).join(',\n');
    return `POST .../Orders {\n  title: 'Order #1', Items: [\n${items}\n  ]\n}`;
  }

  function files() {
    return [
      { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: MODEL[o.mode] },
      { id: 'sql', label: 'schema.sql', lang: 'sql', code: o.mode === 'composition' ? SQL_ORDERS : SQL_BOOKS, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
      { id: 'req', label: 'request', lang: 'http', code: request(), caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
    ];
  }

  // ---------- tables
  function booksTables() {
    return {
      A: { name: 'Authors', cols: [{ n: 'ID', key: true }, { n: 'name' }], rows: AUTHORS.map((a) => ({ id: a.ID, v: { ...a } })) },
      B: { name: 'Books', cols: [{ n: 'ID', key: true }, { n: 'title' }, { n: 'author_ID', fk: true, pending: o.mode !== 'tomany' }], rows: BOOKS.map((b) => ({ id: b.ID, v: { ...b } })) },
    };
  }
  function orderTables() {
    return {
      A: { name: 'Orders', cols: [{ n: 'ID', key: true }, { n: 'title' }], rows: [] },
      B: { name: 'OrderItems', cols: [{ n: 'order_ID', key: true, fk: true, pending: true }, { n: 'pos', key: true }, { n: 'descr' }], rows: [] },
    };
  }
  const clone = (t) => JSON.parse(JSON.stringify(t));

  function build() {
    const chip = {
      managed: 'author : Association to Authors',
      unmanaged: 'author : Association to Authors on author.ID = author_ID',
      tomany: 'books : Association to many Books on books.author = $self',
      composition: 'Items : Composition of many OrderItems on Items.order = $self',
    }[o.mode];
    const owner = { managed: 'Books', unmanaged: 'Books', tomany: 'Authors', composition: 'Orders' }[o.mode];
    visual.querySelector('.as-body').innerHTML = `
      <div class="as-top">
        <div class="card as-model">
          <div class="card-title"><code>entity ${owner}</code><span>${o.mode === 'composition' ? 'composition' : 'association'}</span></div>
          <span class="chip" data-h="assoc">${esc(chip)}</span>
          ${o.mode === 'unmanaged' ? '<span class="chip" data-h="fkel">author_ID : type of Authors:ID</span>' : ''}
          ${o.mode === 'composition' ? '<span class="chip" data-h="back">OrderItems: key order : Association to Orders</span>' : ''}
          ${o.mode === 'tomany' ? '<span class="chip" data-h="back">Books: author : Association to Authors</span>' : ''}
        </div>
        <div class="ghost-card as-client">
          <div class="as-label">Client</div>
          <span class="chip as-req" data-h="req">${esc(request())}</span>
        </div>
      </div>
      <div class="as-tables">
        <div class="as-t" data-t="A"></div>
        <div class="as-t" data-t="B"></div>
        <svg class="as-links" aria-hidden="true"></svg>
      </div>
      <div class="card as-result" ${o.mode === 'tomany' ? '' : 'hidden'}>
        <div class="card-title"><code>Authors(${o.author}).books</code><span>result</span></div>
        <div class="as-result-body"></div>
      </div>`;
  }

  function tableHtml(key, t, st) {
    const cols = t.cols.filter((c) => !c.hidden);
    return `
      <div class="as-t-label"><span>Table <code>${t.name}</code></span><span>${t.rows.filter((r) => !r.pending).length} ${t.rows.filter((r) => !r.pending).length === 1 ? 'row' : 'rows'}</span></div>
      <table class="as-table">
        <thead><tr>${cols.map((c) => `<th data-h="${key}:th:${c.n}" class="${c.pending ? 'is-pending' : ''}${c.fk ? ' is-fk' : ''}"><span>${c.n}</span>${c.key || c.fk ? `<small>${[c.key && 'key', c.fk && 'foreign key'].filter(Boolean).join(', ')}</small>` : ''}</th>`).join('')}</tr></thead>
        <tbody>${t.rows.map((r) => `<tr class="${r.pending ? 'is-pending' : ''}${r.dim ? ' is-dim' : ''}">${cols.map((c) => `<td data-h="${key}:${r.id}:${c.n}" class="${c.pending ? 'is-pending' : ''}">${esc(r.v[c.n] ?? '')}</td>`).join('')}</tr>`).join('')}
        ${t.rows.length ? '' : `<tr class="as-empty"><td colspan="${cols.length}">No rows</td></tr>`}</tbody>
      </table>
      ${t.note ? `<p class="as-t-note" data-h="${key}:note">${t.note}</p>` : ''}`;
  }

  // ---------- Steps
  function buildSteps() {
    const S = [];
    let cur = { tables: o.mode === 'composition' ? orderTables() : booksTables(), links: [], hi: [], result: null };
    const add = (caption, file, lines, mutate, anim) => {
      const next = { ...cur, tables: clone(cur.tables), links: [], hi: [] };
      mutate(next);
      cur = next;
      S.push({ caption, file, lines, st: cur, anim });
    };
    const B = (st) => st.tables.B, A = (st) => st.tables.A;
    const col = (t, n) => t.cols.find((c) => c.n === n);

    if (o.mode === 'managed' || o.mode === 'unmanaged') {
      const managed = o.mode === 'managed';
      add(managed
        ? 'Use Associations to capture relationships between entities. <code>Books:author</code> is a managed association.'
        : 'Unmanaged associations specify arbitrary join conditions in their <code>on</code> clause, which refer to available foreign key elements.',
      'cds', ['author :'], (s) => { s.hi = ['assoc']; });
      add(managed
        ? 'For to-one associations, CDS adds the foreign key element from the target\'s primary key: <code>author_ID</code>. Its name can\'t be changed.'
        : 'Here you declare the foreign key element yourself: <code>author_ID : type of Authors:ID</code>.',
      managed ? 'sql' : 'cds', managed ? ['author_ID'] : ['author_ID :'], (s) => { col(B(s), 'author_ID').pending = false; s.hi = managed ? ['A:th:ID', 'B:th:author_ID'] : ['fkel', 'B:th:author_ID']; },
      () => travel(layer, managed ? q('[data-h="A:th:ID"]') : q('[data-h="fkel"]'), q('[data-h="B:th:author_ID"]'), 'author_ID'));
      add(managed
        ? `A client creates a Book that refers to an existing Author: <code>author: {ID:${o.author}}</code>.`
        : `With an unmanaged association, the client fills the foreign key element directly: <code>author_ID: ${o.author}</code>.`,
      'req', ['POST', 'ID:121'], (s) => { B(s).rows.push({ id: '121', pending: true, v: { ID: '121', title: 'Jane Eyre' } }); s.hi = ['req', 'B:121:ID', 'B:121:title']; },
      () => travel(layer, q('[data-h="req"]'), cell('B', '121', 'title'), "ID:121, title: 'Jane Eyre'"));
      add(managed
        ? `Associations are handled differently from compositions in inserts: the runtime fills in the foreign key to the existing target entry, <code>author_ID = ${o.author}</code>.`
        : `<code>author_ID</code> is a plain element, written as sent: <code>${o.author}</code>.`,
      'req', ['ID:121'], (s) => { B(s).rows.at(-1).v.author_ID = o.author; s.hi = ['B:121:author_ID']; },
      () => travel(layer, q('[data-h="req"]'), cell('B', '121', 'author_ID'), `author_ID: ${o.author}`));
      add(managed
        ? `Following <code>author</code> joins on the added condition, <code>author.ID = author_ID</code>: Jane Eyre leads to Author ${o.author}.`
        : `The association's name, <code>author</code>, is the alias for the joined target: <code>author.ID = author_ID</code> leads to Author ${o.author}.`,
      'cds', ['author :'], (s) => { B(s).rows.at(-1).pending = false; s.links = [[`B:121:author_ID`, `A:${o.author}:ID`, true]]; s.hi = ['assoc', 'B:121:author_ID', `A:${o.author}:ID`]; });
    }

    if (o.mode === 'tomany') {
      add('Add the <code>many</code> qualifier for a to-many cardinality. When targeting databases, add an <code>on</code> condition.',
        'cds', ['books  :'], (s) => { s.hi = ['assoc']; });
      add('To-many associations are unmanaged by nature: no column is added to <code>Authors</code>. The backlink <code>Books:author</code> owns the foreign key <code>author_ID</code>.',
        'sql', ['CREATE TABLE Authors', 'author_ID'], (s) => { A(s).note = 'No column for books'; s.hi = ['back', 'A:note', 'B:th:author_ID']; });
      add(`A client reads Author ${o.author} with the books expanded.`,
        'req', ['GET'], (s) => { s.hi = ['req', `A:${o.author}:ID`]; },
        () => travel(layer, q('[data-h="req"]'), cell('A', o.author, 'ID'), `Authors(${o.author})`));
      const mine = BOOKS.filter((b) => b.author_ID === o.author);
      add(`<code>books.author = $self</code> compares the backlink's foreign key with the own primary key, as in <code>books.author.ID = ID</code>: rows with <code>author_ID = ${o.author}</code> match.`,
        'cds', ['books  :'], (s) => {
          B(s).rows.forEach((r) => { r.dim = r.v.author_ID !== o.author; });
          s.links = mine.map((b) => [`B:${b.ID}:author_ID`, `A:${o.author}:ID`, true]);
          s.hi = ['assoc', `A:${o.author}:ID`, ...mine.map((b) => `B:${b.ID}:author_ID`)];
        });
      add(`The expanded result: ${mine.map((b) => esc(b.title)).join(', ')}.`,
        'req', ['GET'], (s) => { s.result = mine.map((b) => ({ ID: b.ID, title: b.title })); s.links = cur.links; s.hi = ['result']; });
    }

    if (o.mode === 'composition') {
      const uuid = (crypto.randomUUID && crypto.randomUUID()) || '3f1c6e9a-2b7d-4c55-9e0a-8d1f4b6a2c71';
      add('Compositions represent contained-in relationships: <code>Orders:Items</code> refers to <code>OrderItems</code>, whose entries are fully dependent objects of <code>Orders</code>.',
        'cds', ['Items :'], (s) => { s.hi = ['assoc']; });
      add('<code>Items</code> adds no column to <code>Orders</code>. The backlink <code>key order : Association to Orders</code> adds the foreign key <code>order_ID</code>, part of the child\'s primary key.',
        'sql', ['order_ID NVARCHAR', 'PRIMARY KEY(order_ID'], (s) => { col(B(s), 'order_ID').pending = false; s.hi = ['back', 'B:th:order_ID']; },
        () => travel(layer, q('[data-h="back"]'), q('[data-h="B:th:order_ID"]'), 'order_ID'));
      add(`Deep INSERT: one request creates the parent with ${o.items} child ${o.items === 1 ? 'entry' : 'entries'}.`,
        'req', ['POST', "title: 'Order #1'"], (s) => {
          A(s).rows.push({ id: 'o1', pending: true, v: { title: 'Order #1' } });
          s.hi = ['req', 'A:o1:title'];
        },
        () => travel(layer, q('[data-h="req"]'), cell('A', 'o1', 'title'), "title: 'Order #1'"));
      add('On CREATE operations, key elements of type UUID are filled in automatically: <code>Orders.ID</code> gets a new uuid.',
        'cds', ['key ID : UUID'], (s) => { A(s).rows[0].v.ID = uuid; A(s).rows[0].pending = false; s.hi = ['A:o1:ID'] ; },
        () => travel(layer, q('[data-h="req"]'), cell('A', 'o1', 'ID'), esc(uuid)));
      add('Compositions: the runtime deeply creates entries in the target entity, one row per item.',
        'req', [...Array(o.items)].map((_, i) => `pos:${i + 1}`), (s) => {
          for (let i = 1; i <= o.items; i++) B(s).rows.push({ id: `i${i}`, pending: true, v: { pos: String(i), descr: `Item #${i}` } });
          s.hi = [...Array(o.items)].flatMap((_, i) => [`B:i${i + 1}:pos`, `B:i${i + 1}:descr`]);
        },
        () => Promise.all([...Array(o.items)].map((_, i) => travel(layer, q('[data-h="req"]'), cell('B', `i${i + 1}`, 'descr'), `{ pos:${i + 1}, descr: 'Item #${i + 1}' }`, { delay: i * 140 }))));
      add('On deep inserts, foreign keys of newly created nested objects are filled in: each <code>OrderItems.order.ID</code> refers to the parent.',
        'cds', ['key order'], (s) => {
          B(s).rows.forEach((r) => { r.v.order_ID = uuid; r.pending = false; });
          s.links = B(s).rows.map((r) => [`B:${r.id}:order_ID`, 'A:o1:ID', true]);
          s.hi = ['A:o1:ID', ...B(s).rows.map((r) => `B:${r.id}:order_ID`)];
        },
        () => Promise.all([...Array(o.items)].map((_, i) => travel(layer, cell('A', 'o1', 'ID'), cell('B', `i${i + 1}`, 'order_ID'), 'order_ID', { delay: i * 120 }))));
      add(`One request, ${1 + o.items} rows. Deleting this order would delete its items too: a cascaded delete of all nested children.`,
        'cds', ['Items :'], (s) => { s.links = cur.links.map(([a, b]) => [a, b, false]); s.hi = ['assoc']; });
    }
    return S;
  }

  // ---------- Draw
  function draw(st) {
    current = st;
    ['A', 'B'].forEach((k) => { q(`.as-t[data-t="${k}"]`).innerHTML = tableHtml(k, st.tables[k], st); });
    const res = q('.as-result-body');
    if (res) res.innerHTML = st.result
      ? `<ul class="as-list" data-h="result">${st.result.map((r) => `<li><code>{ ID: ${r.ID}, title: '${esc(r.title)}' }</code></li>`).join('')}</ul>`
      : '<span class="as-idle">Not read yet</span>';
    visual.querySelectorAll('[data-h]').forEach((el) => el.classList.toggle('is-active', st.hi.includes(el.dataset.h)));
    drawLinks();
  }

  function drawLinks() {
    const svg = q('.as-links');
    if (!svg || !current) return;
    const box = q('.as-tables').getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.setAttribute('width', box.width);
    svg.setAttribute('height', box.height);
    svg.innerHTML = '';
    const stacked = q('.as-t[data-t="B"]').getBoundingClientRect().top > q('.as-t[data-t="A"]').getBoundingClientRect().bottom - 4;
    current.links.forEach(([from, to, hot]) => {
      const a = q(`[data-h="${from}"]`), b = q(`[data-h="${to}"]`);
      if (!a || !b) return;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      let d, p1, p2;
      const ta = a.closest('tr').getBoundingClientRect(), tb = b.closest('tr').getBoundingClientRect();
      if (stacked) {
        // child row (below) to target row (above): curve outside the tables, on the left
        p1 = [ta.left - box.left, ra.top - box.top + ra.height / 2];
        p2 = [tb.left - box.left, rb.top - box.top + rb.height / 2];
        const x = Math.max(2, Math.min(p1[0], p2[0]) - 18);
        d = `M${p1[0]} ${p1[1]} C ${x} ${p1[1]}, ${x} ${p2[1]}, ${p2[0]} ${p2[1]}`;
      } else {
        // through the gap between the tables: from the row's left edge to the target row's right edge
        p1 = [ta.left - box.left, ta.top - box.top + ta.height / 2];
        p2 = [tb.right - box.left, tb.top - box.top + tb.height / 2];
        const mx = (p1[0] + p2[0]) / 2;
        d = `M${p1[0]} ${p1[1]} C ${mx} ${p1[1]}, ${mx} ${p2[1]}, ${p2[0]} ${p2[1]}`;
      }
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', `as-link${hot ? ' is-hot' : ''}`);
      svg.appendChild(path);
      [p1, p2].forEach((p) => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); c.setAttribute('r', 3.5);
        c.setAttribute('class', `as-dot${hot ? ' is-hot' : ''}`);
        svg.appendChild(c);
      });
    });
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && i > 0 && step.anim) {
      draw({ ...steps[i - 1].st, hi: step.st.hi.filter((h) => !/^[AB]:(?!th)/.test(h)) });
      code.show(step.file, step.lines);
      await step.anim();
      if (!isCurrent()) return;
    }
    const prev = i > 0 ? steps[i - 1].st : null;
    draw(step.st);
    code.show(step.file, step.lines);
    if (animate && prev) {
      ['A', 'B'].forEach((k) => {
        const before = new Set(prev.tables[k].rows.map((r) => r.id));
        step.st.tables[k].rows.forEach((r) => { if (!before.has(r.id)) appear(q(`[data-h="${k}:${r.id}:${step.st.tables[k].cols[step.st.tables[k].cols.length - 1].n}"]`)?.parentElement, { from: 'translateY(-10px)' }); });
      });
      step.st.hi.filter((h) => /^[AB]:/.test(h)).forEach((h) => pulse(q(`[data-h="${h}"]`)));
      const svg = q('.as-links');
      if (step.st.links.length && !prev.links.length && svg) appear(svg, { from: 'none', duration: 420 });
    }
  }

  function setup() {
    o = read();
    authorField.hidden = MODES[o.mode].pick !== 'author';
    itemsField.hidden = MODES[o.mode].pick !== 'items';
    build();
    steps = buildSteps();
    const f = files();
    if (!code) code = codePanel(stage.querySelector('#as-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Associations' });
    else player.setSteps(steps);
  }

  const seg = (list) => list.forEach((b) => b.addEventListener('click', () => {
    list.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  }));
  seg(modeBtns); seg(authorBtns); seg(itemBtns);
  new ResizeObserver(() => drawLinks()).observe(visual);
  setup();
}
