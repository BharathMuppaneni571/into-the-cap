// Scene: a request through an instance of cds.ApplicationService as an actor flow. The
// stations are generic handlers that cds.ApplicationService.prototype.init() registers via its
// handle_ class methods (capire, node.js/app-services); each is drawn as one station. The model
// is a small sample: Books with managed fields, served by AdminService for the role admin.
// One simulate(cfg) drives the scenario buttons and the lab.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/app-services';
const INIT = `class cds.ApplicationService extends cds.Service {
  init() {
    const generics = //... all static method with prefix 'handle_'
    for (let each of generics) this[each].call(this)
    return super.init()
  }
  static handle_authorization() {...}
  static handle_etags() {...}
  static handle_validations() {...}
  static handle_temporal_data() {...}
  static handle_localized_data() {...}
  static handle_managed_data() {...}
  static handle_paging() {...}
  static handle_fiori() {...}
  static handle_crud() {...}
}`;

const MODEL = `// sample model
using { managed } from '@sap/cds/common';
namespace my;
entity Books : managed {
  key ID : Integer;
  title  : String @mandatory;
  stock  : Integer;
}

// srv/admin-service.cds
service AdminService @(requires:'admin') {
  entity Books as projection on my.Books;
}`;

function implFor(c) {
  if (!c.skipValid && !c.skipManaged) return '// no srv/admin-service.js:\n// cds.serve creates an instance of cds.ApplicationService';
  return ["const cds = require('@sap/cds')", 'module.exports = class AdminService extends cds.ApplicationService {',
    ...(c.skipValid ? ['  static handle_validations() {}  // skips this generic feature'] : []),
    ...(c.skipManaged ? ['  static handle_managed_data() {} // skips this generic feature'] : []), '}'].join('\n');
}

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12, modifiedBy: 'carol' },
  { ID: 251, title: 'The Raven', stock: 333, modifiedBy: 'carol' },
  { ID: 271, title: 'Catweazle', stock: 222, modifiedBy: 'carol' },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.9, min: 180,
    info: { what: 'Whoever calls <code>AdminService</code> over HTTP. Here it is alice, who has the role <code>admin</code>, or bob, who doesn\'t.',
      like: 'A customer at the counter with an order slip and, maybe, a staff badge.' } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: 'a cds.ApplicationService', grow: 3.0,
    info: { what: 'A service with no custom code of its own. CAP serves it with <code>cds.ApplicationService</code>, whose <code>init()</code> registers the generic handlers through each static <code>handle_</code> method.',
      like: 'A shop that opens with a standard crew: a guard, a checker, a clerk who stamps the date, and a stock keeper.',
      capire: 'Without any custom service implementation in place, <code>cds.serve</code> would create and instantiate instances of <code>cds.ApplicationService</code> by default like so:',
      code: "let srv = new cds.ApplicationService (name, cds.model, options)\nawait srv.init()", href: `${CAPIRE}#class-cds-applicationservice` },
    stations: [
      { id: 'auth', title: 'authori\u00adzation', code: 'handle_', does: 'Checks the user has the admin role',
        info: { what: 'Checks first whether the user may use the service at all. <code>AdminService</code> has <code>@(requires:\'admin\')</code>.',
          like: 'A guard at the door who only lets in people with a staff badge.',
          capire: 'This method is adding request handlers for initial authorization checks, as documented in the Authorization guide.', code: "service AdminService @(requires:'admin') {...}", href: `${CAPIRE}#generic-handlers-in-srv-init` } },
      { id: 'valid', title: 'validations', code: 'handle_', does: 'Checks input against @mandatory and @assert',
        info: { what: 'Checks the input against annotations like <code>@mandatory</code> and <code>@assert</code>. Here, <code>title</code> is <code>@mandatory</code>.',
          like: 'A checker who sends back any order slip with a required box left empty.',
          capire: 'This method is adding request handlers for input validation based in <code>@assert</code> annotations, and other, as documented in the Providing Services guide.', code: 'title  : String @mandatory;', href: `${CAPIRE}#generic-handlers-in-srv-init` } },
      { id: 'managed', title: 'managed_\u200bdata', code: 'handle_', does: 'Fills in who changed it, and when',
        info: { what: 'Fills in the fields of the <code>managed</code> aspect: who created or changed a row, and when. The client doesn\'t send them.',
          like: 'A clerk who stamps every slip with today\'s date and the name of whoever handed it in.',
          capire: 'This method is adding request handlers for handling managed data, as documented in the Providing Services guide.', code: 'entity Books : managed {...}', href: `${CAPIRE}#generic-handlers-in-srv-init` } },
      { id: 'crud', title: 'crud', code: 'handle_', does: 'Reads or writes Books in the database',
        info: { what: 'Serves create, read, update and delete by turning the request into a query on the database. For reads, paging and implicit sorting are added too.',
          like: 'The stock keeper who actually fetches, adds, changes or removes items on the shelf.',
          capire: 'This method is adding request handlers for all CRUD operations including <em>deep</em> CRUD, as documented in the Providing Services guide.', href: `${CAPIRE}#generic-handlers-in-srv-init` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.6, min: 310, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The primary database. The crud handlers send it queries and get rows back.', like: 'The storeroom behind the shop.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock', 'modifiedBy'], rows: BOOKS,
      info: { what: 'Sample books. Of the managed fields, only <code>modifiedBy</code> is shown, so you can see who changed a row last.', like: 'A shelf of index cards, each signed by whoever last touched it.' } } },
];

