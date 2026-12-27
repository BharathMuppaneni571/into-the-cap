// Scene: one message through cds.queued as an actor flow. Your code emits on the queued
// service; the persistent queue stores the message in cds.outbox.Messages within the current
// transaction; once that succeeds, the message is read and dispatched to yourService; it is
// deleted on success, retried with its attempts counted on failure, and left in the table as
// a dead letter after maxAttempts. Code, configuration and behaviour follow capire, node.js/queue.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const CODE = `const srv = await cds.connect.to('yourService')
const qd_srv = cds.queued(srv)
await qd_srv.emit('someEvent', { some: 'message' }) // asynchronous

srv.after('someEvent/#succeeded', (data, req) => {
  // \`data\` is the result of the event processor
  console.log('Message successfully processed:', data)
})
srv.after('someEvent/#failed', (data, req) => {
  // \`data\` is the error from the event processor
  console.log('Message could not be processed:', data)
})`;

const PERSISTENT = `{
  "requires": {
    "queue": {
      "kind": "persistent-queue",
      "maxAttempts": 20,
      "storeLastError": true,
      "legacyLocking": true,
      "timeout": "1h"
    }
  }
}`;

const MEMORY = `{
  "requires": {
    "queue": {
      "kind": "in-memory-queue"
    }
  }
}`;

const ENTITY = `namespace cds.outbox;
entity Messages {
  key ID : UUID;
  timestamp : Timestamp;
  target : String;
  msg : LargeString;
  attempts : Integer default 0;
  partition : Integer default 0;
  lastError : LargeString;
  lastAttemptTimestamp : Timestamp @cds.on.update: $now;
  status : String(23);
}`;

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'srv/handlers.js', outCaption: 'Emits a message', inCaption: 'Callback runs', grow: 1.15, min: 210 },
  { id: 'q', kind: 'service', title: 'cds.queued (srv)', sub: 'qd_srv, the queue', grow: 2.2, stations: [
    { id: 'store', title: 'emit', code: 'stores, sends later' },
    { id: 'dispatch', title: 'processor', code: 'reads, dispatches', lane: 'out' },
    { id: 'target', title: 'yourService', code: "on 'someEvent'", lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'current transaction', grow: 1.6, min: 280, inCaption: 'SQL in', outCaption: 'Message out',
    table: { name: 'cds.outbox.Messages', key: 'ID', columns: ['target', 'attempts', 'lastError'], rows: [] } },
];

const ID = '7c1e…';
const row = (attempts, lastError = '') => ({ ID, target: 'yourService', attempts, lastError });
const ERR = 'Error: …';

function steps(k) {
  const memory = k === 'memory';
  const S = [];
  const T = (rows, x = {}) => ({ db: { rows, empty: memory ? 'Not used by the in-memory queue' : 'No messages', ...x } });
  const msg = { title: 'message', meta: "'someEvent'", pill: 'someEvent', lines: [['event', "'someEvent'"], ['data', "{ some: 'message' }"]] };
  const sentG = { app: { title: 'Emitted', meta: 'await done', lines: ["qd_srv.emit (", "  'someEvent', …)"] } };
  const push = (o) => S.push({ ghosts: sentG, ...o });

  S.push({ at: 'app', token: { title: 'emit', meta: 'qd_srv', pill: 'emit', lines: ["qd_srv.emit (", "  'someEvent',", "  { some: 'message' })"] }, tables: T([]), file: 'code', code: ['await qd_srv.emit'],
    cap: '<code>cds.queued(srv)</code> returns a queued version of <code>yourService</code>. Your code emits <code>someEvent</code> on it: you still await it, but the emit is asynchronous.' });

  if (memory) {
    push({ at: 'store', token: msg, notes: { store: 'Kept in memory' }, tables: T([]), file: 'config', code: ['"in-memory-queue"'],
      cap: 'With the in-memory queue, messages are emitted only after the current transaction is successfully committed. Until then, they are only kept in memory: nothing goes to the database.' });
    push({ at: 'store', token: { ...msg, title: 'commit', meta: 'transaction', lines: ['transaction committed', 'now emit the message'] }, notes: { store: 'Transaction committed' }, tables: T([]), file: 'config', code: ['"in-memory-queue"'],
      cap: 'The transaction commits, so the kept message is emitted now.' });
    push({ at: 'target', route: 'direct', token: { title: 'fails', meta: 'attempt 1', pill: 'fails', lines: [ERR] }, notes: { target: 'Fails' }, dim: ['dispatch'], tables: T([]), file: 'code', code: ['await qd_srv.emit'],
      cap: '<code>yourService</code> fails to process <code>someEvent</code>.' });
    push({ at: 'target', token: { title: 'lost', meta: 'no retry', pill: 'lost', lines: ['message lost', 'no retry, no table row'] }, notes: { target: 'Failed' }, dim: ['dispatch'], tables: T([]), file: 'config', code: ['"in-memory-queue"'],
      cap: 'There\'s no retry mechanism in the in-memory queue: the message is lost if the emit fails. The persistent queue, the default, avoids exactly this.' });
    return S;
  }

  const insert = { title: 'SQL', meta: 'INSERT', pill: 'INSERT', lines: ['INSERT INTO', '  cds.outbox.Messages', ['target', "'yourService'"], ['attempts', '0']] };
  push({ at: 'store', token: msg, notes: { store: 'Stores, doesn\'t send' }, tables: T([]), file: 'code', code: ['await qd_srv.emit'],
    cap: 'The queued service doesn\'t call <code>yourService</code> now. The message is only stored for later processing.' });
  push({ at: 'db', token: insert, tables: T([row(0)], { fresh: [ID] }), file: 'entity', code: ['entity Messages'],
    cap: 'The to-be-emitted message is stored in a database table, <code>cds.outbox.Messages</code>, within the current transaction. Your <code>await</code> is done.' });

  if (k === 'rollback') {
    push({ at: 'db', token: { title: 'ROLLBACK', meta: 'transaction', pill: 'rollback', lines: ['the transaction fails', 'the INSERT is undone'] }, tables: T([row(0)], { struck: [ID] }), file: 'entity', code: ['entity Messages'],
      dim: ['dispatch', 'target'], notes: { dispatch: 'Nothing to read', target: 'Never called' },
      cap: 'Your transaction fails and rolls back. The message was stored within it, so it goes too: nothing is ever dispatched, and <code>yourService</code> never hears about it.' });
    return S;
  }

  push({ at: 'db', token: { title: 'COMMIT', meta: 'transaction', pill: 'commit', lines: ['the transaction succeeds'] }, tables: T([row(0)], { hi: [ID] }), file: 'config', code: ['"persistent-queue"'],
    cap: 'Your transaction succeeds. The persistent queue is the default configuration.' });

  const read = (n, attempts, err) => push({ at: 'db:back', route: n > 1 ? 'direct' : undefined,
    token: { ...msg, title: 'read', meta: `attempt ${n}`, pill: `attempt ${n}`, lines: [...msg.lines, ['attempts', String(attempts)]] },
    tables: T([row(attempts, err)], { hi: [ID] }), file: 'entity', code: ['attempts : Integer'],
    cap: n === 1 ? 'Once the transaction succeeds, the messages are read from the database table and dispatched.'
      : `The system retries the message after an exponentially increasing delay${n > 2 ? ', longer than the last one' : ''}, and reads it again.` });
  const handle = (n, outcome, attempts, err) => push({ at: 'target',
    token: outcome === 'ok' ? { title: 'result', meta: `attempt ${n}`, pill: 'done', lines: ['someEvent processed'] }
      : { title: outcome === 'unrec' ? 'unrecoverable' : 'fails', meta: `attempt ${n}`, pill: 'fails', lines: outcome === 'unrec' ? [ERR, ['unrecoverable', 'true']] : [ERR], em: outcome === 'unrec' ? [1] : [] },
    active: ['dispatch', 'target'], notes: { dispatch: `Attempt ${n}`, target: outcome === 'ok' ? 'Succeeds' : 'Fails' }, tables: T([row(attempts, err)]), file: 'code', code: ['await qd_srv.emit'],
    cap: outcome === 'ok' ? `The processor dispatches it to <code>yourService</code>, which handles <code>someEvent</code> successfully${n > 1 ? ' this time' : ''}. There is only one active message processor per service, tenant, app instance, and message.`
      : outcome === 'unrec' ? 'The processor dispatches it, and the emit fails with an error that has <code>unrecoverable = true</code> set on the error object.'
        : `The processor dispatches it to <code>yourService</code>, and processing fails${n > 1 ? ' again' : ''}.` });
  const update = (from, to, extra = {}) => push({ at: 'dispatch', route: 'direct',
    token: { title: 'UPDATE', meta: `attempts ${to}`, pill: `attempts ${to}`, lines: extra.lines ?? ['UPDATE cds.outbox.Messages', ['attempts', String(to)], ['lastError', `'${ERR}'`]] },
    notes: { dispatch: 'Records the failure' }, tables: T([row(to, ERR)], { cells: { [ID]: from === 0 ? ['attempts', 'lastError'] : ['attempts'] }, old: { [ID]: { attempts: from } } }),
    file: extra.file ?? 'entity', code: extra.code ?? ['attempts : Integer'], cap: extra.cap });

  read(1, 0, '');
  if (k === 'ok') handle(1, 'ok', 0, '');
  if (k === 'twice') {
    handle(1, 'fail', 0, '');
    update(0, 1, { file: 'config', code: ['"storeLastError": true'], cap: 'Processing failed. The message stays in the table: its <code>attempts</code> go up, and with <code>storeLastError</code> the error information of the last failed emit is stored.' });
    read(2, 1, ERR);
    handle(2, 'fail', 1, ERR);
    update(1, 2, { cap: 'Failed again: <code>attempts</code> is now 2, still well below <code>maxAttempts</code>.' });
    read(3, 2, ERR);
    handle(3, 'ok', 2, ERR);
  }
  if (k === 'always') {
    handle(1, 'fail', 0, '');
    update(0, 1, { file: 'config', code: ['"storeLastError": true'], cap: 'Processing failed. The message stays in the table: its <code>attempts</code> go up, and the error of the last failed emit is stored.' });
    update(1, 20, { lines: ['retries 2 to 20', 'fail too', ['attempts', '20']], file: 'config', code: ['"maxAttempts": 20'],
      cap: 'Every retry fails, each after a longer delay. <code>maxAttempts</code>, 20 by default, is the number of unsuccessful emits until the message is considered unprocessable.' });
  }
  if (k === 'unrec') {
    handle(1, 'unrec', 0, '');
    update(0, 20, { lines: ['UPDATE cds.outbox.Messages', ['attempts', '20 = maxAttempts'], ['lastError', `'${ERR}'`]], file: 'config', code: ['"maxAttempts": 20'],
      cap: 'For an unrecoverable error, the message is updated and the <code>attempts</code> field is set to <code>maxAttempts</code> to prevent further processing. No retries.' });
  }

  if (k === 'ok' || k === 'twice') {
    const a = k === 'ok' ? 0 : 2;
    push({ at: 'dispatch', route: 'direct', token: { title: 'DELETE', meta: 'processed', pill: 'DELETE', lines: ['DELETE FROM', '  cds.outbox.Messages', `  where ID = '${ID}'`] }, notes: { dispatch: 'Deletes the message' },
      tables: T([row(a, a ? ERR : '')], { struck: [ID] }), file: 'entity', code: ['entity Messages'],
      cap: 'Processing was successful, so the respective message is deleted from the database table.' });
    push({ at: 'app:back', route: 'direct', token: { title: 'someEvent/#succeeded', meta: 'data', pill: '#succeeded', lines: ['data: the result of', 'the event processor'] }, tables: T([]), file: 'code', code: ["srv.after('someEvent/#succeeded'", "console.log('Message successfully"],
      cap: 'Once a message has been successfully processed, it triggers the <code>&lt;event&gt;/#succeeded</code> handlers. The table is empty again.' });
  } else {
    push({ at: 'app:back', route: 'direct', token: { title: 'someEvent/#failed', meta: 'data', pill: '#failed', lines: ['data: the error from', 'the event processor'] }, tables: T([row(20, ERR)], { hi: [ID] }), file: 'code', code: ["srv.after('someEvent/#failed'", "console.log('Message could not"],
      notes: { dispatch: 'Ignores it now' },
      cap: 'Once the maximum retry count is reached, <code>&lt;event&gt;/#failed</code> handlers run. The message is ignored for processing and remains in the table, which therefore also acts as a dead letter queue.' });
  }
  return S;
}

const CASES = ['ok', 'twice', 'always', 'unrec', 'rollback', 'memory'];

export function mountQueued(stage) {
  const choices = stage.querySelector('#qd-choices');
  const flow = new Flow(stage.querySelector('#qd-flow'), { actors: ACTORS, label: 'A message through the queue to yourService' });
  const S = Object.fromEntries(CASES.map((k) => [k, steps(k)]));
  let k = 'twice';
  const code = codePanel(stage.querySelector('#qd-code'), [
    { id: 'code', label: 'your code', lang: 'js', code: CODE },
    { id: 'config', label: 'package.json', lang: 'js', code: PERSISTENT },
    { id: 'entity', label: 'cds.outbox.Messages', lang: 'cds', code: ENTITY },
  ], { label: 'Code, configuration and the messages table' });
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Message through the queue' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    code.setCode('config', k === 'memory' ? MEMORY : PERSISTENT);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#qd-flow'));
  }
}
