// Scene: requests travel from the browser through the generic service provider into two related tables.
// Managed and unmanaged to-one associations (foreign key <assoc>_ID), a to-many association with its backlink
// (expand), and a composition deep insert (UUID key, nested foreign keys). Models from capire guides/domain
// (Associations, Compositions) and cds/cdl (Unmanaged / Managed Associations); requests and runtime behaviour
// from guides/domain (Deep insert) and guides/services/served-ootb (Deep INSERT, Auto-Generated Keys).
// The lab adds @assert.target (guides/services/constraints) and database foreign key constraints with
// cds.features.assert_integrity = db (guides/databases/cdl-to-ddl#database-constraints).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const CAP = 'https://cap.cloud.sap/docs/';
const J = (o) => JSON.stringify(o, null, 2); // a request body as the lab shows it
const IDENT = /^[A-Za-z_]\w*$/;

const AUTHORS = [{ ID: 12, name: 'Charlotte Brontë' }, { ID: 13, name: 'Emily Brontë' }];
const BOOKS = [{ ID: 201, title: 'Wuthering Heights', author_ID: 13 }, { ID: 207, title: 'Villette', author_ID: 12 }];
const ORDER_ID = 'e8b1c2f4…';

// o: { mode, name, fk, onText, author, exists, target, integrity, id, title, expand, items: [{pos, descr}] }
const base = (o) => ({ name: 'author', fk: 'author_ID', target: false, integrity: false, id: 121, title: 'Jane Eyre', expand: true, items: [], ...o });

function modelOf(o) {
  if (o.mode === 'managed') return `entity Books {
  key ID : Integer;
  title  : String;
  ${o.name} : Association to Authors${o.target ? ' @assert.target' : ''};
}

entity Authors {
  key ID : Integer;
  name   : String;
}`;
  if (o.mode === 'unmanaged') return `entity Books {
  key ID : Integer;
  title  : String;
  ${o.name} : Association to Authors on ${o.onText};
  ${o.fk} : type of Authors:ID;
}

entity Authors {
  key ID : Integer;
  name   : String;
}`;
  if (o.mode === 'tomany') return `entity Books {
  key ID : Integer;
  title  : String;
  author : Association to Authors;
}

entity Authors {
  key ID : Integer;
  name   : String;
  books  : Association to many Books on ${o.onText || 'books.author = $self'};
}`;
  return `entity Orders {
  key ID : UUID;
  title : String;
  Items : Composition of many OrderItems on Items.order = $self;
}

entity OrderItems {
  key order : Association to Orders;
  key pos : Integer;
  descr: String;
}`;
}