const URLP = '/odata/v4/admin/Books';
const FIELDS = ['ID', 'title', 'stock'];
const MANAGED = ['createdAt', 'createdBy', 'modifiedAt', 'modifiedBy'];

function simulate(c) {
  const m = String(c.path).trim().match(/^\/odata\/v4\/admin\/Books(?:\((\d+)\))?$/);
  if (!m) throw new LabError(`Use ${URLP}, or ${URLP}(201) for one book. This sample only has Books.`);
  const key = m[1] !== undefined ? Number(m[1]) : null;
  const ev = { GET: 'READ', POST: 'CREATE', PATCH: 'UPDATE', DELETE: 'DELETE' }[c.method];
  if (!ev) throw new LabError('Pick GET, POST, PATCH or DELETE.');
  if ((ev === 'UPDATE' || ev === 'DELETE') && key === null) throw new LabError(`${c.method} needs one book: add the key, for example /Books(201).`);
  if (ev === 'CREATE' && key !== null) throw new LabError('POST creates a new book: send it to /Books, without a key.');
  const bodyText = String(c.body ?? '').trim();
  if ((ev === 'READ' || ev === 'DELETE') && bodyText) throw new LabError(`${c.method} requests don't have a body here. Clear it, or pick POST or PATCH.`);
  const body = ev === 'CREATE' || ev === 'UPDATE' ? parseJson(bodyText, 'The request body') : undefined;
  if (ev === 'CREATE' || ev === 'UPDATE') {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('The body must be one JSON object, like { "stock": 5 }.');
    const man = Object.keys(body).filter((k) => MANAGED.includes(k));
    if (man.length) throw new LabError(`${man.join(', ')} ${man.length > 1 ? 'are managed fields' : 'is a managed field'}: what happens to client input for them isn't modelled here. Leave them out.`);
    const extra = Object.keys(body).filter((k) => !FIELDS.includes(k));
    if (extra.length) throw new LabError(`Books has ID, title and stock in this sample (plus managed fields), not ${extra.join(', ')}.`);
    if ('ID' in body && !Number.isInteger(body.ID)) throw new LabError('Make ID a whole number, like 252.');
    if ('stock' in body && body.stock !== null && !Number.isInteger(body.stock)) throw new LabError('Make stock a whole number, like 5.');
    if ('title' in body && body.title !== null && typeof body.title !== 'string') throw new LabError('Make title a string, like "Eleonora".');
  }
  if (ev === 'CREATE') {
    if (!('ID' in body)) throw new LabError('Send an ID for the new book, like 252: the key is an Integer and isn\'t generated in this sample.');
    if (BOOKS.some((b) => b.ID === body.ID)) throw new LabError(`Book ${body.ID} already exists. Duplicate keys aren't modelled here: pick a new ID such as 252.`);
  }
  if (ev === 'UPDATE') {
    if ('ID' in body) throw new LabError('Leave ID out of a PATCH body. The key is in the URL.');
    if (!Object.keys(body).length) throw new LabError('Put at least one field to change in the body, like { "stock": 5 }.');
  }
  const found = key === null ? null : BOOKS.find((b) => b.ID === key);
  if (ev === 'READ' && key !== null && !found) throw new LabError(`There is no book ${key}. A read by key that finds nothing isn't modelled here: pick 201, 251 or 271.`);

  const user = c.user;
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const S = [];
  const short = m[0].replace('/odata/v4/admin', '');
  const bodyLines = body ? JSON.stringify(body, null, 1).split('\n').map((l) => l.replace(/^ /, '  ')) : [];
  const http = { title: 'HTTP request', meta: c.method, pill: `${c.method} ${short}`, lines: ['/odata/v4/admin', short, ...bodyLines] };
  const g = { user: { ...http, title: 'Sent' } };
  const req = (extra = [], em = []) => ({ title: 'req', meta: ev, pill: 'req', lines: [['event', `'${ev}'`], ['user', user], ...extra], em });
  const line = (n) => [`static handle_${n}`];
  const what = { READ: found ? `reads book ${key}` : 'reads all books', CREATE: 'creates a new book', UPDATE: `changes book ${key}`, DELETE: `deletes book ${key}` }[ev];
  S.push({ at: 'user', token: http, tables: T(), file: 'init', code: [],
    cap: `${user} ${what} through <code>AdminService</code>: <code>${c.method} ${short}</code>.`,
    simple: `${user} sends a ${c.method} request that ${what}.` });

  // authorization
  if (user !== 'alice') {
    S.push({ at: 'auth', token: req([['roles', 'no admin']], [2]), ghosts: g, notes: { auth: 'Requires admin' }, tables: T(), file: 'model', code: ["@(requires:'admin')"],
      cap: '<code>init()</code> registered generic handlers through each static <code>handle_</code> method. <code>handle_authorization()</code> added the initial authorization checks: <code>AdminService</code> <code>@(requires:\'admin\')</code>, and bob doesn\'t have that role.',
      simple: 'The guard sees bob has no admin badge and stops him.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'rejected', lines: ['{ "error": { … } }'] }, ghosts: g, dim: ['valid', 'managed', 'crud'], notes: { auth: 'Rejects', valid: 'Never reached', managed: 'Never reached', crud: 'Never reached' }, tables: T(), file: 'init', code: line('authorization'),
      cap: 'The request is rejected before any other handler runs, and the database is never asked.', simple: 'He gets an error back; nobody else even sees the request.' });
    return { steps: S, outcome: 'Error: requires role admin', code: c };
  }
  S.push({ at: 'auth', token: req([['roles', 'admin']], [2]), ghosts: g, notes: { auth: 'Has role admin' }, tables: T(), file: 'model', code: ["@(requires:'admin')"],
    cap: '<code>init()</code> registered generic handlers through each static <code>handle_</code> method. <code>handle_authorization()</code> added the initial authorization checks: <code>AdminService</code> <code>@(requires:\'admin\')</code>, and alice has that role.',
    simple: 'The guard sees alice\'s admin badge and lets her in.' });

  // validations
  const emptyTitle = body && 'title' in body && (body.title === null || body.title === '');
  const missingTitle = ev === 'CREATE' && !('title' in body);
  if (c.skipValid && (ev === 'CREATE' || ev === 'UPDATE')) {
    S.push({ at: 'valid', token: req([['data', JSON.stringify(body).replace(/"/g, '')]], [2]), ghosts: g, dim: ['valid'], notes: { valid: 'Overridden: skipped' }, tables: T(), file: 'impl', code: ['static handle_validations'],
      cap: `Your subclass overrides <code>static handle_validations()</code> without calling <code>super</code>, which skips this generic feature.${missingTitle || emptyTitle ? ' Nothing checks the <code>@mandatory</code> title.' : ''}`,
      simple: 'The checker was sent home, so nobody checks the slip.' });
  } else if (ev === 'READ' || ev === 'DELETE') {
    S.push({ at: 'valid', token: req([]), ghosts: g, notes: { valid: `Nothing to check for ${ev}` }, tables: T(), file: 'init', code: line('validations'),
      cap: `<code>handle_validations()</code> added input validation, but a <code>${ev}</code> has no input to validate.`, simple: 'There is no input to check, so the checker waves it through.' });
  } else if (missingTitle || emptyTitle) {
    S.push({ at: 'valid', token: req([['data', JSON.stringify(body).replace(/"/g, '')], ['title', missingTitle ? 'missing' : 'empty']], [3]), ghosts: g, notes: { valid: 'title is @mandatory' }, tables: T(), file: 'model', code: ['title  : String @mandatory'],
      cap: `<code>handle_validations()</code> added input validation, based on <code>@assert</code> annotations and others. Elements marked with <code>@mandatory</code> are checked for missing and empty input, and <code>title</code> is ${missingTitle ? 'missing' : 'empty'}.`,
      simple: `The title box is ${missingTitle ? 'missing' : 'empty'}, but it is required, so the checker stops the request.` });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'error', lines: ['{ "error": {', '  "message": "…",', '  "target": "title" } }'] }, ghosts: g, dim: ['managed', 'crud'], notes: { valid: 'Rejects', managed: 'Never reached', crud: 'Never reached' }, tables: T(), file: 'init', code: line('validations'),
      cap: 'The request is rejected with an error for <code>title</code>. Nothing is written: <code>Books</code> keeps its three rows.', simple: 'alice gets an error back, and nothing is saved.' });
    return { steps: S, outcome: 'Error: title is mandatory', code: c };
  } else {
    S.push({ at: 'valid', token: req([['data', JSON.stringify(body).replace(/"/g, '')]], [2]), ghosts: g, notes: { valid: 'Input is valid' }, tables: T(), file: 'init', code: line('validations'),
      cap: `<code>handle_validations()</code> added input validation, based on <code>@assert</code> annotations and others: the input passes${ev === 'UPDATE' && !('title' in body) ? '. The PATCH doesn\'t touch <code>title</code>' : ''}.`, simple: 'The checker looks at the input and finds nothing wrong.' });
  }

  // managed data
  const filled = c.skipManaged ? [] : ev === 'CREATE' ? [['createdBy', "'alice'"], ['createdAt', 'now'], ['modifiedBy', "'alice'"], ['modifiedAt', 'now']] : ev === 'UPDATE' ? [['modifiedBy', "'alice'"], ['modifiedAt', 'now']] : [];
  if (c.skipManaged && (ev === 'CREATE' || ev === 'UPDATE')) {
    S.push({ at: 'managed', token: req([]), ghosts: g, dim: ['managed'], notes: { managed: 'Overridden: skipped' }, tables: T(), file: 'impl', code: ['static handle_managed_data'],
      cap: 'Your subclass overrides <code>static handle_managed_data()</code> without calling <code>super</code>: no managed fields are filled in.', simple: 'The date-stamp clerk was sent home, so nobody stamps who changed it.' });
  } else if (ev === 'READ' || ev === 'DELETE') {
    S.push({ at: 'managed', token: req([]), ghosts: g, notes: { managed: `Nothing to fill for ${ev}` }, tables: T(), file: 'init', code: line('managed_data'),
      cap: `<code>handle_managed_data()</code> added handling of managed data. It fills fields on writes, so it has nothing to do for <code>${ev}</code>.`, simple: 'Nothing to stamp here.' });
  } else {
    S.push({ at: 'managed', token: req(filled, filled.map((_, i) => i + 2)), ghosts: g, notes: { managed: 'Fills managed fields' }, tables: T(), file: 'model', code: ['entity Books : managed'],
      cap: `<code>Books</code> uses the <code>managed</code> aspect, and <code>handle_managed_data()</code> handles it: ${ev === 'CREATE' ? 'on insert, the created and modified fields are filled in' : 'on update, <code>modifiedAt</code> and <code>modifiedBy</code> are filled in'} with the current user and time.`,
      simple: `The clerk stamps the slip with alice's name and the time${ev === 'CREATE' ? ', as creator and as last changer' : ', as last changer'}.` });
  }

  // crud and database
  const q = { READ: 'SELECT', CREATE: 'INSERT', UPDATE: 'UPDATE', DELETE: 'DELETE' }[ev];
  S.push({ at: 'crud', token: req([['query', q], ['', ev === 'READ' && !found ? 'with limit, sort' : 'Books']], ev === 'READ' && !found ? [2, 3] : [2]), ghosts: g, notes: { crud: `Serves ${ev}` }, tables: T(), file: 'init', code: line('crud'),
    cap: '<code>handle_crud()</code> added handlers for all CRUD operations, including deep CRUD. It turns the request into a query for the primary database.' + (ev === 'READ' && !found ? ' For reads, the handlers from <code>handle_paging()</code> have added paging and implicit sorting to it.' : ''),
    simple: `The stock keeper turns the request into a ${q} for the database${ev === 'READ' && !found ? ', sorted and in pages' : ''}.` });
  const ran = (sql) => ({ ...g, db: { ...sql, title: 'Ran' } });
  if (ev === 'READ') {
    const list = found ? [found] : BOOKS;
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: found ? ['SELECT * FROM Books', 'WHERE ID = ?'] : ['SELECT * FROM Books', 'ORDER BY ID', 'LIMIT ?'] };
    S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ hi: list.map((b) => b.ID) }), file: 'init', code: line('crud'),
      cap: found ? `The query runs on the database. Row ${key} matches.` : 'The query runs on the database, sorted and with a limit. All three books fit on the page.', simple: `The database finds ${found ? 'the book' : 'all three books'}.` });
    S.push({ at: 'db:back', token: { title: 'rows', meta: `${list.length} row${list.length > 1 ? 's' : ''}`, pill: `${list.length} row${list.length > 1 ? 's' : ''}`, lines: list.map((b) => `${b.ID}  ${b.title}`) }, ghosts: ran(sql), tables: T(), file: 'init', code: line('crud'),
      cap: 'The rows come back out of the table.', simple: 'The rows come back out.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: found ? [`{ "ID": ${key}, … }`] : ['{ "value": [', '  {"ID":201, …},', '  {"ID":251, …},', '  {"ID":271, …} ] }'] }, ghosts: ran(sql), tables: T(), file: 'init', code: [],
      cap: `alice gets ${found ? 'the book' : 'the books'}. Every step on the way was a generic handler: no custom code was needed.`, simple: 'alice gets the answer. No custom code was needed.' });
    return { steps: S, outcome: '200 OK', code: c };
  }
  if (ev === 'CREATE') {
    const NEW = { ID: body.ID, title: body.title ?? null, stock: body.stock ?? null, modifiedBy: c.skipManaged ? null : 'alice' };
    const rows = [...BOOKS, NEW];
    const cols = FIELDS.filter((f) => f in body);
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books', `(${cols.join(', ')}${c.skipManaged ? ')' : ','}`, ...(c.skipManaged ? [] : [' createdBy, …)']), `VALUES (${cols.map(() => '?').join(', ')}${c.skipManaged ? '' : ', ?, …'})`] };
    S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ rows, fresh: [NEW.ID] }), file: 'init', code: line('crud'),
      cap: `The insert runs.${c.skipManaged ? ' No managed fields: <code>modifiedBy</code> stays empty.' : ' The new row carries the managed fields too: <code>modifiedBy</code> is <code>alice</code>.'}${NEW.title === null ? ' <code>title</code> is empty, because nothing checked it.' : ''}`,
      simple: `The new book is saved as a fourth row${c.skipManaged ? ', with no stamp' : ', stamped with alice\'s name'}.` });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [`{ "ID": ${NEW.ID},`, ...(NEW.title !== null ? [`  "title": "${NEW.title}",`] : []), c.skipManaged ? '  … }' : '  "createdBy": "alice", … }'] }, ghosts: ran(sql), tables: T({ rows }), file: 'init', code: [],
      cap: `alice gets the created book back${c.skipManaged ? '' : ', managed fields included'}. <code>Books</code> now has four rows.`, simple: 'alice hears the book was created.' });
    return { steps: S, outcome: '201 Created', code: c };
  }
  if (ev === 'UPDATE') {
    const sets = [...Object.keys(body), ...(c.skipManaged ? [] : ['modifiedBy'])];
    const sql = { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', ...sets.map((x, i) => `${i ? '    ' : 'SET '}${x} = ?${i < sets.length - 1 ? ',' : c.skipManaged ? '' : ', …'}`), 'WHERE ID = ?'] };
    if (!found) {
      S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ hi: [] }), file: 'init', code: line('crud'),
        cap: `The update runs, but no row has ID ${key}: nothing is changed.`, simple: `The database looks for book ${key}, but it isn't there.` });
      S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '404', pill: '404', lines: ['{ "error": {', '  "code": "404", … } }'] }, ghosts: ran(sql), tables: T(), file: 'init', code: line('crud'),
        cap: 'When a write targets a single row by key and no row matches, the handler throws a 404 error.', simple: 'alice hears the book wasn\'t found.' });
      return { steps: S, outcome: '404 Not Found', code: c };
    }
    const changed = { ...found, ...body, modifiedBy: c.skipManaged ? found.modifiedBy : 'alice' };
    const rows = BOOKS.map((b) => (b.ID === key ? changed : b));
    const cellCols = [...Object.keys(body), 'modifiedBy'].filter((k) => changed[k] !== found[k]);
    const old = Object.fromEntries(cellCols.map((k) => [k, found[k]]));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ rows, cells: { [key]: cellCols }, old: { [key]: old } }), file: 'init', code: line('crud'),
      cap: `The update runs. In row ${key}, ${Object.keys(body).map((k) => `<code>${k}</code>`).join(' and ')} change${Object.keys(body).length > 1 ? '' : 's'}${c.skipManaged ? ', and <code>modifiedBy</code> stays carol: the managed fields were skipped.' : found.modifiedBy !== 'alice' ? ', and <code>modifiedBy</code> changes from carol to alice although alice never sent it.' : '.'}`,
      simple: c.skipManaged ? 'The book is changed, but it still says carol changed it last.' : 'The book is changed, and it now says alice changed it last.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: [`{ "ID": ${key},`, ...Object.entries(body).map(([k, v]) => `  "${k}": ${JSON.stringify(v)},`), `  "modifiedBy": "${changed.modifiedBy}", … }`] }, ghosts: ran(sql), tables: T({ rows }), file: 'init', code: [],
      cap: 'alice gets the updated book back.', simple: 'alice gets the changed book back.' });
    return { steps: S, outcome: '200 OK', code: c };
  }
  // DELETE
  const sql = { title: 'SQL', meta: 'to cds.db', pill: 'DELETE', lines: ['DELETE FROM Books', 'WHERE ID = ?'] };
  if (!found) {
    S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ hi: [] }), file: 'init', code: line('crud'),
      cap: `The delete runs, but no row has ID ${key}.`, simple: `The database looks for book ${key}, but it isn't there.` });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '404', pill: '404', lines: ['{ "error": {', '  "code": "404", … } }'] }, ghosts: ran(sql), tables: T(), file: 'init', code: line('crud'),
      cap: 'When a write targets a single row by key and no row matches, the handler throws a 404 error.', simple: 'alice hears the book wasn\'t found.' });
    return { steps: S, outcome: '404 Not Found', code: c };
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['crud'], tables: T({ struck: [key] }), file: 'init', code: line('crud'),
    cap: `The delete runs. Row ${key} is removed.`, simple: 'The book is taken out of the table.' });
  const rows = BOOKS.filter((b) => b.ID !== key);
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '204 No Content', pill: '204 No Content', lines: ['(no body)'] }, ghosts: ran(sql), tables: T({ rows }), file: 'init', code: [],
    cap: 'alice learns the book was deleted. <code>Books</code> now has two rows.', simple: 'alice hears it worked.' });
  return { steps: S, outcome: '204 No Content', code: c };
}

