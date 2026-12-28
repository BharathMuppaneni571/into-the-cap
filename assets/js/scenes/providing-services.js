// Scene: a request from the browser reaches CatalogService at its served path, passes the @readonly restriction,
// is answered from the projection on my.Books (minus excluded elements), and lands on the domain table.
// Model lines from capire: get-started/bookshop, guides/services/providing-services; path rules from
// node.js/cds-serve; @readonly/@insertonly as entity-level access control from guides/security/authorization;
// managed createdBy/modifiedBy from guides/domain (Managed Data).
// The lab lets the reader send any CRUD request and reshape the service: path, restriction, excluding.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const SCHEMA = `using { Currency, managed, sap } from '@sap/cds/common';
namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title : localized String;
  descr : localized String;
  author : Association to Authors;
  genre : Association to Genres;
  stock : Integer;
  price : Decimal;
  currency : Currency;
}`;

const HREF = {
  facades: 'https://cap.cloud.sap/docs/guides/services/providing-services#services-as-facades',
  views: 'https://cap.cloud.sap/docs/guides/services/providing-services#denormalized-views',
  at: 'https://cap.cloud.sap/docs/node.js/cds-serve#at',
  path: 'https://cap.cloud.sap/docs/node.js/cds-serve#path',
  restrict: 'https://cap.cloud.sap/docs/guides/security/authorization#restricting-events',
  managed: 'https://cap.cloud.sap/docs/guides/domain/#managed-data',
};

const TABLE = 'sap_capire_bookshop_Books';
const COLS = ['ID', 'title', 'stock', 'createdBy', 'modifiedBy'];
const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12, createdBy: 'alice', modifiedBy: 'bob' },
  { ID: 251, title: 'The Raven', stock: 333, createdBy: 'carol', modifiedBy: 'carol' },
  { ID: 271, title: 'Catweazle', stock: 22, createdBy: 'alice', modifiedBy: 'alice' },
];

// o: { access: 'none'|'readonly'|'insertonly', excluding: bool, path: ''|'/browse'|'browse' }
function service(o) {
  const path = o.path ? ` @(path:'${o.path}')` : '';
  const ro = o.access === 'readonly' ? '@readonly ' : o.access === 'insertonly' ? '@insertonly ' : '';
  const ex = o.excluding ? '\n    excluding { createdBy, modifiedBy };' : ';';
  return `using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService${path} {\n  ${ro}entity Books as projection on my.Books${ex}\n}`;
}
const baseOf = (o) => (o.path === '/browse' ? '/browse' : o.path === 'browse' ? '/odata/v4/browse' : '/odata/v4/catalog');

// rq: { method, url, body (object|undefined) }. Returns { steps, outcome, summary }.
function simulate(o, rq) {
  const base = baseOf(o);
  const shownBase = base.replace('/v4/', '/v4/\u200b');
  const shown = o.excluding ? ['ID', 'title', 'stock'] : COLS;
  const T = (extra = {}) => ({ db: { rows: BOOKS, ...extra } });
  const m = rq.url.match(/^(\/[^?#]*?)\/Books(?:\((\d+)\))?$/);
  if (!m) throw new LabError(`Send the request to the Books entity, like ${base}/Books or ${base}/Books(201). Nothing else is exposed here.`);
  const prefix = m[1];
  const key = m[2] !== undefined ? Number(m[2]) : null;
  const event = { GET: 'READ', POST: 'CREATE', PATCH: 'UPDATE', DELETE: 'DELETE' }[rq.method];
  const tail = key === null ? '/Books' : `/Books(${key})`;
  const http = { title: 'HTTP request', meta: rq.method, pill: `${rq.method} ${tail}`, lines: [prefix.replace('/v4/', '/v4/\u200b'), tail, ...(rq.body ? JSON.stringify(rq.body, null, 1).split('\n').map((l) => l.replace(/^ /, '  ')) : []), ...(event !== 'READ' ? ['$user: alice'] : [])] };
  const g = { user: { ...http, title: 'Sent' } };
  const reqTok = (lines = []) => ({ title: 'req', meta: event, pill: 'req', lines: [['event', `'${event}'`], ['target', 'CatalogService.Books'], ...lines] });
  const first = { at: 'user', token: http, tables: T(), code: ['srv', ['service CatalogService']],
    cap: event === 'READ' ? `The browser asks for ${key === null ? 'the books' : `book ${key}`}: <code>GET ${prefix}${tail}</code>.` : `<code>alice</code> sends <code>${rq.method} ${prefix}${tail}</code>.`,
    simple: { READ: `The browser asks for ${key === null ? 'the list of books' : `book ${key}`}.`, CREATE: 'alice asks to add a new book.', UPDATE: `alice asks to change book ${key}.`, DELETE: `alice asks to remove book ${key}.` }[event] };

  // 1. the served path
  if (prefix !== base) {
    return { steps: [first,
      { at: 'path', token: http, ghosts: g, notes: { path: `Served at ${base}` }, tables: T(), code: ['srv', ['service CatalogService']],
        cap: `<code>CatalogService</code> is served at <code>${base}</code>, not at <code>${prefix}</code>. ${o.path === '/browse' ? 'An absolute <code>@path</code> replaces the whole path.' : o.path === 'browse' ? 'A relative <code>@path</code> replaces <code>catalog</code> under <code>/odata/v4</code>.' : 'Without <code>@path</code>, the mount point is the lowercase name, excluding trailing <em>Service</em>.'}`,
        simple: `The service lives at ${base}, so a request to ${prefix} never finds it.` },
      { at: 'user:back', route: 'direct', token: { title: 'Not served', meta: prefix, pill: 'not served', lines: [`nothing at ${prefix}`, `service is at ${base}`] }, ghosts: g, dim: ['access', 'proj'], notes: { path: `Not ${prefix}`, access: 'Never reached', proj: 'Never reached' }, tables: T(), code: ['srv', ['service CatalogService']],
        cap: 'The request never reaches the service, and the table is never asked. capire doesn\'t describe what the server answers for such a path, so the response isn\'t shown.',
        simple: 'The request goes nowhere. Fix the address to reach the books.' },
    ], outcome: 'Not served at this path', summary: `The service is at ${base}.` };
  }
  const pathStep = (tok) => ({ at: 'path', token: tok, ghosts: g, notes: { path: `Matches ${base}` }, tables: T(), code: ['srv', ['service CatalogService']],
    cap: o.path === '/browse'
      ? '<code>@(path:\'/browse\')</code> has a leading slash, so the path is absolute: <code>CatalogService</code> is served at <code>/browse</code>.'
      : o.path === 'browse' ? '<code>@(path:\'browse\')</code> is relative: it replaces <code>catalog</code> under OData V4\'s default prefix, so the service is at <code>/odata/v4/browse</code>.'
        : '<code>CatalogService</code> is served at its lowercase name, excluding trailing <code>Service</code>, under OData V4\'s default prefix: <code>/odata/v4/catalog</code>.',
    simple: `The address matches where the service lives, ${base}, so the request gets in.` });

  // key and body checks
  if ((event === 'UPDATE' || event === 'DELETE') && key === null) throw new LabError(`${rq.method} needs one book: add the key, for example ${base}/Books(201).`);
  if (event === 'CREATE' && key !== null) throw new LabError(`POST creates a new book: send it to ${base}/Books, without a key.`);
  if ((event === 'READ' || event === 'DELETE') && rq.body !== undefined) throw new LabError(`${rq.method} requests don't have a body here. Clear the body, or pick POST or PATCH.`);
  const found = key === null ? null : BOOKS.find((b) => b.ID === key);
  if (key !== null && !found) throw new LabError(`There is no book ${key}. Pick 201, 251 or 271: missing rows aren't modelled here.`);
  const b = rq.body;
  if (event === 'CREATE' || event === 'UPDATE') {
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new LabError('Send one JSON object in the body, like { "stock": 5 }.');
    const managed = Object.keys(b).filter((k) => ['createdBy', 'modifiedBy'].includes(k));
    if (managed.length) throw new LabError(`${managed.join(' and ')} ${managed.length > 1 ? 'are' : 'is'} managed data, filled in by the runtime. Leave ${managed.length > 1 ? 'them' : 'it'} out: sending ${managed.length > 1 ? 'them' : 'it'} isn't modelled here.`);
    const extra = Object.keys(b).filter((k) => !['ID', 'title', 'stock'].includes(k));
    if (extra.length) throw new LabError(`This page models ID, title and stock, not ${extra.join(', ')}.`);
    if ('stock' in b && !Number.isInteger(b.stock)) throw new LabError('Make stock a whole number, like 5.');
    if ('title' in b && typeof b.title !== 'string') throw new LabError('Make title a string, like "Eleonora".');
    if (event === 'CREATE') {
      if (!Number.isInteger(b.ID)) throw new LabError('Books has key ID : Integer, which isn\'t filled in automatically: send an ID, like "ID": 252.');
      if (BOOKS.some((x) => x.ID === b.ID)) throw new LabError(`Book ${b.ID} already exists. Duplicate keys aren't modelled here: pick a new ID such as 252.`);
    } else {
      if ('ID' in b) throw new LabError('Leave ID out of a PATCH body. The key is in the URL.');
      if (!Object.keys(b).length) throw new LabError('Put at least one element to change in the body, like { "stock": 5 }.');
    }
  }

  const S = [first, pathStep(reqTok(event === 'CREATE' ? [['data', `{ID: ${b.ID}, …}`]] : key !== null ? [['key', `ID = ${key}`]] : []))];
  // 2. the access restriction
  const allowed = o.access === 'readonly' ? event === 'READ' : o.access === 'insertonly' ? event === 'CREATE' : true;
  const anno = `@${o.access}`;
  if (!allowed) {
    S.push({ at: 'access', token: reqTok(), ghosts: g, notes: { access: `${event} not allowed` }, tables: T(), code: ['srv', [anno]],
      cap: `<code>${anno}</code> introduces access control on an entity level: only ${o.access === 'readonly' ? 'reading' : 'inserting'} is allowed, so this <code>${event}</code> stops here.`,
      simple: `The rule says ${o.access === 'readonly' ? 'this list can only be read' : 'books can only be added'}, so this request is turned away.` });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'error', lines: ['{ "error": {', '    … } }'] }, ghosts: g, dim: ['proj'], notes: { access: `Rejected ${event}`, proj: 'Never reached' }, tables: T(), code: ['srv', [anno]],
      cap: `The browser gets an error response. The table is untouched. Remove <code>${anno}</code> to let the request through.`,
      simple: 'The browser gets an error. Nothing in the table changed.' });
    return { steps: S, outcome: `Error: ${event} not allowed (${anno})`, summary: `${anno} restricts the allowed operations.` };
  }
  S.push({ at: 'access', token: reqTok(), ghosts: g, notes: { access: o.access === 'none' ? 'No restriction' : `${event} is granted` }, tables: T(), code: o.access === 'none' ? ['srv', ['entity Books']] : ['srv', [anno]],
    cap: o.access === 'none' ? `<code>Books</code> carries no restriction here, so the <code>${event}</code> passes.` : `<code>${anno}</code> restricts the allowed operations on <code>Books</code> for all users. ${o.access === 'readonly' ? 'Reading' : 'Inserting'} is allowed.`,
    simple: o.access === 'none' ? 'There is no rule limiting what may be done, so it goes on.' : 'This kind of request is allowed, so it goes on.' });

  const projCode = ['srv', o.excluding ? ['excluding'] : ['as projection on my.Books']];
  const res = (row) => shown.map((c) => [c, typeof row[c] === 'number' ? String(row[c]) : JSON.stringify(row[c])]);
  if (event === 'READ') {
    const list = found ? [found] : BOOKS;
    const sql = { title: 'SQL', meta: 'on the projection', pill: 'SELECT', lines: [`SELECT ${shown.join(', ')}`, 'FROM CatalogService_Books', ...(found ? [`WHERE ID = ${key}`] : [])] };
    const cells = Object.fromEntries(list.map((x) => [x.ID, shown]));
    S.push({ at: 'proj', token: reqTok([['columns', shown.join(', ')]]), ghosts: g, notes: { proj: o.excluding ? 'Hides 2 elements' : 'All elements' }, tables: T(), code: projCode,
      cap: o.excluding ? '<code>Books</code> is a projection on <code>my.Books</code>, <code>excluding { createdBy, modifiedBy }</code>: maintainer information never leaves the service.' : 'Services usually expose views, aka projections, on underlying domain model entities. Without <code>excluding</code>, all elements are exposed.',
      simple: o.excluding ? 'The service only shows some columns. Who created or changed a book stays hidden.' : 'The service shows every column of the books.' });
    S.push({ at: 'db', token: sql, ghosts: g, active: ['proj'], tables: T({ cells, hi: found ? [key] : [] }), code: ['schema', ['entity Books : managed']],
      cap: `The data comes from the domain table <code>${TABLE}</code>. Only the ${o.excluding ? 'three exposed' : 'exposed'} columns light up${o.excluding ? '; <code>createdBy</code> and <code>modifiedBy</code> stay in the table' : ''}.`,
      simple: o.excluding ? 'The database reads the books, but only the shown columns.' : 'The database reads the books with all their columns.' });
    const lines = found ? res(found) : BOOKS.map((x) => [x.ID, shown.slice(1).map((c) => x[c]).join(', ')]);
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T(), code: projCode,
      cap: o.excluding ? `The browser gets ${found ? 'the book' : 'three books'} without <code>createdBy</code> and <code>modifiedBy</code>. The service is a facade over the encapsulated domain data.` : `The browser gets ${found ? 'the book' : 'three books'} with every exposed element, including who created and changed ${found ? 'it' : 'them'}.`,
      simple: `The browser gets ${found ? 'the book' : 'the books'}${o.excluding ? ', without the hidden columns' : ''}.` });
    return { steps: S, outcome: `200 OK · ${list.length} book${list.length > 1 ? 's' : ''}${o.excluding ? ', no createdBy' : ''}`, summary: o.excluding ? 'excluding hides the maintainer columns.' : 'Every element is exposed.' };
  }
  if (event === 'CREATE') {
    const NEW = { ID: b.ID, title: b.title ?? '', stock: b.stock ?? '', createdBy: 'alice', modifiedBy: 'alice' };
    const rows = [...BOOKS, NEW];
    const sql = { title: 'SQL', meta: 'to the domain table', pill: 'INSERT', lines: [`INSERT INTO ${TABLE.replace(/_/g, '_\u200b')}`, `(${Object.keys(b).join(', ')}, createdBy, …)`, 'VALUES (?, …)'] };
    S.push({ at: 'proj', token: reqTok([['into', 'my.Books']]), ghosts: g, notes: { proj: 'Writes to my.Books' }, tables: T(), code: ['srv', ['as projection on my.Books']],
      cap: 'The entry is written through the projection to the underlying entity <code>my.Books</code>.', simple: 'The new book goes through the service to the real Books table.' });
    S.push({ at: 'db', token: sql, ghosts: g, active: ['proj'], tables: { db: { rows, fresh: [b.ID] } }, code: ['schema', ['entity Books : managed']],
      cap: '<code>my.Books</code> includes <code>managed</code>, so <code>createdBy</code> and <code>modifiedBy</code> are filled in with <code>alice</code> on the way in.',
      simple: 'The book is saved, and CAP writes down that alice created it.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: res(NEW) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: projCode,
      cap: o.excluding ? 'The response shows the new book through the projection: no <code>createdBy</code>, no <code>modifiedBy</code>, though both are stored.' : 'The response shows the new book with all its exposed elements.',
      simple: `The browser hears the book was created${o.excluding ? '. The hidden columns are saved but not shown' : ''}.` });
    return { steps: S, outcome: '201 Created', summary: 'The book went through the projection to my.Books.' };
  }
  if (event === 'UPDATE') {
    const changed = { ...found, ...b, modifiedBy: 'alice' };
    const rows = BOOKS.map((x) => (x.ID === key ? changed : x));
    const sets = [...Object.keys(b), 'modifiedBy'];
    const old = Object.fromEntries(sets.map((c) => [c, found[c]]));
    const sql = { title: 'SQL', meta: 'to the domain table', pill: 'UPDATE', lines: [`UPDATE ${TABLE.replace(/_/g, '_\u200b')}`, `SET ${sets.map((c) => `${c} = ?`).join(', ')}`, `WHERE ID = ${key}`] };
    S.push({ at: 'proj', token: reqTok([['data', JSON.stringify(b)]]), ghosts: g, notes: { proj: 'Writes to my.Books' }, tables: T(), code: ['srv', ['as projection on my.Books']],
      cap: 'The change is written through the projection to the underlying entity <code>my.Books</code>.', simple: 'The change goes through the service to the real Books table.' });
    S.push({ at: 'db', token: sql, ghosts: g, active: ['proj'], tables: { db: { rows, cells: { [key]: sets }, old: { [key]: old } } }, code: ['schema', ['entity Books : managed']],
      cap: `Row ${key} changes. <code>managed</code> also fills in <code>modifiedBy</code> with <code>alice</code> upon update.`,
      simple: `Book ${key} is changed, and CAP writes down that alice changed it.` });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res(changed) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: projCode,
      cap: `The browser gets the changed book back${o.excluding ? ', without the maintainer elements' : ''}.`, simple: 'The browser gets the changed book back.' });
    return { steps: S, outcome: '200 OK · updated', summary: 'managed filled in modifiedBy.' };
  }
  const rows = BOOKS.filter((x) => x.ID !== key);
  const sql = { title: 'SQL', meta: 'to the domain table', pill: 'DELETE', lines: [`DELETE FROM ${TABLE.replace(/_/g, '_\u200b')}`, `WHERE ID = ${key}`] };
  S.push({ at: 'proj', token: reqTok([['key', `ID = ${key}`]]), ghosts: g, notes: { proj: 'Deletes in my.Books' }, tables: T(), code: ['srv', ['as projection on my.Books']],
    cap: 'The delete goes through the projection to the underlying entity <code>my.Books</code>.', simple: 'The request goes through the service to the real Books table.' });
  S.push({ at: 'db', token: sql, ghosts: g, active: ['proj'], tables: T({ struck: [key] }), code: ['schema', ['entity Books']],
    cap: `Row ${key} is deleted from the domain table.`, simple: `Book ${key} is taken out of the table.` });
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'deleted', lines: ['no content'] }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: ['srv', ['entity Books']],
    cap: 'The browser learns the book is gone.', simple: 'The browser hears the book is gone.' });
  return { steps: S, outcome: 'OK · deleted', summary: 'Nothing restricted the delete.' };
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

