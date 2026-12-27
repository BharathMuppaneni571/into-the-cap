// Scene: a database transaction as an actor flow. Your code calls db.read('Books') or runs a
// manual tx; cds.DatabaseService acquires a physical connection from the pool (or connects),
// begins, runs the statements on the table, then commits or rolls back and releases the
// connection to the pool. SQL-level steps, code and method descriptions are capire's
// (node.js/databases: Pool, srv.begin; node.js/cds-tx: Automatic and Manual Transactions,
// tx.commit/rollback). One simulate(cfg) drives the scenario buttons and the lab.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const DB = 'https://cap.cloud.sap/docs/node.js/databases';
const TX = 'https://cap.cloud.sap/docs/node.js/cds-tx';
const AUTO_JS = `await db.read('Books')`;
const AUTO_SQL = `-- ACQUIRE connection from pool
CONNECT; -- if no pooled one
BEGIN;
SELECT * from Books;
COMMIT;
-- RELEASE connection to pool`;
const poolFor = (c) => `{
  "cds": {
    "requires": {
      "db": {
        "kind": "hana",
        "pool": {
          "acquireTimeoutMillis": 5000,
          "min": 0,
          "max": 100,
          "fifo": ${c.fifo}
        }
      }
    }
  }
}`;
const show = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : v}`).join(', ')} }`;
function txFor(c, entry) {
  return [`let db = await cds.connect.to('db')`, 'let tx = db.tx()', 'try {', '  await tx.run (SELECT.from(Foo))', `  await tx.create (Foo, ${entry ? show(entry) : '{...}'})`, '  await tx.read (Foo)',
    ...(c.commit ? ['  await tx.commit()'] : []), '} catch(e) {', `  await tx.rollback(${c.passErr ? 'e' : ''})`, '}'].join('\n');
}

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];
const FOO = [{ ID: 1, name: 'first' }, { ID: 2, name: 'second' }];

