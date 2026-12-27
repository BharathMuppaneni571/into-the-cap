// Scene: a CREATE request from the browser travels through the generic service provider to the entity's table.
// The key is filled in (UUID keys automatically) or taken from the payload, and the default value of stock applies
// when the payload leaves it out. Model lines from capire guides/domain (Domain Entities, Primary Keys, Prefer
// Canonic Keys), cds/cdl (Default Values), SQL types from cds/types, key filling from guides/services/served-ootb
// (Auto-Generated Keys), defaults compared with managed data from guides/domain (Managed Data).
// The lab lets the reader change the key, the default, a createdAt element (managed or default) and the payload.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const TABLE = 'sap_capire_bookshop_Books';
const NEW_UUID = '5b0e2c7d…';
const HREF = {
  entities: 'https://cap.cloud.sap/docs/guides/domain/#domain-entities',
  keys: 'https://cap.cloud.sap/docs/guides/domain/#primary-keys',
  uuids: 'https://cap.cloud.sap/docs/guides/domain/#prefer-uuids-for-keys',
  autokeys: 'https://cap.cloud.sap/docs/guides/services/served-ootb#auto-generated-keys',
  defaults: 'https://cap.cloud.sap/docs/cds/cdl#default-values',
  ootb: 'https://cap.cloud.sap/docs/guides/services/served-ootb#serving-crud',
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nowStamp = () => `${new Date().toISOString().slice(0, 10)}T…Z`;

// cfg: { key: 'cuid'|'int', def: number|null, created: 'none'|'managed'|'default', body: {...} }
function files(c) {
  const stockLine = `stock : Integer${c.def === null ? '' : ` default ${c.def}`};`;
  const createdLine = c.created === 'managed' ? 'createdAt : Timestamp @cds.on.insert: $now;' : c.created === 'default' ? 'createdAt : Timestamp default $now;' : '';
  const schema = c.key === 'cuid'
    ? `using { cuid } from '@sap/cds/common';\nnamespace sap.capire.bookshop;\n\nentity Books : cuid {\n  title : String(111);\n  ${stockLine}${createdLine ? `\n  ${createdLine}` : ''}\n}`
    : `namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  title  : String(111);\n  ${stockLine.replace('stock :', 'stock  :')}${createdLine ? `\n  ${createdLine}` : ''}\n}`;
  const sql = [`CREATE TABLE ${TABLE} (`, `  ID ${c.key === 'cuid' ? 'NVARCHAR(36)' : 'INTEGER'},`, '  title NVARCHAR(111),', `  stock INTEGER${c.def === null ? '' : ` DEFAULT ${c.def}`},`,
    ...(c.created !== 'none' ? ['  createdAt TIMESTAMP,'] : []), '  PRIMARY KEY(ID)', ');'].join('\n');
  const req = `POST /Books\n${JSON.stringify(c.body, null, 1).replace(/\n\s*/g, ' ')}`;
  return [
    { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
    { id: 'common', label: '@sap/cds/common', lang: 'cds', code: '// @sap/cds/common\naspect cuid { key ID : UUID }', caption: 'As capire shows it under Prefer Canonic Keys.' },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
    { id: 'req', label: 'request', lang: 'http', code: req, caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
  ];
}

function rowsFor(c) {
  const base = c.key === 'cuid'
    ? [{ ID: '7a3e91c0…', title: 'Wuthering Heights', stock: 12 }, { ID: 'c41f0d58…', title: 'The Raven', stock: 333 }]
    : [{ ID: 201, title: 'Wuthering Heights', stock: 12 }, { ID: 251, title: 'The Raven', stock: 333 }];
  return c.created === 'none' ? base : base.map((r, i) => ({ ...r, createdAt: ['2026-03-02T…Z', '2026-05-18T…Z'][i] }));
}
const colsFor = (c) => ['ID', 'title', 'stock', ...(c.created !== 'none' ? ['createdAt'] : [])];

// Build the steps for one CREATE. Returns { steps, outcome, summary }.
function build(c) {
  const cuid = c.key === 'cuid';
  const b = c.body;
  const base = rowsFor(c);
  const T = () => ({ db: { rows: base } });
  const id = cuid ? NEW_UUID : b.ID;
  const title = b.title === undefined ? null : b.title;
  const tShow = title === null ? 'null' : JSON.stringify(title);
  const stockSent = 'stock' in b;
  const stock = stockSent ? b.stock : c.def;
  const stockSrc = stockSent ? 'sent' : c.def === null ? 'no value' : 'default';
  const caSent = 'createdAt' in b;
  const caVal = c.created === 'none' ? undefined : (c.created === 'managed' || !caSent ? nowStamp() : b.createdAt);
  const caSrc = c.created === 'managed' ? (caSent ? '$now, payload ignored' : '$now') : c.created === 'default' ? (caSent ? 'as sent' : '$now (default)') : '';

  const bodyLines = JSON.stringify(b, null, 1).split('\n').map((l) => l.replace(/^ /, '  '));
  const http = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: ['/Books', ...bodyLines] };
  const g = { user: { ...http, title: 'Sent' } };
  const dataLines = Object.entries(b).map(([k, v]) => [k, JSON.stringify(v)]);
  const withKey = cuid ? [['ID', NEW_UUID], ...dataLines] : dataLines;
  const kept = c.created === 'managed' ? withKey.filter((l) => l[0] !== 'createdAt') : withKey;
  const row = { ID: id, title: title ?? '', stock: stock === null ? '' : stock, ...(c.created !== 'none' ? { createdAt: caVal } : {}) };
  const rows = [...base, row];
  const inserted = ['ID', 'title', 'stock', 'createdAt'].filter((k) => k === 'ID' || (k in b && !(k === 'createdAt' && c.created === 'managed')) || (k === 'createdAt' && c.created === 'managed'));
  const dbFills = [...(!stockSent && c.def !== null ? ['stock'] : []), ...(c.created !== 'none' && !inserted.includes('createdAt') ? ['createdAt'] : [])];
  const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: [`INSERT INTO ${TABLE.replace(/_/g, '_\u200b')}`, `(${inserted.join(', ')})`, `VALUES (${inserted.map(() => '?').join(', ')})`] };
  const onlyDefaultCase = c.created === 'none' && c.def === 0;

  const S = [];
  S.push({ at: 'user', token: http, tables: T(), code: ['schema', ['entity Books']],
    cap: 'Entities represent a domain\'s data; in a relational database, <code>Books</code> becomes a table. A client creates an entry with <code>POST /Books</code>.',
    simple: 'The browser asks to add a new book to the Books table.' });
  S.push(cuid
    ? { at: 'key', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: withKey, em: [0] }, ghosts: g, notes: { key: 'New UUID' }, tables: T(), code: ['common', ['aspect cuid']],
      cap: '<code>Books : cuid</code> has the canonical key <code>key ID : UUID</code>. On CREATE operations, key elements of type UUID are filled in automatically.',
      simple: 'The book needs a unique ID. CAP makes a new one by itself, because the key is a UUID.' }
    : { at: 'key', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: withKey, em: [0] }, ghosts: g, notes: { key: 'ID from the payload' }, tables: T(), code: ['schema', ['key ID']],
      cap: `Only key elements of type UUID are filled in automatically. This <code>Integer</code> key comes from the payload: <code>ID: ${b.ID}</code>.`,
      simple: `This key is a plain number, so CAP doesn't make one up. It uses the ID ${b.ID} that the browser sent.` });
  const stockIdx = kept.findIndex((l) => l[0] === 'stock');
  S.push({ at: 'insert', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: kept, em: stockIdx >= 0 ? [stockIdx] : [] }, ghosts: g, notes: { insert: stockSent ? `stock: ${b.stock} sent` : 'No stock sent' }, tables: T(), code: ['schema', ['stock']],
    cap: stockSent
      ? `The payload provides <code>stock: ${b.stock}</code>. For a <code>default</code> element, provided values in a CREATE request are written to the database.`
      : c.def === null ? 'The payload has no value for <code>stock</code>, and its declaration has no <code>default</code>.' : `The payload has no value for <code>stock</code>. Its declaration says <code>default ${c.def}</code>.`,
    simple: stockSent ? `The browser said how many are in stock: ${b.stock}. CAP keeps that number.` : c.def === null ? 'The browser didn\'t say how many are in stock, and there is no fallback number.' : `The browser didn't say how many are in stock, so the fallback number ${c.def} will be used.` });
  if (c.created === 'managed') {
    S.push({ at: 'insert', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...kept, ['createdAt', '$now']], em: [kept.length] }, ghosts: g, notes: { insert: caSent ? 'Payload cleansed' : 'Fills in $now' }, tables: T(), code: ['schema', ['@cds.on.insert']],
      cap: `${caSent ? '<code>createdAt</code> is managed data: it cannot be filled in from external clients, so payloads are cleansed and the sent value is dropped. ' : ''}The generic handler fills it in upon insert with <code>$now</code>, the current server time in UTC.`,
      simple: caSent ? 'The browser tried to set the creation time. CAP throws that away and writes the real time itself.' : 'CAP writes down the time the book was created, all by itself.' });
  } else if (c.created === 'default') {
    S.push({ at: 'insert', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: kept, em: caSent ? [kept.findIndex((l) => l[0] === 'createdAt')] : [] }, ghosts: g, notes: { insert: caSent ? 'createdAt kept' : 'No createdAt sent' }, tables: T(), code: ['schema', ['default $now']],
      cap: caSent ? '<code>createdAt</code> only has a <code>default $now</code>. Unlike managed data, provided values for <code>default</code> will be written to the database.' : '<code>createdAt</code> isn\'t in the payload, so its <code>default $now</code> will fill it in upon INSERT.',
      simple: caSent ? 'The browser set the creation time, and CAP keeps it, because this is only a fallback, not a rule.' : 'No creation time was sent, so the fallback, the current time, will be used.' });
  }
  const dbCap = stockSent
    ? `The row is stored with <code>stock</code> ${b.stock}, identified by its primary key <code>ID</code>.`
    : c.def === null ? 'The row is stored without a value for <code>stock</code>: it is <code>null</code>.' : `As in SQL, the default value is filled in upon INSERTs if no value is specified: the new row gets <code>stock</code> ${c.def}.`;
  S.push({ at: 'db', token: sql, ghosts: g, active: ['insert'], tables: { db: { rows, fresh: [id], cells: { [id]: dbFills } } }, code: ['sql', dbFills.includes('stock') ? [`DEFAULT ${c.def}`] : ['PRIMARY KEY']],
    cap: dbCap + (c.created === 'default' && !caSent ? ' <code>createdAt</code> gets its default, the current time.' : ''),
    simple: stockSent ? `The new book is saved in the table with stock ${b.stock}.` : c.def === null ? 'The new book is saved with an empty stock.' : `The new book is saved, and its stock becomes ${c.def}.` });
  const resLines = [['ID', cuid ? NEW_UUID : String(b.ID)], ['title', tShow], ['stock', stock === null ? 'null' : String(stock)], ...(c.created !== 'none' ? [['createdAt', caVal]] : [])];
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: resLines, em: cuid ? [0] : [] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: ['req', ['POST /Books']],
    cap: `The client gets <code>${title === null ? 'the new book' : esc(title)}</code> back${cuid ? ', with the <code>ID</code> the runtime generated' : ''}.${onlyDefaultCase ? ` ${stockSent ? 'Pick "POST without stock" to see the default apply.' : 'Pick "POST with stock" to see that provided values for defaults are kept, unlike managed data.'}` : ''}`,
    simple: `The browser hears back that the book was created${cuid ? ', with its new ID' : ''}.` });

  const outcome = `201 Created · ${cuid ? 'new UUID' : `ID ${b.ID} sent`} · stock ${stock === null ? 'null' : stock} (${stockSrc})${c.created !== 'none' ? ` · createdAt ${caSrc}` : ''}`;
  return { steps: S, outcome, summary: stockSent ? 'The sent stock is kept.' : c.def === null ? 'No default, so stock stays empty.' : 'The default filled in stock.' };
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

