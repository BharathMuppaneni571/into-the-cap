// Scene: one message through cds.queued as an actor flow. Your code emits on the queued
// service; the persistent queue stores the message in cds.outbox.Messages within the current
// transaction; once that succeeds, the message is read and dispatched to yourService; it is
// deleted on success, retried with its attempts counted on failure, and left in the table as
// a dead letter after maxAttempts. Code, configuration and behaviour follow capire, node.js/event-queues and guides/events/event-queues.
// One simulate(cfg) drives the scenario buttons and the lab.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/event-queues';
const GUIDE = 'https://cap.cloud.sap/docs/guides/events/event-queues';
const jsLit = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : JSON.stringify(v)}`).join(', ')} }`;
const codeFor = (c) => `const srv = await cds.connect.to('yourService')
const qd_srv = cds.queued(srv)
await qd_srv.emit('${c.event}', ${jsLit(c.data)}) // persisted, dispatched async

srv.after('${c.event}/#succeeded', (data, req) => {
  // \`data\` is the result of the event processor
  console.log('Message successfully processed:', data)
})
srv.after('${c.event}/#failed', (data, req) => {
  // \`data\` is the error from the event processor
  console.log('Message could not be processed:', data)
})`;

const configFor = (c) => `{
  "requires": {
    "queue": {
      "maxAttempts": ${c.maxAttempts},
      "timeout": "1h"
    }
  }
}`;

// capire's triage query (node.js/event-queues, Troubleshooting)
const INSPECT = `const db = await cds.connect.to('db')
const messages = await SELECT.from('cds.outbox.Messages')
  .columns('ID', 'target', 'status', 'attempts', 'lastAttemptTimestamp', 'lastError')
  .orderBy('timestamp desc')`;
