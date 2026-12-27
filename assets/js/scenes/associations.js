// Scene: requests travel from the browser through the generic service provider into two related tables.
// Managed and unmanaged to-one associations (foreign key author_ID), a to-many association with its backlink
// (expand), and a composition deep insert (UUID key, nested foreign keys). Models from capire guides/domain
// (Associations, Compositions) and cds/cdl (Unmanaged / Managed Associations); requests and runtime behaviour
// from guides/domain (Deep insert) and guides/services/served-ootb (Deep INSERT, Auto-Generated Keys).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const AUTHORS = [{ ID: 12, name: 'Charlotte Brontë' }, { ID: 13, name: 'Emily Brontë' }];
const BOOKS = [{ ID: 201, title: 'Wuthering Heights', author_ID: 13 }, { ID: 207, title: 'Villette', author_ID: 12 }];
const ORDER_ID = 'e8b1c2f4…';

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

function request(o) {
  if (o.mode === 'managed') return `POST .../Books {\n  ID:121, title: 'Jane Eyre', author: {ID:${o.author}}\n}`;
  if (o.mode === 'unmanaged') return `POST .../Books {\n  ID:121, title: 'Jane Eyre', author_ID: ${o.author}\n}`;
  if (o.mode === 'tomany') return `GET .../Authors(${o.author})?$expand=books`;
  const items = [...Array(o.items)].map((_, i) => `    { pos:${i + 1}, descr: 'Item #${i + 1}' }`).join(',\n');
  return `POST .../Orders {\n  title: 'Order #1', Items: [\n${items}\n  ]\n}`;
}