const DEF = { method: 'POST', path: URLP, body: '{ "ID": 252, "title": "Eleonora", "stock": 555 }', user: 'alice', skipValid: false, skipManaged: false };
const CASES = {
  read: { ...DEF, method: 'GET', body: '' },
  create: { ...DEF },
  update: { ...DEF, method: 'PATCH', path: `${URLP}(201)`, body: '{ "stock": 5 }' },
  invalid: { ...DEF, body: '{ "ID": 253, "stock": 5 }' },
};
const PRESETS = [
  { label: 'POST a new book', values: {}, expect: '201 Created', note: 'Every generic handler plays its part; the managed fields are filled in for alice.' },
  { label: 'POST without a title', values: { body: '{ "ID": 253, "stock": 5 }' }, expect: 'Error: title is mandatory', note: 'Elements marked with <code>@mandatory</code> are checked for missing and empty input.' },
  { label: 'Same, validations skipped', values: { body: '{ "ID": 253, "stock": 5 }', skipValid: true }, expect: '201 Created', note: 'Overriding <code>handle_validations()</code> skips that generic feature, so the book is stored without a title.' },
  { label: 'PATCH stock to 5', values: { method: 'PATCH', path: `${URLP}(201)`, body: '{ "stock": 5 }' }, expect: '200 OK', note: '<code>modifiedBy</code> becomes alice, though she never sent it.' },
  { label: 'PATCH, managed skipped', values: { method: 'PATCH', path: `${URLP}(201)`, body: '{ "stock": 5 }', skipManaged: true }, expect: '200 OK', note: 'With <code>handle_managed_data()</code> overridden, <code>modifiedBy</code> stays carol.' },
  { label: 'bob reads books', values: { method: 'GET', body: '', user: 'bob' }, expect: 'Error: requires role admin', note: '<code>AdminService</code> requires the role admin, and the initial authorization checks come first.' },
  { label: 'PATCH a missing book', values: { method: 'PATCH', path: `${URLP}(999)`, body: '{ "stock": 5 }' }, expect: '404 Not Found', note: 'A write by key that matches no row throws a 404 error.' },
  { label: 'DELETE book 271', values: { method: 'DELETE', path: `${URLP}(271)`, body: '' }, expect: '204 No Content', note: 'Nothing to validate or fill for a delete; <code>handle_crud()</code> does the work.' },
];

