// Scene: one HTTP request travels from the browser through CatalogService, which has no custom code, so the
// generic handler serves it on the primary database and the response goes back. Request lines, ORDER BY rules,
// paging limits, PATCH semantics, the association rule and cascaded deletes are from capire,
// guides/services/served-ootb; the served path rule is from node.js/cds-serve.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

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

const REQS = {
  one: { m: 'GET', url: 'GET .../Books/201', path: '.../Books/201', event: 'READ', what: 'reading single data entities' },
  list: { m: 'GET', url: 'GET .../Books?$orderby=title', path: '.../Books?$orderby=title', event: 'READ', what: 'reading data entity sets with advanced query options' },
  create: { m: 'POST', url: 'POST .../Books', path: '.../Books', event: 'CREATE', what: 'creating new data entities' },
  patch: { m: 'PATCH', url: 'PATCH .../Books/201', path: '.../Books/201', event: 'UPDATE', what: 'updating data entities' },
  del: { m: 'DELETE', url: 'DELETE .../Books/201', path: '.../Books/201', event: 'DELETE', what: 'deleting data entities' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const q = (s) => `'${String(s).replace(/'/g, "\\'")}'`;

function payload(kind, t) {
  if (kind === 'create') return `{ ID:121, title: ${q(t)}, author: {ID:12} }`;
  if (kind === 'patch') return `{ title: ${q(t)} }`;
  return '';
}
function sqlFile(kind, t) {
  if (kind === 'one') return 'SELECT ... from my_Books\nWHERE ID = 201;';
  if (kind === 'list') return 'SELECT ... from my_Books ORDER BY\n  title,      -- request-specific order has precedence\n  ID;         -- default order still applied in addition';
  if (kind === 'create') return `INSERT into my_Books\n  (ID, title, author_ID)\n  VALUES (121, ${q(t)}, 12);`;
  if (kind === 'patch') return `UPDATE my_Books\n  SET title = ${q(t)}\n  WHERE ID = 201;`;
  return 'DELETE from my_Books\n  WHERE ID = 201;';
}
function files(kind, t) {
  const r = REQS[kind], p = payload(kind, t);
  return [
    { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: SERVICE, caption: 'Service definition from capire\'s Implicit Sorting example. No .js file, no custom handlers.' },
    { id: 'req', label: 'request', lang: 'http', code: p ? `${r.url}\n${p}` : r.url, caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
    { id: 'sql', label: 'SQL', lang: 'sql', code: sqlFile(kind, t), caption: 'ORDER BY follows capire\'s implicit sorting example. Other statements are illustrative and differ per database.' },
  ];
}

function steps(kind, t) {
  const r = REQS[kind];
  const p = payload(kind, t);
  const T = (extra = {}) => ({ db: { rows: ROWS, ...extra } });
  const http = { title: 'HTTP request', meta: r.m, pill: `${r.m} /Books`, lines: [r.path.replace('?', '\u200b?'), ...(kind === 'create' ? ['{ ID:121,', `  title: ${q(t)},`, '  author: {ID:12} }'] : kind === 'patch' ? [`{ title: ${q(t)} }`] : [])] };
  const g = { user: { ...http, title: 'Sent' } };
  const req = (lines = [], em = []) => ({ title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', `'${r.event}'`], ['target', 'Books'], ...lines], em });
  const first = [
    { at: 'user', token: http, tables: T(), code: ['req', p ? [1, 2] : [1]],
      cap: `The client sends <code>${esc(r.url)}</code>${p ? ' with a payload' : ''}: ${r.what}.` },
    { at: 'custom', token: req(), ghosts: g, notes: { custom: 'None: no .js file' }, tables: T(), code: ['srv', ['service CatalogService']],
      cap: 'No custom code: there is no <code>srv/cat-service.js</code> next to the service model, so there are no custom handlers to run.' },
  ];
  const ran = (sql) => ({ ...g, db: { ...sql, title: 'Ran' } });

  if (kind === 'one') {
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ... from my_Books', 'WHERE ID = 201'] };
    return [...first,
      { at: 'generic', token: req([['key', 'ID = 201']], [2]), ghosts: g, notes: { generic: 'Serves READ' }, tables: T(), code: ['srv', ['entity Books as projection on my.Books']],
        cap: 'The generic handler serves the <code>READ</code> event, on top of the default primary database.' },
      { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: T({ hi: [201] }), code: ['sql', [1, 2]],
        cap: 'It reads the single entity with key <code>201</code> from the primary database.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: [['ID', '201'], ['title', "'Wuthering Heights'"], ['author_ID', '101'], ['stock', '12']] }, ghosts: ran(sql), tables: T(), code: ['req', [1]],
        cap: 'The record is returned to the client. No line of code was written for it.' },
    ];
  }
  if (kind === 'list') {
    const sorted = ROWS.slice().sort((a, b) => a.title.localeCompare(b.title) || a.ID - b.ID);
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ... from my_Books', 'ORDER BY title, ID'], em: [1] };
    return [...first,
      { at: 'generic', token: req([['orderBy', 'title, ID']], [2]), ghosts: g, notes: { generic: 'Adds ORDER BY' }, tables: T(), code: ['sql', [2, 3, 4]],
        cap: 'Paging requires implied sorting. The request\'s <code>$orderby=title</code> has precedence, and the entity\'s primary key <code>ID</code> is still applied in addition.' },
      { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows: sorted, hi: sorted.map((x) => x.ID) } }, code: ['sql', [1]],
        cap: 'CAP runtimes delegate sorting to the database, which returns the rows in that order.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: [', ...sorted.map((x) => `  ${x.ID} ${x.title}`), ']'] }, ghosts: ran({ ...sql, em: [] }), tables: { db: { rows: sorted } }, code: ['req', [1]],
        cap: 'Result sets are truncated to 1,000 records max by default. These 4 fit on one page, so the response carries no <code>@odata.nextLink</code>.' },
    ];
  }
  if (kind === 'create') {
    const rows = [...ROWS, { ID: 121, title: t, author_ID: 12, stock: '' }];
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT into my_Books', '(ID, title, author_ID)', 'VALUES (?, ?, ?)'] };
    return [...first,
      { at: 'generic', token: req([['author', '{ID:12}'], ['author_ID', '12']], [3]), ghosts: g, notes: { generic: 'Serves CREATE' }, tables: T(), code: ['req', [2]],
        cap: '<code>author</code> is an association, so the runtime fills in the foreign key to an existing target entry: <code>{ID:12}</code> becomes <code>author_ID</code> 12.' },
      { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows, fresh: [121] } }, code: ['sql', [1, 2, 3]],
        cap: 'The new row is inserted into <code>my_Books</code>. <code>stock</code> wasn\'t sent, so it stays empty.' },
      { at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['ID', '121'], ['title', q(t)], ['author_ID', '12']] }, ghosts: ran(sql), tables: { db: { rows } }, code: ['req', [1]],
        cap: 'The client gets <code>201 Created</code>, with the new entity.' },
    ];
  }
  if (kind === 'patch') {
    const rows = ROWS.map((x) => (x.ID === 201 ? { ...x, title: t } : x));
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE my_Books', 'SET title = ?', 'WHERE ID = 201'] };
    return [...first,
      { at: 'generic', token: req([['data', `{ title: ${q(t)} }`]], [2]), ghosts: g, notes: { generic: 'Serves UPDATE' }, tables: T(), code: ['req', [2]],
        cap: 'The generic handler serves the <code>UPDATE</code> event with the payload as <code>req.data</code>.' },
      { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows, cells: { 201: ['title'] }, old: { 201: { title: 'Wuthering Heights' } } } }, code: ['sql', [1, 2, 3]],
        cap: `<code>title</code> of row 201 is updated to <code>${esc(q(t))}</code>.` },
      { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: [['ID', '201'], ['title', q(t)], ['author_ID', '101'], ['stock', '12']] }, ghosts: ran(sql), tables: { db: { rows } }, code: ['req', [2]],
        cap: 'Omitted fields are left untouched for <code>PATCH</code> requests: <code>author_ID</code> and <code>stock</code> keep their values.' },
    ];
  }
  const sql = { title: 'SQL', meta: 'to cds.db', pill: 'DELETE', lines: ['DELETE from my_Books', 'WHERE ID = 201'] };
  const left = ROWS.filter((x) => x.ID !== 201);
  return [...first,
    { at: 'generic', token: req([['key', 'ID = 201']], [2]), ghosts: g, notes: { generic: 'Serves DELETE' }, tables: T(), code: ['srv', ['entity Books as projection on my.Books']],
      cap: 'The generic handler serves the <code>DELETE</code> event for key <code>201</code>.' },
    { at: 'db', token: sql, ghosts: g, active: ['generic'], tables: T({ struck: [201] }), code: ['sql', [1, 2]],
      cap: 'Row 201 is deleted from <code>my_Books</code>.' },
    { at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'deleted', lines: ['no content'] }, ghosts: ran(sql), tables: { db: { rows: left } }, code: ['srv', ['entity Books as projection on my.Books']],
      cap: 'Deleting a root of a composition hierarchy results in a cascaded delete of all nested children. <code>Books</code> has no compositions here, so one row goes.' },
  ];
}