function actors(c) {
  const cuid = c.key === 'cuid';
  return [
    { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 180,
      info: { what: 'Whoever creates the new entry. Here a browser sends <code>POST /Books</code> with the new book as JSON in the body.',
        like: 'A customer filling in a form to add a new card to a library\'s catalogue.',
        capire: '<code>POST /Books {....}</code> → creating new data entities', href: HREF.ootb } },
    { id: 'srv', kind: 'service', title: 'Service provider', sub: 'generic handlers', grow: 2.2,
      info: { what: 'CAP\'s built-in service code. You wrote no handler: it turns the request into an insert, filling in what the model says to fill in.',
        like: 'A library clerk who knows the rules for new cards: which number to stamp on, and what to write when a box is left empty.',
        capire: 'primary key elements with type UUID are automatically filled by generic service providers in Java and Node.js upon INSERT.', href: HREF.uuids },
      stations: [
        { id: 'key', title: 'primary key', code: cuid ? 'key ID : UUID' : 'key ID : Integer', does: cuid ? 'Fills in a new UUID key' : 'Takes the key from the request',
          info: { what: cuid ? 'The key that identifies each book. With <code>cuid</code> it is a UUID, so CAP makes a new one for every CREATE.' : 'The key that identifies each book. An <code>Integer</code> key isn\'t filled in for you: the request has to bring it.',
            like: 'The unique number on a library card. A UUID is like a number machine that never repeats itself, anywhere in the world.',
            capire: 'On <code>CREATE</code> operations, <code>key</code> elements of type <code>UUID</code> are filled in automatically.',
            code: '// @sap/cds/common\naspect cuid { key ID : UUID }', href: HREF.autokeys } },
        { id: 'insert', title: 'on CREATE', code: `stock ${c.def === null ? 'no default' : `default ${c.def}`}`, does: 'Uses the default when no value is sent',
          info: { what: `Prepares the data to insert. A value sent for <code>stock</code> is kept; if none is sent, the <code>default</code> fills it in.${c.created === 'managed' ? ' A managed <code>createdAt</code> is always filled in here, never taken from the client.' : ''}`,
            like: 'A form with "if you leave this empty, we write 0". If you do write something, your number stays.',
            capire: 'As in SQL you can specify default values to fill in upon INSERTs if no value is specified for a given element.',
            code: 'entity Foo {\n  bar : String default \'bar\';\n  boo : Integer default 1;\n}', href: HREF.defaults } },
      ] },
    { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2, min: 270, inCaption: 'SQL in', outCaption: 'Row stored',
      info: { what: 'The database where the entity lives as a table. The service provider sends it an <code>INSERT</code>.',
        like: 'The card drawers of the library.',
        capire: 'Entities represent a domain\'s data. When translated to persistence models, especially relational ones, entities become tables.', href: HREF.entities },
      table: { name: TABLE, key: 'ID', columns: colsFor(c), rows: rowsFor(c),
        info: { what: 'The table for entity <code>Books</code>. Its name includes the namespace. Each row is one book, found by its primary key <code>ID</code>.',
          like: 'A drawer of index cards, each with its own number that never changes.',
          capire: 'Think of them as a fingerprint of a record.', href: 'https://cap.cloud.sap/docs/guides/domain/#prefer-simple-technical-keys' } } },
  ];
}