const actors = (tx) => [
  { id: 'code', kind: 'app', title: 'Your code', sub: tx ? 'manual transaction' : 'automatic transaction', outCaption: 'Runs a query', inCaption: 'Gets the result', grow: 1.1, min: 210,
    info: tx ? { what: 'Code that runs several statements in one transaction it manages itself, with <code>db.tx()</code>, and finishes it with <code>commit</code> or <code>rollback</code>.',
      like: 'Booking a table, ordering and paying as one deal: if one part fails, the whole deal is called off.',
      capire: 'Use <code>cds.tx()</code> to start and commit transactions manually, if you need to ensure two or more queries to run in a single transaction.', href: `${TX}#manual-transactions` }
      : { what: 'Code that just reads with <code>db.read(\'Books\')</code>. It never starts or ends a transaction itself: the framework does.',
        like: 'Ordering a coffee: you don\'t think about the till being opened and closed, it just happens.',
        capire: 'Whenever an instance of <code>cds.Service</code> processes requests, the core framework automatically cares for starting and committing or rolling back database transactions, connection pooling, principal propagation and tenant isolation.', href: `${TX}#automatic-transactions` } },
  { id: 'db', kind: 'service', title: 'cds.DatabaseService', sub: "cds.connect.to('db')", grow: 2.3,
    info: { what: 'The database service. It gets a physical connection, opens a transaction, runs your statements on it, then commits or rolls back and gives the connection back.',
      like: 'A bank clerk who takes a free counter, opens your file, does the work and then frees the counter for the next customer.',
      capire: 'Class <code>cds.DatabaseService</code> and subclasses thereof are technical services representing persistent storage.', href: DB },
    stations: [
      { id: 'acquire', title: 'acquire', code: 'connection pool', does: 'Takes a connection from the pool',
        info: { what: 'Takes a physical connection from the pool, or opens a new one if none is free. With <code>fifo: false</code>, the default, the most recently released one is taken first.',
          like: 'A stack of trays in a canteen: you take the one on top, the one most recently put back.',
          capire: 'Instead of opening and closing a database connection for every request, we use a pool to reuse connections.', code: '"pool": {\n  "acquireTimeoutMillis": 5000,\n  "min": 0,\n  "max": 100,\n  "fifo": true\n}', href: `${DB}#pool` } },
      { id: 'begin', title: 'begin', code: 'BEGIN', does: 'Starts the transaction on that connection',
        info: { what: '<code>srv.begin()</code> starts the transaction on that connection, optionally with a command like <code>BEGIN TRANSACTION</code>. The framework calls it on the first query.',
          like: 'Opening a fresh page in the ledger before writing anything down.',
          capire: 'This method is called automatically by the framework on the first query, so <strong>you never have to call it</strong> in application coding.', href: `${DB}#db-begin` } },
      { id: 'commit', title: 'commit', code: 'or rollback', lane: 'out', does: 'Makes the changes stick, or undoes them',
        info: { what: '<code>COMMIT</code> makes all changes of the transaction stick; <code>ROLLBACK</code> undoes them all. Either one also releases the connection.',
          like: 'Signing the ledger page, or tearing it out as if nothing had been written.',
          capire: 'In case of database services, this sends a <code>COMMIT</code> (or <code>ROLLBACK</code>) command to the database and releases the physical connection, that is returns it to the connection pool.', href: `${TX}#commit` } },
      { id: 'release', title: 'release', code: 'back to the pool', lane: 'out', does: 'Returns the connection to the pool',
        info: { what: 'The connection goes back to the pool, ready for the next transaction. If a manual transaction is never finished, this never happens.',
          like: 'Putting the tray back on the stack. Forget it, and the canteen runs out of trays.',
          capire: '<strong>Important:</strong> The caller of <code>srv.tx()</code> is responsible to <code>commit</code> or <code>rollback</code> the transaction, otherwise the transaction would never be finalized and respective physical driver connections never be released / returned to pools.', href: `${TX}#srv-tx` } },
    ] },
  { id: 'sql', kind: 'db', title: 'Database', sub: 'one physical connection', grow: 1.4, min: 260, inCaption: 'SQL in', outCaption: 'Result out',
    info: { what: 'The database itself. Everything in one transaction runs on one physical connection.', like: 'The vault behind the counter.' },
    table: tx ? { name: 'Foo', key: 'ID', columns: ['ID', 'name'], rows: FOO, info: { what: 'capire\'s sample entity <code>Foo</code>, with two sample rows. New rows are marked; rows undone by a rollback are struck out.', like: 'The ledger page for this deal.' } }
      : { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS, info: { what: 'Sample books that <code>db.read(\'Books\')</code> reads.', like: 'A shelf of index cards, one per book.' } } },
];

const pool = (n) => Array.from({ length: n }, (_, i) => `c${i + 1}`);