export function mountAppService(stage) {
  const choices = stage.querySelector('#as-choices');
  const flow = new Flow(stage.querySelector('#as-flow'), { actors: ACTORS, label: 'A request through the generic handlers of an application service' });
  const code = codePanel(stage.querySelector('#as-code'), [
    { id: 'init', label: 'cds.ApplicationService', lang: 'js', code: INIT },
    { id: 'model', label: 'sample model', lang: 'cds', code: MODEL },
    { id: 'impl', label: 'srv/admin-service.js', lang: 'js', code: implFor(DEF) },
  ], { label: 'Generic handlers, the sample model and your implementation' });
  const S = Object.fromEntries(Object.entries(CASES).map(([x, c]) => [x, simulate(c).steps]));
  let steps = S.create;
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Generic handlers' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    code.setCode('impl', implFor(DEF));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the request, the user and the generic handlers',
    intro: 'Edit the request, pick who sends it, and override generic handlers to skip them, as capire describes. Then run it and watch which station acts.',
    fields: [
      { id: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PATCH', 'DELETE'] },
      { id: 'path', label: 'URL path', type: 'text', hint: 'Books, or Books(201) for one book' },
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 3, wide: true, hint: 'For POST and PATCH: ID, title, stock' },
      { id: 'user', label: 'Sent by', type: 'select', options: [['alice', 'alice, role admin'], ['bob', 'bob, no admin role']] },
      { id: 'skipValid', label: 'Override <code>handle_validations()</code> to skip it', type: 'toggle' },
      { id: 'skipManaged', label: 'Override <code>handle_managed_data()</code> to skip it', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'as-no-title', title: 'Store a book without a title',
        task: 'alice POSTs <code>{ "ID": 253, "stock": 5 }</code> and is turned away. Get it stored with <code>201 Created</code>, without adding a title.',
        start: { body: '{ "ID": 253, "stock": 5 }' }, outcome: '201 Created',
        check: (v) => (/"title"/.test(v.body) ? 'Leave title out of the body.' : v.user !== 'alice' ? 'Keep alice as the sender.' : true),
        hint: 'Which generic feature checks <code>@mandatory</code>? capire lets a subclass override its <code>handle_</code> method.', solution: { body: '{ "ID": 253, "stock": 5 }', skipValid: true },
        done: 'Overriding <code>static handle_validations()</code> skips that generic feature, so nothing checks the <code>@mandatory</code> title.' },
      { id: 'as-keep-carol', title: 'Keep carol as last changer',
        task: 'alice PATCHes book 201 to <code>{ "stock": 5 }</code>. Make the response still say <code>"modifiedBy": "carol"</code>.',
        start: { method: 'PATCH', path: `${URLP}(201)`, body: '{ "stock": 5 }' }, outcome: '200 OK',
        check: (v, r) => {
          if (/modified/.test(v.body)) return 'Leave the managed fields out of the body.';
          const last = r.steps[r.steps.length - 1];
          return (last.token?.lines || []).some((l) => String(l).includes('"modifiedBy": "carol"')) ? true : 'modifiedBy changed to alice.';
        },
        hint: 'Who fills in <code>modifiedBy</code> on an update?', solution: { method: 'PATCH', path: `${URLP}(201)`, body: '{ "stock": 5 }', skipManaged: true },
        done: '<code>handle_managed_data()</code> adds the request handlers for managed data. Overridden to skip it, nothing fills in <code>modifiedBy</code>.' },
      { id: 'as-404', title: 'Get a 404 from handle_crud',
        task: 'As alice, send a <code>PATCH</code> with <code>{ "stock": 5 }</code> that ends in <code>404 Not Found</code>.',
        start: { method: 'PATCH', path: `${URLP}(201)`, body: '{ "stock": 5 }' }, outcome: '404 Not Found',
        check: (v) => (v.method === 'PATCH' && v.user === 'alice' ? true : 'Send a PATCH as alice.'),
        hint: 'The rows are 201, 251 and 271. What if the key matches none of them?', solution: { method: 'PATCH', path: `${URLP}(999)`, body: '{ "stock": 5 }' },
        done: 'When a write targets a single row by key and no row matches, the generic handler throws a 404 error. A <code>where</code> clause that matches zero rows returns <code>affected: 0</code> without throwing.' },
    ],
    run: simulate,
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('impl', implFor(r.code));
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="create"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A service has no .js file. What handles its CRUD requests?', options: ['Nothing until you write handlers', 'Generic handlers of cds.ApplicationService'], answer: 1,
      why: 'Without a custom implementation, <code>cds.serve</code> creates instances of <code>cds.ApplicationService</code>, whose <code>init()</code> registers generic handlers, among them <code>handle_crud()</code>.' },
    { q: 'How do you skip one generic feature, say validations, for your service?', options: ['Delete it from @sap/cds', 'Override its static handle_ method in your subclass'], answer: 1,
      why: 'capire: you can override some of these methods in subclasses, for example to skip certain generic features, or to add additional ones.' },
    { q: 'alice PATCHes only <code>stock</code>. Why does <code>modifiedBy</code> change too?', options: ['The browser sent it', 'handle_managed_data() fills it in'], answer: 1,
      why: '<code>handle_managed_data()</code> adds request handlers for handling managed data: on updates, the modified fields are filled with the current user and time.' },
    { q: 'A <code>PATCH Books(999)</code> matches no row. What happens?', options: ['200 OK with nothing changed', 'A 404 error'], answer: 1,
      why: 'When a write targets a single row by key and no row matches, the handler throws a 404 error. A where clause matching zero rows doesn\'t throw.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#as-flow'));
  }
}