function files(o) {
  return [
    { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: MODEL[o.mode] },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: o.mode === 'composition' ? SQL_ORDERS : SQL_BOOKS, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
    { id: 'req', label: 'request', lang: 'http', code: request(o), caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
  ];
}

function steps(o) {
  const A = o.author, who = AUTHORS.find((a) => a.ID === A);
  const books = (extra = {}) => ({ db: { rows: BOOKS, ...extra.db }, extra: { rows: AUTHORS, ...extra.extra } });

  if (o.mode === 'managed' || o.mode === 'unmanaged') {
    const managed = o.mode === 'managed';
    const sent = managed ? `author: {ID:${A}}` : `author_ID: ${A}`;
    const http = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: ['.../Books {', '  ID:121,', "  title: 'Jane Eyre',", `  ${sent}`, '}'], em: [3], tree: true };
    const g = { user: { ...http, title: 'Sent', em: [] } };
    const data = [['ID', '121'], ['title', "'Jane Eyre'"]];
    const rows = [...BOOKS, { ID: 121, title: 'Jane Eyre', author_ID: A }];
    const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: ['INSERT INTO Books', '(ID, title, author_ID)', 'VALUES (?, ?, ?)', `[121, 'Jane Eyre', ${A}]`], em: [3] };
    return [
      { at: 'user', token: http, tables: books(), code: ['req', [managed ? 'author: {ID' : 'author_ID:']],
        cap: managed ? `Use Associations to capture relationships between entities. A client creates a book that refers to an existing author: <code>author: {ID:${A}}</code>.` : `With an unmanaged association, the client fills the foreign key element directly: <code>author_ID: ${A}</code>.` },
      { at: 'assoc', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, managed ? ['author', `{ID: ${A}}`] : ['author_ID', String(A)]], em: [2] }, ghosts: g, notes: { assoc: managed ? 'Adds author_ID' : 'You declared author_ID' }, tables: books(), thHi: { db: ['author_ID'] }, code: ['cds', [managed ? 'author :' : 'author_ID :']],
        cap: managed ? 'For to-one associations, CDS adds the foreign key element from the target\'s primary key: <code>author_ID</code>. Its name can\'t be changed.' : 'Here you declare the foreign key element yourself, <code>author_ID : type of Authors:ID</code>, and the join condition <code>on author.ID = author_ID</code>.' },
      { at: 'gen', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, ['author_ID', String(A)]], em: [2] }, ghosts: g, notes: { gen: managed ? 'Fills in author_ID' : 'Written as sent' }, tables: books({ extra: { hi: [A] } }), code: ['req', [managed ? 'author: {ID' : 'author_ID:']],
        cap: managed ? `Associations: the runtime fills in foreign keys to existing target entries. <code>{ID:${A}}</code> becomes <code>author_ID = ${A}</code>, pointing at ${esc(who.name)}.` : `<code>author_ID</code> is a plain element, written as sent: <code>${A}</code>.` },
      { at: 'db', token: sql, ghosts: g, active: ['gen'], tables: { db: { rows, fresh: [121], cells: { 121: ['author_ID'] } }, extra: { rows: AUTHORS, hi: [A] } }, code: ['sql', ['author_ID INTEGER']],
        cap: `The new row stores <code>author_ID</code> ${A}. Following <code>author</code> joins on <code>author.ID = author_ID</code>: Jane Eyre leads to ${esc(who.name)}.` },
      { at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['ID', '121'], ['title', "'Jane Eyre'"], ['author_ID', String(A)]] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, tables: { db: { rows }, extra: { rows: AUTHORS } }, code: ['cds', ['author :']],
        cap: managed ? 'One request, one new row, and no new author: an association only refers to an existing entry. Always prefer managed associations for to-one associations.' : 'The same row as with a managed association, but you maintain the foreign key and the on condition yourself.' },
    ];
  }

  if (o.mode === 'tomany') {
    const mine = BOOKS.filter((b) => b.author_ID === A);
    const http = { title: 'HTTP request', meta: 'GET', pill: `GET /Authors(${A})`, lines: [`.../Authors(${A})`, '?$expand=books'], em: [1] };
    const g = { user: { ...http, title: 'Sent', em: [] } };
    const sql = { title: 'SQL', meta: 'to the database', pill: 'SELECT', lines: ['SELECT ID, name', `FROM Authors WHERE ID = ${A}`, '+ SELECT ID, title FROM Books', `  WHERE author_ID = ${A}`], em: [3] };
    const res = [['ID', String(A)], ['name', `'${who.name}'`], 'books: [', ...mine.map((b) => `  { ID: ${b.ID}, title: '${b.title}' }`), ']'];
    return [
      { at: 'user', token: http, tables: books(), code: ['req', ['GET']],
        cap: `A client reads author ${A} with the books expanded: <code>$expand=books</code>.` },
      { at: 'assoc', token: { title: 'req', meta: 'READ', pill: 'req', lines: [['target', `Authors(${A})`], ['expand', 'books']], em: [1] }, ghosts: g, notes: { assoc: 'No column of its own' }, tables: books(), thHi: { db: ['author_ID'] }, code: ['cds', ['books  :']],
        cap: 'To-many associations are unmanaged by nature: <code>books</code> adds no column to <code>Authors</code>. The backlink <code>Books:author</code> owns the foreign key <code>author_ID</code>.' },
      { at: 'gen', token: { title: 'req', meta: 'READ', pill: 'req', lines: [['where', `ID = ${A}`], ['books', `author_ID = ${A}`]], em: [1] }, ghosts: g, notes: { gen: 'Serves READ' }, tables: books(), code: ['cds', ['books  :']],
        cap: `<code>books.author = $self</code> compares the backlink's foreign key with the own primary key, as in <code>books.author.ID = ID</code>.` },
      { at: 'db', token: sql, ghosts: g, active: ['gen'], tables: books({ db: { hi: mine.map((b) => b.ID) }, extra: { hi: [A] } }), code: ['sql', ['author_ID INTEGER']],
        cap: `Author ${A} and the books with <code>author_ID = ${A}</code> light up: ${mine.map((b) => esc(b.title)).join(', ')}.` },
      { at: 'db:back', token: { title: 'Result', meta: '1 author', pill: 'result', lines: res, tree: true }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, active: ['gen'], tables: books(), code: ['req', ['$expand=books']],
        cap: 'The books come back nested inside their author: a deep read along the association.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res, tree: true }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, tables: books(), code: ['req', ['GET']],
        cap: `The client gets ${esc(who.name)} with ${mine.length} book${mine.length === 1 ? '' : 's'}. Reading changed nothing in either table.` },
    ];
  }

  // composition: deep insert
  const n = o.items;
  const items = [...Array(n)].map((_, i) => ({ order_ID: ORDER_ID, pos: i + 1, descr: `Item #${i + 1}` }));
  const http = { title: 'HTTP request', meta: 'POST', pill: 'POST /Orders', lines: ['.../Orders {', "  title: 'Order #1',", '  Items: [', ...items.map((it) => `    { pos:${it.pos},\u00a0descr: '${it.descr}' }`), '  ]', '}'], tree: true };
  const g = { user: { ...http, title: 'Sent' } };
  const orders = (extra = {}) => ({ db: { rows: [], empty: 'No orders yet', ...extra.db }, extra: { rows: [], empty: 'No items yet', ...extra.extra } });
  const order = { ID: ORDER_ID, title: 'Order #1' };
  const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: ['INSERT INTO Orders', '(ID, title)', 'VALUES (?, ?)', 'INSERT INTO OrderItems', '(order_ID, pos, descr)', `VALUES (?, ?, ?) ×${n}`] };
  return [
    { at: 'user', token: http, tables: orders(), code: ['req', ['POST']],
      cap: `Compositions represent contained-in relationships. Deep insert: one request creates an order with ${n} item${n === 1 ? '' : 's'} inside it.` },
    { at: 'keys', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [['ID', ORDER_ID], ['title', "'Order #1'"], ['Items', `${n} entr${n === 1 ? 'y' : 'ies'}`]], em: [0] }, ghosts: g, notes: { keys: 'New UUID' }, tables: orders(), code: ['cds', ['key ID : UUID']],
      cap: 'On CREATE operations, key elements of type UUID are filled in automatically: <code>Orders.ID</code> gets a new uuid.' },
    { at: 'deep', token: { title: 'req.data.Items', meta: `${n} entr${n === 1 ? 'y' : 'ies'}`, pill: 'Items', lines: items.map((it) => `{ order_ID: ${ORDER_ID}, pos: ${it.pos} }`), em: items.map((_, i) => i) }, ghosts: g, notes: { deep: 'Fills in order_ID' }, tables: orders(), thHi: { extra: ['order_ID'] }, code: ['cds', ['key order']],
      cap: 'On deep inserts, foreign keys of newly created nested objects are filled in: each item\'s <code>order_ID</code> refers to the parent.' },
    { at: 'db', token: sql, ghosts: g, active: ['deep'], tables: { db: { rows: [order], fresh: [ORDER_ID] }, extra: { rows: items, fresh: items.map((it) => it.pos) } }, code: ['sql', ['CREATE TABLE OrderItems']],
      cap: `Compositions: the runtime deeply creates entries in target entities. One request, ${1 + n} rows: the order and its items, linked by <code>order_ID</code>.` },
    { at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['ID', ORDER_ID], ['title', "'Order #1'"], ['Items', `${n} entr${n === 1 ? 'y' : 'ies'}`]] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows: [order] }, extra: { rows: items } }, code: ['cds', ['Items :']],
      cap: 'The items are fully dependent objects of the order: deleting this order would delete its items too, a cascaded delete of all nested children.' },
  ];
}

