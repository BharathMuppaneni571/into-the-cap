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
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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
 *  simple:    optional { key: [plain caption per step] }; a step's own `simple` also works.
 *             Both feed the player's Simple words switch.
 *  lab:       optional mountLab options (fields, defaults, presets, run, summary, intro) plus
 *             labKey: (values) => scenario key whose actors show the lab's steps (default: start),
 *             onLab:  (result, values, code) => void, for example to update the code panel,
 *             onReset: (code) => void, to restore the code panel.
 *             The lab's steps use the same shape as o.steps(key).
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
    host.previousElementSibling?.classList.contains('fl-hint') && host.previousElementSibling.remove(); // the rebuilt flow adds its own tip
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

  const withSimple = (key, list) => {
    const plain = o.simple?.[key];
    if (plain) list.forEach((st, i) => { if (!st.simple && plain[i]) st.simple = plain[i]; });
    return list;
  };
  const stepsFor = (key) => withSimple(key, o.steps(key));

  build();
  steps = stepsFor(k);
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: o.hold ?? 2600, name: o.name || 'Flow' });

  function choose(key, play = true) {
    k = key;
    o.onChoose?.(k, code);
    build();
    flow.state = null;
    steps = stepsFor(k);
    player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }

  // manual controls: the lab's steps play in the same flow
  let lab = null;
  if (o.lab) {
    const { labKey, onLab, onReset, ...opts } = o.lab;
    lab = mountLab(stage, {
      ...opts,
      onRun(r, v) {
        choices?.querySelectorAll('button[data-sc]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        k = labKey ? labKey(v) : o.start;
        build();
        onLab?.(r, v, code);
        const ak = actorKey(k);
        const same = (o.keys || [k]).filter((x) => actorKey(x) === ak);
        flow.reserve([...same.flatMap((x) => (o.reserve ? o.reserve(x) : o.steps(x))), ...r.steps]);
        flow.state = null;
        steps = r.steps;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() {
        onReset?.(code);
        const b = choices?.querySelector(`button[data-sc="${o.start}"]`);
        if (b) b.click(); else choose(o.start, false);
      },
    });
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
  return { player, code, choose, lab, refresh: () => choose(k, false), get flow() { return flow; } };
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

/* =================== Tap for details, simple words, the lab, the quiz =================== */

const NS = 'https://cap.cloud.sap/docs/get-started/in-a-nutshell';
// add an info card to each actor, station and table by id
function withInfo(actors, info) {
  return actors.map((a) => ({
    ...a,
    ...(info[a.id] ? { info: info[a.id] } : {}),
    ...(a.stations ? { stations: a.stations.map((st) => (info[st.id] ? { ...st, info: info[st.id] } : st)) } : {}),
    ...(a.table ? { table: { ...a.table, ...(info[`${a.id}:table`] ? { info: info[`${a.id}:table`] } : {}) } } : {}),
  }));
}

const WATCH_INFO = {
  dev: { what: 'Your terminal, where <code>cds watch</code> keeps running while you add files to the project.',
    like: 'A cook who watches the counter: each time you put down a new ingredient, they start cooking again with it.',
    href: `${NS}#jumpstart-a-cap-project` },
  cds: { what: 'The CAP server started by <code>cds watch</code>. Each time a file changes, it loads the project again, deploys the model to a database and serves the services it finds.',
    like: 'A shop that rebuilds its shelves and opens its doors again each time a new delivery arrives.', href: `${NS}#jumpstart-a-cap-project` },
  load: { what: 'The project\'s model files are read and compiled into one model, here the entities of <code>db/schema.cds</code> and later the services in <code>srv/</code>.',
    like: 'Reading the recipe book before cooking.', capire: 'Let\'s feed our project by adding a simple domain model.', href: `${NS}#capture-domain-models` },
  deploy: { what: 'The model is deployed to a database: each entity becomes a table, and CSV files in <code>db/data</code> fill them.',
    like: 'Building the shelves and putting the first books on them.', capire: 'As previously shown, cds watch automatically bootstraps an SQLite in-process and in-memory database by default', href: `${NS}#using-databases` },
  serve: { what: 'Each service definition is served, so it can take requests. Without service definitions there is nothing to serve.',
    like: 'Opening the shop counter once there is something to sell.', capire: 'CAP-based services are full-fledged OData services out of the box', href: `${NS}#served-via-odata` },
  db: { what: 'An SQLite database that lives only in memory. It is created fresh at each restart, so it always matches your model.',
    like: 'A whiteboard: quick to write on, and wiped clean each time you start again.', capire: 'As previously shown, cds watch automatically bootstraps an SQLite in-process and in-memory database by default', href: `${NS}#using-databases` },
  'db:table': { what: 'The table for the <code>Books</code> entity. Its name is the entity\'s full name with dots turned into underscores.',
    like: 'A shelf labelled with the book entity\'s full name.', capire: 'Now, let\'s fill your database with initial data by adding a few plain CSV files under db/data like this:',
    code: 'ID,title,author_ID,stock\n201,Wuthering Heights,101,12', href: `${NS}#adding-initial-data` },
};

const REQ_INFO = {
  user: { what: 'Whoever sends requests: the browser for a read, or <code>test.http</code> in a REST client for the <code>submitOrder</code> action, sent as the mock user <code>alice</code>.',
    like: 'A customer at the shop counter with an order slip.', capire: 'User alice is a default user with admin privileges.', href: `${NS}#sample-http-request` },
  srv: { what: 'The service from <code>srv/cat-service.cds</code>. CAP serves its entities out of the box; <code>srv/cat-service.js</code> adds two handlers.',
    like: 'A shop where most orders are handled by the standard staff, plus two special helpers you hired.', capire: 'Service implementations essentially consist of one or more event handlers.', href: `${NS}#adding-custom-logic` },
  generic: { what: 'CAP\'s built-in handler. It reads the books for you, so there is no code of yours for a READ.',
    like: 'Staff who already know the standard jobs, so you only explain the unusual ones.', capire: 'While the generic providers serve most CRUD requests out of the box, …', href: `${NS}#adding-custom-logic` },
  order: { what: 'Your <code>on</code> handler for the <code>submitOrder</code> action. It lowers the stock only where the stock suffices, and records error 409 when no row changed.',
    like: 'A helper who takes books off the shelf only if there are enough, and otherwise says "sorry, not enough".',
    capire: 'Quite frequently, event handler implementations consume other services, …',
    code: "this.on ('submitOrder', async req => {\n  const {book,quantity} = req.data\n  const n = await UPDATE (Books, book)\n    .with ({ stock: {'-=': quantity }})\n    .where ({ stock: {'>=': quantity }})\n  n > 0 || req.error (409,`${quantity} exceeds stock for book #${book}`)\n})", href: `${NS}#consuming-other-services` },
  each: { what: 'Your <code>after</code> handler, run once for each book read. Books with more than 111 in stock get <code> -- 11% discount!</code> added to their title, only in the response.',
    like: 'A sticker put on some books as they leave the shop. The book on the shelf stays as it is.',
    code: "this.after ('each','Books', book => {\n  if (book.stock > 111) book.title += ` -- 11% discount!`\n})", href: `${NS}#adding-custom-logic` },
  db: { what: 'The in-memory SQLite database that <code>cds watch</code> deployed, with the rows from the CSV files.',
    like: 'The storeroom behind the shop.', capire: 'As previously shown, cds watch automatically bootstraps an SQLite in-process and in-memory database by default', href: `${NS}#using-databases` },
  'db:table': { what: 'The Books table, three of its columns. <code>submitOrder</code> changes the <code>stock</code> column.',
    like: 'A shelf of index cards, one per book, with a count of copies on each.', href: `${NS}#adding-initial-data` },
};

const WATCH_SIMPLE = {
  schema: [
    'You save a file that describes books, authors and genres. cds watch notices.',
    'cds watch reads the new file.',
    'It makes a small database in the computer\'s memory, just for trying things out.',
    'Each kind of thing becomes an empty table.',
    'The terminal says it worked. Nothing is open to visitors yet, because there are no services.',
  ],
  data: [
    'You add files with the first rows of data, one file per table.',
    'cds watch starts again and reads the model and the data files.',
    'It builds the tables again and fills each one from its file.',
    'The five books land in the Books table.',
    'The terminal lists each file it used.',
  ],
  srv: [
    'You add two services: one for admins and one for browsing books.',
    'cds watch reads them with the rest of the model.',
    'The database is built and filled as before. Services don\'t add tables.',
    'The Books table is ready with its five books.',
    'Now both services are open for requests.',
    'The terminal shows where each service can be reached.',
  ],
};
const REQ_SIMPLE = {
  read: [
    'The browser asks for the list of books.',
    'No code of yours is needed: CAP\'s built-in helper handles a read.',
    'The database finds all five books.',
    'The five books come back.',
    'Your helper adds a discount note to books with lots of copies.',
    'The browser gets the books. The table itself didn\'t change.',
  ],
  order: [
    'Alice orders 2 copies of book 201.',
    'Your order helper gets the book number and how many.',
    'There are 12 copies, enough for 2, so the count goes down to 10.',
    'One row changed, so there is no error.',
    'The order went through.',
  ],
  fail: [
    'Alice orders 20 copies of book 201.',
    'Your order helper gets the book number and how many.',
    'There are only 12 copies, so nothing changes.',
    'No row changed, so the helper records error 409.',
    'Alice gets the error message. The table is unchanged.',
  ],
};

/* ----- lab: send your own request ----- */
const implFor = (t) => IMPL.replace('book.stock > 111', `book.stock > ${t}`);
function httpFor(v) {
  if (v.request === 'read') return `### Browse books\nGET http://localhost:4004/browse/Books`;
  return `### Submit Order\nPOST http://localhost:4004/browse/submitOrder\nContent-Type: application/json\n${v.user === 'alice' ? 'Authorization: Basic alice:\n' : ''}\n${String(v.body).trim()}`;
}

function simulateReq(v) {
  const T = (x = {}) => ({ db: { rows: B3, ...x } });
  const t = v.threshold;
  if (t === '' || !Number.isInteger(t) || t < 0) throw new LabError('Give the discount threshold as a whole number, like 111.');
  const anon = v.user !== 'alice';
  const S = [];
  if (v.request === 'read') {
    if (String(v.body).trim()) throw new LabError('A GET request has no body here. Clear the body, or pick submitOrder.');
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /browse/Books', lines: ['/browse/Books', ...(anon ? ['(no Authorization)'] : [])] };
    const g = { user: { ...req, title: 'Sent' } };
    const hits = B3.filter((b) => b.stock > t);
    const out = B3.map((b) => (b.stock > t ? `${b.ID} ${b.title} -- 11% discount!` : `${b.ID} ${b.title}`));
    const em = B3.map((b, i) => (b.stock > t ? i : -1)).filter((i) => i >= 0);
    S.push({ at: 'user', token: req, tables: T(), file: 'http', code: ['GET http://localhost:4004/browse/Books'],
      cap: `The browser asks for <code>/browse/Books</code>${anon ? ' without logging in. <code>Books</code> has no <code>@requires</code>, and in development unrestricted services aren\'t authenticated, so that is fine' : ''}.`,
      simple: `The browser asks for the list of books${anon ? ', without logging in. Reading books is open to everyone' : ''}.` });
    S.push({ at: 'generic', token: { title: 'req', meta: "'READ'", pill: 'READ', lines: [['event', "'READ'"], ['target', 'Books']] }, ghosts: g, dim: ['order'], notes: { generic: 'Serves READ for you', order: 'Not for READ' }, tables: T(), file: 'impl', code: [],
      cap: 'The generic provider serves the READ. There is no custom code for it.', simple: 'CAP\'s built-in helper handles the read.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'to db', pill: 'SELECT', lines: ['SELECT ID, title, stock', `FROM ${BOOKS_T}`] }, ghosts: g, active: ['generic'], tables: T({ hi: B3.map((b) => b.ID) }), file: 'impl', code: [],
      cap: 'The query runs on the database. All five rows match.', simple: 'The database finds all five books.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: B3.map((b) => `${b.ID} ${b.title} (${b.stock})`) }, ghosts: g, active: ['generic'], tables: T(), file: 'impl', code: [],
      cap: 'Five books come back, each with its stock.', simple: 'The five books come back.' });
    S.push({ at: 'each', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: out, em }, ghosts: g, notes: { each: `${hits.length} of 5 get the note` }, tables: T(), file: 'impl', code: ["this.after ('each','Books'", `if (book.stock > ${t})`],
      cap: hits.length ? `The <code>after ('each')</code> handler runs once per book. ${hits.map((b) => `${b.title} (${b.stock})`).join(', ')} ${hits.length === 1 ? 'has' : 'have'} more than ${t} in stock and get${hits.length === 1 ? 's' : ''} <code> -- 11% discount!</code>.` : `The <code>after ('each')</code> handler runs once per book. No book has more than ${t} in stock, so no title changes.`,
      simple: hits.length ? `Books with more than ${t} copies get a discount note.` : `No book has more than ${t} copies, so no note is added.` });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: out, em }, ghosts: g, tables: T(), file: 'impl', code: [],
      cap: 'The browser gets the books. The table still has the plain titles: only the outbound data changed.', simple: 'The browser gets the books. The table didn\'t change.' });
    return { steps: S, outcome: `200 OK: ${hits.length} of 5 discounted`, http: httpFor(v), impl: implFor(t) };
  }
  // submitOrder
  const body = parseJson(v.body, 'The request body');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('Send one JSON object, like { "book": 201, "quantity": 2 }.');
  const extra = Object.keys(body).filter((x) => !['book', 'quantity'].includes(x));
  if (extra.length) throw new LabError(`submitOrder only has the parameters book and quantity, not ${extra.join(', ')}.`);
  if (!Number.isInteger(body.book)) throw new LabError('Give book as a whole number, like 201.');
  if (!Number.isInteger(body.quantity) || body.quantity < 1) throw new LabError('Give quantity as a whole number of 1 or more. capire\'s handler doesn\'t check other values, so they aren\'t modelled here.');
  const { book, quantity: q } = body;
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: ['/browse/submitOrder', anon ? '(no Authorization)' : 'Authorization: alice', `{ "book": ${book}, "quantity": ${q} }`], em: [2] };
  const g = { user: { ...req, title: 'Sent', em: [] } };
  S.push({ at: 'user', token: req, tables: T(), file: 'http', code: ['POST http://localhost:4004/browse/submitOrder', ...(anon ? [] : ['Authorization: Basic alice:']), '"quantity"'],
    cap: `<code>test.http</code> sends <code>submitOrder</code>${anon ? ' without an <code>Authorization</code> header' : ' as <code>alice</code>'}: book ${book}, quantity ${q}.`,
    simple: `${anon ? 'Someone who isn\'t logged in' : 'Alice'} orders ${q} ${q === 1 ? 'copy' : 'copies'} of book ${book}.` });
  if (anon) {
    S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'anonymous', lines: [['event', "'submitOrder'"], ['user', 'anonymous']] }, ghosts: g, dim: ['generic', 'order', 'each'], notes: { order: 'Not run' }, tables: T(), file: 'srv', code: ["@requires: 'authenticated-user'", 'action submitOrder'],
      cap: 'The action is annotated <code>@requires: \'authenticated-user\'</code>. The anonymous user is rejected due to missing authentication, before your handler runs.',
      simple: 'Only logged-in users may order, so the request is stopped before the order helper sees it.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401 Unauthorized'] }, ghosts: g, dim: ['generic', 'order', 'each'], tables: T(), file: 'srv', code: ["@requires: 'authenticated-user'"],
      cap: 'The client gets <code>401</code>. The table is unchanged.', simple: 'The answer is "not logged in". Nothing changed.' });
    return { steps: S, outcome: '401 Unauthorized', http: httpFor(v), impl: implFor(t) };
  }
  S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'submitOrder', lines: [['event', "'submitOrder'"], ['data', `{book: ${book}, quantity: ${q}}`]], em: [1] }, ghosts: g, dim: ['generic'], notes: { generic: 'Not for actions', order: 'Your handler runs' }, tables: T(), file: 'impl', code: ["this.on ('submitOrder'", 'const {book,quantity} = req.data'],
    cap: 'Your <code>on</code> handler for <code>submitOrder</code> runs and reads <code>book</code> and <code>quantity</code> from <code>req.data</code>.', simple: 'Your order helper gets the book number and how many.' });
  const found = B3.find((b) => b.ID === book);
  const sql = { title: 'UPDATE', meta: 'to db', pill: 'UPDATE', lines: [`UPDATE ${BOOKS_T}`, `SET stock = stock - ${q}`, `WHERE ID = ${book}`, `AND stock >= ${q}`], em: [3] };
  const ran = { ...g, db: { ...sql, title: 'Ran', em: [] } };
  const updCode = ['const n = await UPDATE (Books, book)', ".with ({ stock: {'-=': quantity }})", ".where ({ stock: {'>=': quantity }})"];
  if (found && found.stock >= q) {
    const rows = B3.map((b) => (b.ID === book ? { ...b, stock: b.stock - q } : b));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: { db: { rows, cells: { [book]: ['stock'] }, old: { [book]: { stock: found.stock } } } }, file: 'impl', code: updCode,
      cap: `Book ${book} has ${found.stock}, at least ${q}, so its <code>stock</code> goes from ${found.stock} to ${found.stock - q}.`, simple: `There are ${found.stock} copies, enough for ${q}, so the count goes down to ${found.stock - q}.` });
    S.push({ at: 'db:back', token: { title: 'n', meta: 'rows changed', pill: 'n = 1', lines: ['1'] }, ghosts: ran, active: ['order'], tables: { db: { rows } }, file: 'impl', code: ['n > 0 || req.error'],
      cap: '<code>n</code> is 1, so <code>n &gt; 0</code> holds and no error is recorded.', simple: 'One row changed, so there is no error.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'success', lines: ['no error', 'submitOrder returns nothing'] }, ghosts: ran, dim: ['each'], notes: { each: 'Not for submitOrder' }, tables: { db: { rows } }, file: 'impl', code: [],
      cap: 'The order went through.', simple: 'The order went through.' });
    return { steps: S, outcome: `OK: book ${book} stock ${found.stock} → ${found.stock - q}`, http: httpFor(v), impl: implFor(t) };
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: T(found ? { hi: [book] } : {}), file: 'impl', code: updCode,
    cap: found ? `Book ${book} has only ${found.stock}, less than ${q}. The <code>where</code> clause matches no row, so nothing changes.` : `There is no book ${book} in the table, so the <code>UPDATE</code> matches no row and nothing changes.`,
    simple: found ? `There are only ${found.stock} copies, not enough for ${q}, so nothing changes.` : `There is no book ${book}, so nothing changes.` });
  S.push({ at: 'db:back', token: { title: 'n', meta: 'rows changed', pill: 'n = 0', lines: ['0'] }, ghosts: ran, active: ['order'], tables: T(), file: 'impl', code: ['n > 0 || req.error'],
    cap: '<code>n</code> is 0, so <code>req.error</code> records an error with status 409.', simple: 'No row changed, so the helper records error 409.' });
  S.push({ at: 'user:back', token: { title: 'Error response', meta: '409', pill: '409', lines: [`${q} exceeds stock`, `for book #${book}`] }, ghosts: ran, dim: ['each'], notes: { each: 'Not for submitOrder' }, tables: T(), file: 'impl', code: ['req.error (409'],
    cap: `The client gets 409 with <code>${q} exceeds stock for book #${book}</code>${found ? '' : '. The handler only counts changed rows, so a missing book gets the same message'}.`,
    simple: `The answer is error 409: ${q} is more than there are of book ${book}.` });
  return { steps: S, outcome: `409: ${q} exceeds stock for book #${book}`, http: httpFor(v), impl: implFor(t) };
}

