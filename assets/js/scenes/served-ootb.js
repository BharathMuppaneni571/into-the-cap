// Scene: one HTTP request travels from the browser through CatalogService, which has no custom code, so the
// generic handler serves it on the primary database and the response goes back. Request lines, ORDER BY rules,
// paging limits, PATCH semantics, the association rule and cascaded deletes are from capire,
// guides/services/served-ootb; the served path rule is from node.js/cds-serve.
// The lab lets the reader write the request (method, path, $orderby, $top, payload) and set the entity's
// @cds.query.limit and a projection 'order by title asc', following capire's paging and sorting rules.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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


const SIMPLE = {
  one: ['The browser asks for book 201.', 'Nobody wrote extra code for this service, so there is nothing custom to run.', 'CAP\'s built-in handler knows how to read one book.', 'The database finds book 201.', 'The browser gets book 201. Nobody wrote a line of code for it.'],
  list: ['The browser asks for all books, sorted by title.', 'Nobody wrote extra code for this service, so there is nothing custom to run.', 'CAP sorts by title as asked, and then by ID, so the order is always the same.', 'The database sorts the books.', 'The browser gets all four books in title order.'],
  create: ['The browser sends a new book, with the author it belongs to.', 'Nobody wrote extra code for this service, so there is nothing custom to run.', 'The author is given by its ID, so CAP writes that ID into the new book.', 'The new book is saved. Its stock was not sent, so it stays empty.', 'The browser hears the book was created.'],
  patch: ['The browser sends a new title for book 201.', 'Nobody wrote extra code for this service, so there is nothing custom to run.', 'CAP\'s built-in handler knows how to change a book.', 'Only the title of book 201 changes.', 'The other values were not sent, so they stay as they were.'],
  del: ['The browser asks to remove book 201.', 'Nobody wrote extra code for this service, so there is nothing custom to run.', 'CAP\'s built-in handler knows how to remove a book.', 'Book 201 is taken out of the table.', 'The browser hears the book is gone.'],
};
const HREF = {
  crud: 'https://cap.cloud.sap/docs/guides/services/served-ootb#serving-crud',
  intro: 'https://cap.cloud.sap/docs/guides/services/served-ootb#introduction',
  deep: 'https://cap.cloud.sap/docs/guides/services/served-ootb#deep-insert',
  paging: 'https://cap.cloud.sap/docs/guides/services/served-ootb#implicit-pagination',
  limits: 'https://cap.cloud.sap/docs/guides/services/served-ootb#paging-limits',
  sorting: 'https://cap.cloud.sap/docs/guides/services/served-ootb#implicit-sorting',
  update: 'https://cap.cloud.sap/docs/guides/services/served-ootb#deep-update',
  impl: 'https://cap.cloud.sap/docs/node.js/cds-serve',
};
const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190,
    info: { what: 'Whoever calls the service. It sends plain CRUD requests: read one book, read a sorted list, create, update or delete.',
      like: 'A customer at a counter using the shop\'s standard order forms.',
      capire: '<code>GET /Books?...</code> → reading data entity sets with advanced query options', href: HREF.crud } },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.cds', grow: 2.1,
    info: { what: 'A service with only a definition: one projection on <code>my.Books</code>, no <code>.js</code> file. CAP still serves every CRUD request.',
      like: 'A shop that opens on day one with a full staff, before you hire anyone yourself.',
      capire: 'In effect, a service definition as introduced above is all we need to run a full-fledged server out of the box.',
      code: SERVICE, href: HREF.intro },
    stations: [
      { id: 'custom', title: 'custom handlers', code: 'srv/cat-service.js', does: 'Nothing: there is no custom code',
        info: { what: 'Where your own handlers would run. There is no <code>srv/cat-service.js</code> next to the model, so nothing runs here.',
          like: 'An empty desk: nobody special is sitting there, so customers walk past it.',
          capire: 'The need for coding reduces to real custom logic specific to a project\'s domain', href: HREF.intro } },
      { id: 'generic', title: 'on', code: 'generic handler', does: 'Serves the CRUD request on the database',
        info: { what: 'CAP\'s built-in handler. It serves create, read, update and delete on the primary database, and adds sorting and paging for reads.',
          like: 'A clerk who knows every standard form by heart and always files results in the same order.',
          capire: 'The CAP runtimes for Node.js and Java provide generic handlers, which automatically serve all CRUD requests to entities for CDS-modelled services on top of a default primary database.', href: HREF.crud } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2.3, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The primary database. The generic handler sends it queries, and sorting happens here, not in JavaScript.',
      like: 'The storeroom, where the shelves are sorted for you.',
      capire: 'CAP runtimes delegate filtering and sorting to the database.', href: HREF.crud },
    table: { name: 'my_Books', key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: ROWS,
      info: { what: 'The table behind <code>Books</code>. <code>author_ID</code> is the foreign key of the association <code>author</code>; no Authors table is drawn.',
        like: 'A shelf of index cards; each card notes the number of its author\'s card.',
        capire: 'By default the entity\'s primary key is used as a sort criterion.', href: HREF.sorting } } },
];

