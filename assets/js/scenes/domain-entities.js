// Scene: a CREATE request from the browser travels through the generic service provider to the entity's table.
// The key is filled in (UUID keys automatically) or taken from the payload, and the default value of stock applies
// when the payload leaves it out. Model lines from capire guides/domain (Domain Entities, Primary Keys, Prefer
// Canonic Keys), cds/cdl (Default Values), SQL types from cds/types, key filling from guides/services/served-ootb
// (Auto-Generated Keys), defaults compared with managed data from guides/domain (Managed Data).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const TABLE = 'sap_capire_bookshop_Books';
const NEW_UUID = '5b0e2c7d…';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function files(o) {
  const schema = o.key === 'cuid'
    ? `using { cuid } from '@sap/cds/common';\nnamespace sap.capire.bookshop;\n\nentity Books : cuid {\n  title : String(111);\n  stock : Integer default 0;\n}`
    : `namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  title  : String(111);\n  stock  : Integer default 0;\n}`;
  const sql = [`CREATE TABLE ${TABLE} (`, `  ID ${o.key === 'cuid' ? 'NVARCHAR(36)' : 'INTEGER'},`, '  title NVARCHAR(111),', '  stock INTEGER DEFAULT 0,', '  PRIMARY KEY(ID)', ');'].join('\n');
  const body = [];
  if (o.key !== 'cuid') body.push('"ID": 207');
  body.push(`"title": ${JSON.stringify(o.title)}`);
  if (o.stock) body.push('"stock": 12');
  const req = `POST /Books\n{ ${body.join(', ')} }`;
  return [
    { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
    { id: 'common', label: '@sap/cds/common', lang: 'cds', code: '// @sap/cds/common\naspect cuid { key ID : UUID }', caption: 'As capire shows it under Prefer Canonic Keys.' },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
    { id: 'req', label: 'request', lang: 'http', code: req, caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
  ];
}

function rowsFor(o) {
  return o.key === 'cuid'
    ? [{ ID: '7a3e91c0…', title: 'Wuthering Heights', stock: 12 }, { ID: 'c41f0d58…', title: 'The Raven', stock: 333 }]
    : [{ ID: 201, title: 'Wuthering Heights', stock: 12 }, { ID: 251, title: 'The Raven', stock: 333 }];
}

function steps(o) {
  const cuid = o.key === 'cuid';
  const base = rowsFor(o);
  const T = () => ({ db: { rows: base } });
  const title = JSON.stringify(o.title);
  const body = [...(cuid ? [] : ['"ID": 207,']), `"title": ${title}${o.stock ? ',' : ''}`, ...(o.stock ? ['"stock": 12'] : [])];
  const http = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: ['/Books', '{', ...body.map((l) => `  ${l}`), '}'] };
  const g = { user: { ...http, title: 'Sent' } };
  const data = [...(cuid ? [] : [['ID', '207']]), ['title', title], ...(o.stock ? [['stock', '12']] : [])];
  const withKey = cuid ? [['ID', NEW_UUID], ...data] : data;
  const id = cuid ? NEW_UUID : 207;
  const stock = o.stock ? 12 : 0;
  const rows = [...base, { ID: id, title: o.title, stock }];
  const cols = ['ID', 'title', ...(o.stock ? ['stock'] : [])];
  const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: [`INSERT INTO ${TABLE.replace(/_/g, '_\u200b')}`, `(${cols.join(', ')})`, `VALUES (${cols.map(() => '?').join(', ')})`] };
  return [
    { at: 'user', token: http, tables: T(), code: ['schema', ['entity Books']],
      cap: 'Entities represent a domain\'s data; in a relational database, <code>Books</code> becomes a table. A client creates an entry with <code>POST /Books</code>.' },
    cuid
      ? { at: 'key', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: withKey, em: [0] }, ghosts: g, notes: { key: 'New UUID' }, tables: T(), code: ['common', ['aspect cuid']],
        cap: '<code>Books : cuid</code> has the canonical key <code>key ID : UUID</code>. On CREATE operations, key elements of type UUID are filled in automatically.' }
      : { at: 'key', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: withKey, em: [0] }, ghosts: g, notes: { key: 'ID from the payload' }, tables: T(), code: ['schema', ['key ID']],
        cap: 'Only key elements of type UUID are filled in automatically. This <code>Integer</code> key comes from the payload: <code>ID: 207</code>.' },
    { at: 'insert', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: withKey, em: o.stock ? [withKey.length - 1] : [] }, ghosts: g, notes: { insert: o.stock ? 'stock: 12 sent' : 'No stock sent' }, tables: T(), code: ['schema', ['stock']],
      cap: o.stock
        ? 'The payload provides <code>stock: 12</code>. For a <code>default</code> element, provided values in a CREATE request are written to the database.'
        : 'The payload has no value for <code>stock</code>. Its declaration says <code>default 0</code>.' },
    { at: 'db', token: sql, ghosts: g, active: ['insert'], tables: { db: { rows, fresh: [id], cells: { [id]: o.stock ? [] : ['stock'] } } }, code: ['sql', o.stock ? ['PRIMARY KEY'] : ['DEFAULT 0']],
      cap: o.stock
        ? 'The row is stored with <code>stock</code> 12, identified by its primary key <code>ID</code>.'
        : 'As in SQL, the default value is filled in upon INSERTs if no value is specified: the new row gets <code>stock</code> 0.' },
    { at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['ID', cuid ? NEW_UUID : '207'], ['title', title], ['stock', String(stock)]], em: cuid ? [0] : [] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: ['req', ['POST /Books']],
      cap: `The client gets <code>${esc(o.title)}</code> back${cuid ? ', with the <code>ID</code> the runtime generated' : ''}. ${o.stock ? 'Pick "POST without stock" to see the default apply.' : 'Pick "POST with stock" to see that provided values for defaults are kept, unlike managed data.'}` },
  ];
}