export function mountServedOotb(stage) {
  const host = stage.querySelector('#oo-flow');
  const seg = stage.querySelector('#oo-req');
  const title = stage.querySelector('#oo-title');
  const titleField = stage.querySelector('#oo-title-field');
  const hint = stage.querySelector('#oo-title-hint');
  let kind = 'list', S, code, player;
  const t = () => title.value.trim() || 'Jane Eyre';

  const flow = new Flow(host, {
    label: 'A request served by the generic handler, travelling to the Books table and back',
    actors: [
      { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190 },
      { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.cds', grow: 2.1, stations: [
        { id: 'custom', title: 'custom handlers', code: 'srv/cat-service.js' },
        { id: 'generic', title: 'on', code: 'generic handler' },
      ] },
      { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2.3, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
        table: { name: 'my_Books', key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: ROWS } },
    ],
  });
  host.querySelectorAll('.fl-table > table').forEach((tb) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'Table my_Books, scrolls sideways');
    tb.before(w);
    w.appendChild(tb);
  });
  // the generic station names the event it serves
  const evName = host.querySelector('[data-station="generic"] .fl-st-name');

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(play) {
    const on = kind === 'create' || kind === 'patch';
    title.disabled = !on;
    titleField.classList.toggle('is-off', !on);
    hint.textContent = on ? '' : 'Used by POST and PATCH.';
    evName.textContent = `on ${REQS[kind].event}`;
    S = steps(kind, t()).map((st, i) => (i >= 2 ? { ...st, dim: ['custom'], notes: { custom: 'None', ...st.notes } } : st));
    flow.reserve(S);
    const f = files(kind, t());
    if (!code) code = codePanel(stage.querySelector('#oo-code'), f, { label: 'Service, request and SQL' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap }));
    flow.state = null;
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'Generic request' });
    else player.setSteps(caps);
    if (play && !reducedMotion()) player.play();
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-req]');
    if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    kind = b.dataset.req;
    setup(true);
  });
  let timer;
  title.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => setup(false), 300); });
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