function sqlOf(o) {
  if (o.mode === 'composition') return `CREATE TABLE Orders (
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
  const fk = o.mode === 'tomany' ? 'author_ID' : o.fk;
  const cons = o.integrity ? `,
  CONSTRAINT Books_${o.name}
   FOREIGN KEY(${fk})
   REFERENCES Authors(ID)
   ON UPDATE RESTRICT
   ON DELETE RESTRICT
   VALIDATED
   ENFORCED
   INITIALLY DEFERRED` : '';
  return `CREATE TABLE Books (
  ID INTEGER,
  title NVARCHAR(255),
  ${fk} INTEGER,
  PRIMARY KEY(ID)${cons}
);

CREATE TABLE Authors (
  ID INTEGER,
  name NVARCHAR(255),
  PRIMARY KEY(ID)
);`;
}

function request(o) {
  if (o.mode === 'managed') return `POST .../Books {\n  ID:${o.id}, title: '${o.title}', ${o.name}: {ID:${o.author}}\n}`;
  if (o.mode === 'unmanaged') return `POST .../Books {\n  ID:${o.id}, title: '${o.title}', ${o.fk}: ${o.author}\n}`;
  if (o.mode === 'tomany') return `GET .../Authors(${o.author})${o.expand ? '?$expand=books' : ''}`;
  const items = o.items.map((it) => `    { pos:${it.pos}, descr: '${it.descr}' }`).join(',\n');
  return `POST .../Orders {\n  title: '${o.title}', Items: [\n${items}\n  ]\n}`;
}

function files(o) {
  return [
    { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: modelOf(o) },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: sqlOf(o), caption: o.integrity ? 'With cds.features.assert_integrity = db, as in capire\'s Database Constraints example.' : 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
    { id: 'req', label: 'request', lang: 'http', code: request(o), caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
  ];
}

function steps(o) {
  o = base(o);
  const A = o.author, who = AUTHORS.find((a) => a.ID === A);
  const fkCol = o.mode === 'unmanaged' ? o.fk : `${o.name}_ID`;
  const bookRows = (rows) => rows.map((b) => ({ ID: b.ID, title: b.title, [fkCol]: b.author_ID }));
  const books = (extra = {}) => ({ db: { rows: bookRows(BOOKS), ...extra.db }, extra: { rows: AUTHORS, ...extra.extra } });

  if (o.mode === 'managed' || o.mode === 'unmanaged') {
    const managed = o.mode === 'managed';
    const sent = managed ? `${o.name}: {ID:${A}}` : `${o.fk}: ${A}`;
    const http = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: ['.../Books {', `  ID:${o.id},`, `  title: '${o.title}',`, `  ${sent}`, '}'], em: [3], tree: true };
    const g = { user: { ...http, title: 'Sent', em: [] } };
    const data = [['ID', String(o.id)], ['title', `'${o.title}'`]];
    const S = [];
    S.push({ at: 'user', token: http, tables: books(), code: ['req', [managed ? `${o.name}: {ID` : `${o.fk}:`]],
      cap: managed ? `Use Associations to capture relationships between entities. A client creates a book that refers to an author: <code>${esc(o.name)}: {ID:${A}}</code>.` : `With an unmanaged association, the client fills the foreign key element directly: <code>${esc(o.fk)}: ${A}</code>.`,
      simple: `The browser sends a new book and says which author it belongs to: number ${A}.` });
    S.push({ at: 'assoc', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, managed ? [o.name, `{ID: ${A}}`] : [o.fk, String(A)]], em: [2] }, ghosts: g, notes: { assoc: managed ? `Adds ${fkCol}` : `You declared ${o.fk}` }, tables: books(), thHi: { db: [fkCol] }, code: ['cds', [managed ? `${o.name} :` : `${o.fk} :`]],
      cap: managed ? `For to-one associations, CDS adds the foreign key element from the target's primary key: <code>${esc(fkCol)}</code>. The names of the automatically added foreign key elements cannot be changed: here it is the association's name, an underscore and the target's key <code>ID</code>.` : `Here you declare the foreign key element yourself, <code>${esc(o.fk)} : type of Authors:ID</code>, and the join condition <code>on ${esc(o.onText)}</code>.`,
      simple: managed ? `CAP adds a hidden column, <code>${esc(fkCol)}</code>, to remember the author's number.` : `You wrote the column <code>${esc(o.fk)}</code> yourself, and the rule that links it to the author.` });
    if (managed && o.target) {
      if (!who) {
        S.push({ at: 'gen', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, [fkCol, String(A)]], em: [2] }, ghosts: g, notes: { gen: '@assert.target: no author ' + A }, tables: books({ extra: { hi: [] } }), code: ['cds', ['@assert.target']],
          cap: `<code>@assert.target</code> checks whether the target entity referenced by the association exists. There is no author ${A}.`,
          simple: `CAP looks for author number ${A} and can't find one.` });
        S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: '400 Bad Request', pill: '400', lines: ['{"error": {', '  "code": "400",', '  "message":', '   "Value doesn\'t exist",', `  "target": "${fkCol}"`, '}}'] }, ghosts: g, dim: [], notes: { gen: 'Rejected' }, tables: books(), code: ['cds', ['@assert.target']],
          cap: 'The check runs on the application service layer before the custom application handlers are called. The client gets an error response, and nothing is written.',
          simple: 'The browser gets an error: that author doesn\'t exist. Nothing is saved.' });
        return { steps: S, outcome: '400 Bad Request: Value doesn\'t exist' };
      }
    }
    const rows = [...BOOKS, { ID: o.id, title: o.title, author_ID: A }];
    S.push({ at: 'gen', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, [fkCol, String(A)]], em: [2] }, ghosts: g, notes: { gen: managed ? `Fills in ${fkCol}` : 'Written as sent' }, tables: books({ extra: { hi: who ? [A] : [] } }), code: ['req', [managed ? `${o.name}: {ID` : `${o.fk}:`]],
      cap: `${managed ? `Associations: the runtime fills in foreign keys to existing target entries. <code>{ID:${A}}</code> becomes <code>${esc(fkCol)} = ${A}</code>` : `<code>${esc(o.fk)}</code> is a plain element, written as sent: <code>${A}</code>`}${who ? `, pointing at ${esc(who.name)}.` : `. ${o.target ? '' : 'No <code>@assert.target</code> is set, so nothing checks that author ' + A + ' exists.'}`}`,
      simple: who ? `The book will point at author ${A}, ${esc(who.name)}.` : `Nothing checks whether author ${A} exists, so the number is just copied.` });
    const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: ['INSERT INTO Books', `(ID, title, ${fkCol})`, 'VALUES (?, ?, ?)', `[${o.id}, '${o.title}', ${A}]`], em: [3] };
    if (!who && o.integrity) {
      S.push({ at: 'db', token: sql, ghosts: g, active: ['gen'], tables: { db: { rows: bookRows(rows), fresh: [o.id], cells: { [o.id]: [fkCol] } }, extra: { rows: AUTHORS } }, code: ['sql', ['FOREIGN KEY']],
        cap: `The insert is sent. Referential integrity is enforced at the time of transaction commit, through the deferred <code>FOREIGN KEY</code> constraint: no author ${A} exists.`,
        simple: `The database has a rule that every author number must exist. At the end it checks: ${A} doesn't.` });
      S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'from the database', pill: 'error', lines: ['{ "error": {', '  "message": …', '} }'] }, ghosts: g, tables: books(), code: ['sql', ['FOREIGN KEY']],
        cap: 'The transaction fails and is rolled back: the new row is gone again. Error messages coming from the database aren\'t standardized by the runtimes but presented as-is, so the text isn\'t shown here.',
        simple: 'Everything is undone and the browser gets the database\'s error.' });
      return { steps: S, outcome: 'Error: FOREIGN KEY constraint at commit' };
    }
    S.push({ at: 'db', token: sql, ghosts: g, active: ['gen'], tables: { db: { rows: bookRows(rows), fresh: [o.id], cells: { [o.id]: [fkCol] } }, extra: { rows: AUTHORS, hi: who ? [A] : [] } }, code: ['sql', [`${fkCol} INTEGER`]],
      cap: who ? `The new row stores <code>${esc(fkCol)}</code> ${A}. Following <code>${esc(o.name)}</code> joins on <code>${esc(o.name)}.ID = ${esc(fkCol)}</code>: ${esc(o.title)} leads to ${esc(who.name)}.` : `The new row stores <code>${esc(fkCol)}</code> ${A}, but no author has that ID: following <code>${esc(o.name)}</code> finds no row.`,
      simple: who ? `The book is saved with the author's number. Following the link leads to ${esc(who.name)}.` : 'The book is saved, but its author number leads nowhere.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['ID', String(o.id)], ['title', `'${o.title}'`], [fkCol, String(A)]] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, tables: { db: { rows: bookRows(rows) }, extra: { rows: AUTHORS } }, code: ['cds', [managed ? `${o.name} :` : `${o.name} :`]],
      cap: managed ? 'One request, one new row, and no new author: an association only refers to an existing entry. Always prefer managed associations for to-one associations.' : 'The same row as with a managed association, but you maintain the foreign key and the on condition yourself.',
      simple: 'The browser hears back that the book was created. No new author was made: a link only points.' });
    return { steps: S, outcome: '201 Created' };
  }

  if (o.mode === 'tomany') {
    const mine = BOOKS.filter((b) => b.author_ID === A);
    const http = { title: 'HTTP request', meta: 'GET', pill: `GET /Authors(${A})`, lines: [`.../Authors(${A})`, ...(o.expand ? ['?$expand=books'] : [])], em: o.expand ? [1] : [] };
    const g = { user: { ...http, title: 'Sent', em: [] } };
    const sql = { title: 'SQL', meta: 'to the database', pill: 'SELECT', lines: ['SELECT ID, name', `FROM Authors WHERE ID = ${A}`, ...(o.expand ? ['+ SELECT ID, title FROM Books', `  WHERE author_ID = ${A}`] : [])], em: o.expand ? [3] : [1] };
    const res = [['ID', String(A)], ['name', `'${who.name}'`], ...(o.expand ? ['books: [', ...mine.map((b) => `  { ID: ${b.ID}, title: '${b.title}' }`), ']'] : [])];
    return { steps: [
      { at: 'user', token: http, tables: books(), code: ['req', ['GET']],
        cap: o.expand ? `A client reads author ${A} with the books expanded: <code>$expand=books</code>.` : `A client reads author ${A}, without <code>$expand</code>.`,
        simple: o.expand ? `The browser asks for author ${A} and their books.` : `The browser asks for author ${A} only.` },
      { at: 'assoc', token: { title: 'req', meta: 'READ', pill: 'req', lines: [['target', `Authors(${A})`], ['expand', o.expand ? 'books' : 'none']], em: [1] }, ghosts: g, notes: { assoc: 'No column of its own' }, tables: books(), thHi: { db: ['author_ID'] }, code: ['cds', ['books  :']],
        cap: 'To-many associations are unmanaged by nature: <code>books</code> adds no column to <code>Authors</code>. The backlink <code>Books:author</code> owns the foreign key <code>author_ID</code>.',
        simple: 'The list of books isn\'t stored with the author. Each book stores its author\'s number instead.' },
      { at: 'gen', token: { title: 'req', meta: 'READ', pill: 'req', lines: [['where', `ID = ${A}`], ...(o.expand ? [['books', `author_ID = ${A}`]] : [])], em: o.expand ? [1] : [0] }, ghosts: g, notes: { gen: 'Serves READ' }, tables: books(), code: ['cds', ['books  :']],
        cap: o.expand ? `<code>${esc(o.onText)}</code> ${o.onText.includes('$self') ? 'compares the backlink association <code>author</code> to <code>$self</code>' : 'compares the backlink foreign key to the own primary key'}. Either way, CAP looks for books whose <code>author_ID</code> is ${A}.` : 'Without <code>$expand</code>, the association isn\'t followed: only the author is read.',
        simple: o.expand ? 'To find the books, CAP looks for books whose author number matches.' : 'The books aren\'t asked for, so they aren\'t looked up.' },
      { at: 'db', token: sql, ghosts: g, active: ['gen'], tables: books({ db: { hi: o.expand ? mine.map((b) => b.ID) : [] }, extra: { hi: [A] } }), code: ['sql', ['author_ID INTEGER']],
        cap: o.expand ? `Author ${A} and the books with <code>author_ID = ${A}</code> light up: ${mine.map((b) => esc(b.title)).join(', ')}.` : `Only author ${A} lights up.`,
        simple: o.expand ? 'The author and their books light up.' : 'Only the author lights up.' },
      { at: 'db:back', token: { title: 'Result', meta: '1 author', pill: 'result', lines: res, tree: true }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, active: ['gen'], tables: books(), code: ['req', [o.expand ? '$expand=books' : 'GET']],
        cap: o.expand ? 'The books come back nested inside their author: a deep read along the association.' : 'The author comes back without books.',
        simple: o.expand ? 'The books come back tucked inside the author.' : 'Just the author comes back.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res, tree: true }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, tables: books(), code: ['req', ['GET']],
        cap: `The client gets ${esc(who.name)}${o.expand ? ` with ${mine.length} book${mine.length === 1 ? '' : 's'}` : ''}. Reading changed nothing in either table.`,
        simple: 'The browser gets the answer. Reading changes nothing.' },
    ], outcome: o.expand ? `200 OK: ${mine.length} book${mine.length === 1 ? '' : 's'} expanded` : '200 OK: no books expanded' };
  }

  // composition: deep insert
  const n = o.items.length;
  const items = o.items.map((it) => ({ order_ID: ORDER_ID, pos: it.pos, descr: it.descr }));
  const http = { title: 'HTTP request', meta: 'POST', pill: 'POST /Orders', lines: ['.../Orders {', `  title: '${o.title}',`, '  Items: [', ...items.map((it) => `    { pos:${it.pos},\u00a0descr: '${it.descr}' }`), '  ]', '}'], tree: true };
  const g = { user: { ...http, title: 'Sent' } };
  const orders = (extra = {}) => ({ db: { rows: [], empty: 'No orders yet', ...extra.db }, extra: { rows: [], empty: 'No items yet', ...extra.extra } });
  const order = { ID: ORDER_ID, title: o.title };
  const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: ['INSERT INTO Orders', '(ID, title)', 'VALUES (?, ?)', ...(n ? ['INSERT INTO OrderItems', '(order_ID, pos, descr)', `VALUES (?, ?, ?) ×${n}`] : [])] };
  return { steps: [
    { at: 'user', token: http, tables: orders(), code: ['req', ['POST']],
      cap: `Compositions represent contained-in relationships. Deep insert: one request creates an order with ${n} item${n === 1 ? '' : 's'} inside it.`,
      simple: `The browser sends one order with ${n} item${n === 1 ? '' : 's'} inside it.` },
    { at: 'keys', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [['ID', ORDER_ID], ['title', `'${o.title}'`], ['Items', `${n} entr${n === 1 ? 'y' : 'ies'}`]], em: [0] }, ghosts: g, notes: { keys: 'New UUID' }, tables: orders(), code: ['cds', ['key ID : UUID']],
      cap: 'On CREATE operations, key elements of type UUID are filled in automatically: <code>Orders.ID</code> gets a new uuid.',
      simple: 'The order gets a brand-new unique number, made up by CAP.' },
    { at: 'deep', token: { title: 'req.data.Items', meta: `${n} entr${n === 1 ? 'y' : 'ies'}`, pill: 'Items', lines: n ? items.map((it) => `{ order_ID: ${ORDER_ID}, pos: ${it.pos} }`) : ['[ ]'], em: items.map((_, i) => i) }, ghosts: g, notes: { deep: n ? 'Fills in order_ID' : 'No items' }, tables: orders(), thHi: { extra: ['order_ID'] }, code: ['cds', ['key order']],
      cap: n ? 'On deep inserts, foreign keys of newly created nested objects are filled in: each item\'s <code>order_ID</code> refers to the parent.' : 'The order has no items, so there is nothing nested to fill in.',
      simple: n ? 'Each item is stamped with the order\'s number, so it knows where it belongs.' : 'There are no items to stamp.' },
    { at: 'db', token: sql, ghosts: g, active: ['deep'], tables: { db: { rows: [order], fresh: [ORDER_ID] }, extra: { rows: items, fresh: items.map((it) => it.pos) } }, code: ['sql', ['CREATE TABLE OrderItems']],
      cap: `Compositions: the runtime deeply creates entries in target entities. One request, ${1 + n} row${n ? 's' : ''}: the order${n ? ' and its items, linked by <code>order_ID</code>' : ''}.`,
      simple: `${1 + n} row${n ? 's are' : ' is'} saved from one request.` },
    { at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['ID', ORDER_ID], ['title', `'${o.title}'`], ['Items', `${n} entr${n === 1 ? 'y' : 'ies'}`]] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows: [order] }, extra: { rows: items } }, code: ['cds', ['Items :']],
      cap: 'The items are fully dependent objects of the order: deleting this order would delete its items too, a cascaded delete of all nested children.',
      simple: 'The browser hears back that the order was created. If the order is deleted, its items go with it.' },
  ], outcome: `201 Created: ${1 + n} row${n ? 's' : ''}` };
}

