// Scenes for Getting Started in a Nutshell (capire, get-started/in-a-nutshell), Node.js path.
// Stage 1: the developer's terminal runs cds watch; as files arrive, the model is deployed to
// an in-memory SQLite database, filled from db/data, and served. Log lines are capire's.
// Stage 2: requests from the browser and from test.http through CatalogService
// (srv/cat-service.js from "Consuming Other Services") to the Books table and back.
//
// This file also exports mountFlowStage(), the small driver the Get Started and CSN
// topic scenes share: scenario buttons, the shared Flow, the code panel and the player.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

export const TERMINAL = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>';
export const DOC = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h11l6 6v18H8z"/><path d="M19 4v6h6"/><path d="M12 16h9M12 20h9M12 24h6"/></svg>';
export const CLOUD = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 24h15a5 5 0 0 0 .6-10A8 8 0 0 0 9.3 12.5 5.8 5.8 0 0 0 9 24z"/></svg>';

// a table wider than its card scrolls sideways inside the card; the table name stays put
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

function keepLitInView(host) {
  const wrap = host.querySelector('.fl-scroll');
  if (!wrap || wrap.scrollWidth <= wrap.clientWidth + 2) return;
  const lit = [...wrap.querySelectorAll('td.is-hi, tr.is-fresh td, tr.is-hi td')];
  if (!lit.length) return;
  const b = wrap.getBoundingClientRect();
  const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
  const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
  if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
  else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
}

/**
 * mountFlowStage(stage, opts)
 *  flow:      selector of the flow host
 *  choices:   selector of the scenario button group (buttons carry data-sc)
 *  code:      selector of the code panel host; files: codePanel files
 *  actors:    (key) => actor array; the flow is rebuilt when the set changes
 *  actorKey:  (key) => name of the actor set (scenarios with the same name share a flow)
 *  steps:     (key) => array of flow states, each with cap, file and code
 *  keys:      all scenario keys (to reserve room); start: first key
 *  skins:     { actorId: { icon, cls } }, or (key) => that, restyles an end, for example a console
 *  scroll:    wrap wide tables in a sideways scroller
 *  onChoose:  (key, code) => void, called before the steps are rebuilt
 */
export function mountFlowStage(stage, o) {
  const host = stage.querySelector(o.flow);
  const choices = o.choices ? stage.querySelector(o.choices) : null;
  const code = codePanel(stage.querySelector(o.code), o.files, { label: o.codeLabel || 'Code' });
  const actorKey = o.actorKey || (() => 'one');
  let k = o.start, flow = null, flowKey = null, steps = [];

  function build() {
    const ak = actorKey(k);
    if (flow && ak === flowKey) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    host.innerHTML = '';
    flow = new Flow(host, { actors: o.actors(k), label: o.label, rowMin: o.rowMin ?? 820 });
    flowKey = ak;
    Object.entries((typeof o.skins === 'function' ? o.skins(k) : o.skins) || {}).forEach(([id, s]) => {
      const a = host.querySelector(`.fl-actor[data-actor="${id}"]`);
      if (!a) return;
      if (s.icon) a.querySelector('.fl-icon').innerHTML = s.icon;
      if (s.cls) a.classList.add(...s.cls.split(' '));
    });
    if (o.scroll) {
      wrapTables(host);
      const set = flow.set.bind(flow);
      flow.set = (st) => { set(st); keepLitInView(host); };
    }
    const same = (o.keys || [k]).filter((x) => actorKey(x) === ak);
    flow.reserve(same.flatMap((x) => (o.reserve ? o.reserve(x) : o.steps(x))));
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || o.files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  build();
  steps = o.steps(k);
  const caps = () => steps.map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: o.hold ?? 2600, name: o.name || 'Flow' });

  function choose(key, play = true) {
    k = key;
    o.onChoose?.(k, code);
    build();
    flow.state = null;
    steps = o.steps(k);
    player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }

  choices?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b || b.disabled) return;
    choices.querySelectorAll('button[data-sc]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    choose(b.dataset.sc);
  });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
  return { player, code, choose, refresh: () => choose(k, false), get flow() { return flow; } };
}