function actors(o) {
  const anno = o.access === 'none' ? null : `@${o.access}`;
  return [
    { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.9, min: 170,
      info: { what: 'Whoever calls the service: a browser sending OData requests to the service\'s path. For writes, the user is <code>alice</code>.',
        like: 'A visitor at a shop\'s front window, who only sees what the shop puts on display.' } },
    { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.cds', grow: 2.7,
      info: { what: 'The service definition. It has no code: it says where it is served, what may be done, and which elements of <code>my.Books</code> it shows.',
        like: 'A shop window in front of a warehouse: you see a chosen selection, not the whole stockroom.',
        capire: 'This way, services become facades to encapsulated domain data, exposing different aspects tailored to respective use cases.',
        code: service(o), href: HREF.facades },
      stations: [
        { id: 'path', title: 'served at', code: baseOf(o).replace('/v4/', '/v4/\u200b'), does: 'Only accepts requests at its path',
          info: { what: 'Where the service listens. Without <code>@path</code>: OData V4\'s prefix plus the lowercase name without <em>Service</em>. A relative <code>@path</code> replaces the name, an absolute one the whole path.',
            like: 'The shop\'s street address. Send a letter to the wrong address and the shop never gets it.',
            capire: 'If omitted, the mount point is determined from annotation <code>@path</code>, if present, or from the service\'s lowercase name, excluding trailing <em>Service</em>.',
            code: "service MyService @(path:'/cat'){...}  //> served at: /cat\nservice CatalogService {...}           //> served at: /catalog", href: HREF.at } },
        { id: 'access', title: anno || 'access', code: anno ? 'entity Books' : 'no restriction', does: anno ? (o.access === 'readonly' ? 'Allows only reading Books' : 'Allows only inserting Books') : 'Lets every operation through',
          info: { what: anno ? `<code>${anno}</code> allows only ${o.access === 'readonly' ? 'reading' : 'inserting'}, for all users. Everything else is turned away here.` : 'No restriction on <code>Books</code>: every operation may pass. <code>@readonly</code> or <code>@insertonly</code> would limit them.',
            like: 'A sign on the door: "look, don\'t touch" (@readonly) or "drop-off only" (@insertonly).',
            capire: '<code>@readonly</code> is the same as <code>@restrict: [{ grant:\'READ\' }]</code>',
            code: "service BookshopService {\n  @readonly entity Books {...}\n  @insertonly entity Orders {...}\n}", href: HREF.restrict } },
        { id: 'proj', title: 'projection', code: o.excluding ? 'on my.Books, excluding' : 'on my.Books', does: o.excluding ? 'Hides createdBy and modifiedBy' : 'Shows every element of my.Books',
          info: { what: `<code>Books</code> here is a view on the domain entity <code>my.Books</code>.${o.excluding ? ' <code>excluding</code> leaves <code>createdBy</code> and <code>modifiedBy</code> out of what the service shows.' : ''} Writes go through it to <code>my.Books</code>.`,
            like: 'A display case that shows the books but hides the shop\'s notes about who put them there.',
            capire: 'Instead of exposing access to underlying data in a 1:1 fashion, services frequently expose denormalized views, tailored to specific use cases.', href: HREF.views } },
      ] },
    { id: 'db', kind: 'db', title: 'Database', sub: 'domain table', grow: 2.4, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
      info: { what: 'The database holding the domain model\'s table. It always has every column, whatever the service shows.',
        like: 'The warehouse behind the shop, where everything is kept.' },
      table: { name: TABLE, key: 'ID', columns: COLS, rows: BOOKS,
        info: { what: 'The table for <code>my.Books</code>, which includes aspect <code>managed</code>: <code>createdBy</code> and <code>modifiedBy</code> are filled in by the runtime with the user.',
          like: 'A ledger where each line also records who wrote it and who last changed it.',
          capire: 'Managed data fields are filled in automatically and are write-protected for external clients.', href: HREF.managed } } },
  ];
}

