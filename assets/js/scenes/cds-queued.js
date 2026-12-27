// Scene: one message through cds.queued, persistent queue or in-memory queue.
// Code, configuration and behaviour follow capire, node.js/queue.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const HANDLER = `const srv = await cds.connect.to('yourService')
const qd_srv = cds.queued(srv)
await qd_srv.emit('someEvent', { some: 'message' }) // asynchronous`;

const persistentConfig = (max) => `{
  "requires": {
    "queue": {
      "kind": "persistent-queue",
      "maxAttempts": ${max},
      "storeLastError": true,
      "legacyLocking": true,
      "timeout": "1h"
    }
  }
}`;

const MEMORY_CONFIG = `{
  "requires": {
    "queue": {
      "kind": "in-memory-queue"
    }
  }
}`;

const CALLBACKS = `srv.after('someEvent/#succeeded', (data, req) => {
  // \`data\` is the result of the event processor
  console.log('Message successfully processed:', data)
})

srv.after('someEvent/#failed', (data, req) => {
  // \`data\` is the error from the event processor
  console.log('Message could not be processed:', data)
})`;

const EMIT = "await qd_srv.emit";
const ERR = "Error: Service Unavailable";

// Each step is a full picture of the stage. Keys:
// tx: open | committed | rolledback, msg: where the message is (table | memory | null),
// row: { pending, attempts, err, dead }, attempt, target: idle | busy | ok | err,
// delays: number of retry delays shown, cb: succeeded | failed, hot: highlighted element keys,
// code: [file, lines], fly: [fromKey, toKey], out: [kind, text]
function buildSteps({ kind, outcome, max }) {
  const S = [];
  const base = { tx: 'open', msg: null, row: null, attempt: 0, target: 'idle', delays: 0, cb: null };
  let cur = { ...base };
  const add = (patch, cap) => { cur = { ...cur, hot: [], fly: null, out: null, ...patch }; S.push({ ...cur, cap }); };

  if (kind === 'memory') {
    add({ msg: 'memory', hot: ['emit', 'mem'], code: ['handler', [EMIT]], fly: ['emit', 'mem'] },
      '<code>emit</code> on the queued service. With the in-memory queue, the message is only kept in memory until the transaction commits.');
    if (outcome === 'rollback') {
      add({ tx: 'rolledback', msg: null, hot: ['tx'], code: ['handler', []], out: ['err', 'Nothing emitted'] },
        'The transaction rolls back. Messages are emitted only after the current transaction is successfully committed, so this one never goes out.');
      return S;
    }
    add({ tx: 'committed', hot: ['tx', 'mem'], code: ['config', ['"kind": "in-memory-queue"']] },
      'The transaction is committed. Now the message is emitted.');
    add({ msg: null, attempt: 1, target: 'busy', hot: ['target'], code: ['config', ['"kind": "in-memory-queue"']], fly: ['mem', 'target'] },
      'The message goes to <code>yourService</code>.');
    if (outcome === 'ok') {
      add({ target: 'ok', hot: ['target'], out: ['ok', 'Processed'] }, '<code>yourService</code> processes it. Done.');
    } else {
      add({ target: 'err', hot: ['target'], out: ['err', 'Message lost'] },
        'The emit fails. The message is lost: there\'s no retry mechanism in the in-memory queue.');
    }
    return S;
  }

  // persistent queue
  add({ msg: 'table', row: { pending: true, attempts: 0, err: '' }, hot: ['emit', 'row'], code: ['handler', [EMIT]], fly: ['emit', 'row'] },
    '<code>emit</code> on the queued service: the message is stored in the database table <code>cds.outbox.Messages</code>, within the current transaction.');
  if (outcome === 'rollback') {
    add({ tx: 'rolledback', msg: null, row: null, hot: ['tx'], code: ['handler', []], out: ['err', 'Nothing dispatched'] },
      'The transaction rolls back, and the row written in it goes too. The message is never dispatched, so the queue stays consistent with your data.');
    return S;
  }
  add({ tx: 'committed', row: { pending: false, attempts: 0, err: '' }, hot: ['tx', 'row'], code: ['handler', []] },
    'Once the transaction succeeds, the messages are read from the database table and dispatched.');

  const attempt = (n, fails, unrec) => {
    add({ attempt: n, target: 'busy', hot: ['proc', 'target'], code: ['config', ['"kind": "persistent-queue"']], fly: ['row', 'target'] },
      n === 1 ? 'Attempt 1: the message processor sends the message to <code>yourService</code>. There is only one active message processor per service, tenant, app instance, and message.'
        : `Attempt ${n}: the message is dispatched again.`);
    if (!fails) {
      add({ target: 'ok', row: { ...cur.row, gone: true }, hot: ['target', 'row'], code: ['config', []] },
        'Processing was successful, so the message is deleted from the database table.');
      add({ msg: null, row: null, cb: 'succeeded', hot: ['cb-succeeded'], code: ['callbacks', ["'someEvent/#succeeded'"]], out: ['ok', 'Processed and deleted'] },
        'This triggers the <code>someEvent/#succeeded</code> handlers. The <code>*</code> wildcard handler isn\'t called for these.');
      return false;
    }
    if (unrec) {
      add({ target: 'err', row: { ...cur.row, attempts: max, err: ERR, dead: true }, hot: ['target', 'attempts'], code: ['config', [`"maxAttempts": ${max}`]], out: ['err', 'Stays in the table'] },
        `The error has <code>unrecoverable = true</code>. The message is updated and <code>attempts</code> is set to <code>maxAttempts</code> (${max}) to prevent further processing.`);
      return false;
    }
    add({ target: 'err', row: { ...cur.row, attempts: n, err: ERR }, hot: ['target', 'attempts', 'lastError'], code: ['config', ['"storeLastError": true']] },
      `Processing failed. <code>attempts</code> is now ${n}, and with <code>storeLastError</code> the error of this failed emit is stored.`);
    return true;
  };
  const delay = (n) => add({ target: 'idle', delays: n, hot: ['delays'], code: ['config', [`"maxAttempts": ${max}`]] },
    n === 1 ? `${n} of ${max} attempts used. The system retries the message after exponentially increasing delays.` : `${n} of ${max} attempts used. The next delay is longer than the last.`);
  const dead = () => {
    add({ row: { ...cur.row, dead: true }, hot: ['row', 'attempts'], code: ['config', [`"maxAttempts": ${max}`]] },
      `${max} of ${max} attempts: the message is ignored for processing and remains in the database, which therefore also acts as a dead letter queue.`);
    add({ cb: 'failed', hot: ['cb-failed'], code: ['callbacks', ["'someEvent/#failed'"]], out: ['err', 'In the dead letter queue'] },
      'Once the maximum retry count is reached, the <code>someEvent/#failed</code> handlers run. <code>data</code> is the error.');
  };

  if (outcome === 'ok') { attempt(1, false); return S; }
  if (outcome === 'unrec') { attempt(1, true, true); return S; }
  if (outcome === 'twice') {
    attempt(1, true); delay(1); attempt(2, true); delay(2); attempt(3, false); return S;
  }
  // always fails
  for (let n = 1; n <= max; n++) {
    if (max > 4 && n === 3) {
      add({ attempt: max - 1, target: 'err', delays: max - 1, row: { ...cur.row, attempts: max - 1 }, hot: ['attempts', 'delays'], code: ['config', [`"maxAttempts": ${max}`]] },
        `Attempts 3 to ${max - 1} fail the same way, each after a longer delay. Fast-forwarded here.`);
      n = max - 1;
      continue;
    }
    attempt(n, true);
    if (n < max) delay(n);
  }
  dead();
  return S;
}