function simulate(c) {
  if (!Number.isInteger(c.idle) || c.idle < 0 || c.idle > 5) throw new LabError('Set the idle connections in the pool to a whole number from 0 to 5.');
  const conns = pool(c.idle);
  const picked = c.idle ? (c.fifo ? conns[0] : conns[conns.length - 1]) : 'new';
  const poolTok = c.idle
    ? { title: 'connection', meta: 'from the pool', pill: picked, lines: [`pool: ${conns.join(', ')}`, `${conns[0]} released longest ago`, `takes ${picked}`], em: [2] }
    : { title: 'connection', meta: 'new', pill: 'CONNECT', lines: ['pool: empty', 'CONNECT;'], em: [1] };
  const poolCap = c.idle
    ? (c.fifo ? `The transaction starts by acquiring a physical connection from the connection pool. With <code>fifo: true</code>, the oldest resources will be first to be allocated: <code>${picked}</code>.`
      : `The transaction starts by acquiring a physical connection from the connection pool. With the default <code>fifo: false</code>, the most recently released connection is allocated first: <code>${picked}</code>.`)
    : 'The transaction starts by acquiring a physical connection from the pool. There is no pooled one, so a new connection is established: <code>CONNECT</code>.';
  const poolSimple = c.idle ? `It borrows a free connection from the pool: ${picked}${c.idle > 1 ? (c.fifo ? ', the one that waited longest' : ', the one put back last') : ''}.` : 'No free connection is waiting, so it opens a new one.';
  const S = [];

  if (c.mode === 'auto') {
    parseJson(c.entry, 'The tx.create data');
    if (c.fails !== 'none') throw new LabError('"Statement that throws" is for the db.tx() code. Set it to none, or pick db.tx().');
    const T = (x = {}) => ({ sql: { rows: BOOKS, ...x } });
    const call = { title: 'db.read', meta: 'Books', pill: "read('Books')", lines: ["await db.read('Books')"] };
    const g = { code: { ...call, title: 'Called' } };
    S.push({ at: 'code', token: call, tables: T(), file: 'js', code: [1],
      cap: 'Your code reads Books. It never starts a transaction itself: whenever a service operation like <code>db.read()</code> is executed, the core framework either joins an existing transaction or creates a new root transaction.',
      simple: 'Your code asks for all books. It doesn\'t open a transaction itself.' });
    S.push({ at: 'acquire', token: poolTok, ghosts: g, notes: { acquire: c.idle ? `Reuses ${picked}` : 'No pooled one: connects' }, tables: T(), file: c.idle ? 'pool' : 'sql', code: c.idle ? ['"fifo"'] : [1, 2], cap: poolCap, simple: poolSimple });
    S.push({ at: 'begin', token: { title: 'BEGIN', meta: 'srv.begin', pill: 'BEGIN', lines: ['BEGIN;'] }, ghosts: g, notes: { begin: 'Called for you' }, tables: T(), file: 'sql', code: [3],
      cap: '<code>srv.begin()</code> optionally sends a command like <code>BEGIN TRANSACTION</code>. It is called automatically by the framework on the first query, so you never have to call it.',
      simple: 'A transaction is opened for you, like a fresh page in a ledger.' });
    S.push({ at: 'sql', token: { title: 'SQL', meta: `on ${picked === 'new' ? 'the new connection' : picked}`, pill: 'SELECT', lines: ['SELECT * from Books;'] }, ghosts: g, active: ['begin'], tables: T({ hi: [201, 251, 271] }), file: 'sql', code: [4],
      cap: 'The query runs on that connection. All three books are read.', simple: 'The database reads all three books.' });
    S.push({ at: 'sql:back', token: { title: 'rows', meta: '3 rows', pill: '3 rows', lines: BOOKS.map((b) => `${b.ID}  ${b.title}`) }, ghosts: g, tables: T(), file: 'sql', code: [4],
      cap: 'The rows come back.', simple: 'The books come back.' });
    S.push({ at: 'commit', token: { title: 'COMMIT', meta: 'automatic', pill: 'COMMIT', lines: ['COMMIT;'] }, ghosts: g, notes: { commit: 'Commits for you' }, tables: T(), file: 'sql', code: [5],
      cap: 'The core framework automatically cares for committing the transaction.', simple: 'The transaction is closed for you.' });
    const back = picked === 'new' ? 'c1' : picked;
    S.push({ at: 'release', token: { title: 'connection', meta: 'released', pill: 'release', lines: ['back to the pool', `pool: ${[...conns.filter((x) => x !== picked), back].join(', ')}`] }, ghosts: g, notes: { release: `Returns ${back}` }, tables: T(), file: 'sql', code: [6],
      cap: `The connection is released to the pool, now as the most recently released one. Instead of opening and closing a connection for every request, the pool reuses connections.`,
      simple: 'The connection goes back to the pool for the next request.' });
    S.push({ at: 'code:back', token: { title: 'books', meta: '3 rows', pill: '3 rows', lines: ['[', ...BOOKS.map((b) => `  { ID: ${b.ID}, … },`), ']'] }, ghosts: g, tables: T(), file: 'js', code: [1],
      cap: '<code>await db.read(\'Books\')</code> resolves with the books. One line of code, a whole transaction on SQL level.', simple: 'Your code gets the three books. One line did all of that.' });
    return { steps: S, outcome: 'Done: 3 rows', cfg: c };
  }

  // manual transaction
  const entry = parseJson(c.entry, 'The tx.create data');
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new LabError('The tx.create data must be one object, like { "ID": 3, "name": "third" }.');
  const extra = Object.keys(entry).filter((k) => !['ID', 'name'].includes(k));
  if (extra.length) throw new LabError(`Foo has ID and name in this sample, not ${extra.join(', ')}.`);
  if (!Number.isInteger(entry.ID)) throw new LabError('Give the new Foo a whole-number ID, like 3.');
  if (FOO.some((f) => f.ID === entry.ID)) throw new LabError(`Foo ${entry.ID} already exists. A duplicate key error isn't modelled here: pick 3 or higher. To see a failing statement, use "Statement that throws".`);
  if ('name' in entry && typeof entry.name !== 'string') throw new LabError('Make name a string, like "third".');
  if (!['none', 'run', 'create', 'read'].includes(c.fails)) throw new LabError('Pick which statement throws: none, tx.run, tx.create or tx.read.');
  const NEW = { ID: entry.ID, name: entry.name ?? null };
  const fail = c.fails;
  const T = (x = {}) => ({ sql: { rows: FOO, ...x } });
  const withNew = [...FOO, NEW];
  const txTok = { title: 'tx', meta: 'db.tx()', pill: 'tx', lines: ['let tx = db.tx()', 'no connection yet'] };
  const g = { code: { ...txTok, title: 'tx' } };
  S.push({ at: 'code', token: txTok, tables: T(), file: 'js', code: ['let tx = db.tx()'],
    cap: 'Your code manages a transaction object itself, to make sure several queries run in a single transaction.', simple: 'Your code makes its own transaction, so several steps count as one.' });
  S.push({ at: 'acquire', token: poolTok, ghosts: g, notes: { acquire: 'On the first query' }, tables: T(), file: c.idle ? 'pool' : 'js', code: c.idle ? ['"fifo"'] : ['await tx.run'],
    cap: `The first query, <code>tx.run</code>, makes the framework call <code>srv.begin()</code>. ${poolCap}`, simple: `The first step needs a connection. ${poolSimple}` });
  S.push({ at: 'begin', token: { title: 'BEGIN', meta: 'srv.begin', pill: 'BEGIN', lines: ['BEGIN;'] }, ghosts: g, notes: { begin: 'Transaction open' }, tables: T(), file: 'js', code: ['await tx.run'],
    cap: 'It optionally sends a command to the database like <code>BEGIN TRANSACTION</code>. All statements run on this one connection.', simple: 'The transaction opens. Every step now uses this one connection.' });
  let rows = FOO, done = 0;
  const stmt = (which, n, ok, okTok, okCap, okSimple, tables) => {
    if (!ok) {
      S.push({ at: 'sql', token: { title: `tx.${which}`, meta: 'fails', pill: 'error', lines: [okTok.lines[0], 'throws an error'], em: [1] }, ghosts: g, active: ['begin'], tables: T({ rows }), file: 'js', code: [`await tx.${which}`],
        cap: `<code>tx.${which}</code> throws an error, so the code jumps to <code>catch</code>.`, simple: `Step ${n} goes wrong, so the code jumps to the part that handles errors.` });
      return false;
    }
    S.push({ at: 'sql', token: okTok, ghosts: g, active: ['begin'], tables, file: 'js', code: [`await tx.${which}`], cap: okCap, simple: okSimple });
    done = n;
    return true;
  };
  let ok = stmt('run', 1, fail !== 'run', { title: 'tx.run', meta: '1 of 3', pill: 'SELECT', lines: ['SELECT * FROM Foo'] }, '<code>tx.run(SELECT.from(Foo))</code> reads <code>Foo</code>.', 'Step 1 reads Foo.', T({ hi: FOO.map((f) => f.ID) }));
  if (ok) {
    ok = stmt('create', 2, fail !== 'create', { title: 'tx.create', meta: '2 of 3', pill: 'INSERT', lines: ['INSERT INTO Foo', 'VALUES (?, ?)'] }, `<code>tx.create</code> inserts row ${NEW.ID}, inside the open transaction: nothing is committed yet.`, `Step 2 adds row ${NEW.ID}, but only in pencil: nothing is final yet.`, T({ rows: withNew, fresh: [NEW.ID] }));
    if (ok) rows = withNew;
  }
  if (ok) ok = stmt('read', 3, fail !== 'read', { title: 'tx.read', meta: '3 of 3', pill: 'SELECT', lines: ['SELECT * FROM Foo'] }, '<code>tx.read</code> reads <code>Foo</code> again and sees the new row: same transaction.', 'Step 3 reads Foo again and sees the new row.', T({ rows: withNew, hi: withNew.map((f) => f.ID) }));
  const inserted = done >= 2;
  if (ok) {
    S.push({ at: 'sql:back', token: { title: 'rows', meta: `${withNew.length} rows`, pill: `${withNew.length} rows`, lines: withNew.map((r) => `${r.ID}  ${r.name}`) }, ghosts: g, tables: T({ rows: withNew }), file: 'js', code: ['await tx.read'],
      cap: 'The rows come back.', simple: 'The rows come back.' });
    if (!c.commit) {
      S.push({ at: 'commit', token: { title: 'no commit', meta: 'never called', pill: 'open', lines: ['tx.commit() is missing', 'transaction still open'], em: [0] }, ghosts: g, notes: { commit: 'Never called' }, tables: T({ rows: withNew }), file: 'js', code: ['} catch(e) {'],
        cap: 'Nothing fails, so <code>catch</code> doesn\'t run, and there is no <code>tx.commit()</code>. The caller of <code>srv.tx()</code> is responsible to <code>commit</code> or <code>rollback</code> the transaction.',
        simple: 'Nobody closes the transaction: the code forgot to finish it.' });
      S.push({ at: 'release', token: { title: 'connection', meta: 'not released', pill: 'held', lines: [`${picked === 'new' ? 'the new connection' : picked} stays busy`, 'never back in the pool'] }, ghosts: g, dim: ['commit'], notes: { commit: 'Never called', release: 'Never released' }, tables: T({ rows: withNew }), file: 'js', code: ['let tx = db.tx()'],
        cap: 'Otherwise the transaction would never be finalized and respective physical driver connections never be released / returned to pools.',
        simple: 'The connection is never given back, so the pool has one less for everybody else.' });
      S.push({ at: 'code:back', token: { title: 'not finalized', meta: 'open', pill: 'open', lines: ['row not committed', 'connection held'] }, ghosts: g, dim: ['commit', 'release'], notes: { commit: 'Never called', release: 'Never released' }, tables: T({ rows: withNew }), file: 'js', code: ['let tx = db.tx()'],
        cap: 'Your code carries on, but the transaction is left open: always end a manual transaction with <code>commit</code> or <code>rollback</code>.', simple: 'Your code moves on with an unfinished transaction: a bug.' });
      return { steps: S, outcome: 'Not finalized: connection not released', cfg: c, entry };
    }
    S.push({ at: 'commit', token: { title: 'COMMIT', meta: 'tx.commit()', pill: 'COMMIT', lines: ['COMMIT;'] }, ghosts: g, notes: { commit: 'Commits' }, tables: T({ rows: withNew }), file: 'js', code: ['await tx.commit()'],
      cap: '<code>tx.commit()</code> sends a <code>COMMIT</code> command to the database. The new row is now stored. The commit is propagated to all nested transactions.', simple: 'The transaction is signed off: the new row is now saved for real.' });
    S.push({ at: 'release', token: { title: 'connection', meta: 'released', pill: 'release', lines: ['returned to the pool'] }, ghosts: g, notes: { release: 'Returns it' }, tables: T({ rows: withNew }), file: 'js', code: ['await tx.commit()'],
      cap: 'It also releases the physical connection, that is, returns it to the connection pool.', simple: 'The connection goes back to the pool.' });
    S.push({ at: 'code:back', token: { title: 'done', meta: 'committed', pill: 'done', lines: [`Foo: ${withNew.length} rows`] }, ghosts: g, tables: T({ rows: withNew }), file: 'js', code: ['await tx.commit()'],
      cap: 'Your code carries on. All three statements ran in one transaction.', simple: 'Done: all three steps counted as one.' });
    return { steps: S, outcome: 'Done: committed', cfg: c, entry };
  }
  // a statement failed: catch -> rollback
  const rb = `tx.rollback(${c.passErr ? 'e' : ''})`;
  S.push({ at: 'sql:back', token: { title: 'error', meta: 'thrown', pill: 'error', lines: ['e: Error …'] }, ghosts: g, tables: T({ rows }), file: 'js', code: ['} catch(e) {'],
    cap: 'The error comes back from the database work.', simple: 'The error comes back.' });
  S.push({ at: 'commit', token: { title: 'ROLLBACK', meta: rb, pill: 'ROLLBACK', lines: ['ROLLBACK;'] }, ghosts: g, notes: { commit: 'Rolls back' }, tables: inserted ? T({ rows: withNew, struck: [NEW.ID] }) : T(), file: 'js', code: [`await ${rb}`],
    cap: `<code>${rb}</code> sends a <code>ROLLBACK</code> command to the database.${inserted ? ' The inserted row is undone.' : ' Nothing had been written yet.'} The rollback is propagated to all nested transactions.`,
    simple: inserted ? 'The whole transaction is called off: the new row is rubbed out.' : 'The transaction is called off. Nothing had been written yet.' });
  S.push({ at: 'release', token: { title: 'connection', meta: 'released', pill: 'release', lines: ['returned to the pool'] }, ghosts: g, notes: { release: 'Returns it' }, tables: T(), file: 'js', code: [`await ${rb}`],
    cap: `It also releases the physical connection, that is, returns it to the connection pool. <code>Foo</code> is back to its two rows.`, simple: 'The connection goes back to the pool, and Foo is as it was.' });
  S.push({ at: 'code:back', token: c.passErr ? { title: 'error', meta: 'rethrown', pill: 'error', lines: ['tx.rollback(e)', 'rethrows e'] } : { title: 'no error', meta: 'swallowed', pill: 'returns', lines: ['tx.rollback()', 'nothing rethrown'] }, ghosts: g, tables: T(), file: 'js', code: [`await ${rb}`],
    cap: c.passErr ? 'Because an <code>err</code> object was passed to <code>tx.rollback</code>, it is rethrown to your code.' : 'No <code>err</code> object was passed to <code>tx.rollback</code>, so nothing is rethrown: your code carries on as if all went well.',
    simple: c.passErr ? 'The error is passed on to your code, so it knows something went wrong.' : 'The error is swallowed: your code never hears about it.' });
  return { steps: S, outcome: c.passErr ? 'Error rethrown, rolled back' : 'Rolled back, nothing rethrown', cfg: c, entry };
}

