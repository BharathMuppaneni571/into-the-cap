// Scene: Transaction Management as an actor flow. Your code runs cds.tx(fn) (or srv.tx()
// manually); a new root transaction begins with a context inherited from cds.context, the
// nested database operations run inside it, and the transaction is finalized with COMMIT or
// ROLLBACK, which releases the physical connection. Code and behaviour are capire's
// (node.js/cds-tx: Manual Transactions, cds/srv.tx(), tx.commit, tx.rollback, Context Propagation).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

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
const NO201 = BOOKS.filter((b) => b.ID !== 201);
const UPD = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 5 } : b));
const INS = [{ ID: 201, title: 'Wuthering Heights', stock: 5 }, ...NO201];

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'outside a handler', outCaption: 'Starts a transaction', inCaption: 'Gets the outcome', grow: 1.1, min: 210 },
  { id: 'tx', kind: 'service', title: 'cds.tx', sub: 'root transaction on cds.db', grow: 2.4, stations: [
    { id: 'begin', title: 'begin', code: 'new root tx' },
    { id: 'run', title: 'nested', code: 'operations join it' },
    { id: 'end', title: 'finalize', code: 'commit or rollback', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'one connection', grow: 1.6, min: 270, inCaption: 'SQL in', outCaption: 'Result out',
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS } },
];