/* ----- the lab ----- */
const LAB_DEFAULTS = { key: 'cuid', hasDef: true, def: 0, created: 'none', body: '{ "title": "Jane Eyre" }' };
const ALLOWED = ['ID', 'title', 'stock', 'createdAt'];
function labCfg(v) {
  if (v.hasDef && (v.def === '' || !Number.isInteger(v.def))) throw new LabError('Make the default a whole number, like 0 or 5, or untick "stock has a default".');
  const body = parseJson(v.body, 'The request body');
  if (body === undefined) throw new LabError('Type a JSON body, like { "title": "Jane Eyre" }.');
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new LabError('The body must be one JSON object, like { "title": "Jane Eyre" }.');
  const extra = Object.keys(body).filter((k) => !ALLOWED.includes(k) || (k === 'createdAt' && v.created === 'none'));
  if (extra.length) throw new LabError(`Books has ID, title and stock${v.created !== 'none' ? ' and createdAt' : ''} here, not ${extra.join(', ')}.${extra.includes('createdAt') ? ' Pick a createdAt element first.' : ''}`);
  if (v.key === 'cuid' && 'ID' in body) throw new LabError('With cuid, leave ID out: UUID keys are filled in automatically. Sending your own UUID isn\'t modelled here.');
  if (v.key === 'int') {
    if (!('ID' in body)) throw new LabError('Only UUID keys are filled in automatically, so an Integer key needs an ID in the payload, like "ID": 207. What CAP answers without one isn\'t modelled here.');
    if (!Number.isInteger(body.ID)) throw new LabError('Make ID a whole number, like 207.');
    if ([201, 251].includes(body.ID)) throw new LabError(`Book ${body.ID} is already in the table. Duplicate keys aren't modelled here: pick a new ID such as 207.`);
  }
  if ('title' in body && typeof body.title !== 'string') throw new LabError('Make title a string, like "Jane Eyre".');
  if (typeof body.title === 'string' && body.title.length > 111) throw new LabError('title is a String(111). What happens with longer input isn\'t modelled here: keep it to 111 characters.');
  if ('stock' in body && !Number.isInteger(body.stock)) throw new LabError('Make stock a whole number, like 12, or leave it out. null and other values aren\'t modelled here.');
  if ('createdAt' in body && (typeof body.createdAt !== 'string' || Number.isNaN(Date.parse(body.createdAt)))) throw new LabError('Make createdAt a timestamp string, like "2020-01-01T00:00:00Z".');
  return { key: v.key, def: v.hasDef ? v.def : null, created: v.created, body };
}
const PRESETS = [
  { label: 'No stock sent', values: {}, expect: '201 Created · new UUID · stock 0 (default)', note: 'The payload leaves <code>stock</code> out, so <code>default 0</code> fills it in.' },
  { label: 'stock 12 sent', values: { body: '{ "title": "Jane Eyre", "stock": 12 }' }, expect: '201 Created · new UUID · stock 12 (sent)', note: 'Provided values for a <code>default</code> element are written to the database.' },
  { label: 'stock 0 sent, default 5', values: { def: 5, body: '{ "title": "Jane Eyre", "stock": 0 }' }, expect: '201 Created · new UUID · stock 0 (sent)', note: 'A default only applies if no value is specified, even when the sent value is 0.' },
  { label: 'No default, no stock', values: { hasDef: false }, expect: '201 Created · new UUID · stock null (no value)', note: 'Without a <code>default</code>, nothing fills in <code>stock</code>.' },
  { label: 'Integer key 207', values: { key: 'int', body: '{ "ID": 207, "title": "Jane Eyre" }' }, expect: '201 Created · ID 207 sent · stock 0 (default)', note: 'Only UUID keys are filled in automatically, so the Integer key comes from the payload.' },
  { label: 'Managed createdAt sent', values: { created: 'managed', body: '{ "title": "Jane Eyre", "createdAt": "2020-01-01T00:00:00Z" }' }, expect: '201 Created · new UUID · stock 0 (default) · createdAt $now, payload ignored', note: 'Managed data can\'t be filled in from external clients: payloads are cleansed.' },
  { label: 'Default createdAt sent', values: { created: 'default', body: '{ "title": "Jane Eyre", "createdAt": "2020-01-01T00:00:00Z" }' }, expect: '201 Created · new UUID · stock 0 (default) · createdAt as sent', note: 'The same value for an element with <code>default $now</code> is written to the database.' },
];

