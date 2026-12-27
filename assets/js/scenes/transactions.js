// Scene: Transaction Management as an actor flow. Your code runs cds.tx(fn) (or srv.tx()
// manually); a new root transaction begins with a context inherited from cds.context, the
// nested database operations run inside it, and the transaction is finalized with COMMIT or
// ROLLBACK, which releases the physical connection. Code and behaviour are capire's
// (node.js/cds-tx: Manual Transactions, cds/srv.tx(), tx.commit, tx.rollback, Context Propagation).
// Every run, the five buttons included, comes from one simulation of those rules.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const TX = 'https://cap.cloud.sap/docs/node.js/cds-tx';

const FN = `await cds.tx (async () => {
  let exists = await SELECT(1).from(Books,201).forUpdate()
  if (exists) await UPDATE (Books,201).with(data)
  else await INSERT.into (Books,{ ID:201,...data })
})`;

const CTX = `await cds.tx ({ tenant:t0, user: privileged }, async ()=>{
  // following + nested will now run with specified tenant and user...
  let exists = await SELECT(1).from(Books,201).forUpdate()
  ...
})`;

const MANUAL = `const tx = srv.tx()
try {
  let exists = await tx.run ( SELECT(1).from(Books,201).forUpdate() )
  if (exists) await tx.update (Books,201).with(data)
  else await tx.create (Books,{ ID:201,...data })
  await tx.commit()
} catch(e) {
  await tx.rollback(e) // will rethrow e
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 207, title: 'Jane Eyre', stock: 11 },
  { ID: 251, title: 'The Raven', stock: 333 },
];

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'outside a handler', outCaption: 'Starts a transaction', inCaption: 'Gets the outcome', grow: 1.1, min: 210,
    info: { what: 'Code that runs outside an event handler, for example in a script or at server start. Nothing starts a transaction for it, so it starts one itself.',
      like: 'Someone who walks into a bank without an appointment: they have to open a counter session themselves.',
      capire: 'Use <code>cds.tx()</code> to start and commit transactions manually, if you need to ensure two or more queries to run in a single transaction.', href: `${TX}#manual-transactions` } },
  { id: 'tx', kind: 'service', title: 'cds.tx', sub: 'root transaction on cds.db', grow: 2.4,
    info: { what: 'A new root transaction. Everything that runs inside it either all happens, or none of it does.',
      like: 'A shopping trolley: you fill it, and at the till you either pay for all of it or put it all back.',
      capire: 'Use this method to run the given function <code>fn</code> and all nested operations in a new root transaction.', href: `${TX}#srv-tx` },
    stations: [
      { id: 'begin', title: 'begin', code: 'new root tx', does: 'Starts a root tx with its own context',
        info: { what: 'The transaction starts and gets its own context: tenant and user. What you don\'t pass in is taken over from <code>cds.context</code>.',
          like: 'Opening a tab at a café: it\'s in your name unless you say whose name to put on it.',
          capire: 'When creating new root transactions in calls to <code>cds.tx()</code>, all properties not specified in the <code>context</code> argument are inherited from <code>cds.context</code>, if set in the current continuation.',
          code: "cds.context = { tenant:'t1', user:'u1' }\nlet tx = cds.tx({ user:'u2' })\ntx.context.tenant === 't1'            //> true\ntx.context.user.id === 'u2'           //> true", href: `${TX}#context-propagation` } },
      { id: 'run', title: 'nested', code: 'operations join it', does: 'Runs your queries inside that transaction',
        info: { what: 'The queries your function runs. With <code>cds.tx(fn)</code> they join the transaction by themselves; with a manual <code>srv.tx()</code> only calls made through <code>tx</code> do.',
          like: 'Every item you put in the trolley is part of the same purchase.',
          capire: 'The new root transaction is also active for all nested operations run from fn, including other services, most important database services.', href: `${TX}#srv-tx` } },
      { id: 'end', title: 'finalize', code: 'commit or rollback', lane: 'out', does: 'Commits or rolls back, frees the connection',
        info: { what: 'The end of the transaction. <code>COMMIT</code> keeps every change, <code>ROLLBACK</code> undoes every change. Either way the database connection goes back to the pool.',
          like: 'The till: pay for everything, or put everything back on the shelves. Then the trolley goes back to the stand.',
          capire: '<code>commit</code> and <code>rollback</code> both release the physical connection. This means subsequent attempts to send queries via this <code>tx</code> will fail.', href: `${TX}#commit` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'one connection', grow: 1.6, min: 270, inCaption: 'SQL in', outCaption: 'Result out',
    info: { what: 'The database. The whole transaction uses one physical connection from the pool, so its changes stay private until the commit.',
      like: 'The warehouse: nothing leaves it for good until the till says the purchase is paid.',
      capire: 'In case of database services, this sends a <code>COMMIT</code> (or <code>ROLLBACK</code>) command to the database and releases the physical connection, that is returns it to the connection pool.', href: `${TX}#commit` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'Three sample books. The code reads book 201, then updates it if it exists, or inserts it if it doesn\'t.', like: 'Three boxes on a shelf, each with a stock count.' } } },
];

/* ---------- code for the inputs ---------- */

const lit = (o) => `{ ${Object.entries(o).map(([k, x]) => `${k}:${JSON.stringify(x).replace(/"/g, "'")}`).join(', ')} }`;

function codeFor(o) {
  const ctx = Object.keys(o.ctx).length ? `${lit(o.ctx)}, ` : '';
  const data = `const data = ${lit(o.data)}`;
  const throwLine = '  throw new Error(\'something went wrong\')';
  if (o.style === 'fn') {
    return [data, `await cds.tx (${ctx}async () => {`, ...(ctx ? ['  // following + nested will now run with specified tenant and user...'] : []),
      `  let exists = await SELECT(1).from(Books,${o.id}).forUpdate()`, `  if (exists) await UPDATE (Books,${o.id}).with(data)`, `  else await INSERT.into (Books,{ ID:${o.id},...data })`,
      ...(o.throws ? [throwLine] : []), '})'].join('\n');
  }
  return [data, `const tx = srv.tx(${ctx ? lit(o.ctx) : ''})`, 'try {', `  let exists = await tx.run ( SELECT(1).from(Books,${o.id}).forUpdate() )`,
    `  if (exists) await tx.update (Books,${o.id}).with(data)`, `  else await tx.create (Books,{ ID:${o.id},...data })`, ...(o.throws ? [throwLine] : []),
    ...(o.commit ? ['  await tx.commit()'] : ['  // no tx.commit() here']), '} catch(e) {', '  await tx.rollback(e) // will rethrow e', '}',
    ...(o.again ? ['await tx.run ( SELECT.from(Books) ) // after the commit'] : [])].join('\n');
}

/* ---------- the simulation ---------- */

function simulate(v) {
  const manual = v.style === 'manual';
  if (!['fn', 'manual'].includes(v.style)) throw new LabError('Pick cds.tx (fn) or srv.tx().');
  if (v.id === '' || !Number.isInteger(v.id) || v.id < 1 || v.id > 99999) throw new LabError('Give the book ID as a whole number, like 201 (exists) or 300 (missing).');
  const data = parseJson(v.data, 'data');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LabError('data must be one JSON object, like { "stock": 5 }.');
  const keys = Object.keys(data);
  if (!keys.length) throw new LabError('Put at least one field in data, like { "stock": 5 }.');
  if (keys.includes('ID')) throw new LabError('Leave ID out of data: the code adds it, ID:201 in the INSERT and the key in the UPDATE.');
  const extra = keys.filter((k) => !['title', 'stock'].includes(k));
  if (extra.length) throw new LabError(`Books only has ID, title and stock here, not ${extra.join(', ')}.`);
  if ('stock' in data && !Number.isInteger(data.stock)) throw new LabError('Make stock a whole number, like 5.');
  if ('title' in data && typeof data.title !== 'string') throw new LabError('Make title a string, like "Eleonora".');
  const tenant = String(v.tenant ?? '').trim(), user = String(v.user ?? '').trim();
  if (!/^[\w.-]*$/.test(tenant) || !/^[\w.-]*$/.test(user)) throw new LabError('Write tenant and user as plain IDs, like t0 or u2, or leave them empty to inherit.');
  if (manual && !v.commit && v.again) throw new LabError('capire doesn\'t say what a further query does on a transaction that was never committed. Switch tx.commit() on, or the second query off.');
  const ctx = {};
  if (tenant) ctx.tenant = tenant;
  if (user) ctx.user = user;
  const o = { style: v.style, id: v.id, data, ctx, throws: !!v.throws, commit: manual ? !!v.commit : true, again: manual && !!v.again };
  const code = codeFor(o);

  const id = v.id;
  const old = BOOKS.find((b) => b.ID === id);
  const insert = !old;
  const changed = insert ? [...BOOKS, { ID: id, title: data.title ?? null, stock: data.stock ?? null }] : BOOKS.map((b) => (b.ID === id ? { ...b, ...data } : b));
  const T = (rows = BOOKS, x = {}) => ({ db: { rows, ...x } });
  const cells = insert ? { fresh: [id] } : { cells: { [id]: keys }, old: { [id]: Object.fromEntries(keys.map((k) => [k, old[k]])) } };
  const dataTxt = JSON.stringify(data).replace(/"(\w+)":/g, '$1: ');
  const hasCtx = Object.keys(ctx).length > 0;
  const call = manual ? { title: 'srv.tx()', meta: 'no fn', pill: 'srv.tx()', lines: [`const tx = srv.tx(${hasCtx ? '{…}' : ''})`, `data = ${dataTxt}`] }
    : { title: 'cds.tx (fn)', meta: hasCtx ? 'with ctx' : 'fn only', pill: 'cds.tx', lines: [hasCtx ? `cds.tx (${lit(ctx)},` : 'cds.tx (fn)', ...(hasCtx ? ['  fn)'] : []), `data = ${dataTxt}`] };
  const g = { code: { ...call, title: 'Called' } };
  const context = [['tenant', tenant ? `'${tenant}'` : "'t1'  inherited"], ['user', user ? `'${user}'` : "'u1' inherited"]];
  const S = [];
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code, file: manual ? 'manual' : hasCtx ? 'ctx' : 'fn' });
  const L = (s) => [s];

  S.push({ at: 'code', token: call, tables: T(), code: [manual ? 'srv.tx(' : 'await cds.tx ('],
    cap: manual ? 'Your code calls <code>srv.tx()</code> without a function: it gets the transaction object back and manages it in a fully manual fashion.'
      : hasCtx ? 'Your code calls <code>cds.tx()</code> with a context argument and a function. Outside event handlers, nothing starts a transaction for you.'
        : 'Your code calls <code>cds.tx()</code> with a function, because two queries must run in a single transaction. Outside event handlers, nothing starts one for you.',
    simple: manual ? 'Your code opens a transaction by hand and promises to close it itself.' : 'Your code asks CAP to run a few steps as one all-or-nothing package.' });
  S.push({ at: 'begin', token: { title: 'tx', meta: 'tx.context', pill: 'tx', lines: context, em: [tenant ? 0 : -1, user ? 1 : -1].filter((x) => x >= 0) }, ghosts: g,
    notes: { begin: hasCtx ? (tenant && user ? 'Context overridden' : 'Partly overridden') : 'Context inherited' }, tables: T(), code: [manual ? 'srv.tx(' : 'await cds.tx ('],
    cap: hasCtx ? `A new root transaction begins. The <code>ctx</code> argument overrides ${tenant && user ? 'tenant and user' : tenant ? 'the tenant' : 'the user'} for nested contexts; ${tenant && user ? 'nothing is' : `the ${tenant ? 'user' : 'tenant'} is`} inherited from <code>cds.context</code>.`
      : 'A new root transaction begins. All properties not specified in a <code>context</code> argument are inherited from <code>cds.context</code>, here tenant <code>t1</code> and user <code>u1</code>.',
    simple: hasCtx ? `The package starts with the name tag you gave it${tenant && user ? '' : ', and the rest is copied from the current request'}.` : 'The package starts and copies who and which tenant from the current request.' });
  S.push({ at: 'run', token: { title: 'query', meta: 'in tx', pill: 'SELECT', lines: ['SELECT(1)', `.from(Books,${id})`, '.forUpdate()'] }, ghosts: g,
    notes: { run: manual ? 'Sent via tx.run' : 'Joins the root tx' }, tables: T(), code: [`SELECT(1).from(Books,${id}).forUpdate()`],
    cap: manual ? 'The query is sent through <code>tx.run</code>, so it runs in that transaction. With this usage no new async context was started: only calls made through <code>tx</code> are part of it.'
      : 'The query inside the function is a nested operation. The new root transaction is also active for all nested operations run from <code>fn</code>, most importantly database services.',
    simple: `The first step asks whether book ${id} is there, inside the package.` });
  S.push({ at: 'db', token: { title: 'SQL', meta: 'same connection', pill: 'SELECT', lines: ['BEGIN;', 'SELECT 1 FROM Books', `WHERE ID = ${id}`, 'FOR UPDATE'] }, ghosts: g, active: ['run'],
    tables: T(BOOKS, insert ? {} : { hi: [id] }), code: [`SELECT(1).from(Books,${id}).forUpdate()`],
    cap: insert ? `The transaction begins on one physical connection. There is no book ${id}, so the select finds nothing.` : `The transaction begins on one physical connection. Book ${id} exists; <code>forUpdate()</code> locks the row for this transaction.`,
    simple: insert ? `There is no book ${id}.` : `Book ${id} is there, and it's held so nobody else changes it meanwhile.` });
  S.push({ at: 'db', token: insert ? { title: 'SQL', meta: 'same tx', pill: 'INSERT', lines: ['INSERT INTO Books', `(ID, ${keys.join(', ')})`, 'not committed yet'], em: [2] }
    : { title: 'SQL', meta: 'same tx', pill: 'UPDATE', lines: ['UPDATE Books', ...keys.map((k) => `SET ${k} = ${JSON.stringify(data[k]).replace(/"/g, "'")}`), `WHERE ID = ${id}`, 'not committed yet'], em: [keys.length + 2] },
  ghosts: g, active: ['run'], tables: T(changed, cells), code: insert ? [manual ? 'tx.create' : 'INSERT.into'] : [manual ? 'tx.update' : 'UPDATE (Books'],
  cap: insert ? 'It doesn\'t exist, so the code inserts it, in the same transaction. Nobody outside sees the new row before the commit.' : 'It exists, so the code updates it, in the same transaction. Nobody outside sees the change before the commit.',
  simple: insert ? `So the second step adds book ${id}. Nobody else can see it yet.` : `So the second step changes book ${id}. Nobody else can see the change yet.` });

  if (o.throws) {
    S.push({ at: 'db:back', token: { title: 'Error', meta: manual ? 'thrown in try' : 'thrown in fn', pill: 'error', lines: ['something in the code', 'throws an error'] }, ghosts: g, active: ['run'],
      tables: T(changed, cells), code: ["throw new Error('something went wrong')"],
      cap: `A later statement in the ${manual ? '<code>try</code> block' : 'function'} throws an error. The change is still pending in the transaction.`,
      simple: 'Then something goes wrong, before the package is finished.' });
    S.push({ at: 'end', token: { title: 'ROLLBACK', meta: 'tx.rollback(e)', pill: 'ROLLBACK', lines: ['ROLLBACK;', 'release connection', 'rethrow e'] }, ghosts: g,
      notes: { end: 'Rolled back' }, tables: T(BOOKS, insert ? { struck: [] } : { cells: { [id]: keys } }), code: manual ? ['await tx.rollback(e)'] : ['await cds.tx ('],
      cap: manual ? 'The <code>catch</code> block calls <code>tx.rollback(e)</code>: it sends <code>ROLLBACK</code>, releases the connection and propagates to all nested transactions.'
        : '<code>cds.tx(fn)</code> finalizes the transaction automatically, just like the equivalent <code>try</code>/<code>catch</code> with <code>tx.rollback(e)</code>: <code>ROLLBACK</code> is sent, the connection released and the rollback propagated to all nested transactions.',
      simple: `Everything in the package is undone: book ${id} looks as it did before.` });
    S.push({ at: 'code:back', token: { title: 'Error', meta: 'rethrown', pill: 'error', lines: [manual ? 'tx.rollback(e)' : 'await cds.tx(…)', 'rethrows e'] }, ghosts: g, tables: T(), code: manual ? ['will rethrow e'] : ['await cds.tx ('],
      cap: 'If an <code>err</code> object is passed to <code>rollback</code>, it is rethrown: your <code>await</code> fails with the original error, and the table looks as if nothing happened.',
      simple: 'Your code gets the error back, and the table is unchanged.' });
    return out('Error: rolled back, e rethrown', 'Nothing was kept.');
  }

  S.push({ at: 'db:back', token: { title: 'Result', meta: 'done', pill: 'done', lines: [insert ? '1 row inserted' : '1 row updated', 'no error'] }, ghosts: g, active: ['run'],
    tables: T(changed, insert ? { hi: [id] } : { cells: { [id]: keys } }), code: insert ? [manual ? 'tx.create' : 'INSERT.into'] : [manual ? 'tx.update' : 'UPDATE (Books'],
    cap: `The ${manual ? 'statements in the <code>try</code> block complete' : 'function completes'} without an error.`, simple: 'Both steps worked.' });

  if (!o.commit) {
    S.push({ at: 'end', token: { title: 'not finalized', meta: 'no commit', pill: 'open', lines: ['no tx.commit()', 'no tx.rollback()', 'connection stays taken'], em: [2] }, ghosts: g,
      notes: { end: 'Never finalized' }, tables: T(changed, insert ? { hi: [id] } : { cells: { [id]: keys } }), code: ['// no tx.commit() here'],
      cap: 'Nobody calls <code>tx.commit()</code>. The caller of <code>srv.tx()</code> is responsible to commit or rollback the transaction, otherwise the transaction would never be finalized and respective physical driver connections never be released / returned to pools.',
      simple: 'Nobody closes the package, so the change is never saved for good, and the connection is never given back.' });
    S.push({ at: 'code:back', token: { title: 'open tx', meta: 'not finalized', pill: 'open', lines: ['change never committed', 'connection never released'] }, ghosts: g, tables: T(changed, insert ? { hi: [id] } : { cells: { [id]: keys } }), code: ['// no tx.commit() here'],
      cap: 'Your code moves on, but the transaction is still open and holds its connection. Always end a manual transaction with <code>commit</code> or <code>rollback</code>.',
      simple: 'Your code moves on and forgets the open package. Always close what you open.' });
    return out('Not finalized: connection never released', 'tx.commit() is missing.');
  }

  S.push({ at: 'end', token: { title: 'COMMIT', meta: manual ? 'tx.commit()' : 'automatic', pill: 'COMMIT', lines: ['COMMIT;', 'release connection', 'to the pool'] }, ghosts: g,
    notes: { end: 'Committed' }, tables: T(changed), code: manual ? ['await tx.commit()'] : ['await cds.tx ('],
    cap: manual ? 'Your code calls <code>tx.commit()</code>: it sends <code>COMMIT</code> to the database and releases the physical connection. The caller of <code>srv.tx()</code> is responsible for this.'
      : 'The transaction is finalized automatically with <code>COMMIT</code>, propagated to all nested transactions, and the connection is returned to the pool. The change is now visible to everyone.',
    simple: 'The package is closed and everything in it is saved for good. Now everyone can see it.' });
  S.push({ at: 'code:back', token: { title: 'Done', meta: 'committed', pill: 'done', lines: L(insert ? `book ${id} created` : `book ${id}: ${keys.map((k) => `${k} ${data[k]}`).join(', ')}`) }, ghosts: g, tables: T(changed), code: manual ? ['await tx.commit()'] : ['await cds.tx ('],
    cap: manual ? 'Done. Commit and rollback both release the physical connection: any further query sent via this <code>tx</code> would fail.' : 'Your <code>await</code> resolves. Both queries happened in one transaction: all or nothing.',
    simple: 'Your code hears that it all worked.' });
  if (o.again) {
    S.push({ at: 'code:back', token: { title: 'Error', meta: 'tx is finished', pill: 'error', lines: ['await tx.run(…)', 'after tx.commit()', 'fails'] }, ghosts: g, tables: T(changed), code: ['// after the commit'],
      cap: 'Trying another <code>tx.run()</code> after the commit fails: the connection was already released. Start a new transaction instead.',
      simple: 'Your code tries to use the closed package again, and that fails. It needs a new one.' });
    return out('Error after commit: tx is finished', 'The commit worked, the second query fails.');
  }
  return out('Done: committed');
}

/* ---------- presets and the five buttons ---------- */

const DEFAULTS = { style: 'fn', id: 201, data: '{ "stock": 5 }', tenant: '', user: '', throws: false, commit: true, again: false };
const PRESETS = [
  { label: 'Update, commit', values: {}, expect: 'Done: committed', note: 'Book 201 exists, so it is updated, and <code>cds.tx(fn)</code> commits when the function returns.' },
  { label: 'Book 300: insert', values: { id: 300, data: '{ "title": "Eleonora", "stock": 5 }' }, expect: 'Done: committed', note: 'There is no book 300, so the function inserts it, in the same transaction.' },
  { label: 'fn throws', values: { throws: true }, expect: 'Error: rolled back, e rethrown', note: '<code>cds.tx(fn)</code> rolls back automatically, and the error is rethrown to your code.' },
  { label: 'Manual, throws', values: { style: 'manual', throws: true }, expect: 'Error: rolled back, e rethrown', note: 'The <code>catch</code> block calls <code>tx.rollback(e)</code>, which rethrows <code>e</code>.' },
  { label: 'Manual, no commit', values: { style: 'manual', commit: false }, expect: 'Not finalized: connection never released', note: 'The caller of <code>srv.tx()</code> is responsible to commit or rollback; otherwise the connection is never released.' },
  { label: 'Query after commit', values: { style: 'manual', again: true }, expect: 'Error after commit: tx is finished', note: '<code>commit</code> releases the physical connection, so a further query via this <code>tx</code> fails.' },
  { label: 'Override the user only', values: { user: 'u2' }, expect: 'Done: committed', note: 'The tenant is inherited from <code>cds.context</code>; only the user is overridden.' },
];
const BUTTONS = {
  update: {},
  insert: { id: 300, data: '{ "title": "Eleonora", "stock": 5 }' },
  throws: { throws: true },
  ctx: { tenant: 't0', user: 'u2' },
  manual: { style: 'manual', again: true },
};

// let a table wider than its card scroll sideways inside the card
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

export function mountTransactions(stage) {
  const host = stage.querySelector('#tx-flow');
  const choices = stage.querySelector('#tx-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'A root transaction from your code to the Books table, committed or rolled back' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.update;
  const code = codePanel(stage.querySelector('#tx-code'), [
    { id: 'fn', label: 'cds.tx (fn)', lang: 'js', code: FN },
    { id: 'ctx', label: 'with ctx', lang: 'js', code: CTX },
    { id: 'manual', label: 'srv.tx() manually', lang: 'js', code: MANUAL },
  ], { label: 'Transaction code' });
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(run.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Transaction flow' });
  const load = (r) => {
    code.setCode('fn', FN); code.setCode('ctx', CTX); code.setCode('manual', MANUAL);
    code.setCode(r.file, r.code);
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };
  code.setCode('fn', S.update.code);

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the data, the context and what goes wrong',
    intro: 'Pick how the transaction is started, which book and data it writes, the context it runs with, and whether something throws. The flow and the code follow.',
    fields: [
      { id: 'style', label: 'Start with', type: 'select', options: [['fn', 'cds.tx (fn): automatic'], ['manual', 'srv.tx(): manual']] },
      { id: 'id', label: 'Book ID', type: 'number', hint: '201, 207 and 251 exist; any other ID is inserted' },
      { id: 'data', label: '<code>data</code> (JSON)', type: 'json', rows: 2, wide: true, hint: 'Books has title and stock' },
      { id: 'tenant', label: 'ctx: tenant', type: 'text', hint: 'Empty: inherit t1 from cds.context' },
      { id: 'user', label: 'ctx: user', type: 'text', hint: 'Empty: inherit u1 from cds.context' },
      { id: 'throws', label: 'Something throws after the write', type: 'toggle' },
      { id: 'commit', label: 'Call <code>tx.commit()</code> (srv.tx() only)', type: 'toggle' },
      { id: 'again', label: 'Run another <code>tx.run()</code> after the commit (srv.tx() only)', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'tx-insert', title: 'Add a missing book, all or nothing',
        task: 'Book 300 doesn\'t exist yet. Make the transaction insert it as <code>{ "title": "Shirley", "stock": 7 }</code> and commit.',
        start: { id: 201, throws: true },
        outcome: 'Done: committed',
        check: (v) => {
          let d; try { d = JSON.parse(v.data); } catch { return 'Fix the JSON in data.'; }
          return v.id === 300 && d.title === 'Shirley' && d.stock === 7 ? true : 'Use book ID 300 with title "Shirley" and stock 7.';
        },
        hint: 'Book ID 300, data <code>{ "title": "Shirley", "stock": 7 }</code>, and nothing may throw.',
        solution: { id: 300, data: '{ "title": "Shirley", "stock": 7 }', throws: false },
        done: 'The SELECT finds nothing, so the INSERT runs in the same root transaction. capire: <code>cds.tx(fn)</code> automatically finalizes the transaction with commit or rollback.' },
      { id: 'tx-tenant', title: 'Another tenant, same user',
        task: 'Run the update for tenant <code>t0</code>, while the user stays the one in <code>cds.context</code>.',
        start: { user: 'u2' },
        outcome: 'Done: committed',
        check: (v) => (String(v.tenant).trim() !== 't0' ? 'Set ctx: tenant to t0.' : String(v.user).trim() ? 'Leave ctx: user empty, so it is inherited.' : true),
        hint: 'Only put into <code>ctx</code> what you want to override.',
        solution: { tenant: 't0', user: '' },
        done: 'capire: all properties not specified in the <code>context</code> argument are inherited from <code>cds.context</code>, if set in the current continuation. Here the user <code>u1</code> is inherited.' },
      { id: 'tx-finalize', title: 'Finish what you started',
        task: 'The manual <code>srv.tx()</code> code writes book 201 but never finishes the transaction. Make the change stick.',
        start: { style: 'manual', commit: false },
        outcome: 'Done: committed',
        check: (v) => (v.style === 'manual' ? true : 'Keep srv.tx(): the point is to finalize it yourself.'),
        hint: 'With <code>srv.tx()</code>, your code has to call one method at the end of <code>try</code>.',
        solution: { commit: true },
        done: 'capire: the caller of <code>srv.tx()</code> is responsible to <code>commit</code> or <code>rollback</code> the transaction, otherwise the transaction would never be finalized.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="update"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Inside an event handler, do you need <code>cds.tx()</code> to run two queries in one transaction?', options: ['Yes, always', 'No, the handler already runs in one'], answer: 1,
      why: 'Within event handlers, your service always is in a transaction. <code>cds.tx()</code> is for non-managed environments only.' },
    { q: 'The function passed to <code>cds.tx(fn)</code> throws after an <code>UPDATE</code>. What happens to the update?', options: ['It is kept', 'It is rolled back'], answer: 1,
      why: '<code>cds.tx(fn)</code> automatically finalizes the transaction with commit or rollback. An error leads to a rollback, and the error is rethrown.' },
    { q: 'You call <code>cds.tx({ user: \'u2\' }, fn)</code> while <code>cds.context</code> has tenant <code>t1</code>. Which tenant does the transaction use?', options: ['t1, inherited', 'None', 'A new tenant'], answer: 0,
      why: 'All properties not specified in the <code>context</code> argument are inherited from <code>cds.context</code>.' },
    { q: 'You use <code>const tx = srv.tx()</code> and never call <code>commit</code> or <code>rollback</code>. What is the problem?', options: ['None, it commits itself', 'The connection is never released'], answer: 1,
      why: 'The caller of <code>srv.tx()</code> is responsible to commit or rollback the transaction, otherwise it would never be finalized and the physical connections never be released.' },
  ], { href: TX });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