const DEF = { mode: 'auto', idle: 2, fifo: false, entry: '{ "ID": 3, "name": "third" }', fails: 'none', passErr: true, commit: true };
const CASES = { pooled: { ...DEF }, empty: { ...DEF, idle: 0 }, commit: { ...DEF, mode: 'tx' }, rollback: { ...DEF, mode: 'tx', fails: 'read' } };
const PRESETS = [
  { label: 'Read, pooled connection', values: {}, expect: 'Done: 3 rows', note: 'With <code>fifo: false</code>, the most recently released connection, c2, is taken.' },
  { label: 'Read, fifo: true', values: { fifo: true }, expect: 'Done: 3 rows', note: 'With <code>fifo: true</code>, the oldest one, c1, is taken instead.' },
  { label: 'Read, empty pool', values: { idle: 0 }, expect: 'Done: 3 rows', note: 'No pooled connection, so <code>CONNECT</code> first.' },
  { label: 'tx, commit', values: { mode: 'tx' }, expect: 'Done: committed', note: 'All three statements on one connection, then <code>COMMIT</code>.' },
  { label: 'tx.read throws', values: { mode: 'tx', fails: 'read' }, expect: 'Error rethrown, rolled back', note: 'The insert is undone, and <code>tx.rollback(e)</code> rethrows <code>e</code>.' },
  { label: 'Throws, rollback()', values: { mode: 'tx', fails: 'create', passErr: false }, expect: 'Rolled back, nothing rethrown', note: 'The error is only rethrown if an <code>err</code> object is passed to <code>tx.rollback</code>.' },
  { label: 'Forgot tx.commit()', values: { mode: 'tx', commit: false }, expect: 'Not finalized: connection not released', note: 'The caller of <code>srv.tx()</code> is responsible to commit or roll back.' },
];

