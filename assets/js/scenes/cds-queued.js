// Scene: one message through cds.queued as an actor flow. Your code emits on the queued
// service; the persistent queue stores the message in cds.outbox.Messages within the current
// transaction; once that succeeds, the message is read and dispatched to yourService; it is
// deleted on success, retried with its attempts counted on failure, and left in the table as
// a dead letter after maxAttempts. Code, configuration and behaviour follow capire, node.js/queue.
// One simulate(cfg) drives the scenario buttons and the lab.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/queue';
const jsLit = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : JSON.stringify(v)}`).join(', ')} }`;
const codeFor = (c) => `const srv = await cds.connect.to('yourService')
const qd_srv = cds.queued(srv)
await qd_srv.emit('${c.event}', ${jsLit(c.data)}) // asynchronous

srv.after('${c.event}/#succeeded', (data, req) => {
  // \`data\` is the result of the event processor
  console.log('Message successfully processed:', data)
})
srv.after('${c.event}/#failed', (data, req) => {
  // \`data\` is the error from the event processor
  console.log('Message could not be processed:', data)
})`;

const configFor = (c) => (c.kind === 'memory' ? `{
  "requires": {
    "queue": {
      "kind": "in-memory-queue"
    }
  }
}` : `{
  "requires": {
    "queue": {
      "kind": "persistent-queue",
      "maxAttempts": ${c.maxAttempts},
      "storeLastError": ${c.storeLastError},
      "legacyLocking": true,
      "timeout": "1h"
    }
  }
}`);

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
  { id: 'app', kind: 'app', title: 'Your code', sub: 'srv/handlers.js', outCaption: 'Emits a message', inCaption: 'Callback runs', grow: 1.15, min: 210,
    info: { what: 'Your code wraps <code>yourService</code> with <code>cds.queued</code> and emits an event on the wrapper. The emit is asynchronous: it returns once the message is safely stored, not once it is processed.',
      like: 'Dropping a letter in the post box. You walk away at once; the post office delivers it later.',
      capire: 'Programmatically, you can get the queued service as follows:',
      code: "const srv = await cds.connect.to('yourService')\nconst qd_srv = cds.queued(srv)\nawait qd_srv.emit('someEvent', { some: 'message' }) // asynchronous", href: `${CAPIRE}#queueing-a-service` } },
  { id: 'q', kind: 'service', title: 'cds.queued (srv)', sub: 'qd_srv, the queue', grow: 2.2,
    info: { what: 'The queued version of <code>yourService</code>. It doesn\'t call the service right away: it stores the message, sends it later, and keeps trying if sending fails.',
      like: 'A post office: it takes your letter, keeps it safe, and tries again if nobody answers the door.', href: CAPIRE },
    stations: [
      { id: 'store', title: 'emit', code: 'stores, sends later',
        info: { what: 'The emit only stores the message. With the persistent queue, it goes into a database table in the same transaction as your other changes; with the in-memory queue, it is kept in memory.',
          like: 'The counter clerk who takes your letter and files it, together with the rest of your paperwork.',
          capire: 'the to-be-emitted message is stored in a database table within the current transaction', href: `${CAPIRE}#persistent-queue` } },
      { id: 'dispatch', title: 'processor', code: 'reads, dispatches', lane: 'out',
        info: { what: 'Once your transaction succeeds, the processor reads the message and dispatches it. If processing fails, it records the attempt and tries again later, each time waiting longer.',
          like: 'The postman: if nobody opens, he notes it down and comes back later, waiting longer each time.',
          capire: 'If processing failed, the system retries the message after exponentially increasing delays.', href: `${CAPIRE}#persistent-queue` } },
      { id: 'target', title: 'yourService', code: "on 'someEvent'", lane: 'out',
        info: { what: 'The real service that handles the event. It may succeed, fail, or fail with an error marked as unrecoverable, which stops any further tries.',
          like: 'The person the letter is for. They may sign for it, be out, or refuse it for good.',
          capire: 'To mark your own errors as unrecoverable, you can set unrecoverable = true on the error object.', href: `${CAPIRE}#unrecoverable-errors` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'current transaction', grow: 1.6, min: 280, inCaption: 'SQL in', outCaption: 'Message out',
    info: { what: 'Your app\'s database. The persistent queue keeps its messages here, so a stored message survives until it is processed.', like: 'The post office\'s back room, where letters wait in pigeonholes.' },
    table: { name: 'cds.outbox.Messages', key: 'ID', columns: ['target', 'attempts', 'lastError'], rows: [],
      info: { what: 'The queue\'s table. One row per waiting message; three of its columns are shown. A message that ran out of attempts stays here: a dead letter.',
        like: 'The pigeonholes. A letter leaves when delivered; one that can\'t be delivered stays put.',
        capire: 'If processing was successful, the respective message is deleted from the database table.', code: ENTITY, href: `${CAPIRE}#persistent-queue` } } },
];

const ID = '7c1e…';
const row = (attempts, lastError = '') => ({ ID, target: 'yourService', attempts, lastError });
const ERR = 'Error: …';

function simulate(c) {
  const event = String(c.event ?? '').trim();
  if (!/^[A-Za-z][\w]*$/.test(event)) throw new LabError('Give the event a simple name like someEvent.');
  const data = parseJson(c.payload, 'The message payload');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LabError('The payload must be one JSON object, like { "some": "message" }.');
  const memory = c.kind === 'memory';
  if (!Number.isInteger(c.failures) || c.failures < 0 || c.failures > 50) throw new LabError('Set how often yourService fails to a whole number from 0 to 50.');
  if (!memory && (!Number.isInteger(c.maxAttempts) || c.maxAttempts < 1 || c.maxAttempts > 50)) throw new LabError('Set maxAttempts to a whole number from 1 to 50. capire\'s default is 20.');
  if (c.unrec && memory) throw new LabError('Unrecoverable errors stop the persistent queue\'s retries. The in-memory queue has no retry at all: switch the error off or pick the persistent queue.');
  if (c.unrec && c.failures === 0) throw new LabError('An unrecoverable error needs a failure: set "yourService fails" to 1 or more.');
  const M = c.maxAttempts;
  const keep = (s) => (c.storeLastError ? s : '');
  const cfg = { ...c, event, data };
  const S = [];
  const T = (rows, x = {}) => ({ db: { rows, empty: memory ? 'Not used by the in-memory queue' : 'No messages', ...x } });
  const dataLine = jsLit(data);
  const msg = { title: 'message', meta: `'${event}'`, pill: event, lines: [['event', `'${event}'`], ['data', dataLine]] };
  const sentG = { app: { title: 'Emitted', meta: 'await done', lines: ['qd_srv.emit (', `  '${event}', …)`] } };
  const push = (o) => S.push({ ghosts: sentG, ...o });
  const emitLine = 'await qd_srv.emit';

  S.push({ at: 'app', token: { title: 'emit', meta: 'qd_srv', pill: 'emit', lines: ['qd_srv.emit (', `  '${event}',`, `  ${dataLine})`] }, tables: T([]), file: 'code', code: [emitLine],
    cap: `<code>cds.queued(srv)</code> returns a queued version of <code>yourService</code>. Your code emits <code>${event}</code> on it: you still await it, but the emit is asynchronous.`,
    simple: 'Your code drops a message in the post box for yourService and carries on.' });

  if (memory) {
    push({ at: 'store', token: msg, notes: { store: 'Kept in memory' }, tables: T([]), file: 'config', code: ['"in-memory-queue"'],
      cap: 'With the in-memory queue, messages are emitted only after the current transaction is successfully committed. Until then, they are only kept in memory: nothing goes to the database.',
      simple: 'The message is only kept in memory until your work is saved.' });
    if (c.rollback) {
      push({ at: 'store', token: { ...msg, title: 'rollback', meta: 'transaction', lines: ['transaction rolled back', 'message never emitted'] }, notes: { store: 'Transaction failed' }, dim: ['dispatch', 'target'], tables: T([]), file: 'config', code: ['"in-memory-queue"'],
        cap: 'Your transaction fails, so it is never successfully committed, and the kept message is never emitted.', simple: 'Your work wasn\'t saved, so the message is never sent.' });
      return { steps: S, outcome: 'Not sent: transaction rolled back', cfg };
    }
    push({ at: 'store', token: { ...msg, title: 'commit', meta: 'transaction', lines: ['transaction committed', 'now emit the message'] }, notes: { store: 'Transaction committed' }, tables: T([]), file: 'config', code: ['"in-memory-queue"'],
      cap: 'The transaction commits, so the kept message is emitted now.', simple: 'Your work is saved, so now the message is sent.' });
    if (c.failures > 0) {
      push({ at: 'target', route: 'direct', token: { title: 'fails', meta: 'attempt 1', pill: 'fails', lines: [ERR] }, notes: { target: 'Fails' }, dim: ['dispatch'], tables: T([]), file: 'code', code: [emitLine],
        cap: `<code>yourService</code> fails to process <code>${event}</code>.`, simple: 'yourService fails to handle it.' });
      push({ at: 'target', token: { title: 'lost', meta: 'no retry', pill: 'lost', lines: ['message lost', 'no retry, no table row'] }, notes: { target: 'Failed' }, dim: ['dispatch'], tables: T([]), file: 'config', code: ['"in-memory-queue"'],
        cap: 'There\'s no retry mechanism in the in-memory queue: the message is lost if the emit fails. The persistent queue, the default, avoids exactly this.', simple: 'Nobody tries again: the message is simply lost.' });
      return { steps: S, outcome: 'Lost: no retry in memory', cfg };
    }
    push({ at: 'target', route: 'direct', token: { title: 'result', meta: 'attempt 1', pill: 'done', lines: [`${event} processed`] }, notes: { target: 'Succeeds' }, dim: ['dispatch'], tables: T([]), file: 'code', code: [emitLine],
      cap: `<code>yourService</code> handles <code>${event}</code> successfully. Nothing was ever written to the database.`, simple: 'yourService handles it. All done, and nothing was stored.' });
    return { steps: S, outcome: 'Done: emitted after commit', cfg };
  }

  const insert = { title: 'SQL', meta: 'INSERT', pill: 'INSERT', lines: ['INSERT INTO', '  cds.outbox.Messages', ['target', "'yourService'"], ['attempts', '0']] };
  push({ at: 'store', token: msg, notes: { store: 'Stores, doesn\'t send' }, tables: T([]), file: 'code', code: [emitLine],
    cap: 'The queued service doesn\'t call <code>yourService</code> now. The message is only stored for later processing.', simple: 'The post office takes the message but doesn\'t deliver it yet.' });
  push({ at: 'db', token: insert, tables: T([row(0)], { fresh: [ID] }), file: 'entity', code: ['entity Messages'],
    cap: 'The to-be-emitted message is stored in a database table, <code>cds.outbox.Messages</code>, within the current transaction. Your <code>await</code> is done.',
    simple: 'The message is written into the queue\'s table, together with the rest of your work.' });

  if (c.rollback) {
    push({ at: 'db', token: { title: 'ROLLBACK', meta: 'transaction', pill: 'rollback', lines: ['the transaction fails', 'the INSERT is undone'] }, tables: T([row(0)], { struck: [ID] }), file: 'entity', code: ['entity Messages'],
      dim: ['dispatch', 'target'], notes: { dispatch: 'Nothing to read', target: 'Never called' },
      cap: 'Your transaction fails and rolls back. The message was stored within it, so it goes too: nothing is ever dispatched, and <code>yourService</code> never hears about it.',
      simple: 'Your work fails and is undone, and the message is undone with it. It is never sent.' });
    return { steps: S, outcome: 'Not sent: transaction rolled back', cfg };
  }

  push({ at: 'db', token: { title: 'COMMIT', meta: 'transaction', pill: 'commit', lines: ['the transaction succeeds'] }, tables: T([row(0)], { hi: [ID] }), file: 'config', code: ['"persistent-queue"'],
    cap: 'Your transaction succeeds. The persistent queue is the default configuration.', simple: 'Your work is saved, and the message with it.' });

  const read = (n, attempts, err) => push({ at: 'db:back', route: n > 1 ? 'direct' : undefined,
    token: { ...msg, title: 'read', meta: `attempt ${n}`, pill: `attempt ${n}`, lines: [...msg.lines, ['attempts', String(attempts)]] },
    tables: T([row(attempts, err)], { hi: [ID] }), file: 'entity', code: ['attempts : Integer'],
    cap: n === 1 ? 'Once the transaction succeeds, the messages are read from the database table and dispatched.'
      : `The system retries the message after an exponentially increasing delay${n > 2 ? ', longer than the last one' : ''}, and reads it again.`,
    simple: n === 1 ? 'Now the message is taken out of the table to be delivered.' : `After waiting${n > 2 ? ' even longer' : ' a while'}, the post office tries again: attempt ${n}.` });
  const handle = (n, outcome, attempts, err) => push({ at: 'target',
    token: outcome === 'ok' ? { title: 'result', meta: `attempt ${n}`, pill: 'done', lines: [`${event} processed`] }
      : { title: outcome === 'unrec' ? 'unrecoverable' : 'fails', meta: `attempt ${n}`, pill: 'fails', lines: outcome === 'unrec' ? [ERR, ['unrecoverable', 'true']] : [ERR], em: outcome === 'unrec' ? [1] : [] },
    active: ['dispatch', 'target'], notes: { dispatch: `Attempt ${n}`, target: outcome === 'ok' ? 'Succeeds' : 'Fails' }, tables: T([row(attempts, err)]), file: 'code', code: [emitLine],
    cap: outcome === 'ok' ? `The processor dispatches it to <code>yourService</code>, which handles <code>${event}</code> successfully${n > 1 ? ' this time' : ''}. There is only one active message processor per service, tenant, app instance, and message.`
      : outcome === 'unrec' ? `The processor dispatches it, and the emit fails with an error that has <code>unrecoverable = true</code> set on the error object${n > 1 ? `, on attempt ${n}` : ''}.`
        : `The processor dispatches it to <code>yourService</code>, and processing fails${n > 1 ? ' again' : ''}.`,
    simple: outcome === 'ok' ? 'yourService handles the message. Delivered!' : outcome === 'unrec' ? 'yourService fails, and says it will never work.' : `yourService fails to handle it${n > 1 ? ' again' : ''}.` });
  const update = (from, to, extra = {}) => push({ at: 'dispatch', route: 'direct',
    token: { title: 'UPDATE', meta: `attempts ${to}`, pill: `attempts ${to}`, lines: extra.lines ?? ['UPDATE cds.outbox.Messages', ['attempts', String(to)], ...(c.storeLastError ? [['lastError', `'${ERR}'`]] : [])] },
    notes: { dispatch: 'Records the failure' }, tables: T([row(to, keep(ERR))], { cells: { [ID]: from === 0 && c.storeLastError ? ['attempts', 'lastError'] : ['attempts'] }, old: { [ID]: { attempts: from } } }),
    file: extra.file ?? 'entity', code: extra.code ?? ['attempts : Integer'], cap: extra.cap, simple: extra.simple });

  const f = c.failures;
  let outcome;
  read(1, 0, '');
  if (c.unrec) {
    // f-1 ordinary failures, then the unrecoverable one (if it comes before maxAttempts)
    const ordinary = Math.min(f - 1, M);
    let a = 0;
    for (let n = 1; n <= ordinary; n++) {
      if (n > 1) read(n, a, keep(ERR));
      handle(n, 'fail', a, keep(a ? ERR : ''));
      update(a, n, { file: n === 1 ? 'config' : 'entity', code: n === 1 ? ['"storeLastError"'] : ['attempts : Integer'], cap: `Processing failed. The message stays in the table, with <code>attempts</code> at ${n}${c.storeLastError ? ' and the last error stored' : ''}.`, simple: `The failure is noted: ${n} attempt${n > 1 ? 's' : ''} so far.` });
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
      if (a > 0) read(a + 1, a, keep(ERR));
      handle(a + 1, 'unrec', a, keep(a ? ERR : ''));
      update(a, M, { lines: ['UPDATE cds.outbox.Messages', ['attempts', `${M} = maxAttempts`], ...(c.storeLastError ? [['lastError', `'${ERR}'`]] : [])], file: 'config', code: ['"maxAttempts"'],
        cap: 'For an unrecoverable error, the message is updated and the <code>attempts</code> field is set to <code>maxAttempts</code> to prevent further processing. No retries.', simple: 'The post office gives up at once and marks the message as dead.' });
      outcome = 'Dead letter: unrecoverable error';
    }
  } else {
    const fails = Math.min(f, M);
    let a = 0;
    for (let n = 1; n <= fails; n++) {
      if (n > 1) read(n, a, keep(ERR));
      handle(n, 'fail', a, keep(a ? ERR : ''));
      update(a, n, { file: n === 1 ? 'config' : n === M ? 'config' : 'entity', code: n === 1 ? ['"storeLastError"'] : n === M ? ['"maxAttempts"'] : ['attempts : Integer'],
        cap: n === 1 ? `Processing failed. The message stays in the table: its <code>attempts</code> go up${c.storeLastError ? ', and with <code>storeLastError</code> the error information of the last failed emit is stored' : '. <code>storeLastError</code> is off, so no error is kept'}.`
          : n >= M ? `Failed again: <code>attempts</code> reaches ${M}, the <code>maxAttempts</code>: the number of unsuccessful emits until the message is considered unprocessable.`
            : `Failed again: <code>attempts</code> is now ${n}, below <code>maxAttempts</code> (${M}).`,
        simple: n >= M ? `That was the last allowed try: ${M} failures.` : `The failure is noted: ${n} attempt${n > 1 ? 's' : ''} so far.` });
      a = n;
      if (n >= 2 && fails > 3 && n < fails - 1) break;
    }
    if (a < fails) {
      update(a, fails, { lines: [`retries ${a + 1} to ${fails}`, 'fail too', ['attempts', String(fails)]], file: fails >= M ? 'config' : 'entity', code: fails >= M ? ['"maxAttempts"'] : ['attempts : Integer'],
        cap: `Retries ${a + 1} to ${fails} fail too, each after a longer delay.${fails >= M ? ` <code>maxAttempts</code>, ${M} here, is the number of unsuccessful emits until the message is considered unprocessable.` : ''}`,
        simple: `More tries, each after a longer wait, and all of them fail: ${fails} attempts.` });
      a = fails;
    }
    if (f >= M) outcome = `Dead letter: ${M} of ${M} attempts failed`;
    else {
      if (f > 0) read(f + 1, f, keep(ERR));
      handle(f + 1, 'ok', f, keep(f ? ERR : ''));
      outcome = `Done: processed on attempt ${f + 1}`;
    }
  }

  if (outcome.startsWith('Done')) {
    push({ at: 'dispatch', route: 'direct', token: { title: 'DELETE', meta: 'processed', pill: 'DELETE', lines: ['DELETE FROM', '  cds.outbox.Messages', `  where ID = '${ID}'`] }, notes: { dispatch: 'Deletes the message' },
      tables: T([row(f, keep(f ? ERR : ''))], { struck: [ID] }), file: 'entity', code: ['entity Messages'],
      cap: 'Processing was successful, so the respective message is deleted from the database table.', simple: 'Delivered, so the message is taken out of the table.' });
    push({ at: 'app:back', route: 'direct', token: { title: `${event}/#succeeded`, meta: 'data', pill: '#succeeded', lines: ['data: the result of', 'the event processor'] }, tables: T([]), file: 'code', code: [`srv.after('${event}/#succeeded'`, "console.log('Message successfully"],
      cap: 'Once a message has been successfully processed, it triggers the <code>&lt;event&gt;/#succeeded</code> handlers. The table is empty again.', simple: 'Your "it worked" handler runs. The table is empty again.' });
  } else {
    push({ at: 'app:back', route: 'direct', token: { title: `${event}/#failed`, meta: 'data', pill: '#failed', lines: ['data: the error from', 'the event processor'] }, tables: T([row(M, keep(ERR))], { hi: [ID] }), file: 'code', code: [`srv.after('${event}/#failed'`, "console.log('Message could not"],
      notes: { dispatch: 'Ignores it now' },
      cap: 'Once the maximum retry count is reached, <code>&lt;event&gt;/#failed</code> handlers run. The message is ignored for processing and remains in the table, which therefore also acts as a dead letter queue.',
      simple: 'Your "it failed" handler runs. The message stays in the table as a dead letter, and nobody tries again.' });
  }
  return { steps: S, outcome, cfg };
}

const DEF = { kind: 'persistent', event: 'someEvent', payload: '{ "some": "message" }', failures: 2, maxAttempts: 20, storeLastError: true, unrec: false, rollback: false };
const CASES = {
  ok: { ...DEF, failures: 0 },
  twice: { ...DEF },
  always: { ...DEF, failures: 20 },
  unrec: { ...DEF, failures: 1, unrec: true },
  rollback: { ...DEF, failures: 0, rollback: true },
  memory: { ...DEF, kind: 'memory', failures: 1 },
};
const PRESETS = [
  { label: 'Succeeds first time', values: { failures: 0 }, expect: 'Done: processed on attempt 1', note: 'Stored, committed, dispatched, deleted.' },
  { label: 'Fails twice', values: {}, expect: 'Done: processed on attempt 3', note: 'Two retries after increasing delays, then success: the row is deleted.' },
  { label: 'maxAttempts 3, fails 3', values: { failures: 3, maxAttempts: 3 }, expect: 'Dead letter: 3 of 3 attempts failed', note: 'At <code>maxAttempts</code> the message is considered unprocessable and remains in the table.' },
  { label: 'Unrecoverable error', values: { failures: 1, unrec: true }, expect: 'Dead letter: unrecoverable error', note: '<code>attempts</code> is set to <code>maxAttempts</code> at once, so there are no retries.' },
  { label: 'Transaction rolls back', values: { failures: 0, rollback: true }, expect: 'Not sent: transaction rolled back', note: 'The message was stored within the current transaction, so the rollback removes it too.' },
  { label: 'In-memory, fails once', values: { kind: 'memory', failures: 1 }, expect: 'Lost: no retry in memory', note: 'The message is lost if the emit fails. There\'s no retry mechanism.' },
  { label: 'In-memory, succeeds', values: { kind: 'memory', failures: 0 }, expect: 'Done: emitted after commit', note: 'Messages are emitted only after the current transaction is successfully committed.' },
  { label: 'storeLastError off', values: { failures: 1, storeLastError: false }, expect: 'Done: processed on attempt 2', note: 'The retry still happens, but no <code>lastError</code> is kept in the row.' },
];

export function mountQueued(stage) {
  const choices = stage.querySelector('#qd-choices');
  const flow = new Flow(stage.querySelector('#qd-flow'), { actors: ACTORS, label: 'A message through the queue to yourService' });
  const S = Object.fromEntries(Object.entries(CASES).map(([k, c]) => [k, simulate(c)]));
  let steps = S.twice.steps;
  const code = codePanel(stage.querySelector('#qd-code'), [
    { id: 'code', label: 'your code', lang: 'js', code: codeFor(S.twice.cfg) },
    { id: 'config', label: 'package.json', lang: 'js', code: configFor(S.twice.cfg) },
    { id: 'entity', label: 'cds.outbox.Messages', lang: 'cds', code: ENTITY },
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
      { id: 'kind', label: 'Queue kind', type: 'select', options: [['persistent', 'persistent-queue (default)'], ['memory', 'in-memory-queue']] },
      { id: 'event', label: 'Event name', type: 'text' },
      { id: 'payload', label: 'Payload (JSON)', type: 'json', rows: 2, wide: true },
      { id: 'failures', label: 'yourService fails, then succeeds', type: 'number', hint: 'Number of failures before success' },
      { id: 'maxAttempts', label: 'maxAttempts', type: 'number', hint: 'capire\'s default: 20' },
      { id: 'storeLastError', label: '<code>storeLastError</code>', type: 'toggle' },
      { id: 'unrec', label: 'Last failure has <code>unrecoverable = true</code>', type: 'toggle' },
      { id: 'rollback', label: 'Your transaction rolls back', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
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
    { q: 'Your code emits on a queued service, then your transaction rolls back. What happens to the message (persistent queue)?', options: ['It is sent anyway', 'It is rolled back too, and never sent'], answer: 1,
      why: 'The to-be-emitted message is stored in a database table within the current transaction, so a rollback removes it as well.' },
    { q: 'Processing keeps failing until <code>attempts</code> reaches <code>maxAttempts</code>. Where is the message now?', options: ['Deleted', 'Still in cds.outbox.Messages, ignored for processing'], answer: 1,
      why: 'The message remains in the table, which therefore also acts as a dead letter queue, and the <code>&lt;event&gt;/#failed</code> handlers run.' },
    { q: 'With the in-memory queue, what happens when the emit fails?', options: ['It is retried later', 'The message is lost'], answer: 1,
      why: 'The message is lost if the emit fails. There\'s no retry mechanism.' },
    { q: 'How do you stop the retries for one of your own errors?', options: ['Set unrecoverable = true on the error object', 'Throw it twice'], answer: 0,
      why: 'For an unrecoverable error, <code>attempts</code> is set to <code>maxAttempts</code> to prevent further processing.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#qd-flow'));
  }
}