export function mountQueued(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const opts = { kind: 'persistent', outcome: 'twice', max: 20 };
  const code = codePanel(stage.querySelector('#qd-code'), [
    { id: 'handler', label: 'emit', lang: 'js', code: HANDLER, caption: 'From capire, Queueing a Service. It runs inside an event handler, in its transaction.' },
    { id: 'config', label: 'package.json', lang: 'text', code: persistentConfig(opts.max) },
    { id: 'callbacks', label: 'callbacks (alpha)', lang: 'js', code: CALLBACKS },
  ], { label: 'Queue code' });

  visual.querySelector('.qd-body').innerHTML = `
    <div class="qd-flow">
      <div class="qd-col qd-app">
        <div class="qd-h">Your event handler</div>
        <span class="qd-tx" data-k="tx"></span>
        <span class="chip qd-emit" data-k="emit">qd_srv.emit('someEvent')</span>
      </div>
      <div class="qd-col qd-store">
        <div class="qd-h qd-store-h"></div>
        <div class="qd-table card" data-k="table">
          <div class="qd-thead"><span>ID</span><span>target</span><span>attempts</span><span>lastError</span></div>
          <div class="qd-row" data-k="row"><span>a3c1…</span><span>yourService</span><span data-k="attempts"></span><span data-k="lastError"></span></div>
          <p class="qd-empty">No rows</p>
          <p class="qd-dead">Dead letter: attempts reached maxAttempts</p>
        </div>
        <div class="qd-mem" data-k="mem"><span class="qd-mem-label">Kept in memory</span><span class="chip qd-mem-msg">someEvent { some: 'message' }</span><p class="qd-empty">Empty</p></div>
      </div>
      <div class="qd-col qd-proc" data-k="proc">
        <div class="qd-h">Message processor</div>
        <div class="qd-meter"><span class="qd-meter-l"></span><div class="qd-dots" aria-hidden="true"></div></div>
        <div class="qd-delays" data-k="delays"><span class="qd-meter-l">Delay before each retry</span><div class="qd-bars" aria-hidden="true"></div></div>
      </div>
      <div class="qd-col qd-target" data-k="target">
        <div class="qd-h"><code>yourService</code></div>
        <span class="qd-state"></span>
      </div>
    </div>
    <div class="qd-bottom">
      <div class="qd-cb" data-k="cb-succeeded"><code>someEvent/#succeeded</code><span></span></div>
      <div class="qd-cb" data-k="cb-failed"><code>someEvent/#failed</code><span></span></div>
      <div class="qd-outcome" aria-live="polite"></div>
    </div>`;

  const q = (s) => visual.querySelector(s);
  const K = (k) => q(`[data-k="${k}"]`);
  let steps = buildSteps(opts);

  function draw(i) {
    const st = steps[i];
    const mem = opts.kind === 'memory';
    visual.classList.toggle('is-memory', mem);
    q('.qd-store-h').innerHTML = mem ? 'In-memory queue' : '<code>cds.outbox.Messages</code>';
    const tx = K('tx');
    tx.textContent = { open: 'Transaction open', committed: 'Committed', rolledback: 'Rolled back' }[st.tx];
    tx.dataset.state = st.tx;
    // table row
    const row = K('row');
    row.hidden = !st.row;
    q('.qd-table .qd-empty').hidden = !!st.row;
    if (st.row) {
      row.classList.toggle('is-pending', !!st.row.pending);
      row.classList.toggle('is-gone', !!st.row.gone);
      row.classList.toggle('is-dead', !!st.row.dead);
      K('attempts').textContent = st.row.attempts;
      K('lastError').textContent = st.row.err || '';
    }
    q('.qd-dead').hidden = !(st.row && st.row.dead);
    // memory
    q('.qd-mem-msg').hidden = st.msg !== 'memory';
    q('.qd-mem .qd-empty').hidden = st.msg === 'memory';
    // processor
    const max = mem ? 1 : opts.max;
    q('.qd-meter-l').textContent = mem ? 'One try, no retries' : `Attempt ${st.attempt || 0} of maxAttempts ${max}`;
    const used = st.row ? st.row.attempts : (st.target === 'err' ? 1 : 0);
    q('.qd-dots').innerHTML = Array.from({ length: max }, (_, j) => {
      const cls = j < used ? 'used' : (j === st.attempt - 1 && st.target === 'busy') ? 'now' : '';
      return `<i class="${cls}"></i>`;
    }).join('');
    q('.qd-dots').classList.toggle('many', max > 10);
    K('delays').hidden = mem;
    const shown = Math.min(st.delays, 6);
    q('.qd-bars').innerHTML = st.delays
      ? Array.from({ length: shown }, (_, j) => `<i style="--w:${Math.min(100, 8 * 2 ** j)}%"${j === shown - 1 && st.hot.includes('delays') ? ' class="now"' : ''}></i>`).join('')
        + (st.delays > 6 ? `<em>and ${st.delays - 6} more, each longer</em>` : '')
      : '<em>None yet</em>';
    // target
    const tg = K('target');
    tg.dataset.state = st.target;
    q('.qd-state').textContent = { idle: 'Waiting', busy: 'Processing someEvent', ok: 'Processed', err: ERR }[st.target];
    // callbacks
    ['succeeded', 'failed'].forEach((c) => {
      const el = K('cb-' + c);
      el.hidden = mem;
      el.querySelector('span').textContent = st.cb === c ? 'called' : 'not called';
      el.classList.toggle('is-called', st.cb === c);
    });
    // highlight
    visual.querySelectorAll('[data-k]').forEach((e) => e.classList.toggle('is-active', st.hot.includes(e.dataset.k)));
    q('.qd-outcome').innerHTML = st.out ? `<span class="outcome ${st.out[0]}">${st.out[1]}</span>` : '';
    code.show(st.code[0], st.code[1]);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    if (animate && direction === 1 && st.fly) {
      code.show(st.code[0], st.code[1]);
      const [a, b] = st.fly;
      const from = K(a), to = K(b);
      const vis = (el) => el && !el.hidden && el.offsetParent;
      await travel(layer, vis(from) ? from : K(a === 'row' ? 'table' : a), vis(to) ? to : K(b === 'row' ? 'table' : b), "someEvent", { duration: 680 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate && st.out) appear(q('.qd-outcome .outcome'), { from: 'scale(.94)' });
  }

  const player = new Player(stage, { steps: steps.map((s) => ({ caption: s.cap })), render, name: 'Queue' });

  function update() {
    code.setCode('config', opts.kind === 'memory' ? MEMORY_CONFIG : persistentConfig(opts.max));
    stage.querySelectorAll('[data-qd="outcome"] button').forEach((b) => {
      const off = opts.kind === 'memory' && (b.dataset.v === 'twice' || b.dataset.v === 'unrec');
      b.disabled = off;
      if (off && b.dataset.v === opts.outcome) opts.outcome = 'always';
    });
    stage.querySelector('[data-qd-field="max"]').hidden = opts.kind === 'memory';
    stage.querySelectorAll('.seg[data-qd] button').forEach((b) => b.setAttribute('aria-pressed', String(String(opts[b.closest('.seg').dataset.qd]) === b.dataset.v)));
    steps = buildSteps(opts);
    player.setSteps(steps.map((s) => ({ caption: s.cap })));
  }

  stage.querySelectorAll('.seg[data-qd]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b || b.disabled) return;
    const key = seg.dataset.qd;
    opts[key] = key === 'max' ? Number(b.dataset.v) : b.dataset.v;
    update();
  }));
  update();
}
