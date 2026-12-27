// Scene: a database transaction as an actor flow. Your code calls db.read('Books') or runs a
// manual tx; cds.DatabaseService acquires a physical connection from the pool (or connects),
// begins, runs the statements on the table, then commits or rolls back and releases the
// connection to the pool. SQL-level steps, code and method descriptions are capire's
// (node.js/databases: Automatic Transactions, Manual Transactions, srv.begin, tx.commit/rollback).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const AUTO_JS = `await db.read('Books')`;
const AUTO_SQL = `-- ACQUIRE connection from pool
CONNECT; -- if no pooled one
BEGIN;
SELECT * from Books;
COMMIT;
-- RELEASE connection to pool`;
const TX_JS = `let db = await cds.connect.to('db')
let tx = db.tx()
try {
  await tx.run (SELECT.from(Foo))
  await tx.create (Foo, {...})
  await tx.read (Foo)
  await tx.commit()
} catch(e) {
  await tx.rollback(e)
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];
const FOO = [{ ID: 1, name: 'first' }, { ID: 2, name: 'second' }];

const actors = (tx) => [
  { id: 'code', kind: 'app', title: 'Your code', sub: tx ? 'manual transaction' : 'automatic transaction', outCaption: 'Runs a query', inCaption: 'Gets the result', grow: 1.1, min: 210 },
  { id: 'db', kind: 'service', title: 'cds.DatabaseService', sub: "cds.connect.to('db')", grow: 2.3, stations: [
    { id: 'acquire', title: 'acquire', code: 'connection pool' },
    { id: 'begin', title: 'begin', code: 'BEGIN' },
    { id: 'commit', title: 'commit', code: 'or rollback', lane: 'out' },
    { id: 'release', title: 'release', code: 'back to the pool', lane: 'out' },
  ] },
  { id: 'sql', kind: 'db', title: 'Database', sub: 'one physical connection', grow: 1.4, min: 260, inCaption: 'SQL in', outCaption: 'Result out',
    table: tx ? { name: 'Foo', key: 'ID', columns: ['ID', 'name'], rows: FOO } : { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS } },
];

function steps(k) {
  const S = [];
  if (k === 'pooled' || k === 'empty') {
    const T = (x = {}) => ({ sql: { rows: BOOKS, ...x } });
    const call = { title: 'db.read', meta: 'Books', pill: "read('Books')", lines: ["await db.read('Books')"] };
    const g = { code: { ...call, title: 'Called' } };
    S.push({ at: 'code', token: call, tables: T(), file: 'js', code: [1],
      cap: 'Your code reads Books. It never starts a transaction itself: whenever a service operation like <code>db.read()</code> is executed, the core framework either joins an existing transaction or creates a new root transaction.' });
    S.push({ at: 'acquire', token: k === 'pooled' ? { title: 'connection', meta: 'from the pool', pill: 'pooled', lines: ['pool: 2 idle', 'takes the most recently', 'released one'] } : { title: 'connection', meta: 'new', pill: 'CONNECT', lines: ['pool: empty', 'CONNECT;'] },
      ghosts: g, notes: { acquire: k === 'pooled' ? 'Reuses a pooled one' : 'No pooled one: connects' }, tables: T(), file: 'sql', code: k === 'pooled' ? [1] : [1, 2],
      cap: k === 'pooled' ? 'The transaction starts by acquiring a physical connection from the connection pool. With the default <code>fifo: false</code>, the most recently released connection is allocated first.'
        : 'The transaction starts by acquiring a physical connection from the pool. There is no pooled one, so a new connection is established: <code>CONNECT</code>.' });
    S.push({ at: 'begin', token: { title: 'BEGIN', meta: 'srv.begin', pill: 'BEGIN', lines: ['BEGIN;'] }, ghosts: g, notes: { begin: 'Called for you' }, tables: T(), file: 'sql', code: [3],
      cap: '<code>srv.begin()</code> optionally sends a command like <code>BEGIN TRANSACTION</code>. It is called automatically by the framework on the first query, so you never have to call it.' });
    S.push({ at: 'sql', token: { title: 'SQL', meta: 'on the connection', pill: 'SELECT', lines: ['SELECT * from Books;'] }, ghosts: g, active: ['begin'], tables: T({ hi: [201, 251, 271] }), file: 'sql', code: [4],
      cap: 'The query runs on that connection. All three books are read.' });
    S.push({ at: 'sql:back', token: { title: 'rows', meta: '3 rows', pill: '3 rows', lines: BOOKS.map((b) => `${b.ID}  ${b.title}`) }, ghosts: g, tables: T(), file: 'sql', code: [4],
      cap: 'The rows come back.' });
    S.push({ at: 'commit', token: { title: 'COMMIT', meta: 'automatic', pill: 'COMMIT', lines: ['COMMIT;'] }, ghosts: g, notes: { commit: 'Commits for you' }, tables: T(), file: 'sql', code: [5],
      cap: 'The core framework automatically cares for committing the transaction.' });
    S.push({ at: 'release', token: { title: 'connection', meta: 'released', pill: 'release', lines: ['back to the pool', 'for the next request'] }, ghosts: g, notes: { release: 'Returns it' }, tables: T(), file: 'sql', code: [6],
      cap: 'The connection is released to the pool. Instead of opening and closing a connection for every request, the pool reuses connections.' });
    S.push({ at: 'code:back', token: { title: 'books', meta: '3 rows', pill: '3 rows', lines: ['[', ...BOOKS.map((b) => `  { ID: ${b.ID}, … },`), ']'] }, ghosts: g, tables: T(), file: 'js', code: [1],
      cap: '<code>await db.read(\'Books\')</code> resolves with the books. One line of code, a whole transaction on SQL level.' });
    return S;
  }

  // manual transaction
  const fail = k === 'rollback';
  const T = (x = {}) => ({ sql: { rows: FOO, ...x } });
  const withNew = [...FOO, { ID: 3, name: 'third' }];
  const txTok = { title: 'tx', meta: 'db.tx()', pill: 'tx', lines: ['let tx = db.tx()', 'no connection yet'] };
  const g = { code: { ...txTok, title: 'tx' } };
  S.push({ at: 'code', token: txTok, tables: T(), file: 'js', code: ['let tx = db.tx()'],
    cap: 'Your code manages a transaction object itself, to make sure several queries run in a single transaction.' });
  S.push({ at: 'acquire', token: { title: 'connection', meta: 'from the pool', pill: 'acquire', lines: ['first query: tx.run', 'acquire a connection'] }, ghosts: g, notes: { acquire: 'On the first query' }, tables: T(), file: 'js', code: ['await tx.run'],
    cap: 'The first query, <code>tx.run</code>, makes the framework call <code>srv.begin()</code>: it acquires a physical connection from the pool.' });
  S.push({ at: 'begin', token: { title: 'BEGIN', meta: 'srv.begin', pill: 'BEGIN', lines: ['BEGIN;'] }, ghosts: g, notes: { begin: 'Transaction open' }, tables: T(), file: 'js', code: ['await tx.run'],
    cap: 'It optionally sends a command to the database like <code>BEGIN TRANSACTION</code>. All three statements run on this one connection.' });
  S.push({ at: 'sql', token: { title: 'tx.run', meta: '1 of 3', pill: 'SELECT', lines: ['SELECT * FROM Foo'] }, ghosts: g, active: ['begin'], tables: T({ hi: [1, 2] }), file: 'js', code: ['await tx.run'],
    cap: '<code>tx.run(SELECT.from(Foo))</code> reads <code>Foo</code>.' });
  S.push({ at: 'sql', token: { title: 'tx.create', meta: '2 of 3', pill: 'INSERT', lines: ['INSERT INTO Foo', 'VALUES (?, ?)'] }, ghosts: g, active: ['begin'], tables: T({ rows: withNew, fresh: [3] }), file: 'js', code: ['await tx.create'],
    cap: '<code>tx.create</code> inserts a new row, inside the open transaction: nothing is committed yet.' });
  S.push({ at: 'sql', token: fail ? { title: 'tx.read', meta: 'fails', pill: 'error', lines: ['SELECT * FROM Foo', 'throws an error'], em: [1] } : { title: 'tx.read', meta: '3 of 3', pill: 'SELECT', lines: ['SELECT * FROM Foo'] }, ghosts: g, active: ['begin'], tables: T({ rows: withNew, hi: fail ? [] : [1, 2, 3] }), file: 'js', code: ['await tx.read'],
    cap: fail ? '<code>tx.read</code> throws an error, so the code jumps to <code>catch</code>.' : '<code>tx.read</code> reads <code>Foo</code> again and sees the new row: same transaction.' });
  S.push({ at: 'sql:back', token: fail ? { title: 'error', meta: 'thrown', pill: 'error', lines: ['e: Error …'] } : { title: 'rows', meta: '3 rows', pill: '3 rows', lines: withNew.map((r) => `${r.ID}  ${r.name}`) }, ghosts: g, tables: T({ rows: withNew }), file: 'js', code: fail ? ['} catch(e) {'] : ['await tx.read'],
    cap: fail ? 'The error comes back from the database work.' : 'The rows come back.' });
  S.push({ at: 'commit', token: fail ? { title: 'ROLLBACK', meta: 'tx.rollback(e)', pill: 'ROLLBACK', lines: ['ROLLBACK;'] } : { title: 'COMMIT', meta: 'tx.commit()', pill: 'COMMIT', lines: ['COMMIT;'] }, ghosts: g, notes: { commit: fail ? 'Rolls back' : 'Commits' },
    tables: fail ? T({ rows: withNew, struck: [3] }) : T({ rows: withNew }), file: 'js', code: fail ? ['await tx.rollback(e)'] : ['await tx.commit()'],
    cap: fail ? '<code>tx.rollback(e)</code> sends a <code>ROLLBACK</code> command to the database. The inserted row is undone. The rollback is propagated to all nested transactions.'
      : '<code>tx.commit()</code> sends a <code>COMMIT</code> command to the database. The new row is now stored. The commit is propagated to all nested transactions.' });
  S.push({ at: 'release', token: { title: 'connection', meta: 'released', pill: 'release', lines: ['returned to the pool'] }, ghosts: g, notes: { release: 'Returns it' }, tables: fail ? T() : T({ rows: withNew }), file: 'js', code: fail ? ['await tx.rollback(e)'] : ['await tx.commit()'],
    cap: `It also releases the physical connection, that is, returns it to the connection pool.${fail ? ' <code>Foo</code> is back to its two rows.' : ''}` });
  S.push({ at: 'code:back', token: fail ? { title: 'error', meta: 'rethrown', pill: 'error', lines: ['tx.rollback(e)', 'rethrows e'] } : { title: 'done', meta: 'committed', pill: 'done', lines: ['Foo: 3 rows'] }, ghosts: g, tables: fail ? T() : T({ rows: withNew }), file: 'js', code: fail ? ['await tx.rollback(e)'] : ['await tx.commit()'],
    cap: fail ? 'Because an <code>err</code> object was passed to <code>tx.rollback</code>, it is rethrown to your code.' : 'Your code carries on. All three statements ran in one transaction.' });
  return S;
}

const CASES = ['pooled', 'empty', 'commit', 'rollback'];

export function mountDatabase(stage) {
  const choices = stage.querySelector('#db-choices');
  const host = stage.querySelector('#db-flow');
  let k = 'pooled', flow, txMode = null;
  const S = Object.fromEntries(CASES.map((x) => [x, steps(x)]));
  const code = codePanel(stage.querySelector('#db-code'), [
    { id: 'js', label: 'your code', lang: 'js', code: AUTO_JS },
    { id: 'sql', label: 'on SQL level', lang: 'sql', code: AUTO_SQL },
  ], { label: 'Code and what happens on SQL level' });
  const sqlTab = stage.querySelector('#db-code-tab-sql');

  function buildFlow() {
    const tx = k === 'commit' || k === 'rollback';
    if (tx === txMode && flow) return;
    txMode = tx;
    flow?.ro?.disconnect();
    flow = new Flow(host, { actors: actors(tx), label: 'A database transaction on a pooled connection' });
    flow.reserve(CASES.filter((x) => (x === 'commit' || x === 'rollback') === tx).flatMap((x) => S[x]));
    code.setCode('js', tx ? TX_JS : AUTO_JS);
    if (sqlTab) sqlTab.hidden = tx;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  buildFlow();
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Database transaction' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    buildFlow();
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