/* ----- the lab ----- */
const LAB_DEFAULTS = { method: 'POST', url: '/odata/v4/catalog/Books', body: '{ "ID": 252, "title": "Eleonora", "stock": 555 }', access: 'readonly', path: '', excluding: true };
function labRun(v) {
  const url = String(v.url).trim();
  if (!url.startsWith('/')) throw new LabError('Start the URL path with a slash, like /odata/v4/catalog/Books.');
  const body = parseJson(v.body, 'The request body');
  return simulate({ access: v.access, excluding: v.excluding, path: v.path }, { method: v.method, url, body });
}
const PRESETS = [
  { label: 'POST, @readonly', values: {}, expect: 'Error: CREATE not allowed (@readonly)', note: '<code>@readonly</code> grants only READ, for all users.' },
  { label: 'POST, no restriction', values: { access: 'none' }, expect: '201 Created', note: 'Nothing restricts writing, and <code>managed</code> fills in createdBy.' },
  { label: 'GET, @insertonly', values: { method: 'GET', body: '', access: 'insertonly' }, expect: 'Error: READ not allowed (@insertonly)', note: '<code>@insertonly</code> allows only inserts, so even reading is turned away.' },
  { label: 'GET one book, excluding', values: { method: 'GET', url: '/odata/v4/catalog/Books(201)', body: '' }, expect: '200 OK · 1 book, no createdBy', note: 'The projection leaves the maintainer elements out.' },
  { label: 'GET without excluding', values: { method: 'GET', body: '', excluding: false }, expect: '200 OK · 3 books', note: 'Without <code>excluding</code>, every element of the projection is exposed.' },
  { label: 'Old path, @path \'/browse\'', values: { method: 'GET', body: '', path: '/browse' }, expect: 'Not served at this path', note: 'An absolute <code>@path</code> moves the service to <code>/browse</code>.' },
  { label: 'Relative @path \'browse\'', values: { method: 'GET', url: '/odata/v4/browse/Books', body: '', path: 'browse' }, expect: '200 OK · 3 books, no createdBy', note: 'A relative path stays under the protocol\'s prefix <code>/odata/v4</code>.' },
  { label: 'PATCH stock, no restriction', values: { method: 'PATCH', url: '/odata/v4/catalog/Books(201)', body: '{ "stock": 5 }', access: 'none' }, expect: '200 OK · updated', note: '<code>managed</code> fills in <code>modifiedBy</code> upon update.' },
];