export function mountDatabase(stage) {
  const choices = stage.querySelector('#db-choices');
  let host = stage.querySelector('#db-flow');
  let flow, txMode = null;
  const S = Object.fromEntries(Object.entries(CASES).map(([x, c]) => [x, simulate(c).steps]));
  let steps = S.pooled;
  const code = codePanel(stage.querySelector('#db-code'), [
    { id: 'js', label: 'your code', lang: 'js', code: AUTO_JS },
    { id: 'sql', label: 'on SQL level', lang: 'sql', code: AUTO_SQL },
    { id: 'pool', label: 'pool config', lang: 'js', code: poolFor(DEF) },
  ], { label: 'Code, what happens on SQL level, and the pool' });
  const sqlTab = stage.querySelector('#db-code-tab-sql');

  function buildFlow(c, entry) {
    const tx = c.mode === 'tx';
    code.setCode('js', tx ? txFor(c, entry) : AUTO_JS);
    code.setCode('pool', poolFor(c));
    if (sqlTab) sqlTab.hidden = tx;
    if (tx === txMode && flow) return;
    txMode = tx;
    if (flow) {
      // a fresh host drops the old flow's listeners; keep at most one tap hint
      flow.ro?.disconnect();
      const fresh = host.cloneNode(false);
      fresh.className = '';
      host.replaceWith(fresh);
      host = fresh;
    }
    flow = new Flow(host, { actors: actors(tx), label: 'A database transaction on a pooled connection' });
    host.parentNode.querySelectorAll('.fl-hint').forEach((x, i) => { if (i) x.remove(); });
    flow.reserve(Object.entries(CASES).filter(([, x]) => (x.mode === 'tx') === tx).flatMap(([k]) => S[k]));
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  buildFlow(DEF);
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Database transaction' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const c = CASES[b.dataset.sc];
    steps = S[b.dataset.sc];
    buildFlow(c, null);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the pool, the statements and the error handling',
    intro: 'Pick automatic or manual transaction, set up the pool, then make a statement throw, drop the error from <code>tx.rollback</code> or forget <code>tx.commit()</code>, and run it.',
    fields: [
      { id: 'mode', label: 'Code', type: 'select', options: [['auto', "await db.read('Books')"], ['tx', 'db.tx() with 3 statements']] },
      { id: 'idle', label: 'Idle connections in the pool', type: 'number', hint: '0 to 5, c1 released longest ago' },
      { id: 'entry', label: 'tx.create (Foo, …) data (JSON)', type: 'json', rows: 2, wide: true, hint: 'db.tx() only. Foo has ID and name.' },
      { id: 'fails', label: 'Statement that throws', type: 'select', options: [['none', 'none'], ['run', 'tx.run'], ['create', 'tx.create'], ['read', 'tx.read']], hint: 'db.tx() only' },
      { id: 'fifo', label: 'Pool option <code>fifo: true</code>', type: 'toggle' },
      { id: 'commit', label: 'Code calls <code>tx.commit()</code>', type: 'toggle' },
      { id: 'passErr', label: 'Catch calls <code>tx.rollback(e)</code>, not <code>tx.rollback()</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'db-rethrow', title: 'Don\'t swallow the error',
        task: 'Make <code>tx.read</code> throw, and make sure your code still hears about the error after the rollback.',
        start: { mode: 'tx', fails: 'none', passErr: false },
        outcome: 'Error rethrown, rolled back',
        check: (v) => (v.fails === 'read' ? true : 'Pick tx.read as the statement that throws.'),
        hint: 'Statement that throws: tx.read. Then pass the error on: <code>tx.rollback(e)</code>.',
        solution: { fails: 'read', passErr: true },
        done: 'capire: the rollback is propagated to all nested transactions, and if an <code>err</code> object is passed, it is rethrown. With <code>tx.rollback()</code> the error would be lost.' },
      { id: 'db-oldest', title: 'Hand out the oldest connection',
        task: 'With three idle connections, read Books so that <code>c1</code>, the one released longest ago, is used.',
        start: { mode: 'auto', idle: 3, fifo: false },
        outcome: 'Done: 3 rows',
        check: (v) => (v.idle < 2 ? 'Keep at least two idle connections, or there is nothing to choose from.' : v.fifo ? true : 'With fifo: false the pool works like a stack and hands out c3, the most recently released.'),
        hint: 'One pool option decides between stack and queue.',
        solution: { fifo: true },
        done: 'capire: if <code>fifo</code> is true, the oldest resources will be first to be allocated (queue). The default is false: the most recently released ones first (stack).' },
      { id: 'db-finalize', title: 'Store Foo 7 for real',
        task: 'Insert <code>{ "ID": 7, "name": "seventh" }</code> in the manual transaction and make sure it is stored and the connection goes back to the pool.',
        start: { mode: 'tx', commit: false, fails: 'none' },
        outcome: 'Done: committed',
        check: (v, r) => (r.entry?.ID === 7 ? true : 'Change the tx.create data to Foo 7.'),
        hint: 'Change the data to ID 7, and let the code call <code>tx.commit()</code>.',
        solution: { entry: '{ "ID": 7, "name": "seventh" }', commit: true },
        done: 'capire: the caller of <code>srv.tx()</code> is responsible to <code>commit</code> or <code>rollback</code> the transaction, otherwise the physical connection is never returned to the pool.' },
    ],
    run: simulate,
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      buildFlow(r.cfg, r.entry);
      steps = r.steps;
      flow.reserve(r.steps);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="pooled"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Do you have to call <code>srv.begin()</code> before <code>db.read(\'Books\')</code>?', options: ['Yes, always', 'No, the framework calls it on the first query'], answer: 1,
      why: 'It is called automatically by the framework on the first query, so you never have to call it in application coding.' },
    { q: 'With the default <code>fifo: false</code>, which pooled connection is handed out?', options: ['The most recently released', 'The oldest'], answer: 0,
      why: 'If false, the most recently released resources will be the first to be allocated (stack). If true, the oldest ones are first (queue).' },
    { q: 'Your <code>db.tx()</code> code never calls <code>commit</code> or <code>rollback</code>. What happens?', options: ['It commits by itself at the end', 'The transaction is never finalized and the connection never released'], answer: 1,
      why: 'The caller of <code>srv.tx()</code> is responsible to commit or roll back; otherwise the transaction would never be finalized and the connections never returned to pools.' },
    { q: '<code>catch(e) { await tx.rollback() }</code>: does your code still see the error?', options: ['Yes, rollback always rethrows', 'No, only if e is passed to rollback'], answer: 1,
      why: 'The rollback is propagated to all nested transactions, and if an <code>err</code> object is passed, it is rethrown.' },
  ], { href: TX });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('.flow-stage'));
  }
}