const REQ_DEFAULTS = { request: 'order', body: '{ "book": 201, "quantity": 2 }', user: 'alice', threshold: 111 };
const REQ_PRESETS = [
  { label: 'Order 2 of book 201', values: {}, expect: 'OK: book 201 stock 12 → 10', note: '12 is at least 2, so the update changes one row.' },
  { label: 'Order 20 of book 201', values: { body: '{ "book": 201, "quantity": 20 }' }, expect: '409: 20 exceeds stock for book #201', note: 'The <code>where</code> clause matches no row, so <code>n</code> is 0 and the handler records 409.' },
  { label: 'Order exactly 12', values: { body: '{ "book": 201, "quantity": 12 }' }, expect: 'OK: book 201 stock 12 → 0', note: 'The condition is <code>stock &gt;= quantity</code>, so ordering all 12 still works.' },
  { label: 'Order a book that isn\'t there', values: { body: '{ "book": 999, "quantity": 1 }' }, expect: '409: 1 exceeds stock for book #999', note: 'This handler only checks how many rows changed, so a missing book gets the same 409.' },
  { label: 'Order without logging in', values: { user: 'nobody' }, expect: '401 Unauthorized', note: '<code>@requires: \'authenticated-user\'</code> rejects the anonymous user before the handler runs.' },
  { label: 'Read, discount over 300', values: { request: 'read', body: '', threshold: 300 }, expect: '200 OK: 2 of 5 discounted', note: 'The Raven (333) and Eleonora (555) are over 300.' },
  { label: 'Read without logging in', values: { request: 'read', body: '', user: 'nobody' }, expect: '200 OK: 2 of 5 discounted', note: '<code>Books</code> has no <code>@requires</code>, so reading works without logging in.' },
];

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
      actors: () => withInfo(WATCH_ACTORS, WATCH_INFO), steps: watchSteps, keys: ['schema', 'data', 'srv'], start: 'schema', simple: WATCH_SIMPLE,
      skins: { dev: { icon: TERMINAL } }, label: 'Files you add, travelling through cds watch into the in-memory database', name: 'cds watch',
    });
  }
  const req = document.getElementById('ns-req');
  if (req) {
    const actors = withInfo(REQ_ACTORS, REQ_INFO);
    mountFlowStage(req, {
      flow: '#ns-req-flow', choices: '#ns-req-choices', code: '#ns-req-code', codeLabel: 'Service implementation and requests',
      files: [
        { id: 'impl', label: 'srv/cat-service.js', lang: 'js', code: IMPL },
        { id: 'http', label: 'test.http', lang: 'http', code: HTTP },
        { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: SERVICES.split('\n\n-- srv/admin-service.cds')[0].replace('-- srv/cat-service.cds\n', '') },
      ],
      actors: () => actors, steps: reqSteps, keys: ['read', 'order', 'fail'], start: 'read', scroll: true, simple: REQ_SIMPLE,
      label: 'A request through CatalogService to the Books table and back', name: 'Request flow',
      lab: {
        summary: 'Change the request, the payload and the user',
        intro: 'Pick a request, edit its JSON body, choose who sends it and the discount threshold, then run it. The flow, <code>test.http</code> and the handler code follow what you set.',
        fields: [
          { id: 'request', label: 'Request', type: 'select', options: [['order', 'POST submitOrder'], ['read', 'GET /browse/Books']] },
          { id: 'user', label: 'Sent by', type: 'select', options: [['alice', 'alice, logged in'], ['nobody', 'nobody, not logged in']] },
          { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 3, wide: true, hint: 'For submitOrder: book (201, 207, 251, 252, 271 exist) and quantity.' },
          { id: 'threshold', label: 'Discount when stock is over', type: 'number', hint: 'capire uses 111' },
        ],
        defaults: REQ_DEFAULTS, presets: REQ_PRESETS, run: simulateReq,
        onLab: (r, v, code) => { code.setCode('impl', r.impl); code.setCode('http', r.http); },
        onReset: (code) => { code.setCode('impl', IMPL); code.setCode('http', HTTP); },
      },
    });
  }
  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You save <code>db/schema.cds</code> but no service definitions yet. What does <code>cds watch</code> do?', options: ['Deploys the tables, serves nothing', 'Serves the entities directly', 'Waits until a service exists'], answer: 0,
      why: 'capire\'s log after adding the schema shows <code>successfully deployed to in-memory database.</code> Services are only served once you add service definitions to <code>srv/</code>.' },
    { q: 'Which database does <code>cds watch</code> use by default?', options: ['A db.sqlite file', 'SQLite in memory', 'SAP HANA'], answer: 1,
      why: 'capire: "cds watch automatically bootstraps an SQLite in-process and in-memory database by default".' },
    { q: 'Book 201 has 12 in stock. <code>submitOrder</code> asks for 20. What happens?', options: ['Stock goes to -8', 'No row changes, the client gets 409', 'Stock goes to 0'], answer: 1,
      why: 'The <code>UPDATE</code> only matches where <code>stock &gt;= quantity</code>, so <code>n</code> is 0 and <code>req.error (409, …)</code> records the error.' },
    { q: 'Does the <code>after (\'each\',\'Books\')</code> handler change titles in the table?', options: ['Yes', 'No, only in the response'], answer: 1,
      why: 'An <code>after</code> handler changes the results on their way out. The rows in the database keep their plain titles.' },
  ], { href: NS });
}