// let a table wider than its card scroll sideways inside the card, while the table name stays put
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

export function mountDomainEntities(stage) {
  const host = stage.querySelector('#de-flow');
  const keyBtns = [...stage.querySelectorAll('#de-key button')];
  const stockBtns = [...stage.querySelectorAll('#de-stock button')];
  const titleIn = stage.querySelector('#de-title');
  const titleHint = stage.querySelector('#de-title-hint');
  let o, S, flow, code, player;

  const pressed = (list) => list.find((b) => b.getAttribute('aria-pressed') === 'true');
  const read = () => ({ key: pressed(keyBtns).dataset.key, stock: pressed(stockBtns).dataset.stock === 'yes', title: (titleIn.value.trim() || 'Jane Eyre').slice(0, 40) });

  function makeFlow() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const cuid = o.key === 'cuid';
    flow = new Flow(host, {
      label: 'A CREATE request travelling to the Books table',
      actors: [
        { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 180 },
        { id: 'srv', kind: 'service', title: 'Service provider', sub: 'generic handlers', grow: 2.2, stations: [
          { id: 'key', title: 'primary key', code: cuid ? 'key ID : UUID' : 'key ID : Integer' },
          { id: 'insert', title: 'on CREATE', code: 'stock default 0' },
        ] },
        { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2, min: 270, inCaption: 'SQL in', outCaption: 'Row stored',
          table: { name: TABLE, key: 'ID', columns: ['ID', 'title', 'stock'], rows: rowsFor(o) } },
      ],
    });
    wrapTables(host);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(play) {
    o = read();
    makeFlow();
    S = steps(o);
    flow.reserve(S);
    const f = files(o);
    if (!code) code = codePanel(stage.querySelector('#de-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'Entity to table' });
    else player.setSteps(caps);
    if (play && !reducedMotion()) player.play();
  }

  [keyBtns, stockBtns].forEach((list) => list.forEach((b) => b.addEventListener('click', () => {
    list.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup(true);
  })));
  let timer;
  titleIn.addEventListener('input', () => {
    const v = titleIn.value;
    const ok = v.trim().length > 0 && v.length <= 40;
    titleIn.setAttribute('aria-invalid', String(!ok));
    titleHint.textContent = ok ? '' : (v.length > 40 ? 'Up to 40 characters here.' : 'Type a title.');
    clearTimeout(timer);
    if (ok) timer = setTimeout(() => setup(false), 350);
  });
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