// a second table in the same database card, drawn with the flow's own table look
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

const STATIONS_INFO = {
  assoc: { what: 'The association definition. A managed to-one association gets a foreign key column added for you; an unmanaged one uses the element and on condition you wrote.',
    like: 'A note on each book card saying "the author is card number 12 in the other box".',
    capire: 'For to-one associations, CDS can automatically resolve and add requisite foreign key elements from the target\'s primary keys and implicitly add respective join conditions.', href: `${CAP}cds/cdl#managed-associations` },
  assocMany: { what: 'A to-many association. It adds no column: it follows the backlink, the foreign key that each book stores.',
    like: 'Finding all of an author\'s books by looking for every book card with their number on it.',
    capire: 'To-many associations are unmanaged by nature as we always have to specify an on condition.', href: `${CAP}guides/domain/#associations` },
  gen: { what: 'CAP\'s generic handler serves the request. For associations it fills in foreign keys to existing entries; it never creates the author.',
    like: 'A clerk who writes the author\'s number on the new book card, without making a new author card.',
    capire: 'Associations → runtime <strong>fills in foreign keys</strong> to <em>existing</em> target entries', href: `${CAP}guides/services/served-ootb#deep-insert` },
  genRead: { what: 'CAP\'s generic handler serves the READ. With <code>$expand</code>, it also reads along the association and nests the result.',
    like: 'A librarian who brings the author card with all their book cards clipped to it.',
    capire: 'You can read deeply nested documents by <em>expanding</em> along associations or compositions.', href: `${CAP}guides/services/served-ootb#deep-read` },
  keys: { what: 'The order\'s key is a UUID, so CAP fills it in on CREATE. The client doesn\'t send it.',
    like: 'A ticket machine that prints a new unique number for every order.',
    capire: 'On <code>CREATE</code> operations, <code>key</code> elements of type <code>UUID</code> are filled in automatically.', href: `${CAP}guides/services/served-ootb#auto-generated-keys` },
  deep: { what: 'The composition makes CAP create the items too, and fill in each item\'s foreign key to the new order.',
    like: 'Filing a folder with its pages: every page is stamped with the folder\'s number.',
    capire: 'Compositions → runtime <strong>deeply creates or updates</strong> entries in target entities', href: `${CAP}guides/services/served-ootb#deep-insert` },
};
const TABLE_INFO = {
  Books: { what: 'Books, with the foreign key column that points into Authors.', like: 'Book cards, each with an author number on it.' },
  Authors: { what: 'Authors. Books point at these rows by their <code>ID</code>.', like: 'Author cards, each with its own number.' },
  Orders: { what: 'Orders: the root of the document.', like: 'The folder.' },
  OrderItems: { what: 'Items of an order. Their key includes <code>order_ID</code>, so an item can\'t exist without its order.', like: 'The pages inside the folder.' },
};