// a second table in the same database card, drawn with the flow's own table look
function addExtraTable(host, flow, spec) {
  const db = host.querySelector('.fl-db');
  const el = document.createElement('div');
  el.className = 'fl-table as-extra';
  el.innerHTML = `<div class="fl-table-name"><code>${esc(spec.name)}</code><span class="fl-table-count"></span></div>
    <div class="fl-scroll" tabindex="0" role="region" aria-label="Table ${esc(spec.name)}, scrolls sideways"><table><thead><tr>${spec.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  db.appendChild(el);
  const render = (ts = {}) => {
    const rows = ts.rows ?? spec.rows;
    const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String);
    el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
      const k = String(r[spec.key]);
      const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh'].filter(Boolean).join(' ');
      return `<tr${cls ? ` class="${cls}"` : ''}>${spec.columns.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`;
    }).join('') : `<tr class="fl-empty"><td colspan="${spec.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
    el.querySelector('.fl-table-count').textContent = `${rows.length} row${rows.length === 1 ? '' : 's'}`;
  };
  const set = flow.set.bind(flow);
  flow.set = (st) => {
    set(st);
    render(st.tables?.extra);
    host.querySelectorAll('.fl-table th').forEach((th) => th.classList.remove('is-hi'));
    const mark = (scope, cols) => (cols || []).forEach((c) => [...scope.querySelectorAll('th')].find((th) => th.textContent === c)?.classList.add('is-hi'));
    mark(host.querySelector('[data-table="db"]'), st.thHi?.db);
    mark(el, st.thHi?.extra);
  };
}