export function mountProvidingServices(stage) {
  const host = stage.querySelector('#ps-flow');
  const boxes = [...stage.querySelectorAll('input[name="ps-opt"]')];
  const choices = stage.querySelector('#ps-choices');
  let o, steps, flow, code, player, sc = 'read', flowKey = '';

  const read = () => { const x = Object.fromEntries(boxes.map((b) => [b.value, b.checked])); return { access: x.readonly ? 'readonly' : 'none', excluding: x.excluding, path: x.path ? '/browse' : '' }; };
  const pageReq = (oo, k) => (k === 'read' ? { method: 'GET', url: `${baseOf(oo)}/Books` } : { method: 'POST', url: `${baseOf(oo)}/Books`, body: { ID: 252, title: 'Eleonora', stock: 555 } });

  function makeFlow() {
    const k = JSON.stringify(o);
    if (flow && k === flowKey) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    flowKey = k;
    flow = new Flow(host, { label: 'A request travelling through CatalogService to the Books table', actors: actors(o) });
    wrapTables(host);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));

  function load(oo, st, play) {
    o = oo;
    makeFlow();
    steps = st;
    flow.reserve(steps);
    flow.state = null;
    const f = [
      { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: service(o) },
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: SCHEMA, caption: 'Books from capire\'s bookshop sample.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#ps-code'), f, { label: 'Service and domain model' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Service request' });
    else player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }
  function setup(play) { const oo = read(); load(oo, simulate(oo, pageReq(oo, sc)).steps, play); }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    sc = b.dataset.sc;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup(true);
  });
  boxes.forEach((b) => b.addEventListener('change', () => setup(false)));
  setup(false);

  mountLab(stage, {
    summary: 'Change the request, the path, the restriction and excluding',
    intro: 'Send any request to <code>Books</code> and reshape the service: where it is served, what it allows, and what it hides. The service definition and the flow follow what you set.',
    fields: [
      { id: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PATCH', 'DELETE'] },
      { id: 'url', label: 'URL path', type: 'text', hint: 'For example /odata/v4/catalog/Books or …/Books(201)' },
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 3, wide: true, hint: 'For POST and PATCH. Elements: ID, title, stock.' },
      { id: 'access', label: 'Restriction on Books', type: 'select', options: [['none', 'none'], ['readonly', '@readonly'], ['insertonly', '@insertonly']] },
      { id: 'path', label: 'Service path', type: 'select', options: [['', 'no @path'], ['browse', "@(path:'browse')"], ['/browse', "@(path:'/browse')"]] },
      { id: 'excluding', label: '<code>excluding { createdBy, modifiedBy }</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'ps-browse', title: 'Serve the books at /browse',
        task: 'A client reads <code>GET /browse/Books</code> and finds nothing. Change the service so this exact request gets the books.',
        start: { method: 'GET', url: '/browse/Books', body: '' },
        check: (v, r) => (String(v.url).trim() !== '/browse/Books' ? 'Keep the request at /browse/Books: change the service, not the URL.' : /^200 OK/.test(r.outcome) ? true : `The outcome was ${r.outcome}.`),
        hint: 'A relative <code>@path</code> stays under <code>/odata/v4</code>. What does a leading slash do?', solution: { method: 'GET', url: '/browse/Books', body: '', path: '/browse' },
        done: '<code>@path: \'/browse\'</code> has a leading slash, so it is absolute: <code>CatalogService</code> is served at <code>/browse</code>. capire warns that an absolute path disallows serving the service at multiple protocols.' },
      { id: 'ps-show-maintainers', title: 'Show who created book 201',
        task: 'Read book 201 so that the response includes <code>createdBy</code>.',
        start: { method: 'GET', url: '/odata/v4/catalog/Books(201)', body: '' }, outcome: '200 OK · 1 book',
        hint: 'What does the projection leave out?', solution: { method: 'GET', url: '/odata/v4/catalog/Books(201)', body: '', excluding: false },
        done: 'Without <code>excluding</code>, the projection exposes every element of <code>my.Books</code>, maintainer information included.' },
      { id: 'ps-insertonly', title: 'Add a book, restricted',
        task: 'Get the <code>POST</code> of book 252 a <code>201 Created</code> while <code>Books</code> keeps a restriction annotation.',
        start: {}, outcome: '201 Created',
        check: (v) => (v.access === 'none' ? 'Keep a restriction on Books: @readonly or @insertonly.' : true),
        hint: 'One of the two annotations allows exactly this operation.', solution: { access: 'insertonly' },
        done: '<code>@readonly</code> and <code>@insertonly</code> statically restrict allowed operations for all users. <code>@insertonly</code> allows inserts, so the <code>CREATE</code> passes.' },
    ],
    run: labRun,
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      boxes.forEach((b) => { b.checked = b.value === 'excluding' ? v.excluding : b.value === 'readonly' ? v.access === 'readonly' : v.path === '/browse'; });
      load({ access: v.access, excluding: v.excluding, path: v.path }, r.steps, true);
    },
    onReset() {
      boxes.forEach((b) => { b.checked = b.value !== 'path'; });
      choices.querySelector('[data-sc="read"]').click();
    },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: '<code>service CatalogService {}</code> has no <code>@path</code>. Where is it served over OData V4?', options: ['/odata/v4/CatalogService', '/odata/v4/catalog', '/catalog'], answer: 1,
      why: 'Without <code>@path</code>, the mount point is the service\'s lowercase name, excluding trailing <em>Service</em>, under OData V4\'s default path <code>/odata/v4</code>.' },
    { q: 'What does <code>@path: \'/browse\'</code> (with the slash) do?', options: ['Serves at /odata/v4/browse', 'Serves at /browse'], answer: 1,
      why: 'capire: <code>@path: \'/browse\'</code> serves CatalogService at <code>/browse</code>. Without the slash it would be <code>/odata/v4/browse</code>.' },
    { q: 'A projection says <code>excluding { createdBy, modifiedBy }</code>. Are those columns still in the database table?', options: ['Yes, the service just doesn\'t expose them', 'No, they are dropped from the table'], answer: 0,
      why: 'Services are facades to encapsulated domain data: the projection decides what the service shows, not what the domain table stores.' },
    { q: 'An entity is <code>@readonly</code>. Who may create entries through this service?', options: ['Only admins', 'Nobody', 'Any authenticated user'], answer: 1,
      why: '<code>@readonly</code> and <code>@insertonly</code> statically restrict allowed operations for all users; <code>@readonly</code> is the same as <code>@restrict: [{ grant:\'READ\' }]</code>.' },
    { q: 'A service is annotated <code>@cds.autoexpose: false</code>. Is a composition target of its entities still auto-exposed?', options: ['Yes', 'No'], answer: 0,
      why: 'The <code>@cds.autoexpose: false</code> annotation does not affect auto-exposure of composition targets. It only switches off auto-exposure of entities annotated with <code>@cds.autoexpose</code>.' },
  ], { href: 'https://cap.cloud.sap/docs/guides/services/providing-services' });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