/* ----- the lab: read the model and the request ----- */
function check(v) {
  const mode = v.mode;
  if (!['managed', 'unmanaged', 'tomany', 'composition'].includes(mode)) throw new LabError('Pick a relationship.');
  const name = String(v.name).trim();
  const on = String(v.on).trim().replace(/\s+/g, ' ');
  const flags = { target: !!v.target, integrity: !!v.integrity };
  if ((flags.target || flags.integrity) && mode !== 'managed') throw new LabError('@assert.target and database foreign key constraints apply to managed to-one associations. Switch them off, or pick Managed to-one.');
  const body = String(v.body).trim();
  if (mode === 'tomany') {
    if (body) throw new LabError('To-many is a GET request here, which has no body. Clear the body.');
    if (name !== 'books') throw new LabError('In this model the to-many association on Authors is called books.');
    if (!['books.author = $self', 'books.author.ID = ID'].includes(on)) throw new LabError('capire\'s on conditions for to-many are books.author = $self, or the backlink foreign key compared with the own key: books.author.ID = ID.');
    const author = Number(v.read);
    if (!AUTHORS.some((a) => a.ID === author)) throw new LabError('Read author 12 or 13.');
    return base({ mode, name, onText: on, author, expand: !!v.expand });
  }
  const data = parseJson(body, 'The request body');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LabError('The body must be one JSON object.');
  if (mode === 'composition') {
    if (name !== 'Items') throw new LabError('In this model the composition on Orders is called Items.');
    if (on !== 'Items.order = $self') throw new LabError('This model\'s composition uses capire\'s on condition: Items.order = $self.');
    const extra = Object.keys(data).filter((k) => !['title', 'Items'].includes(k));
    if (extra.includes('ID')) throw new LabError('Leave ID out: on CREATE, UUID keys are filled in automatically.');
    if (extra.length) throw new LabError(`Orders has title and Items here, not ${extra.join(', ')}.`);
    if (typeof data.title !== 'string') throw new LabError('Give the order a title string.');
    if (!Array.isArray(data.Items)) throw new LabError('Items is a to-many composition: send an array, like "Items": [ { "pos": 1, "descr": "Item #1" } ].');
    if (data.Items.length > 5) throw new LabError('This page draws up to 5 items.');
    const seen = new Set();
    const items = data.Items.map((it) => {
      if (!it || typeof it !== 'object' || Array.isArray(it)) throw new LabError('Each item is an object with pos and descr.');
      if ('order' in it || 'order_ID' in it) throw new LabError('Leave order and order_ID out: on deep inserts, foreign keys of newly created nested objects are filled in.');
      const bad = Object.keys(it).filter((k) => !['pos', 'descr'].includes(k));
      if (bad.length) throw new LabError(`OrderItems has pos and descr here, not ${bad.join(', ')}.`);
      if (!Number.isInteger(it.pos)) throw new LabError('Each item needs a whole number pos. It is part of the key.');
      if (seen.has(it.pos)) throw new LabError(`pos ${it.pos} appears twice. It is part of the key, and duplicate keys aren't modelled here.`);
      seen.add(it.pos);
      if (typeof it.descr !== 'string') throw new LabError('Give each item a descr string.');
      return { pos: it.pos, descr: it.descr };
    });
    return base({ mode, name: 'Items', onText: on, title: data.title, items });
  }
  // managed or unmanaged to-one
  if (!IDENT.test(name)) throw new LabError('The association name has to be an identifier, like author or writer.');
  if (['ID', 'title'].includes(name)) throw new LabError(`Books already has ${name}. Pick another association name.`);
  let fk = `${name}_ID`;
  if (mode === 'unmanaged') {
    const mm = on.match(/^(\w+)\.ID = (\w+)$/);
    const mr = on.match(/^(\w+) = (\w+)\.ID$/);
    const assoc = mm ? mm[1] : mr ? mr[2] : null;
    const el = mm ? mm[2] : mr ? mr[1] : null;
    if (!assoc) throw new LabError(`Write the on condition like capire: ${name}.ID = ${name}_ID, comparing the target's key with your foreign key element.`);
    if (assoc !== name) throw new LabError(`The on condition has to use the association's own name, ${name}, as the alias for the target.`);
    if (!IDENT.test(el) || ['ID', 'title', name].includes(el)) throw new LabError('The foreign key element needs its own name, like author_ID.');
    fk = el;
  } else if (on) throw new LabError('A managed association has no on condition: CDS adds it for you. Clear the on condition, or pick Unmanaged to-one.');
  const allowed = ['ID', 'title', mode === 'managed' ? name : fk];
  const extra = Object.keys(data).filter((k) => !allowed.includes(k));
  if (extra.length) throw new LabError(mode === 'managed' ? `Send ID, title and ${name}: {"ID": 12}. Not ${extra.join(', ')}.` : `Send ID, title and ${fk}: 12. Not ${extra.join(', ')}.`);
  if (!Number.isInteger(data.ID)) throw new LabError('Send a whole number ID for the new book, like 121.');
  if (BOOKS.some((b) => b.ID === data.ID)) throw new LabError(`Book ${data.ID} already exists. Duplicate keys aren't modelled here: pick another ID, like 121.`);
  if (typeof data.title !== 'string') throw new LabError('Send a title string.');
  let author;
  if (mode === 'managed') {
    const ref = data[name];
    if (!ref || typeof ref !== 'object' || Array.isArray(ref) || Object.keys(ref).join() !== 'ID') throw new LabError(`Refer to the author as capire does: "${name}": { "ID": 12 }. Deep data for an association isn't modelled here.`);
    author = ref.ID;
  } else {
    author = data[fk];
  }
  if (!Number.isInteger(author)) throw new LabError('The author ID is a whole number, like 12.');
  return base({ mode, name, fk, onText: on, author, id: data.ID, title: data.title, ...flags });
}