/* =================== Stage 1: cds watch, step by step =================== */

const SCHEMA = `using { Currency, managed, sap } from '@sap/cds/common';

namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title  : localized String(111);
  descr  : localized String(1111);
  author : Association to Authors;
  genre  : Association to Genres;
  stock  : Integer;
  price  : Decimal(9,2);
  currency : Currency;
}

entity Authors : managed {
  key ID : Integer;
  name   : String(111);
  books  : Association to many Books on books.author = $self;
}

/** Hierarchically organized Code List for Genres */
entity Genres : sap.common.CodeList {
  key ID   : Integer;
  parent   : Association to Genres;
  children : Composition of many Genres on children.parent = $self;
}`;

const CSV = `-- db/data/sap.capire.bookshop-Books.csv
ID,title,author_ID,stock
201,Wuthering Heights,101,12
207,Jane Eyre,107,11
251,The Raven,150,333
252,Eleonora,150,555
271,Catweazle,170,22

-- db/data/sap.capire.bookshop-Authors.csv
ID,name
101,Emily Brontë
107,Charlotte Brontë
150,Edgar Allen Poe
170,Richard Carpenter`;

const SERVICES = `-- srv/cat-service.cds
using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService @(path:'/browse') {

  @readonly entity Books as select from my.Books {*,
    author.name as author
  } excluding { createdBy, modifiedBy };

  @requires: 'authenticated-user'
  action submitOrder (book: Books:ID, quantity: Integer);
}

-- srv/admin-service.cds
using { sap.capire.bookshop as my } from '../db/schema';
service AdminService @(requires:'authenticated-user') {
  entity Books as projection on my.Books;
  entity Authors as projection on my.Authors;
}`;

const TERM = `cds init bookshop
code bookshop
cds watch`;

const BOOKS_ROWS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101, stock: 12 },
  { ID: 207, title: 'Jane Eyre', author_ID: 107, stock: 11 },
  { ID: 251, title: 'The Raven', author_ID: 150, stock: 333 },
  { ID: 252, title: 'Eleonora', author_ID: 150, stock: 555 },
  { ID: 271, title: 'Catweazle', author_ID: 170, stock: 22 },
];
const BOOKS_T = 'sap_capire_bookshop_Books';