function steps(k) {
  const S = [];
  const manual = k === 'manual', ctx = k === 'ctx', insert = k === 'insert', fail = k === 'throws';
  const file = manual ? 'manual' : ctx ? 'ctx' : 'fn';
  const base = insert ? NO201 : BOOKS;
  const T = (rows = base, x = {}) => ({ db: { rows, ...x } });
  const call = manual ? { title: 'srv.tx()', meta: 'no fn', pill: 'srv.tx()', lines: ['const tx = srv.tx()', 'data = { stock: 5 }'] }
    : { title: 'cds.tx (fn)', meta: ctx ? 'with ctx' : 'fn only', pill: 'cds.tx', lines: [ctx ? 'cds.tx ({ tenant:t0,' : 'cds.tx (fn)', ...(ctx ? ['  user: privileged },', '  fn)'] : []), 'data = { stock: 5 }'] };
  const g = { code: { ...call, title: 'Called' } };
  const context = ctx ? [['tenant', "'t0'"], ['user', 'privileged']] : [['tenant', "'t1'  inherited"], ['user', "'alice' inherited"]];

  S.push({ at: 'code', token: call, tables: T(), file, code: [1],
    cap: manual ? 'Your code calls <code>srv.tx()</code> without a function: it gets the transaction object back and manages it in a fully manual fashion.'
      : ctx ? 'Your code calls <code>cds.tx()</code> with a context argument and a function. Outside event handlers, nothing starts a transaction for you.'
        : 'Your code calls <code>cds.tx()</code> with a function, because two queries must run in a single transaction. Outside event handlers, nothing starts one for you.' });
  S.push({ at: 'begin', token: { title: 'tx', meta: 'tx.context', pill: 'tx', lines: context, em: ctx ? [0, 1] : [] }, ghosts: g,
    notes: { begin: ctx ? 'Context overridden' : 'Context inherited' }, tables: T(), file, code: [1],
    cap: ctx ? 'A new root transaction begins. The <code>ctx</code> argument overrides values for nested contexts, which are otherwise inherited from <code>cds.context</code>: everything now runs with tenant <code>t0</code> and the privileged user.'
      : 'A new root transaction begins. All properties not specified in a <code>context</code> argument are inherited from <code>cds.context</code>, here tenant <code>t1</code> and user <code>alice</code>.' });
  S.push({ at: 'run', token: { title: 'query', meta: 'in tx', pill: 'SELECT', lines: ['SELECT(1)', '.from(Books,201)', '.forUpdate()'] }, ghosts: g,
    notes: { run: manual ? 'Sent via tx.run' : 'Joins the root tx' }, tables: T(), file, code: ['SELECT(1).from(Books,201).forUpdate()'],
    cap: manual ? 'The query is sent through <code>tx.run</code>, so it runs in that transaction. With this usage no new async context was started: only calls made through <code>tx</code> are part of it.'
      : 'The query inside the function is a nested operation. The new root transaction is also active for all nested operations run from <code>fn</code>, most importantly database services.' });
  S.push({ at: 'db', token: { title: 'SQL', meta: 'same connection', pill: 'SELECT', lines: ['BEGIN;', 'SELECT 1 FROM Books', 'WHERE ID = 201', 'FOR UPDATE'] }, ghosts: g, active: ['run'],
    tables: T(base, insert ? {} : { hi: [201] }), file, code: ['SELECT(1).from(Books,201).forUpdate()'],
    cap: insert ? 'The transaction begins on one physical connection. There is no book 201, so the select finds nothing.' : 'The transaction begins on one physical connection. Book 201 exists; <code>forUpdate()</code> locks the row for this transaction.' });
  if (insert) {
    S.push({ at: 'db', token: { title: 'SQL', meta: 'same tx', pill: 'INSERT', lines: ['INSERT INTO Books', '(ID, title, stock)', 'not committed yet'], em: [2] }, ghosts: g, active: ['run'],
      tables: T(INS, { fresh: [201] }), file, code: [manual ? 'tx.create' : 'INSERT.into'],
      cap: 'It doesn\'t exist, so the function inserts it, in the same transaction. Nobody outside sees the new row before the commit.' });
  } else {
    S.push({ at: 'db', token: { title: 'SQL', meta: 'same tx', pill: 'UPDATE', lines: ['UPDATE Books', 'SET stock = 5', 'WHERE ID = 201', 'not committed yet'], em: [3] }, ghosts: g, active: ['run'],
      tables: T(UPD, { cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } }), file, code: manual ? ['tx.update'] : ctx ? [4] : ['UPDATE (Books,201)'],
      cap: 'It exists, so the function updates it, in the same transaction. Nobody outside sees the new stock before the commit.' });
  }
  const changed = insert ? INS : UPD;
  if (fail) {
    S.push({ at: 'db:back', token: { title: 'Error', meta: 'thrown in fn', pill: 'error', lines: ['something in fn', 'throws an error'] }, ghosts: g, active: ['run'],
      tables: T(UPD, { cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } }), file, code: ['UPDATE (Books,201)'],
      cap: 'Suppose a later statement in the function throws an error. The update is still pending in the transaction.' });
    S.push({ at: 'end', token: { title: 'ROLLBACK', meta: 'tx.rollback(e)', pill: 'ROLLBACK', lines: ['ROLLBACK;', 'release connection', 'rethrow e'] }, ghosts: g,
      notes: { end: 'Rolled back' }, tables: T(BOOKS, { cells: { 201: ['stock'] }, old: { 201: { stock: 5 } } }), file: 'manual', code: ['await tx.rollback(e)'],
      cap: '<code>cds.tx(fn)</code> finalizes the transaction automatically, just like the equivalent <code>try</code>/<code>catch</code>: <code>tx.rollback(e)</code> sends <code>ROLLBACK</code>, releases the connection and propagates to all nested transactions. Stock is 12 again.' });
    S.push({ at: 'code:back', token: { title: 'Error', meta: 'rethrown', pill: 'error', lines: ['await cds.tx(…)', 'rejects with e'] }, ghosts: g, tables: T(BOOKS), file: 'manual', code: ['will rethrow e'],
      cap: 'If an <code>err</code> object is passed to <code>rollback</code>, it is rethrown: your <code>await</code> fails with the original error, and the table looks as if nothing happened.' });
    return S;
  }
  S.push({ at: 'db:back', token: { title: 'Result', meta: 'fn done', pill: 'done', lines: [insert ? '1 row inserted' : '1 row updated', 'fn returns without error'] }, ghosts: g, active: ['run'],
    tables: T(changed, insert ? { hi: [201] } : { cells: { 201: ['stock'] } }), file, code: manual ? ['tx.update'] : [5],
    cap: 'The function completes without an error.' });
  S.push({ at: 'end', token: { title: 'COMMIT', meta: manual ? 'tx.commit()' : 'automatic', pill: 'COMMIT', lines: ['COMMIT;', 'release connection', 'to the pool'] }, ghosts: g,
    notes: { end: 'Committed' }, tables: T(changed), file, code: manual ? ['await tx.commit()'] : [5],
    cap: manual ? 'Your code calls <code>tx.commit()</code>: it sends <code>COMMIT</code> to the database and releases the physical connection. The caller of <code>srv.tx()</code> is responsible for this; otherwise the connection would never be released.'
      : 'The transaction is finalized automatically with <code>COMMIT</code>, propagated to all nested transactions, and the connection is returned to the pool. The new stock is now visible to everyone.' });
  S.push({ at: 'code:back', token: { title: 'Done', meta: 'committed', pill: 'done', lines: [insert ? 'book 201 created' : 'book 201: stock 5'] }, ghosts: g, tables: T(changed), file, code: manual ? ['await tx.commit()'] : [1],
    cap: manual ? 'Done. Commit and rollback both release the physical connection: any further query sent via this <code>tx</code> would fail.' : 'Your <code>await</code> resolves. Both queries happened in one transaction: all or nothing.' });
  if (manual) {
    S.push({ at: 'code:back', token: { title: 'Error', meta: 'tx is finished', pill: 'error', lines: ['await tx.run(…)', 'after tx.commit()', 'fails'] }, ghosts: g, tables: T(changed), file, code: ['await tx.commit()'],
      cap: 'Trying another <code>tx.run()</code> after the commit fails: the connection was already released. Start a new transaction instead.' });
  }
  return S;
}

const CASES = ['update', 'insert', 'throws', 'ctx', 'manual'];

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
  const S = Object.fromEntries(CASES.map((c) => [c, steps(c)]));
  let k = 'update';
  const code = codePanel(stage.querySelector('#tx-code'), [
    { id: 'fn', label: 'cds.tx (fn)', lang: 'js', code: FN },
    { id: 'ctx', label: 'with ctx', lang: 'js', code: CTX },
    { id: 'manual', label: 'srv.tx() manually', lang: 'js', code: MANUAL },
  ], { label: 'Transaction code' });
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Transaction flow' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