export function mountDomainEntities(stage) {
  const host = stage.querySelector('#de-flow');
  const keyBtns = [...stage.querySelectorAll('#de-key button')];
  const stockBtns = [...stage.querySelectorAll('#de-stock button')];
  const titleIn = stage.querySelector('#de-title');
  const titleHint = stage.querySelector('#de-title-hint');
  let S, flow, code, player, flowKey = '';

  const pressed = (list) => list.find((b) => b.getAttribute('aria-pressed') === 'true');
  // the page's own buttons map onto the same model as the lab
  const read = () => {
    const key = (pressed(keyBtns) || keyBtns[0]).dataset.key;
    const stock = (pressed(stockBtns) || stockBtns[0]).dataset.stock === 'yes';
    const title = (titleIn.value.trim() || 'Jane Eyre').slice(0, 40);
    return { key, def: 0, created: 'none', body: { ...(key === 'int' ? { ID: 207 } : {}), title, ...(stock ? { stock: 12 } : {}) } };
  };

  function makeFlow(c) {
    const k = `${c.key}|${c.def}|${c.created}`;
    if (flow && k === flowKey) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    flowKey = k;
    flow = new Flow(host, { label: 'A CREATE request travelling to the Books table', actors: actors(c) });
    wrapTables(host);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap, simple: s.simple }));

  function load(c, steps, play) {
    makeFlow(c);
    S = steps;
    flow.reserve(S);
    flow.state = null;
    const f = files(c);
    if (!code) code = codePanel(stage.querySelector('#de-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Entity to table' });
    else player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }
  function setup(play) { const c = read(); load(c, build(c).steps, play); }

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

  mountLab(stage, {
    summary: 'Change the key, the default, createdAt and the payload',
    intro: 'Pick the key and how <code>stock</code> and <code>createdAt</code> are declared, edit the JSON the browser sends, then run it. The model, the table and the flow follow what you set.',
    fields: [
      { id: 'key', label: 'Primary key', type: 'select', options: [['cuid', 'Books : cuid (UUID)'], ['int', 'key ID : Integer']] },
      { id: 'def', label: 'stock default', type: 'number', hint: 'Used when the payload has no stock' },
      { id: 'created', label: 'createdAt element', type: 'select', options: [['none', 'none'], ['managed', '@cds.on.insert: $now'], ['default', 'default $now']] },
      { id: 'hasDef', label: '<code>stock</code> has a <code>default</code>', type: 'toggle' },
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 3, wide: true, hint: 'POST /Books. Elements: ID (Integer key only), title, stock, createdAt.' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'de-default-5', title: 'Five on the shelf by default',
        task: 'Without sending <code>stock</code>, make the new book land in the table with stock 5.',
        start: {}, outcome: '201 Created · new UUID · stock 5 (default)',
        hint: 'Change the model, not the payload.',
        solution: { def: 5 },
        done: 'Default values "fill in upon INSERTs if no value is specified for a given element", so the model\'s <code>default 5</code> is used.' },
      { id: 'de-int-key', title: 'A book with your own key',
        task: 'Switch to an <code>Integer</code> key and create book 207 with stock 12.',
        start: {}, outcome: '201 Created · ID 207 sent · stock 12 (sent)',
        hint: 'Only UUID keys are filled in automatically, so the payload must carry the ID.',
        solution: { key: 'int', body: '{ "ID": 207, "title": "Jane Eyre", "stock": 12 }' },
        done: 'Primary key elements with type UUID are automatically filled by generic service providers. Other keys come from the request, and a sent value for a <code>default</code> element is written as is.' },
      { id: 'de-keep-created', title: 'Keep the createdAt you send',
        task: 'Send <code>"createdAt": "2020-01-01T00:00:00Z"</code> and make that value end up in the table.',
        start: { created: 'managed', body: '{ "title": "Jane Eyre", "createdAt": "2020-01-01T00:00:00Z" }' }, outcome: '201 Created · new UUID · stock 0 (default) · createdAt as sent',
        hint: 'Managed fields ignore the payload. Which other declaration of createdAt uses $now?',
        solution: { created: 'default', body: '{ "title": "Jane Eyre", "createdAt": "2020-01-01T00:00:00Z" }' },
        done: 'For CREATE requests, values for <code>@cds.on.insert</code> elements in the payload are ignored, "while provided values for <code>default</code> will be written to the database."' },
    ],
    run: (v) => build(labCfg(v)),
    onRun(r, v) {
      [keyBtns, stockBtns].forEach((list) => list.forEach((x) => x.setAttribute('aria-pressed', 'false')));
      load(labCfg(v), r.steps, true);
    },
    onReset() {
      keyBtns.forEach((x, i) => x.setAttribute('aria-pressed', String(i === 0)));
      stockBtns.forEach((x, i) => x.setAttribute('aria-pressed', String(i === 0)));
      setup(false);
    },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'An entity has <code>key ID : Integer</code>. A client POSTs a book without an ID. Does the generic provider make one up?', options: ['Yes, the next free number', 'No, only UUID keys are filled in'], answer: 1,
      why: 'capire: on <code>CREATE</code> operations, <code>key</code> elements of type <code>UUID</code> are filled in automatically. Other key types aren\'t.' },
    { q: '<code>stock : Integer default 0</code>. A client sends <code>stock: 12</code>. What is stored?', options: ['0', '12'], answer: 1,
      why: 'Default values fill in upon INSERTs only if no value is specified. Provided values for <code>default</code> are written to the database.' },
    { q: 'Which one ignores a value the client sends: <code>@cds.on.insert: $now</code> or <code>default $now</code>?', options: ['@cds.on.insert: $now', 'default $now', 'Both'], answer: 0,
      why: 'Managed data cannot be filled in from external clients, so payloads are cleansed. Provided values for <code>default</code> are written to the database.' },
    { q: 'Why does capire recommend <code>aspect cuid</code>?', options: ['UUIDs are faster than integers', 'Canonic keys let generic functions address every entity the same way', 'cuid keys can be changed later'], answer: 1,
      why: 'Canonically named and typed keys ease the implementation of generic functions that can apply the same ways of addressing instances across different types of entities.' },
  ], { href: HREF.keys });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