const WATCH_ACTORS = [
  { id: 'dev', kind: 'app', title: 'Your terminal', sub: 'cds watch', outCaption: 'A file arrives', inCaption: 'Prints', grow: 1.2, min: 220 },
  { id: 'cds', kind: 'service', title: 'cds watch', sub: 'the CAP server', grow: 2.2, stations: [
    { id: 'load', title: 'load', code: 'db/, srv/, app/' },
    { id: 'deploy', title: 'deploy', code: 'SQLite in-memory' },
    { id: 'serve', title: 'serve', code: 'OData endpoints', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: "sqlite ':memory:'", grow: 1.7, min: 270, inCaption: 'Deploy in', outCaption: 'Deployed',
    table: { name: BOOKS_T, key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: [] } },
];

function watchSteps(k) {
  const S = [];
  const none = { db: { rows: [], empty: 'No table yet' } };
  const empty = { db: { rows: [], empty: 'Table created, no rows yet' } };
  const full = (x = {}) => ({ db: { rows: BOOKS_ROWS, ...x } });
  const fileTok = (name, lines) => ({ title: 'file saved', meta: name, pill: name.split('/').pop(), lines });

  if (k === 'schema') {
    S.push({ at: 'dev', token: fileTok('db/schema.cds', ['entity Books : managed {…}', 'entity Authors : managed {…}', 'entity Genres : …CodeList {…}']), tables: none, file: 'schema', code: ['namespace sap.capire.bookshop'],
      cap: 'You add <code>db/schema.cds</code> with the entities <code>Books</code>, <code>Authors</code> and <code>Genres</code>. <code>cds watch</code> is running and reacts to the change.' });
    S.push({ at: 'load', token: { title: 'model', meta: 'loaded', pill: 'model', lines: ['sap.capire.bookshop.Books', 'sap.capire.bookshop.Authors', 'sap.capire.bookshop.Genres'] }, tables: none, file: 'schema', code: ['entity Books', 'entity Authors', 'entity Genres'],
      cap: '<code>cds watch</code> detects the new model and loads it.' });
    S.push({ at: 'deploy', token: { title: 'deploy', meta: 'to sqlite', pill: 'deploy', lines: ["connect to db > sqlite", "{ database: ':memory:' }"] }, tables: none, notes: { deploy: 'In-memory database' }, file: 'schema', code: ['entity Books'],
      cap: 'It connects to an in-memory SQLite database, the default for <code>cds watch</code>, standing in for a target database like SAP HANA.' });
    S.push({ at: 'db', token: { title: 'tables', meta: 'deployed', pill: 'CREATE TABLE', lines: [`CREATE TABLE ${BOOKS_T}`, '(ID, title, …, stock)', '…Authors, …Genres'] }, tables: empty, active: ['deploy'], file: 'schema', code: ['key ID : Integer', 'stock  : Integer'],
      cap: 'The schema is deployed: each entity becomes a table. There is no data yet.' });
    S.push({ at: 'dev:back', token: { title: 'terminal', meta: 'cds watch', pill: 'log', lines: ["[cds] - connect to db > sqlite { database: ':memory:' }", '/> successfully deployed to in-memory database.'] }, ghosts: { db: { title: 'Deployed', lines: ['3 entities, 3 tables'] } }, tables: empty, dim: ['serve'], notes: { serve: 'No services yet' }, file: 'term', code: ['cds watch'],
      cap: 'The terminal prints capire\'s two log lines. Nothing is served yet, because there are no service definitions.' });
    return S;
  }
  if (k === 'data') {
    const fill = (t) => `> filling ${t}`;
    S.push({ at: 'dev', token: fileTok('db/data/…csv', ['sap.capire.bookshop-Books.csv', 'sap.capire.bookshop-Authors.csv']), tables: empty, file: 'csv', code: ['ID,title,author_ID,stock'],
      cap: 'You add CSV files to <code>db/data</code>, one per entity, named after the entity: <code>sap.capire.bookshop-Books.csv</code>.' });
    S.push({ at: 'load', token: { title: 'model + data', meta: 'reloaded', pill: 'reload', lines: ['db/schema.cds', 'db/data/*.csv'] }, tables: empty, file: 'csv', code: ['ID,title,author_ID,stock'],
      cap: '<code>cds watch</code> restarts and loads the model again, together with the initial data.' });
    S.push({ at: 'deploy', token: { title: 'deploy', meta: 'with data', pill: 'deploy', lines: [fill('sap.capire.bookshop.Books'), 'from db/data/…-Books.csv'] }, tables: empty, file: 'csv', code: ['ID,title,author_ID,stock'],
      cap: 'The tables are deployed again, and each one is filled from its CSV file.' });
    S.push({ at: 'db', token: { title: 'rows', meta: '5 books', pill: 'INSERT', lines: ['201,Wuthering Heights,…', '207,Jane Eyre,…', '251,The Raven,…', '252,Eleonora,…', '271,Catweazle,…'] }, tables: full({ fresh: [201, 207, 251, 252, 271] }), active: ['deploy'], file: 'csv', code: ['201,Wuthering', '207,Jane', '251,The Raven', '252,Eleonora', '271,Catweazle'],
      cap: 'The five rows of the Books file slide into the table. Authors, Genres and the other files are filled the same way.' });
    S.push({ at: 'dev:back', token: { title: 'terminal', meta: 'cds watch', pill: 'log', lines: [`${fill('sap.capire.bookshop.Authors')} from bookshop/db/data/…-Authors.csv`, `${fill('sap.capire.bookshop.Books')} from bookshop/db/data/…-Books.csv`, '> filling sap.common.Currencies from common/data/…'], em: [1] }, ghosts: { db: { title: 'Deployed', lines: ['tables filled'] } }, tables: full(), dim: ['serve'], notes: { serve: 'No services yet' }, file: 'term', code: ['cds watch'],
      cap: 'The terminal lists each file it filled from, as in capire\'s log.' });
    return S;
  }
  // services
  S.push({ at: 'dev', token: fileTok('srv/cat-service.cds', ["service CatalogService", "  @(path:'/browse')", 'service AdminService']), tables: full(), file: 'srv', code: ["service CatalogService @(path:'/browse')", "service AdminService"],
    cap: 'You add two service definitions to <code>./srv</code>: <code>AdminService</code> for administrators, and <code>CatalogService</code> served at <code>/browse</code>.' });
  S.push({ at: 'load', token: { title: 'model', meta: 'with services', pill: 'model', lines: ['CatalogService.Books', 'CatalogService.submitOrder', 'AdminService.Books, .Authors'] }, tables: full(), file: 'srv', code: ['@readonly entity Books', 'action submitOrder', 'entity Books as projection', 'entity Authors as projection'],
    cap: 'The services expose projections on the domain model. <code>cds watch</code> loads them with the rest.' });
  S.push({ at: 'deploy', token: { title: 'deploy', meta: 'unchanged', pill: 'deploy', lines: ['same tables', 'filled from db/data'] }, tables: full(), file: 'srv', code: ['using { sap.capire.bookshop as my }'],
    cap: 'The database is deployed and filled as before. Services don\'t add tables to it.' });
  S.push({ at: 'db', token: { title: 'tables', meta: 'ready', pill: 'ready', lines: [`${BOOKS_T}: 5 rows`] }, tables: full({ hi: [201, 207, 251, 252, 271] }), active: ['deploy'], file: 'srv', code: ['using { sap.capire.bookshop as my }'],
    cap: 'The Books table is ready, with the five rows from the CSV file.' });
  S.push({ at: 'serve', token: { title: 'serve', meta: 'OData', pill: 'serve', lines: ["AdminService at '/odata/v4/admin'", "CatalogService at '/browse'"] }, ghosts: { db: { title: 'Deployed', lines: ['tables filled'] } }, tables: full(), file: 'srv', code: ["service CatalogService @(path:'/browse')", "service AdminService"],
    cap: 'Now there is something to serve: both services are served via OData. <code>@(path:\'/browse\')</code> sets the path for <code>CatalogService</code>.' });
  S.push({ at: 'dev:back', token: { title: 'terminal', meta: 'cds watch', pill: 'log', lines: ["[cds] - serving AdminService { at: '/odata/v4/admin' }", "[cds] - serving CatalogService { at: '/browse' }", "[cds] - server listening on { url: 'http://localhost:4004' }"], em: [1, 2] }, ghosts: { db: { title: 'Deployed', lines: ['tables filled'] }, serve: { title: 'Served', lines: ['/odata/v4/admin', '/browse'] } }, tables: full(), file: 'term', code: ['cds watch'],
    cap: 'The terminal confirms the endpoints. Open <code>http://localhost:4004</code> to see the generic index.html page that lists them.' });
  return S;
}

/* =================== Stage 2: requests through CatalogService =================== */

const IMPL = `const cds = require('@sap/cds')
module.exports = async function (){

  const db = await cds.connect.to('db') // connect to database service
  const { Books } = db.entities         // get reflected definitions

  // Reduce stock of ordered books if available stock suffices
  this.on ('submitOrder', async req => {
    const {book,quantity} = req.data
    const n = await UPDATE (Books, book)
      .with ({ stock: {'-=': quantity }})
      .where ({ stock: {'>=': quantity }})
    n > 0 || req.error (409,\`\${quantity} exceeds stock for book #\${book}\`)
  })

  // Add some discount for overstocked books
  this.after ('each','Books', book => {
    if (book.stock > 111) book.title += \` -- 11% discount!\`
  })
}`;

const HTTP = `### Browse books
GET http://localhost:4004/browse/Books

### Submit Order
POST http://localhost:4004/browse/submitOrder
Content-Type: application/json
Authorization: Basic alice:

{
  "book": 201,
  "quantity": 2
}`;

const REQ_ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser or test.http', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 210 },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.4, stations: [
    { id: 'generic', title: 'on', code: 'generic handler' },
    { id: 'order', title: 'on', code: "'submitOrder'" },
    { id: 'each', title: 'after', code: "'each', 'Books'", lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: "sqlite ':memory:'", grow: 1.7, min: 270, inCaption: 'Query in', outCaption: 'Rows out',
    table: { name: BOOKS_T, key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS_ROWS.map(({ ID, title, stock }) => ({ ID, title, stock })) } },
];
const B3 = REQ_ACTORS[2].table.rows;

function reqSteps(k) {
  const T = (x = {}) => ({ db: { rows: B3, ...x } });
  const S = [];
  if (k === 'read') {
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /browse/Books', lines: ['/browse/Books'] };
    const g = { user: { ...req, title: 'Sent' } };
    const rows = B3.map((b) => `${b.ID} ${b.title}`);
    const out = B3.map((b) => (b.stock > 111 ? `${b.ID} ${b.title} -- 11% discount!` : `${b.ID} ${b.title}`));
    S.push({ at: 'user', token: req, tables: T(), file: 'http', code: ['GET http://localhost:4004/browse/Books'],
      cap: 'The browser asks <code>CatalogService</code> for its <code>Books</code>, at <code>/browse/Books</code>.' });
    S.push({ at: 'generic', token: { title: 'req', meta: "'READ'", pill: 'READ', lines: [['event', "'READ'"], ['target', 'Books']] }, ghosts: g, dim: ['order'], notes: { generic: 'Serves READ for you', order: 'Not for READ' }, tables: T(), file: 'impl', code: [],
      cap: 'No custom code reads books: <code>CatalogService</code> serves the request out of the box, from the projection in <code>srv/cat-service.cds</code>.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'to db', pill: 'SELECT', lines: ['SELECT ID, title, stock', `FROM ${BOOKS_T}`] }, ghosts: g, active: ['generic'], tables: T({ hi: B3.map((b) => b.ID) }), file: 'impl', code: [],
      cap: 'The query runs on the database. All five rows match and light up.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: rows }, ghosts: g, active: ['generic'], tables: T(), file: 'impl', code: [],
      cap: 'Five books come back out of the table.' });
    S.push({ at: 'each', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: out, em: [2, 3] }, ghosts: g, notes: { each: 'Runs once per book' }, tables: T(), file: 'impl', code: ["this.after ('each','Books'", 'if (book.stock > 111)'],
      cap: 'Your <code>after</code> handler runs for each book. The Raven (333) and Eleonora (555) have more than 111 in stock, so their titles get <code> -- 11% discount!</code>.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: out, em: [2, 3] }, ghosts: g, tables: T(), file: 'impl', code: [],
      cap: 'The browser gets the books with the changed titles. The table still holds the plain titles: only the outbound data changed.' });
    return S;
  }
  const qty = k === 'order' ? 2 : 20;
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: ['/browse/submitOrder', 'Authorization: alice', `{ "book": 201, "quantity": ${qty} }`], em: [2] };
  const g = { user: { ...req, title: 'Sent', em: [] } };
  S.push({ at: 'user', token: req, tables: T(), file: 'http', code: ['POST http://localhost:4004/browse/submitOrder', 'Authorization: Basic alice:', '"quantity"'],
    cap: `<code>test.http</code> sends <code>submitOrder</code> as the mock user <code>alice</code>: book 201, quantity ${qty}. The action requires an authenticated user, which alice is.` });
  S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'submitOrder', lines: [['event', "'submitOrder'"], ['data', `{book: 201, quantity: ${qty}}`]], em: [1] }, ghosts: g, dim: ['generic'], notes: { generic: 'Not for actions', order: 'Your handler runs' }, tables: T(), file: 'impl', code: ["this.on ('submitOrder'", 'const {book,quantity} = req.data'],
    cap: 'Actions can\'t be served generically. Your <code>on</code> handler for <code>submitOrder</code> runs and reads <code>book</code> and <code>quantity</code> from <code>req.data</code>.' });
  const sql = { title: 'UPDATE', meta: 'to db', pill: 'UPDATE', lines: [`UPDATE ${BOOKS_T}`, `SET stock = stock - ${qty}`, 'WHERE ID = 201', `AND stock >= ${qty}`], em: [3] };
  if (k === 'order') {
    const rows = B3.map((b) => (b.ID === 201 ? { ...b, stock: 10 } : b));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: { db: { rows, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }, file: 'impl', code: ['const n = await UPDATE (Books, book)', ".with ({ stock: {'-=': quantity }})", ".where ({ stock: {'>=': quantity }})"],
      cap: 'The update reduces <code>stock</code> only where it suffices. Book 201 has 12, which is at least 2, so its stock goes from 12 to 10.' });
    S.push({ at: 'db:back', token: { title: 'n', meta: 'rows changed', pill: 'n = 1', lines: ['1'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, active: ['order'], tables: { db: { rows } }, file: 'impl', code: ['n > 0 || req.error'],
      cap: '<code>n</code> is the number of changed rows: 1. <code>n &gt; 0</code> holds, so no error is recorded.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'success', lines: ['no error', 'submitOrder returns nothing'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, dim: ['each'], notes: { each: 'Not for submitOrder' }, tables: { db: { rows } }, file: 'impl', code: [],
      cap: 'The order went through. Send it again and the stock keeps going down, until it no longer suffices.' });
    return S;
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: T({ hi: [201] }), file: 'impl', code: ['const n = await UPDATE (Books, book)', ".where ({ stock: {'>=': quantity }})"],
    cap: 'The same update runs, but book 201 has only 12 in stock, which is less than 20. The <code>where</code> clause matches no row, so nothing changes.' });
  S.push({ at: 'db:back', token: { title: 'n', meta: 'rows changed', pill: 'n = 0', lines: ['0'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, active: ['order'], tables: T(), file: 'impl', code: ['n > 0 || req.error'],
    cap: '<code>n</code> is 0, so <code>req.error</code> records an error with status 409.' });
  S.push({ at: 'user:back', token: { title: 'Error response', meta: '409', pill: '409', lines: ['20 exceeds stock', 'for book #201'] }, ghosts: { ...g, db: { ...sql, title: 'Ran', em: [] } }, dim: ['each'], notes: { each: 'Not for submitOrder' }, tables: T(), file: 'impl', code: ['req.error (409'],
    cap: 'The client gets status 409 with the message from the handler: <code>20 exceeds stock for book #201</code>. The table is unchanged.' });
  return S;
}

export function mountNutshell() {
  const watch = document.getElementById('ns-watch');
  if (watch) {
    mountFlowStage(watch, {
      flow: '#ns-watch-flow', choices: '#ns-watch-choices', code: '#ns-watch-code', codeLabel: 'Project files',
      files: [
        { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: SCHEMA },
        { id: 'csv', label: 'db/data', lang: 'sql', code: CSV },
        { id: 'srv', label: 'srv', lang: 'cds', code: SERVICES },
        { id: 'term', label: 'terminal', lang: 'text', code: TERM },
      ],
      actors: () => WATCH_ACTORS, steps: watchSteps, keys: ['schema', 'data', 'srv'], start: 'schema',
      skins: { dev: { icon: TERMINAL } }, label: 'Files you add, travelling through cds watch into the in-memory database', name: 'cds watch',
    });
  }
  const req = document.getElementById('ns-req');
  if (req) {
    mountFlowStage(req, {
      flow: '#ns-req-flow', choices: '#ns-req-choices', code: '#ns-req-code', codeLabel: 'Service implementation and requests',
      files: [
        { id: 'impl', label: 'srv/cat-service.js', lang: 'js', code: IMPL },
        { id: 'http', label: 'test.http', lang: 'http', code: HTTP },
      ],
      actors: () => REQ_ACTORS, steps: reqSteps, keys: ['read', 'order', 'fail'], start: 'read', scroll: true,
      label: 'A request through CatalogService to the Books table and back', name: 'Request flow',
    });
  }
}
