// Scene: a database service runs queries in a transaction on a pooled connection.
// Code and SQL follow capire, node.js/cds-tx (Automatic Transactions, tx.commit, tx.rollback, Manual Transactions)
// and node.js/databases (srv.begin, Pool).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const CODES = {
  read: `await db.read('Books')`,
  manual: `let db = await cds.connect.to('db')
let tx = db.tx()
try {
  await tx.run (SELECT.from(Foo))
  await tx.create (Foo, {...})
  await tx.read (Foo)
  await tx.commit()
} catch(e) {
  await tx.rollback(e)
}`,
};

const SQL = `-- ACQUIRE connection from pool
CONNECT; -- if no pooled one
BEGIN;
SELECT * from Books;
COMMIT;
-- RELEASE connection to pool`;

const POOL = `{
  "cds": {
    "requires": {
      "db": {
        "kind": "hana",
        "pool": {
          "acquireTimeoutMillis": 5000,
          "min": 0,
          "max": 100,
          "fifo": true
        }
      }
    }
  }
}`;

export function mountDatabase(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const opts = { code: 'read', pool: 'empty' };
  let steps, player;

  const code = codePanel(stage.querySelector('#db-code'), [
    { id: 'code', label: 'your code', lang: 'js', code: CODES.read },
    { id: 'sql', label: 'on SQL level', lang: 'sql', code: SQL, caption: "capire's listing for await db.read('Books')." },
    { id: 'pool', label: 'pool config', lang: 'js', code: POOL, caption: "capire's example of adjusting the pool. The default pool configuration doesn't apply to @cap-js database implementations." },
  ], { label: 'Database code' });

  // Connections: c1 was released first, c2 last
  function pick() {
    if (opts.pool === 'empty') return null;
    return opts.pool === 'fifo' ? 'c1' : 'c2';
  }

  function buildSteps() {
    const S = [];
    const conn0 = opts.pool === 'empty' ? [] : [{ id: 'c1', state: 'idle', note: 'released first' }, { id: 'c2', state: 'idle', note: 'released last' }];
    let cur = { tx: 'none', conns: conn0, log: [], rows: null, using: null, err: false };
    const add = (patch, cap) => {
      cur = { ...cur, hot: [], fly: null, out: null, ...patch };
      S.push({ ...cur, conns: cur.conns.map((c) => ({ ...c })), log: [...cur.log], cap });
    };
    const chosen = pick();
    const manual = opts.code !== 'read';
    const L = (n) => ['code', [n]];

    if (!manual) {
      add({ tx: 'root', hot: ['call', 'tx'], code: L(1) },
        "<code>db.read('Books')</code> is a service operation. The framework ensures it will either join an existing transaction, or create a new root transaction; here there is none to join.");
    } else {
      add({ tx: 'root', hot: ['call', 'tx'], code: L(2) },
        '<code>db.tx()</code> creates a transaction object. No physical connection is used yet.');
    }
    const firstQuery = manual ? 4 : 1;
    const sqlOr = (n) => (manual ? L(firstQuery) : ['sql', [n]]);
    const acquire = (cap) => {
      if (chosen) {
        const conns = cur.conns.map((c) => (c.id === chosen ? { ...c, state: 'busy', note: 'in use' } : c));
        add({ conns, using: chosen, log: ['-- ACQUIRE connection from pool'], hot: ['conn-' + chosen, 'log-0'], code: opts.pool === 'fifo' ? ['pool', ['"fifo": true']] : sqlOr(1), fly: ['tx', 'conn-' + chosen] },
          cap + ` The pool has idle connections. With <code>fifo: ${opts.pool === 'fifo'}</code>, ${opts.pool === 'fifo' ? 'the oldest resources are allocated first (queue)' : 'the most recently released resources are allocated first (stack)'}.`);
      } else {
        add({ log: ['-- ACQUIRE connection from pool'], hot: ['pool', 'log-0'], code: sqlOr(1), fly: ['tx', 'pool'] }, cap + ' The pool is empty.');
        add({ conns: [{ id: 'c1', state: 'busy', note: 'new, in use' }], using: 'c1', log: [...cur.log, 'CONNECT;'], hot: ['conn-c1', 'log-1'], code: sqlOr(2) },
          'There is no pooled connection, so a new one is opened: <code>CONNECT</code>.');
      }
    };
    acquire(manual ? '<code>tx.run</code> is the first query, so <code>srv.begin()</code> is called automatically: it acquires a physical connection from the pool.' : 'The first query calls <code>srv.begin()</code> automatically, which acquires a physical connection from the pool.');
    add({ log: [...cur.log, 'BEGIN;'], hot: ['log-' + cur.log.length, 'conn-' + cur.using], code: sqlOr(3) },
      '<code>srv.begin()</code> optionally sends a command to the database like <code>BEGIN TRANSACTION</code>.');
    if (!manual) {
      add({ log: [...cur.log, 'SELECT * from Books;'], rows: 'Books', hot: ['log-' + cur.log.length, 'db'], code: ['sql', [4]], fly: ['conn-' + cur.using, 'db'] },
        'The query runs on that connection.');
    } else {
      add({ log: [...cur.log, 'SELECT * from Foo;'], rows: 'Foo', hot: ['log-' + cur.log.length, 'db'], code: L(firstQuery), fly: ['conn-' + cur.using, 'db'] },
        '<code>tx.run (SELECT.from(Foo))</code> runs on that connection.');
      if (opts.code === 'rollback') {
        add({ err: true, hot: ['call'], code: L(5) },
          '<code>tx.create (Foo, {...})</code> throws, and the <code>catch</code> block takes over.');
        add({ log: [...cur.log, 'ROLLBACK;'], hot: ['log-' + cur.log.length, 'tx'], tx: 'rolledback', code: L(9) },
          '<code>tx.rollback(e)</code> sends <code>ROLLBACK</code> to the database. The rollback is propagated to all nested transactions.');
        const conns = cur.conns.map((c) => (c.id === cur.using ? { ...c, state: 'idle', note: 'released last' } : (c.state === 'idle' && c.note === 'released last' ? { ...c, note: 'released earlier' } : c)));
        add({ conns, log: [...cur.log, '-- RELEASE connection to pool'], hot: ['conn-' + cur.using, 'log-' + cur.log.length], code: L(9), fly: ['db', 'conn-' + cur.using], using: null, out: ['err', 'Error rethrown'] },
          'It releases the physical connection, back to the pool. Since an <code>err</code> object was passed, it is rethrown.');
        return S;
      }
      add({ log: [...cur.log, 'INSERT INTO Foo …;'], hot: ['log-' + cur.log.length, 'db'], code: L(5) },
        '<code>tx.create (Foo, {...})</code> runs in the same transaction, on the same connection.');
      add({ log: [...cur.log, 'SELECT * from Foo;'], hot: ['log-' + cur.log.length, 'db'], code: L(6) },
        '<code>tx.read (Foo)</code> too.');
    }
    add({ log: [...cur.log, 'COMMIT;'], tx: 'committed', hot: ['log-' + cur.log.length, 'tx'], code: manual ? L(7) : ['sql', [5]] },
      manual ? '<code>tx.commit()</code> sends a <code>COMMIT</code> to the database, and the commit is propagated to all nested transactions.'
        : 'The framework commits the transaction it created: <code>COMMIT</code>.');
    const conns = cur.conns.map((c) => (c.id === cur.using ? { ...c, state: 'idle', note: 'released last' } : (c.state === 'idle' && c.note === 'released last' ? { ...c, note: 'released earlier' } : c)));
    add({ conns, log: [...cur.log, '-- RELEASE connection to pool'], hot: ['conn-' + cur.using, 'log-' + cur.log.length], code: manual ? L(7) : ['sql', [6]], fly: ['db', 'conn-' + cur.using], using: null, out: ['ok', manual ? 'Committed' : 'Books read'] },
      'The physical connection is released, that is returned to the connection pool, ready for the next transaction.');
    return S;
  }

  visual.querySelector('.db-body').innerHTML = `
    <div class="dbs-flow">
      <div class="dbs-col dbs-you">
        <div class="dbs-h">Your code</div>
        <span class="chip dbs-call" data-k="call"></span>
        <div class="dbs-tx" data-k="tx"></div>
      </div>
      <div class="dbs-col dbs-pool" data-k="pool">
        <div class="dbs-h">Connection pool <span>min 0, max 100</span></div>
        <div class="dbs-conns"></div>
      </div>
      <div class="dbs-col dbs-db" data-k="db">
        <div class="dbs-h">Database</div>
        <ol class="dbs-log"></ol>
        <div class="dbs-rows"></div>
      </div>
    </div>
    <div class="dbs-outcome"></div>`;

  const q = (s) => visual.querySelector(s);
  const K = (k) => q(`[data-k="${k}"]`);

  function draw(i) {
    const st = steps[i];
    q('.dbs-call').textContent = opts.code === 'read' ? "db.read('Books')" : 'tx = db.tx()';
    q('.dbs-call').classList.toggle('is-err', !!st.err);
    const tx = K('tx');
    tx.dataset.state = st.tx;
    tx.innerHTML = `<b>${{ none: 'No transaction', root: 'Root transaction', committed: 'Committed', rolledback: 'Rolled back' }[st.tx]}</b><span>${st.using ? 'on ' + st.using.replace('c', 'connection ') : (st.tx === 'root' ? 'no connection yet' : '')}</span>`;
    q('.dbs-conns').innerHTML = st.conns.length
      ? st.conns.map((c) => `<div class="dbs-conn" data-k="conn-${c.id}" data-state="${c.state}"><b>${c.id.replace('c', 'connection ')}</b><span>${c.state === 'busy' ? (c.note.startsWith('new') ? 'new, in use' : 'in use') : 'idle, ' + c.note}</span></div>`).join('')
      : '<p class="dbs-empty">No connections</p>';
    q('.dbs-log').innerHTML = st.log.length ? st.log.map((l, j) => `<li data-k="log-${j}">${l.replace(/</g, '&lt;')}</li>`).join('') : '<li class="dbs-none">Nothing sent yet</li>';
    q('.dbs-rows').innerHTML = st.rows ? `<span>${st.rows === 'Books' ? 'Rows from Books' : 'Rows from Foo'}</span>` : '';
    visual.querySelectorAll('[data-k]').forEach((e) => e.classList.toggle('is-active', st.hot.includes(e.dataset.k)));
    q('.dbs-outcome').innerHTML = st.out ? `<span class="outcome ${st.out[0]}">${st.out[1]}</span>` : '';
    code.show(st.code[0], st.code[1]);
    const lastLog = q('.dbs-log li:last-child');
    if (lastLog && st.hot.some((h) => h.startsWith('log-'))) lastLog.scrollIntoView?.({ block: 'nearest' });
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    if (animate && direction === 1 && st.fly && i > 0) {
      draw(i - 1);
      code.show(st.code[0], st.code[1]);
      const label = st.fly[1] === 'db' ? 'query' : st.fly[0] === 'db' ? 'release' : 'acquire';
      await travel(layer, K(st.fly[0]), K(st.fly[1]) || K('pool'), label, { duration: 620 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) {
      const nl = st.hot.find((h) => h.startsWith('log-'));
      if (nl) appear(K(nl), { from: 'translateX(-6px)' });
      if (st.out) appear(q('.dbs-outcome .outcome'), { from: 'scale(.94)' });
    }
  }

  function update() {
    stage.querySelectorAll('.seg[data-db] button').forEach((b) => b.setAttribute('aria-pressed', String(opts[b.closest('.seg').dataset.db] === b.dataset.v)));
    code.setCode('code', opts.code === 'read' ? CODES.read : CODES.manual);
    steps = buildSteps();
    if (player) player.setSteps(steps.map((s) => ({ caption: s.cap })));
  }

  update();
  player = new Player(stage, { steps: steps.map((s) => ({ caption: s.cap })), render, name: 'Database transaction' });
  stage.querySelectorAll('.seg[data-db]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    opts[seg.dataset.db] = b.dataset.v;
    update();
  }));
}