const TBL = "SELECT.from('cds.outbox.Messages')";
const COLS = ".columns('ID'";

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'srv/handlers.js', outCaption: 'Emits a message', inCaption: 'Callback runs', grow: 1.15, min: 210,
    info: { what: 'Your code wraps <code>yourService</code> with <code>cds.queued</code> and emits an event on the queued proxy. You still <code>await</code> the emit, but it returns once the message is stored, not once it is processed.',
      like: 'Dropping a letter in the post box. You walk away at once; the post office delivers it later.',
      capire: 'Wrap a non-database service in <code>cds.queued()</code> to obtain a queued proxy.',
      code: "const srv = await cds.connect.to('yourService')\nconst qd_srv = cds.queued(srv)\nawait qd_srv.emit('someEvent', { some: 'message' }) // persisted, dispatched async", href: `${CAPIRE}#queueing-a-service` } },
  { id: 'q', kind: 'service', title: 'cds.queued (srv)', sub: 'qd_srv, the queue', grow: 2.2,
    info: { what: 'The queued proxy of <code>yourService</code>. It doesn\'t call the service right away: it persists the message, dispatches it after commit, and retries if processing fails.',
      like: 'A post office: it takes your letter, keeps it safe, and tries again if nobody answers the door.',
      capire: 'All <code>emit</code> / <code>send</code> / <code>run</code> calls on the proxy are persisted in the current transaction and dispatched after commit:', href: `${CAPIRE}#queueing-a-service` },
    stations: [
      { id: 'store', title: 'emit', code: 'stores, sends later', does: 'Stores the message in your transaction',
        info: { what: 'The emit only stores the message: it goes into a database table in the same transaction as your other changes.',
          like: 'The counter clerk who takes your letter and files it, together with the rest of your paperwork.',
          capire: 'The persistent queue is enabled by default. Messages are stored in the <code>cds.outbox.Messages</code> table within the current transaction.', href: `${CAPIRE}#configuration` } },
      { id: 'dispatch', title: 'runner', code: 'reads, dispatches', lane: 'out', does: 'Dispatches after commit, retries on failure',
        info: { what: 'After commit, a background runner reads the message and dispatches it. If processing fails, the message is retried, each time after a longer delay.',
          like: 'The postman: if nobody opens, he notes it down and comes back later, waiting longer each time.',
          capire: 'When processing fails, the system retries the message with exponentially increasing delays.', href: `${GUIDE}#error-handling` } },
      { id: 'target', title: 'yourService', code: "on 'someEvent'", lane: 'out', does: 'Handles the event, or fails',
        info: { what: 'The real service that handles the event. It may succeed, fail, or fail with an error marked as unrecoverable, which stops any further tries.',
          like: 'The person the letter is for. They may sign for it, be out, or refuse it for good.',
          capire: 'These messages are immediately moved to the dead letter queue without further retries.', code: "} catch (e) {\n  if (e.code >= 400 && e.code < 500) {\n    // semantic error — don't retry\n    e.unrecoverable = true\n  }\n  throw e\n}", href: `${GUIDE}#error-handling` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'current transaction', grow: 1.6, min: 280, inCaption: 'SQL in', outCaption: 'Message out',
    info: { what: 'Your app\'s database. The persistent queue keeps its messages here, so a stored message survives until it is processed.', like: 'The post office\'s back room, where letters wait in pigeonholes.' },
    table: { name: 'cds.outbox.Messages', key: 'ID', columns: ['target', 'attempts', 'lastError'], rows: [],
      info: { what: 'The queue\'s table. One row per waiting message; three of its columns are shown. A message that ran out of attempts stays here: a dead letter.',
        like: 'The pigeonholes. A letter leaves when delivered; one that can\'t be delivered stays put.',
        capire: 'The message is deleted (on success) or rescheduled (on failure) in the processing transaction.', code: INSPECT, href: `${GUIDE}#locking` } } },
];

const ID = '7c1e…';
const row = (attempts, lastError = '') => ({ ID, target: 'yourService', attempts, lastError });
const ERR = 'Error: …';

function simulate(c) {
  const event = String(c.event ?? '').trim();
  if (!/^[A-Za-z][\w]*$/.test(event)) throw new LabError('Give the event a simple name like someEvent.');
  if (/[#/]/.test(String(c.event))) throw new LabError('Use a plain event name; #succeeded and #failed are the callbacks.');
  const data = parseJson(c.payload, 'The message payload');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LabError('The payload must be one JSON object, like { "some": "message" }.');
  if (!Number.isInteger(c.failures) || c.failures < 0 || c.failures > 50) throw new LabError('Set how often yourService fails to a whole number from 0 to 50.');
  if (!Number.isInteger(c.maxAttempts) || c.maxAttempts < 1 || c.maxAttempts > 50) throw new LabError('Set maxAttempts to a whole number from 1 to 50. capire\'s default is 10.');
  if (c.unrec && c.failures === 0) throw new LabError('An unrecoverable error needs a failure: set "yourService fails" to 1 or more.');
  const M = c.maxAttempts;
  const cfg = { ...c, event, data };
  const S = [];
  const T = (rows, x = {}) => ({ db: { rows, empty: 'No messages', ...x } });
  const dataLine = jsLit(data);
  const msg = { title: 'message', meta: `'${event}'`, pill: event, lines: [['event', `'${event}'`], ['data', dataLine]] };
  const sentG = { app: { title: 'Emitted', meta: 'await done', lines: ['qd_srv.emit (', `  '${event}', …)`] } };
  const push = (o) => S.push({ ghosts: sentG, ...o });
  const emitLine = 'await qd_srv.emit';

  S.push({ at: 'app', token: { title: 'emit', meta: 'qd_srv', pill: 'emit', lines: ['qd_srv.emit (', `  '${event}',`, `  ${dataLine})`] }, tables: T([]), file: 'code', code: [emitLine],
    cap: `<code>cds.queued(srv)</code> gives a queued proxy of <code>yourService</code>. Your code emits <code>${event}</code> on it, and still awaits it: the write has to stay inside the transaction.`,
    simple: 'Your code drops a message in the post box for yourService and carries on.' });

  const insert = { title: 'SQL', meta: 'INSERT', pill: 'INSERT', lines: ['INSERT INTO', '  cds.outbox.Messages', ['target', "'yourService'"], ['attempts', '0']] };
  push({ at: 'store', token: msg, notes: { store: 'Stores, doesn\'t send' }, tables: T([]), file: 'code', code: [emitLine],
    cap: 'The queued proxy doesn\'t call <code>yourService</code> now. The call is persisted in the current transaction and dispatched after commit.', simple: 'The post office takes the message but doesn\'t deliver it yet.' });
  push({ at: 'db', token: insert, tables: T([row(0)], { fresh: [ID] }), file: 'entity', code: [TBL],
    cap: 'Messages are stored in the <code>cds.outbox.Messages</code> table within the current transaction. Your <code>await</code> is done.',
    simple: 'The message is written into the queue\'s table, together with the rest of your work.' });

  if (c.rollback) {
    push({ at: 'db', token: { title: 'ROLLBACK', meta: 'transaction', pill: 'rollback', lines: ['the transaction fails', 'the INSERT is undone'] }, tables: T([row(0)], { struck: [ID] }), file: 'entity', code: [TBL],
      dim: ['dispatch', 'target'], notes: { dispatch: 'Nothing to read', target: 'Never called' },
      cap: 'Your transaction rolls back. The message was written in it, so it goes too. capire: no phantom events, if the transaction rolls back, no message is sent.',
      simple: 'Your work fails and is undone, and the message is undone with it. It is never sent.' });
    return { steps: S, outcome: 'Not sent: transaction rolled back', cfg };
  }

  push({ at: 'db', token: { title: 'COMMIT', meta: 'transaction', pill: 'commit', lines: ['the transaction commits'] }, tables: T([row(0)], { hi: [ID] }), file: 'config', code: ['"queue"'],
    cap: 'Your transaction commits. The persistent queue is enabled by default; <code>cds.requires.queue</code> is only needed for tuning.', simple: 'Your work is saved, and the message with it.' });

  const read = (n, attempts, err) => push({ at: 'db:back', route: n > 1 ? 'direct' : undefined,
    token: { ...msg, title: 'read', meta: `attempt ${n}`, pill: `attempt ${n}`, lines: [...msg.lines, ['attempts', String(attempts)], ['status', "'processing'"]] },
    tables: T([row(attempts, err)], { hi: [ID] }), file: 'entity', code: [COLS],
    cap: n === 1 ? 'Once the transaction commits, a background runner reads pending messages and dispatches them. It sets the message\'s <code>status</code> to <code>processing</code>, so other runners skip it.'
      : `The system retries the message with an exponentially increasing delay${n > 2 ? ', longer than the last one' : ''}, and the runner picks it up again.`,
    simple: n === 1 ? 'Now the message is taken out of the table to be delivered.' : `After waiting${n > 2 ? ' even longer' : ' a while'}, the post office tries again: attempt ${n}.` });
  const handle = (n, outcome, attempts, err) => push({ at: 'target',
    token: outcome === 'ok' ? { title: 'result', meta: `attempt ${n}`, pill: 'done', lines: [`${event} processed`] }
      : { title: outcome === 'unrec' ? 'unrecoverable' : 'fails', meta: `attempt ${n}`, pill: 'fails', lines: outcome === 'unrec' ? [ERR, ['unrecoverable', 'true']] : [ERR], em: outcome === 'unrec' ? [1] : [] },
    active: ['dispatch', 'target'], notes: { dispatch: `Attempt ${n}`, target: outcome === 'ok' ? 'Succeeds' : 'Fails' }, tables: T([row(attempts, err)]), file: 'code', code: [emitLine],
    cap: outcome === 'ok' ? `The runner dispatches it to <code>yourService</code>, which handles <code>${event}</code> successfully${n > 1 ? ' this time' : ''}.`
      : outcome === 'unrec' ? `The runner dispatches it, and processing fails with an error that has <code>unrecoverable = true</code>${n > 1 ? `, on attempt ${n}` : ''}.`
        : `The runner dispatches it to <code>yourService</code>, and processing fails${n > 1 ? ' again' : ''}.`,
    simple: outcome === 'ok' ? 'yourService handles the message. Delivered!' : outcome === 'unrec' ? 'yourService fails, and says it will never work.' : `yourService fails to handle it${n > 1 ? ' again' : ''}.` });
  const update = (from, to, extra = {}) => push({ at: 'dispatch', route: 'direct',
    token: { title: 'reschedule', meta: `attempts ${to}`, pill: `attempts ${to}`, lines: extra.lines ?? ['UPDATE cds.outbox.Messages', ['attempts', String(to)], ['lastError', `'${ERR}'`]] },
    notes: { dispatch: 'Records the failure' }, tables: T([row(to, ERR)], { cells: { [ID]: from === 0 ? ['attempts', 'lastError'] : ['attempts'] }, old: { [ID]: { attempts: from } } }),
    file: extra.file ?? 'entity', code: extra.code ?? [COLS], cap: extra.cap, simple: extra.simple });

  const f = c.failures;
  let outcome;
  let deadAt = M;
  read(1, 0, '');
  if (c.unrec) {
    // f-1 ordinary failures, then the unrecoverable one (if it comes before maxAttempts)
    const ordinary = Math.min(f - 1, M);
    let a = 0;
    for (let n = 1; n <= ordinary; n++) {
      if (n > 1) read(n, a, ERR);
      handle(n, 'fail', a, a ? ERR : '');
      update(a, n, { cap: `Processing failed. The message is rescheduled in the processing transaction: it stays in the table, with <code>attempts</code> at ${n}.`, simple: `The failure is noted: ${n} attempt${n > 1 ? 's' : ''} so far.` });
      a = n;
      if (n >= 3 && ordinary > 3) break;
    }
    if (a < ordinary) {
      update(a, ordinary, { lines: [`retries ${a + 1} to ${ordinary}`, 'fail too', ['attempts', String(ordinary)]], cap: `Retries ${a + 1} to ${ordinary} fail too, each after a longer delay.`, simple: `More tries, all failing: ${ordinary} attempts so far.` });
      a = ordinary;
    }
    if (a >= M) {
      outcome = `Dead letter: ${M} of ${M} attempts failed`;
    } else {
      if (a > 0) read(a + 1, a, ERR);
      handle(a + 1, 'unrec', a, a ? ERR : '');
      push({ at: 'dispatch', route: 'direct', token: { title: 'dead letter', meta: 'no retry', pill: 'dead letter', lines: ['moved to the', 'dead letter queue', 'no further retries'] },
        notes: { dispatch: 'Stops retrying' }, tables: T([row(a, ERR)], { hi: [ID] }), file: 'code', code: [emitLine],
        cap: 'Errors marked as unrecoverable are immediately moved to the dead letter queue without further retries. The row stays in <code>cds.outbox.Messages</code> with its error information.',
        simple: 'The post office gives up at once and keeps the message aside as dead.' });
      deadAt = a;
      outcome = 'Dead letter: unrecoverable error';
    }
  } else {
    const fails = Math.min(f, M);
    let a = 0;
    for (let n = 1; n <= fails; n++) {
      if (n > 1) read(n, a, ERR);
      handle(n, 'fail', a, a ? ERR : '');
      update(a, n, { file: n === M ? 'config' : 'entity', code: n === M ? ['"maxAttempts"'] : [COLS],
        cap: n === 1 ? 'Processing failed. The message is rescheduled in the processing transaction: it stays in the table, its <code>attempts</code> go up and the error is kept in <code>lastError</code>.'
          : n >= M ? `Failed again: <code>attempts</code> reaches ${M}, the <code>maxAttempts</code>: maximum retries before a message becomes a dead letter.`
            : `Failed again: <code>attempts</code> is now ${n}, below <code>maxAttempts</code> (${M}).`,
        simple: n >= M ? `That was the last allowed try: ${M} failures.` : `The failure is noted: ${n} attempt${n > 1 ? 's' : ''} so far.` });
      a = n;
      if (n >= 2 && fails > 3 && n < fails - 1) break;
    }
    if (a < fails) {
      update(a, fails, { lines: [`retries ${a + 1} to ${fails}`, 'fail too', ['attempts', String(fails)]], file: fails >= M ? 'config' : 'entity', code: fails >= M ? ['"maxAttempts"'] : [COLS],
        cap: `Retries ${a + 1} to ${fails} fail too, each after a longer delay.${fails >= M ? ` <code>maxAttempts</code>, ${M} here, is the maximum number of retries before a message becomes a dead letter.` : ''}`,
        simple: `More tries, each after a longer wait, and all of them fail: ${fails} attempts.` });
      a = fails;
    }
    if (f >= M) outcome = `Dead letter: ${M} of ${M} attempts failed`;
    else {
      if (f > 0) read(f + 1, f, ERR);
      handle(f + 1, 'ok', f, f ? ERR : '');
      outcome = `Done: processed on attempt ${f + 1}`;
    }
  }

  if (outcome.startsWith('Done')) {
    push({ at: 'dispatch', route: 'direct', token: { title: 'DELETE', meta: 'processed', pill: 'DELETE', lines: ['DELETE FROM', '  cds.outbox.Messages', `  where ID = '${ID}'`] }, notes: { dispatch: 'Deletes the message' },
      tables: T([row(f, f ? ERR : '')], { struck: [ID] }), file: 'entity', code: [TBL],
      cap: 'Processing succeeded, so the message is deleted in the processing transaction.', simple: 'Delivered, so the message is taken out of the table.' });
    push({ at: 'app:back', route: 'direct', token: { title: `${event}/#succeeded`, meta: 'data', pill: '#succeeded', lines: ['data: the result of', 'the event processor'] }, tables: T([]), file: 'code', code: [`srv.after('${event}/#succeeded'`, "console.log('Message successfully"],
      cap: 'Once a queued message has been successfully processed, the runtime emits <code>&lt;event&gt;/#succeeded</code> on the same service. The table is empty again.', simple: 'Your "it worked" handler runs. The table is empty again.' });
  } else {
    push({ at: 'app:back', route: 'direct', token: { title: `${event}/#failed`, meta: 'data', pill: '#failed', lines: ['data: the error from', 'the event processor'] }, tables: T([row(deadAt, ERR)], { hi: [ID] }), file: 'code', code: [`srv.after('${event}/#failed'`, "console.log('Message could not"],
      notes: { dispatch: 'Leaves it alone' },
      cap: 'When a message becomes a dead letter, the runtime emits <code>&lt;event&gt;/#failed</code>. Dead letters remain in the <code>cds.outbox.Messages</code> table with their error information intact, until you revive or delete them.',
      simple: 'Your "it failed" handler runs. The message stays in the table as a dead letter, and nobody tries again.' });
  }
  return { steps: S, outcome, cfg };
}

const DEF = { event: 'someEvent', payload: '{ "some": "message" }', failures: 2, maxAttempts: 10, unrec: false, rollback: false };
const CASES = {
  ok: { ...DEF, failures: 0 },
  twice: { ...DEF },
  always: { ...DEF, failures: 10 },
  unrec: { ...DEF, failures: 1, unrec: true },
  rollback: { ...DEF, failures: 0, rollback: true },
  three: { ...DEF, failures: 3, maxAttempts: 3 },
};
const PRESETS = [
  { label: 'Succeeds first time', values: { failures: 0 }, expect: 'Done: processed on attempt 1', note: 'Stored, committed, dispatched, deleted.' },
  { label: 'Fails twice', values: {}, expect: 'Done: processed on attempt 3', note: 'Two retries after increasing delays, then success: the row is deleted.' },
  { label: 'maxAttempts 3, fails 3', values: { failures: 3, maxAttempts: 3 }, expect: 'Dead letter: 3 of 3 attempts failed', note: 'At <code>maxAttempts</code> the message becomes a dead letter and remains in the table.' },
  { label: 'Always fails, default', values: { failures: 10 }, expect: 'Dead letter: 10 of 10 attempts failed', note: 'capire\'s default <code>maxAttempts</code> is 10.' },
  { label: 'Unrecoverable error', values: { failures: 1, unrec: true }, expect: 'Dead letter: unrecoverable error', note: 'Moved to the dead letter queue at once, without further retries.' },
  { label: 'Transaction rolls back', values: { failures: 0, rollback: true }, expect: 'Not sent: transaction rolled back', note: 'No phantom events: the message was written in the same transaction.' },
  { label: 'Unrecoverable on try 3', values: { failures: 3, unrec: true }, expect: 'Dead letter: unrecoverable error', note: 'Two ordinary failures are retried; the unrecoverable third one stops it.' },
];

export function mountQueued(stage) {
  const choices = stage.querySelector('#qd-choices');
  const flow = new Flow(stage.querySelector('#qd-flow'), { actors: ACTORS, label: 'A message through the queue to yourService' });
  const S = Object.fromEntries(Object.entries(CASES).map(([k, c]) => [k, simulate(c)]));
  let steps = S.twice.steps;
  const code = codePanel(stage.querySelector('#qd-code'), [
    { id: 'code', label: 'your code', lang: 'js', code: codeFor(S.twice.cfg) },
    { id: 'config', label: 'package.json', lang: 'js', code: configFor(S.twice.cfg) },
    { id: 'entity', label: 'inspect the queue', lang: 'js', code: INSPECT },
  ], { label: 'Code, configuration and the messages table' });
  flow.reserve(Object.values(S).flatMap((x) => x.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Message through the queue' });
  const setFiles = (cfg) => { code.setCode('code', codeFor(cfg)); code.setCode('config', configFor(cfg)); };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const r = S[b.dataset.sc];
    steps = r.steps;
    setFiles(r.cfg);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the message, the failures and the queue settings',
    intro: 'Edit the event and its payload, say how often <code>yourService</code> fails, and set the queue\'s options. Run it to watch the row in <code>cds.outbox.Messages</code>.',
    fields: [
      { id: 'event', label: 'Event name', type: 'text' },
      { id: 'payload', label: 'Payload (JSON)', type: 'json', rows: 2, wide: true },
      { id: 'failures', label: 'yourService fails, then succeeds', type: 'number', hint: 'Number of failures before success' },
      { id: 'maxAttempts', label: 'maxAttempts', type: 'number', hint: 'capire\'s default: 10' },
      { id: 'unrec', label: 'Last failure has <code>unrecoverable = true</code>', type: 'toggle' },
      { id: 'rollback', label: 'Your transaction rolls back', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'qd-three', title: 'Give up after three tries',
        task: '<code>yourService</code> fails 5 times. Configure the queue so the message becomes a dead letter after its third failed attempt.',
        start: { failures: 5 },
        outcome: 'Dead letter: 3 of 3 attempts failed',
        hint: 'One option in <code>cds.requires.queue</code> sets the maximum retries before a message becomes a dead letter.',
        solution: { maxAttempts: 3 },
        done: 'capire: <code>maxAttempts</code>, default <code>10</code>, is the maximum retries before a message becomes a dead letter. Dead letters remain in <code>cds.outbox.Messages</code>.' },
      { id: 'qd-stop', title: 'Stop retrying a 4xx',
        task: 'The second failure is a permanent client error. Make the queue stop right there, instead of retrying up to <code>maxAttempts</code>.',
        start: { failures: 2, unrec: false },
        outcome: 'Dead letter: unrecoverable error',
        check: (v) => (v.failures === 2 ? true : 'Keep the two failures; mark the last one instead.'),
        hint: 'Mark your own errors with a flag on the error object.',
        solution: { unrec: true },
        done: 'capire: to mark your own errors as unrecoverable, set <code>e.unrecoverable = true</code>. These messages are immediately moved to the dead letter queue without further retries.' },
      { id: 'qd-phantom', title: 'No phantom event',
        task: 'Make sure <code>yourService</code> is never called, without changing how often it fails.',
        start: { failures: 0, rollback: false },
        outcome: 'Not sent: transaction rolled back',
        check: (v) => (v.failures === 0 ? true : 'Leave "yourService fails" at 0.'),
        hint: 'What happens to the stored message when the surrounding transaction doesn\'t commit?',
        solution: { rollback: true },
        done: 'capire: queued work is written in the same transaction as your business data, so no phantom events: if the transaction rolls back, no message is sent.' },
    ],
    run: simulate,
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setFiles(r.cfg);
      steps = r.steps;
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="twice"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You overwrote <code>requires.db.model</code> and now the <code>cds.outbox.Messages</code> table is missing. What do you add?', options: ['The model path @sap/cds/srv/outbox', 'cds.requires.queue: true'], answer: 0,
      why: 'The most common cause is insufficient model configuration: if you\'ve overwritten <code>requires.db.model</code>, add the outbox model path <code>"@sap/cds/srv/outbox"</code>.' },
    { q: 'Your code emits on a queued service, then your transaction rolls back. What happens to the message?', options: ['It is sent anyway', 'It is rolled back too, and never sent'], answer: 1,
      why: 'Queued work is written in the same transaction as your business data: no phantom events, if the transaction rolls back, no message is sent.' },
    { q: 'Processing keeps failing until <code>maxAttempts</code> is reached. Where is the message now?', options: ['Deleted', 'Still in cds.outbox.Messages, as a dead letter'], answer: 1,
      why: 'Messages that exceed the maximum retry count remain in the <code>cds.outbox.Messages</code> database table with their error information intact, and <code>&lt;event&gt;/#failed</code> is emitted.' },
    { q: 'What is the default <code>maxAttempts</code> of the queue in cds 10?', options: ['10', '20', 'Unlimited'], answer: 0,
      why: 'capire lists <code>maxAttempts</code> with default <code>10</code>: maximum retries before a message becomes a dead letter.' },
    { q: 'How do you stop the retries for one of your own errors?', options: ['Set e.unrecoverable = true before rethrowing', 'Throw it twice'], answer: 0,
      why: 'Errors marked as unrecoverable are immediately moved to the dead letter queue without further retries.' },
    { q: 'You call <code>srv.schedule(\'replicate\', {...}).every(\'10m\')</code> at every server start. How many tasks end up in the queue?', options: ['One per start', 'One: tasks are upserted by event name'], answer: 1,
      why: 'A scheduled task is identified by its event name and exists only once: a subsequent <code>schedule()</code> call with the same name overwrites the previous schedule.' },
    { q: 'What is the unit of trust of an event queue, compared with pub/sub?', options: ['The message broker', 'The database transaction'], answer: 1,
      why: 'Pub/sub: the unit of trust is the broker. Event queues turn a piece of work into a database row that survives commit, restart, and retry: the unit of trust is the database transaction.' },
], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#qd-flow'));
  }
}