const LAB_DEFAULTS = { mode: 'managed', name: 'author', on: '', body: J({ "ID": 121, "title": "Jane Eyre", "author": { "ID": 12 } }), read: '12', expand: true, target: false, integrity: false };
const PRESETS = [
  { label: 'capire\'s request', values: {}, expect: '201 Created', note: 'The runtime fills in author_ID = 12 and refers to the existing author.' },
  { label: 'Rename to writer', values: { name: 'writer', body: J({ "ID": 121, "title": "Jane Eyre", "writer": { "ID": 12 } }) }, expect: '201 Created', note: 'The foreign key is always named after the association: writer_ID.' },
  { label: 'Author 99, no checks', values: { body: J({ "ID": 121, "title": "Jane Eyre", "author": { "ID": 99 } }) }, expect: '201 Created', note: 'Nothing checks the target unless you ask: the row is stored, and author 99 leads nowhere.' },
  { label: 'Author 99, @assert.target', values: { body: J({ "ID": 121, "title": "Jane Eyre", "author": { "ID": 99 } }), target: true }, expect: '400 Bad Request: Value doesn\'t exist', note: 'capire\'s response for a missing target: 400 with "Value doesn\'t exist".' },
  { label: 'Author 99, FK constraint', values: { body: J({ "ID": 121, "title": "Jane Eyre", "author": { "ID": 99 } }), integrity: true }, expect: 'Error: FOREIGN KEY constraint at commit', note: 'With cds.features.assert_integrity = db, the database enforces it at commit.' },
  { label: 'Unmanaged, own FK', values: { mode: 'unmanaged', on: 'author.ID = authorID', body: J({ "ID": 121, "title": "Jane Eyre", "authorID": 13 }) }, expect: '201 Created', note: 'With an unmanaged association you name the foreign key yourself.' },
  { label: 'To-many, no $expand', values: { mode: 'tomany', name: 'books', on: 'books.author = $self', body: '', read: '13', expand: false }, expect: '200 OK: no books expanded', note: 'Without $expand the association isn\'t followed.' },
  { label: 'Deep insert, 3 items', values: { mode: 'composition', name: 'Items', on: 'Items.order = $self', body: J({ "title": "Order #1", "Items": [ { "pos": 1, "descr": "Item #1" }, { "pos": 2, "descr": "Item #2" }, { "pos": 3, "descr": "Item #3" } ] }) }, expect: '201 Created: 4 rows', note: 'One order and three items, each item\'s order_ID filled in.' },
];