/* ----- the lab ----- */
const AUTHORS = [12, 101, 150, 170];
const COLS = ['ID', 'title', 'author_ID', 'stock'];
function serviceFor(L) {
  const anno = L.limit ? `  @cds.query.limit: { ${[L.def !== null && `default: ${L.def}`, L.max !== null && `max: ${L.max}`].filter(Boolean).join(', ')} }\n` : '';
  return `using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService {\n${anno}  entity Books as projection on my.Books${L.order ? ' order by title asc' : ''};\n}`;
}
function parseUrl(raw) {
  const u = String(raw).trim().replace(/^\.\.\./, '');
  const m = u.match(/^\/Books(?:\/(\d+)|\((\d+)\))?(?:\?(.*))?$/);
  if (!m) throw new LabError('Use capire\'s short notation: /Books, /Books/201, or /Books?$orderby=title&$top=2. Only Books is served here.');
  const key = m[1] ?? m[2];
  const q = {};
  if (m[3] !== undefined) {
    for (const part of m[3].split('&').filter(Boolean)) {
      const [k, ...rest] = part.split('=');
      const v = decodeURIComponent(rest.join('=')).trim();
      if (k === '$orderby') {
        const items = v.split(',').map((x) => x.trim()).filter(Boolean);
        if (!items.length || items.length > 2) throw new LabError('Give $orderby one or two elements, like $orderby=title or $orderby=author_ID desc,title.');
        q.orderby = items.map((it) => {
          const mm = it.match(/^(\w+)(?:\s+(asc|desc))?$/i);
          if (!mm || !COLS.includes(mm[1])) throw new LabError(`Sort by ID, title, author_ID or stock, optionally with asc or desc, not "${it}".`);
          return { el: mm[1], dir: (mm[2] || 'asc').toLowerCase() };
        });
      } else if (k === '$top') {
        if (!/^\d+$/.test(v)) throw new LabError('Make $top a whole number, like $top=2.');
        q.top = Number(v);
      } else {
        throw new LabError(`${k} isn't modelled here. This lab knows $orderby and $top.`);
      }
    }
  }
  return { key: key !== undefined ? Number(key) : null, q, path: u };
}
function limitsFrom(v) {
  const num = (x, name) => {
    if (x === '' || x === undefined) return null;
    if (!Number.isInteger(x) || x < 0 || x > 5000) throw new LabError(`Make the ${name} limit a whole number from 0 to 5000, or leave it empty.`);
    return x;
  };
  const def = num(v.def, 'default'), max = num(v.max, 'max');
  // 0 disables the limit at this level: there is no service-level limit here, so the global ones apply (no default, max 1000)
  const effDef = def ? def : null;
  const effMax = max ? max : 1000;
  if (effDef !== null && effDef > effMax) throw new LabError('A default limit above the max limit isn\'t described by capire. Make the default smaller than the max.');
  return { def, max, effDef, effMax, limit: def !== null || max !== null, order: !!v.order };
}
function sortRows(rows, order, projOrder) {
  const keys = [...(order || []), ...(projOrder ? [{ el: 'title', dir: 'asc' }] : []), { el: 'ID', dir: 'asc' }];
  const cmp = (a, b) => {
    for (const { el, dir } of keys) {
      const x = a[el], y = b[el];
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      if (c) return dir === 'desc' ? -c : c;
    }
    return 0;
  };
  return { sorted: rows.slice().sort(cmp), keys };
}
function labSim(v) {
  const L = limitsFrom(v);
  const { key, q, path } = parseUrl(v.url);
  const method = v.method;
  const event = { GET: 'READ', POST: 'CREATE', PATCH: 'UPDATE', DELETE: 'DELETE' }[method];
  if (method === 'PUT') throw new LabError('capire\'s two pages read differently for PUT (reset omitted fields, or leave them untouched by default), so this lab doesn\'t model it. Use PATCH.');
  const body = parseJson(v.body, 'The payload');
  if (event !== 'READ' && Object.keys(q).length) throw new LabError(`${method} requests don't take $orderby or $top here.`);
  if (event === 'READ' && key !== null && Object.keys(q).length) throw new LabError('$orderby and $top apply to entity sets, like /Books. Remove them for /Books/201.');
  if ((event === 'READ' || event === 'DELETE') && body !== undefined) throw new LabError(`${method} requests have no payload here. Clear it, or pick POST or PATCH.`);
  if ((event === 'UPDATE' || event === 'DELETE') && key === null) throw new LabError(`${method} needs one book, like /Books/201.`);
  if (event === 'CREATE' && key !== null) throw new LabError('POST goes to /Books, without a key.');
  const found = key === null ? null : ROWS.find((r) => r.ID === key);
  if (key !== null && !found) throw new LabError(`There is no book ${key}. Pick 201, 251, 252 or 271: missing rows aren't modelled here.`);
  if (event === 'CREATE' || event === 'UPDATE') {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('Send one JSON object as the payload, like { "title": "Jane Eyre" }.');
    const extra = Object.keys(body).filter((k) => !['ID', 'title', 'author', 'stock'].includes(k));
    if (extra.length) throw new LabError(`Books takes ID, title, author and stock here, not ${extra.join(', ')}.${extra.includes('author_ID') ? ' Use the association: "author": { "ID": 12 }.' : ''}`);
    if ('title' in body && typeof body.title !== 'string') throw new LabError('Make title a string.');
    if ('stock' in body && !Number.isInteger(body.stock)) throw new LabError('Make stock a whole number.');
    if ('author' in body) {
      const a = body.author;
      if (!a || typeof a !== 'object' || Array.isArray(a) || Object.keys(a).join() !== 'ID' || !Number.isInteger(a.ID)) throw new LabError('Give author as a reference to an existing author, like "author": { "ID": 12 }. Deep inserts of new authors aren\'t modelled here.');
      if (!AUTHORS.includes(a.ID)) throw new LabError(`Associations fill in foreign keys to existing target entries. Pick an existing author: ${AUTHORS.join(', ')}.`);
    }
    if (event === 'CREATE') {
      if (!Number.isInteger(body.ID)) throw new LabError('Send an Integer ID for the new book, like "ID": 121.');
      if (ROWS.some((r) => r.ID === body.ID)) throw new LabError(`Book ${body.ID} already exists. Duplicate keys aren't modelled here.`);
    } else {
      if ('ID' in body) throw new LabError('Leave ID out of a PATCH payload. The key is in the URL.');
      if (!Object.keys(body).length) throw new LabError('Put at least one element to change in the payload.');
    }
  }

  const T = (extra = {}) => ({ db: { rows: ROWS, ...extra } });
  const http = { title: 'HTTP request', meta: method, pill: `${method} /Books`, lines: [path.replace('?', '\u200b?').replace(/&/g, '\u200b&'), ...(body ? JSON.stringify(body, null, 1).split('\n').map((l) => l.replace(/^ /, '  ')) : [])] };
  const g = { user: { ...http, title: 'Sent' } };
  const req = (lines = [], em = []) => ({ title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', `'${event}'`], ['target', 'Books'], ...lines], em });
  const ran = (sql) => ({ ...g, db: { ...sql, title: 'Ran' } });
  const S = [
    { at: 'user', token: http, tables: T(), code: ['req', [1]], cap: `The client sends <code>${method} ${path.replace(/&/g, '&amp;')}</code>${body ? ' with a payload' : ''}.`,
      simple: { READ: key === null ? 'The browser asks for the list of books.' : `The browser asks for book ${key}.`, CREATE: 'The browser sends a new book.', UPDATE: `The browser sends changes for book ${key}.`, DELETE: `The browser asks to remove book ${key}.` }[event] },
    { at: 'custom', token: req(), ghosts: g, notes: { custom: 'None: no .js file' }, tables: T(), code: ['srv', ['service CatalogService']],
      cap: 'No custom code: there is no <code>srv/cat-service.js</code> next to the service model, so there are no custom handlers to run.', simple: 'Nobody wrote extra code for this service, so there is nothing custom to run.' },
  ];
  const later = (st) => ({ ...st, dim: ['custom'], notes: { custom: 'None', ...st.notes } });
  let sqlText, outcome, summary;

  if (event === 'READ' && key === null) {
    const { sorted, keys } = sortRows(ROWS, q.orderby, L.order);
    const size = q.top !== undefined ? Math.min(q.top, L.effMax) : (L.effDef ?? L.effMax);
    const page = sorted.slice(0, size);
    const next = q.top === undefined && sorted.length > size;
    const ob = keys.map((k) => `${k.el}${k.dir === 'desc' ? ' desc' : (k.el === 'title' && L.order && !(q.orderby || []).some((x) => x.el === 'title') ? ' asc' : '')}`).join(', ');
    sqlText = ['SELECT ... from my_Books ORDER BY', ...keys.map((k, i) => {
      const fromReq = i < (q.orderby || []).length;
      const fromProj = !fromReq && k.el === 'title' && L.order && i < keys.length - 1;
      return `  ${k.el}${k.dir === 'desc' ? ' desc' : fromProj ? ' asc' : ''}${i < keys.length - 1 ? ',' : ';'}${' '.repeat(Math.max(1, 12 - k.el.length - (k.dir === 'desc' || fromProj ? 4 : 0)))}-- ${fromReq ? 'request-specific order has precedence' : fromProj ? 'from entity definition' : (q.orderby || L.order ? 'default order still applied in addition' : 'default: order by the entity\'s primary key')}`;
    })].join('\n');
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ... from my_Books', `ORDER BY ${ob}`], em: [1] };
    const why = [q.orderby ? `The request's <code>$orderby=${q.orderby.map((x) => `${x.el}${x.dir === 'desc' ? ' desc' : ''}`).join(',')}</code> has precedence` : null, L.order ? '<code>order by title asc</code> from the entity definition comes next' : null, 'the entity\'s primary key <code>ID</code> is still applied in addition'].filter(Boolean);
    const sizeWhy = q.top !== undefined
      ? (q.top > L.effMax ? `<code>$top=${q.top}</code> asks for more than the max limit, ${L.effMax}: the maximum limit applies regardless of <code>$top</code>.` : `<code>$top=${q.top}</code> asks for ${q.top} item${q.top === 1 ? '' : 's'}.`)
      : L.effDef !== null ? `No <code>$top</code>, so the default limit applies: ${L.effDef}.` : `No <code>$top</code> and no default limit, so the max limit applies: ${L.effMax}${L.effMax === 1000 ? ', the global default' : ''}.`;
    S.push(later({ at: 'generic', token: req([['orderBy', ob], ['limit', String(size)]], [2, 3]), ghosts: g, notes: { generic: 'Sorts and pages' }, tables: T(), code: ['sql', [1]],
      cap: `Paging requires implied sorting. ${why.join(', and ')}. ${sizeWhy}`,
      simple: `CAP adds a sort order${q.orderby ? ', yours first' : ''}, and always ID last, so pages never skip a book. It hands out at most ${size} book${size === 1 ? '' : 's'}.` }));
    S.push(later({ at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows: sorted, hi: page.map((r) => r.ID) } }, code: ['sql', [1]],
      cap: `CAP runtimes delegate sorting to the database, which returns the rows in that order. ${page.length < sorted.length ? `The first ${page.length} light up.` : 'All of them fit.'}`,
      simple: `The database sorts the books${page.length < sorted.length ? ` and the first ${page.length} are picked` : ''}.` }));
    const resLines = ['value: [', ...page.map((x) => `  ${x.ID} ${x.title}`), ']', ...(next ? [`@odata.nextLink:`, `  "Books?$skiptoken=${size}"`] : [])];
    S.push(later({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: resLines, em: next ? [resLines.length - 2, resLines.length - 1] : [] }, ghosts: ran({ ...sql, em: [] }), tables: { db: { rows: sorted } }, code: ['req', [1]],
      cap: next ? `The result is truncated to ${size} records. More entries are available, so a <code>nextLink</code> is added for the client to fetch the next page; its value must not be interpreted or changed.`
        : q.top !== undefined && page.length < sorted.length ? `The client gets the ${page.length} record${page.length === 1 ? '' : 's'} it asked for. capire describes the <code>nextLink</code> for truncated result sets; one for <code>$top</code> isn't modelled, so none is shown.`
          : `All ${page.length} records fit on one page, so the response carries no <code>@odata.nextLink</code>.`,
      simple: `The browser gets ${page.length} book${page.length === 1 ? '' : 's'}${next ? ', plus a link to ask for the rest' : ''}.` }));
    outcome = `200 OK · IDs ${page.map((r) => r.ID).join(', ')}${next ? ' + nextLink' : ''}`;
    summary = 'Sorted and paged by the generic handler.';
  } else if (event === 'READ') {
    sqlText = `SELECT ... from my_Books\nWHERE ID = ${key};`;
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ... from my_Books', `WHERE ID = ${key}`] };
    S.push(later({ at: 'generic', token: req([['key', `ID = ${key}`]], [2]), ghosts: g, notes: { generic: 'Serves READ' }, tables: T(), code: ['srv', ['entity Books']],
      cap: 'The generic handler serves the <code>READ</code> event, on top of the default primary database.', simple: 'CAP\'s built-in handler knows how to read one book.' }));
    S.push(later({ at: 'db', token: sql, ghosts: g, active: ['generic'], tables: T({ hi: [key] }), code: ['sql', [1, 2]],
      cap: `It reads the single entity with key <code>${key}</code> from the primary database.`, simple: `The database finds book ${key}.` }));
    S.push(later({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: COLS.map((c) => [c, typeof found[c] === 'number' ? String(found[c]) : `'${found[c]}'`]) }, ghosts: ran(sql), tables: T(), code: ['req', [1]],
      cap: 'The record is returned to the client. No line of code was written for it.', simple: `The browser gets book ${key}.` }));
    outcome = `200 OK · ID ${key}`;
  } else if (event === 'CREATE') {
    const NEW = { ID: body.ID, title: body.title ?? '', author_ID: body.author ? body.author.ID : '', stock: body.stock ?? '' };
    const rows = [...ROWS, NEW];
    const cols = ['ID', ...(('title' in body) ? ['title'] : []), ...(body.author ? ['author_ID'] : []), ...(('stock' in body) ? ['stock'] : [])];
    sqlText = `INSERT into my_Books\n  (${cols.join(', ')})\n  VALUES (${cols.map((c) => (c === 'title' ? `'${NEW.title}'` : NEW[c])).join(', ')});`;
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT into my_Books', `(${cols.join(', ')})`, `VALUES (${cols.map(() => '?').join(', ')})`] };
    S.push(later({ at: 'generic', token: req(body.author ? [['author', `{ID:${body.author.ID}}`], ['author_ID', String(body.author.ID)]] : [['data', `{ID:${body.ID}, …}`]], body.author ? [3] : []), ghosts: g, notes: { generic: 'Serves CREATE' }, tables: T(), code: ['req', [2]],
      cap: body.author ? `<code>author</code> is an association, so the runtime fills in the foreign key to an existing target entry: <code>{ID:${body.author.ID}}</code> becomes <code>author_ID</code> ${body.author.ID}.` : 'The generic handler serves the <code>CREATE</code> event. No <code>author</code> was sent, so <code>author_ID</code> stays empty.',
      simple: body.author ? `The author is given by its ID, so CAP writes ${body.author.ID} into the new book's author column.` : 'CAP\'s built-in handler gets ready to save the new book.' }));
    S.push(later({ at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows, fresh: [body.ID] } }, code: ['sql', [1, 2, 3]],
      cap: `The new row is inserted into <code>my_Books</code>.${'stock' in body ? '' : ' <code>stock</code> wasn\'t sent, so it stays empty.'}`, simple: 'The new book is saved in the table.' }));
    S.push(later({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: cols.map((c) => [c, c === 'title' ? `'${NEW.title}'` : String(NEW[c])]) }, ghosts: ran(sql), tables: { db: { rows } }, code: ['req', [1]],
      cap: 'The client gets <code>201 Created</code>, with the new entity.', simple: 'The browser hears the book was created.' }));
    outcome = `201 Created · author_ID ${body.author ? body.author.ID : 'empty'}`;
  } else if (event === 'UPDATE') {
    const ch = { ...(('title' in body) ? { title: body.title } : {}), ...(('stock' in body) ? { stock: body.stock } : {}), ...(body.author ? { author_ID: body.author.ID } : {}) };
    const changed = { ...found, ...ch };
    const rows = ROWS.map((x) => (x.ID === key ? changed : x));
    const sets = Object.keys(ch);
    const kept = COLS.filter((c) => c !== 'ID' && !sets.includes(c));
    sqlText = `UPDATE my_Books\n  SET ${sets.map((c) => `${c} = ${c === 'title' ? `'${ch[c]}'` : ch[c]}`).join(', ')}\n  WHERE ID = ${key};`;
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE my_Books', `SET ${sets.map((c) => `${c} = ?`).join(', ')}`, `WHERE ID = ${key}`] };
    S.push(later({ at: 'generic', token: req([['data', JSON.stringify(body)]], [2]), ghosts: g, notes: { generic: 'Serves UPDATE' }, tables: T(), code: ['req', [2]],
      cap: `The generic handler serves the <code>UPDATE</code> event with the payload as <code>req.data</code>.${body.author ? ' For the association <code>author</code> it fills in the foreign key.' : ''}`, simple: 'CAP\'s built-in handler knows how to change a book.' }));
    S.push(later({ at: 'db', token: sql, ghosts: g, active: ['generic'], tables: { db: { rows, cells: { [key]: sets }, old: { [key]: Object.fromEntries(sets.map((c) => [c, found[c]])) } } }, code: ['sql', [1, 2, 3]],
      cap: `${sets.map((c) => `<code>${c}</code>`).join(' and ')} of row ${key} ${sets.length > 1 ? 'are' : 'is'} updated.`, simple: `Only the sent values of book ${key} change.` }));
    S.push(later({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: COLS.map((c) => [c, typeof changed[c] === 'number' ? String(changed[c]) : `'${changed[c]}'`]) }, ghosts: ran(sql), tables: { db: { rows } }, code: ['req', [2]],
      cap: `Omitted fields are left untouched for <code>PATCH</code> requests: ${kept.map((c) => `<code>${c}</code>`).join(' and ')} keep${kept.length === 1 ? 's' : ''} ${kept.length === 1 ? 'its value' : 'their values'}.`,
      simple: 'The values that were not sent stay as they were.' }));
    outcome = `200 OK · ${sets.join(', ')} changed, ${kept.join(' and ')} untouched`;
  } else {
    sqlText = `DELETE from my_Books\n  WHERE ID = ${key};`;
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'DELETE', lines: ['DELETE from my_Books', `WHERE ID = ${key}`] };
    S.push(later({ at: 'generic', token: req([['key', `ID = ${key}`]], [2]), ghosts: g, notes: { generic: 'Serves DELETE' }, tables: T(), code: ['srv', ['entity Books']],
      cap: `The generic handler serves the <code>DELETE</code> event for key <code>${key}</code>.`, simple: 'CAP\'s built-in handler knows how to remove a book.' }));
    S.push(later({ at: 'db', token: sql, ghosts: g, active: ['generic'], tables: T({ struck: [key] }), code: ['sql', [1, 2]],
      cap: `Row ${key} is deleted from <code>my_Books</code>. <code>Books</code> has no compositions here, so there are no children to delete in cascade.`, simple: `Book ${key} is taken out of the table.` }));
    S.push(later({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'deleted', lines: ['no content'] }, ghosts: ran(sql), tables: { db: { rows: ROWS.filter((x) => x.ID !== key) } }, code: ['srv', ['entity Books']],
      cap: 'The client learns the book is gone.', simple: 'The browser hears the book is gone.' }));
    outcome = 'OK · deleted';
  }
  const files = [
    { id: 'srv', code: serviceFor(L) },
    { id: 'req', code: body ? `${method} .../${path.replace(/^\//, '')}\n${JSON.stringify(body)}` : `${method} .../${path.replace(/^\//, '')}` },
    { id: 'sql', code: sqlText },
  ];
  return { steps: S, outcome, summary, files, event };
}
const LAB_DEFAULTS = { method: 'GET', url: '/Books?$orderby=title', body: '', def: '', max: '', order: false };
const PRESETS = [
  { label: '$orderby=title', values: {}, expect: '200 OK · IDs 271, 252, 251, 201', note: 'The request\'s order has precedence; ID still follows.' },
  { label: 'No $orderby', values: { url: '/Books' }, expect: '200 OK · IDs 201, 251, 252, 271', note: 'By default the entity\'s primary key is used as a sort criterion.' },
  { label: 'author_ID desc', values: { url: '/Books?$orderby=author_ID desc' }, expect: '200 OK · IDs 271, 251, 252, 201', note: '251 and 252 share author 150; the implied <code>ID</code> order breaks the tie.' },
  { label: 'Projection order by title', values: { url: '/Books?$orderby=author_ID', order: true }, expect: '200 OK · IDs 201, 252, 251, 271', note: 'Request order first, then <code>title asc</code> from the entity definition, then ID.' },
  { label: 'Default limit 2', values: { url: '/Books', def: 2 }, expect: '200 OK · IDs 201, 251 + nextLink', note: 'No <code>$top</code>, so the default limit applies; more entries exist, so a nextLink is added.' },
  { label: '$top=10, max 3', values: { url: '/Books?$top=10', max: 3 }, expect: '200 OK · IDs 201, 251, 252', note: 'The maximum limit applies regardless of <code>$top</code>.' },
  { label: 'POST with author', values: { method: 'POST', url: '/Books', body: '{ "ID": 121, "title": "Jane Eyre", "author": { "ID": 12 } }' }, expect: '201 Created · author_ID 12', note: 'For an association, the runtime fills in the foreign key to an existing entry.' },
  { label: 'PATCH only title', values: { method: 'PATCH', url: '/Books/201', body: '{ "title": "Jane Eyre" }' }, expect: '200 OK · title changed, author_ID and stock untouched', note: 'Omitted fields are left untouched for PATCH requests.' },
];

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

  const flow = new Flow(host, { label: 'A request served by the generic handler, travelling to the Books table and back', actors: ACTORS });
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
    S = steps(kind, t()).map((st, i) => ({ ...(i >= 2 ? { ...st, dim: ['custom'], notes: { custom: 'None', ...st.notes } } : st), simple: SIMPLE[kind][i] }));
    flow.reserve(S);
    const f = files(kind, t());
    if (!code) code = codePanel(stage.querySelector('#oo-code'), f, { label: 'Service, request and SQL' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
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

  mountLab(stage, {
    summary: 'Change the request, $orderby, $top, paging limits and the payload',
    intro: 'Write the request in capire\'s short notation, add <code>$orderby</code> or <code>$top</code>, set paging limits or a default order on the entity, or edit the payload. The generic handler does the rest.',
    fields: [
      { id: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] },
      { id: 'url', label: 'Path and query', type: 'text', hint: '/Books, /Books/201, /Books?$orderby=title desc&$top=2' },
      { id: 'body', label: 'Payload (JSON)', type: 'json', rows: 3, wide: true, hint: 'For POST and PATCH: ID, title, stock, author: { "ID": 12 }' },
      { id: 'def', label: '@cds.query.limit default', type: 'number', hint: 'Empty: none. 0 disables it.' },
      { id: 'max', label: '@cds.query.limit max', type: 'number', hint: 'Empty: 1000 from the environment' },
      { id: 'order', label: 'Projection <code>order by title asc</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'oo-top-stock', title: 'The two best-stocked books',
        task: 'Write the request that returns only the 2 books with the most stock, highest first.',
        start: { url: '/Books' }, outcome: '200 OK · IDs 252, 251',
        check: (v) => (v.method === 'GET' ? true : 'Read with GET.'),
        hint: 'Sort with <code>$orderby</code> (add <code>desc</code>), then cut with <code>$top</code>; join options with <code>&amp;</code>.', solution: { url: '/Books?$orderby=stock desc&$top=2' },
        done: 'The request-specific order has precedence, the primary key is still applied in addition, and <code>$top=2</code> asks for two items, below the max limit.' },
      { id: 'oo-nextlink', title: 'Make the server page',
        task: 'Read <code>/Books</code> without <code>$top</code> so that the response holds 3 books and an <code>@odata.nextLink</code>.',
        start: { url: '/Books' }, outcome: '200 OK · IDs 201, 251, 252 + nextLink',
        check: (v) => (/\$top/.test(v.url) ? 'Leave $top out: let a limit do it.' : true),
        hint: 'Set a limit with <code>@cds.query.limit</code> on the entity.', solution: { url: '/Books', def: 3 },
        done: 'With no <code>$top</code>, the default limit applies (or the max limit, if there is no default). More entries are available, so a <code>nextLink</code> is added for the next page.' },
      { id: 'oo-sort-title', title: 'Sort by title without $orderby',
        task: 'Get the books in title order from a plain <code>GET /Books</code>, with no query options.',
        start: { url: '/Books' }, outcome: '200 OK · IDs 271, 252, 251, 201',
        check: (v) => (String(v.url).trim().replace(/^\.\.\./, '') === '/Books' ? true : 'Keep the URL as /Books.'),
        hint: 'A service can define a default order for an entity.', solution: { url: '/Books', order: true },
        done: '<code>order by title asc</code> in the projection is a default order from the entity definition; the primary key is still applied in addition.' },
    ],
    run: labSim,
    onRun(r) {
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      evName.textContent = `on ${r.event}`;
      r.files.forEach((f) => code.setCode(f.id, f.code));
      S = r.steps;
      flow.reserve(S);
      flow.state = null;
      player.setSteps(S.map((x) => ({ caption: x.cap, simple: x.simple })));
      if (!reducedMotion()) player.play();
    },
    onReset() { code.setCode('srv', SERVICE); seg.querySelector('[data-req="list"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A request asks for <code>$orderby=title</code>. What does the SQL sort by?', options: ['title only', 'title, then ID'], answer: 1,
      why: 'Paging requires implied sorting: the request-specific order has precedence, and the default order by the primary key is still applied in addition.' },
    { q: 'Nothing is configured and a table has 5,000 books. How many does <code>GET .../Books</code> return?', options: ['All 5,000', '1,000, with a nextLink', '20'], answer: 1,
      why: 'By default the generic handlers truncate result sets to a size of 1,000 records max, and add a link to fetch the next page.' },
    { q: 'The max limit is 100. A client sends <code>$top=500</code>. How many items can it get?', options: ['500', '100'], answer: 1,
      why: 'The maximum limit defines the maximum number of items that can get retrieved, regardless of <code>$top</code>.' },
    { q: 'A <code>PATCH</code> sends only <code>title</code>. What happens to <code>stock</code>?', options: ['Reset to null', 'Left untouched'], answer: 1,
      why: 'Omitted fields are left untouched for <code>PATCH</code> requests.' },
    { q: 'A POST sends <code>author: {ID:12}</code> for an association. What does the runtime do?', options: ['Creates a new author 12', 'Fills in the foreign key to the existing author'], answer: 1,
      why: 'Associations: the runtime fills in foreign keys to existing target entries. Compositions are deeply created or updated.' },
  ], { href: 'https://cap.cloud.sap/docs/guides/services/served-ootb' });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