// let the main table scroll sideways inside its card, while the table name stays put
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

export function mountAssociations(stage) {
  const host = stage.querySelector('#as-flow');
  const modeBtns = [...stage.querySelectorAll('#as-mode button')];
  const authorField = stage.querySelector('#as-author-f');
  const itemsField = stage.querySelector('#as-items-f');
  const authorBtns = [...stage.querySelectorAll('#as-author button')];
  const itemBtns = [...stage.querySelectorAll('#as-items button')];
  let o, S, flow, code, player;

  const pressed = (list, attr) => list.find((b) => b.getAttribute('aria-pressed') === 'true').dataset[attr];
  const read = () => ({ mode: pressed(modeBtns, 'mode'), author: +pressed(authorBtns, 'author'), items: +pressed(itemBtns, 'items') });

  function makeFlow() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const comp = o.mode === 'composition';
    const stations = {
      managed: [{ id: 'assoc', title: 'author', code: 'Association to Authors' }, { id: 'gen', title: 'on CREATE', code: 'generic handler' }],
      unmanaged: [{ id: 'assoc', title: 'author', code: 'on author.ID = author_ID' }, { id: 'gen', title: 'on CREATE', code: 'generic handler' }],
      tomany: [{ id: 'assoc', title: 'books', code: 'on books.author = $self' }, { id: 'gen', title: 'on READ', code: 'generic handler' }],
      composition: [{ id: 'keys', title: 'keys', code: 'key ID : UUID' }, { id: 'deep', title: 'deep insert', code: 'Composition of many' }],
    }[o.mode];
    flow = new Flow(host, {
      label: comp ? 'A deep insert travelling into the Orders and OrderItems tables' : 'A request travelling into the Books and Authors tables',
      actors: [
        { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190 },
        { id: 'srv', kind: 'service', title: 'Service provider', sub: 'generic handlers', grow: 2.1, stations },
        { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2, min: 280, inCaption: 'SQL in', outCaption: o.mode === 'tomany' ? 'Rows out' : 'Stored',
          table: comp
            ? { name: 'Orders', key: 'ID', columns: ['ID', 'title'], rows: [] }
            : { name: 'Books', key: 'ID', columns: ['ID', 'title', 'author_ID'], rows: BOOKS } },
      ],
    });
    wrapTables(host);
    addExtraTable(host, flow, comp
      ? { name: 'OrderItems', key: 'pos', columns: ['order_ID', 'pos', 'descr'], rows: [] }
      : { name: 'Authors', key: 'ID', columns: ['ID', 'name'], rows: AUTHORS });
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(play) {
    o = read();
    authorField.hidden = o.mode === 'composition';
    itemsField.hidden = o.mode !== 'composition';
    makeFlow();
    S = steps(o);
    flow.reserve(S);
    const f = files(o);
    if (!code) code = codePanel(stage.querySelector('#as-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'Relationship flow' });
    else player.setSteps(caps);
    if (play && !reducedMotion()) player.play();
  }

  [modeBtns, authorBtns, itemBtns].forEach((list) => list.forEach((b) => b.addEventListener('click', () => {
    list.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup(true);
  })));
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