export function mountAssociations(stage) {
  const host = stage.querySelector('#as-flow');
  const modeBtns = [...stage.querySelectorAll('#as-mode button')];
  const authorField = stage.querySelector('#as-author-f');
  const itemsField = stage.querySelector('#as-items-f');
  const authorBtns = [...stage.querySelectorAll('#as-author button')];
  const itemBtns = [...stage.querySelectorAll('#as-items button')];
  let o, S, flow, code, player;

  const pressed = (list, attr) => list.find((b) => b.getAttribute('aria-pressed') === 'true').dataset[attr];
  const read = () => {
    const mode = pressed(modeBtns, 'mode');
    const n = +pressed(itemBtns, 'items');
    return base({ mode, author: +pressed(authorBtns, 'author'),
      name: { managed: 'author', unmanaged: 'author', tomany: 'books', composition: 'Items' }[mode],
      onText: { managed: '', unmanaged: 'author.ID = author_ID', tomany: 'books.author = $self', composition: 'Items.order = $self' }[mode],
      title: mode === 'composition' ? 'Order #1' : 'Jane Eyre',
      items: [...Array(n)].map((_, i) => ({ pos: i + 1, descr: `Item #${i + 1}` })) });
  };

  function makeFlow() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const comp = o.mode === 'composition';
    const fkCol = o.mode === 'unmanaged' ? o.fk : o.mode === 'tomany' ? 'author_ID' : `${o.name}_ID`;
    const stations = {
      managed: [{ id: 'assoc', title: o.name, code: `Association to Authors${o.target ? ' @assert.target' : ''}`, does: `Adds the foreign key ${fkCol}`, info: STATIONS_INFO.assoc }, { id: 'gen', title: 'on CREATE', code: 'generic handler', does: o.target ? 'Checks the author exists, fills the key' : 'Fills in the foreign key from the request', info: STATIONS_INFO.gen }],
      unmanaged: [{ id: 'assoc', title: o.name, code: `on ${o.onText}`, does: 'Joins on the foreign key you declared', info: STATIONS_INFO.assoc }, { id: 'gen', title: 'on CREATE', code: 'generic handler', does: 'Writes the foreign key as sent', info: STATIONS_INFO.gen }],
      tomany: [{ id: 'assoc', title: 'books', code: `on ${o.onText}`, does: 'Follows the backlink, adds no column', info: STATIONS_INFO.assocMany }, { id: 'gen', title: 'on READ', code: 'generic handler', does: o.expand ? 'Reads the author and nests the books' : 'Reads only the author', info: STATIONS_INFO.genRead }],
      composition: [{ id: 'keys', title: 'keys', code: 'key ID : UUID', does: 'Fills in a new UUID for the order', info: STATIONS_INFO.keys }, { id: 'deep', title: 'deep insert', code: 'Composition of many', does: 'Creates the items, fills in order_ID', info: STATIONS_INFO.deep }],
    }[o.mode];
    flow = new Flow(host, {
      label: comp ? 'A deep insert travelling into the Orders and OrderItems tables' : 'A request travelling into the Books and Authors tables',
      actors: [
        { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190,
          info: { what: 'A client that creates or reads data over OData. It only sends plain data: the relationships are handled by CAP.', like: 'A customer at the counter with a filled-in form.' } },
        { id: 'srv', kind: 'service', title: 'Service provider', sub: 'generic handlers', grow: 2.1, stations,
          info: { what: 'CAP\'s generic service provider. It knows the associations and compositions from your model and treats them differently in inserts and reads.',
            like: 'A clerk who knows which forms are linked to which.',
            capire: 'The runtimes provide generic handlers for serving deeply nested document structures out of the box as documented in here.', href: `${CAP}guides/services/served-ootb#deep-reads-and-writes` } },
        { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2, min: 280, inCaption: 'SQL in', outCaption: o.mode === 'tomany' ? 'Rows out' : 'Stored',
          info: { what: 'Two related tables in one database. The link between them is just a column holding the other row\'s key.', like: 'Two card boxes, where cards in one box carry numbers of cards in the other.' },
          table: comp
            ? { name: 'Orders', key: 'ID', columns: ['ID', 'title'], rows: [], info: TABLE_INFO.Orders }
            : { name: 'Books', key: 'ID', columns: ['ID', 'title', fkCol], rows: BOOKS.map((b) => ({ ID: b.ID, title: b.title, [fkCol]: b.author_ID })), info: TABLE_INFO.Books } },
      ],
    });
    wrapTables(host);
    addExtraTable(host, flow, comp
      ? { name: 'OrderItems', key: 'pos', columns: ['order_ID', 'pos', 'descr'], rows: [], info: TABLE_INFO.OrderItems }
      : { name: 'Authors', key: 'ID', columns: ['ID', 'name'], rows: AUTHORS, info: TABLE_INFO.Authors });
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function load(cfg, built, play) {
    o = cfg;
    authorField.hidden = o.mode === 'composition';
    itemsField.hidden = o.mode !== 'composition';
    makeFlow();
    S = built.steps;
    flow.reserve(S);
    const f = files(o);
    if (!code) code = codePanel(stage.querySelector('#as-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'Relationship flow' });
    else player.setSteps(caps);
    if (play && !reducedMotion()) player.play();
  }

  function setup(play) {
    const cfg = read();
    load(cfg, steps(cfg), play);
  }

  [modeBtns, authorBtns, itemBtns].forEach((list) => list.forEach((b) => b.addEventListener('click', () => {
    list.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup(true);
  })));
  setup(false);

  mountLab(stage, {
    summary: 'Change the association, the request and the checks',
    intro: 'Rename the association, write an on condition, edit the request body, or refer to an author that doesn\'t exist and switch the checks on. Run it to see the foreign keys and both tables.',
    fields: [
      { id: 'mode', label: 'Relationship', type: 'select', options: [['managed', 'Managed to-one'], ['unmanaged', 'Unmanaged to-one'], ['tomany', 'To-many'], ['composition', 'Composition of many']] },
      { id: 'name', label: 'Association name', type: 'text', hint: 'author, books or Items' },
      { id: 'on', label: 'on condition', type: 'text', wide: true, hint: 'Empty for managed. Like author.ID = author_ID' },
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 6, wide: true, hint: 'For POST. Empty for the to-many GET.' },
      { id: 'read', label: 'To-many: read author', type: 'select', options: [['12', '12'], ['13', '13']] },
      { id: 'expand', label: 'To-many: <code>$expand=books</code>', type: 'toggle' },
      { id: 'target', label: '<code>@assert.target</code> on the managed association', type: 'toggle' },
      { id: 'integrity', label: '<code>cds.features.assert_integrity = db</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'as-writer', title: 'Get a writer_ID column', task: 'Change the model and the request so the new book is stored with a foreign key column called <code>writer_ID</code>.',
        start: {}, outcome: '201 Created',
        check: (v) => (v.mode === 'managed' && String(v.name).trim() === 'writer') || (v.mode === 'unmanaged' && /writer_ID\s*$/.test(String(v.on))) || 'The foreign key column isn\'t called writer_ID yet.',
        hint: 'You can\'t name a managed association\'s foreign key directly. What is it named after?',
        solution: { name: 'writer', body: J({ "ID": 121, "title": "Jane Eyre", "writer": { "ID": 12 } }) },
        done: 'The names of the automatically added foreign key elements cannot be changed: rename the association, and the foreign key follows.' },
      { id: 'as-target', title: 'Turn away author 99', task: 'The book refers to author 99, who doesn\'t exist. Make CAP reject it with an error meant for the user, without changing the body.',
        start: { body: J({ "ID": 121, "title": "Jane Eyre", "author": { "ID": 99 } }) }, outcome: '400 Bad Request: Value doesn\'t exist',
        check: (v) => v.body.includes('99') || 'Keep author 99 in the body.',
        hint: 'One switch checks user input on the service layer; the other is for programming errors and fails at commit.',
        solution: { target: true },
        done: '<code>@assert.target</code> checks whether the target entity referenced by the association exists, before the custom handlers are called. Database foreign key constraints are meant to protect against programming errors, not for end user input.' },
      { id: 'as-expand', title: 'Read author 13 with books', task: 'Read author 13 so the response carries their books nested inside.',
        start: { mode: 'tomany', name: 'books', on: 'books.author = $self', body: '', read: '12', expand: false }, outcome: '200 OK: 1 book expanded',
        check: (v) => v.read === '13' || 'Read author 13.',
        hint: 'A to-many association isn\'t followed unless you ask for it.',
        solution: { read: '13', expand: true },
        done: 'You can read deeply nested documents by expanding along associations or compositions. The books are found by their backlink, <code>author_ID = 13</code>.' },
    ],
    run: (v) => steps(check(v)),
    onRun(r, v) {
      const cfg = check(v);
      modeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.mode === cfg.mode)));
      load(cfg, r, true);
    },
    onReset() { modeBtns[0].click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You declare <code>writer : Association to Authors;</code>. What is the foreign key column called?', options: ['<code>author_ID</code>', '<code>writer_ID</code>', '<code>Authors_ID</code>'], answer: 1,
      why: 'For managed to-one associations, the foreign key element is added automatically, named after the association plus the target key: <code>writer_ID</code>. Its name cannot be changed.' },
    { q: 'A book is created with <code>author: {ID:12}</code>. Does CAP create a new author?', options: ['Yes, deeply', 'No, it only fills in the foreign key'], answer: 1,
      why: 'Associations → runtime fills in foreign keys to existing target entries. Compositions → runtime deeply creates or updates entries.' },
    { q: 'Why do to-many associations always need an <code>on</code> condition when targeting databases?', options: ['They are unmanaged by nature', 'They store a list column'], answer: 0,
      why: 'capire: to-many associations are unmanaged by nature, as backlink associations or foreign keys cannot be guessed reliably.' },
    { q: 'An order with two items is deleted. What happens to the items?', options: ['They stay', 'They are deleted too'], answer: 1,
      why: 'Deleting a root of a composition hierarchy results in a cascaded delete of all nested children.' },
  ], { href: `${CAP}guides/domain/#associations` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
