// Scene: Events and Messaging as an actor flow. A user posts a review in the reviews app;
// its after handler emits an event to the messaging service; the message goes through the
// message broker (file-based-messaging in development: the file ~/.cds-msg-box) to the
// bookstore, whose messaging.on handler updates the Books table.
// Code is capire's (node.js/messaging: Emitting Events, Receiving Events); configuration,
// resilience and transaction behaviour follow guides/events/messaging and node.js/messaging.
// Every run, the four buttons included, comes from one simulation of those rules.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MSG = 'https://cap.cloud.sap/docs/node.js/messaging';
const GUIDE = 'https://cap.cloud.sap/docs/guides/events/messaging';

const emitterFor = (topic, payload) => `const messaging = await cds.connect.to('messaging')

this.after(['CREATE', 'UPDATE', 'DELETE'], 'Reviews', async (_, req) => {
  const { subject } = req.data
  const { rating } = await cds.run(
    SELECT.one(['round(avg(rating),2) as rating'])
    .from(Reviews)
    .where({ subject }))

  // send to a topic
  await messaging.emit('${topic}',
   ${payload})
})`;

const receiverFor = (topic, handler) => `const messaging = await cds.connect.to('messaging')

// listen to a topic
messaging.on('${topic}', msg => {
  const { subject, rating } = msg.data${handler === 'always' ? "\n  throw new Error('database unavailable') // every time" : handler === 'once' ? "\n  // throws once: database briefly unavailable" : ''}
  return cds.run(UPDATE(Books, subject).with({ rating }))
})`;

const CONFIG = `"cds": {
  "requires": {
    "messaging": {
      "[development]": { "kind": "file-based-messaging" }
    },
  }
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', rating: 4 },
  { ID: 207, title: 'Jane Eyre', rating: 3.5 },
  { ID: 251, title: 'The Raven', rating: 4.2 },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.8, min: 150,
    info: { what: 'Someone using the reviews app. Changing a review\'s rating is what sets everything off.', like: 'A shopper who drops a review card into a box at the shop door.' } },
  { id: 'rev', kind: 'service', title: 'reviews', sub: 'ReviewsService', grow: 1.15,
    info: { what: 'The reviews app, running as its own process. It doesn\'t know who will listen; it just announces what happened.',
      like: 'A radio station: it broadcasts on a channel without knowing who is tuned in.',
      capire: 'Emitters of event messages are decoupled from the receivers and don\'t need to know them at the time of sending.', href: GUIDE },
    stations: [
      { id: 'after', title: 'after', code: "'CREATE', 'UPDATE', 'DELETE'", does: 'Emits the new average rating',
        info: { what: 'An <code>after</code> handler that runs once a review is written. It works out the new average rating and emits it to a topic.',
          like: 'Writing a postcard after the event happened, and handing it to the post office.',
          capire: 'The messages are sent once the transaction is successful.',
          code: "await messaging.emit('cap/msg/system/review/reviewed',\n  { subject, rating })", href: `${MSG}#emitting-events` } },
    ] },
  { id: 'msg', kind: 'service', title: 'messaging', sub: 'file-based-messaging', grow: 1.15,
    info: { what: 'The message channel between the two apps. In development it\'s <code>file-based-messaging</code>, which keeps messages in a file in your home folder.',
      like: 'The post office between two towns.',
      capire: 'It creates a file and uses it as a simple message broker.', code: '"[development]": { "kind": "file-based-messaging" }', href: `${MSG}#file-based` },
    stations: [
      { id: 'box', title: 'queue', code: '~/.cds-msg-box', does: 'Keeps messages until they are delivered',
        info: { what: 'Where messages wait until the receiver takes them. If the receiver is down, they stay here and are delivered when it\'s back.',
          like: 'A post-office box that keeps your letters while you\'re on holiday.',
          capire: 'If a receiving service goes offline for a while, event messages are safely stored, and guaranteed to be delivered to the receiver as soon as it goes online again.', href: GUIDE } },
    ] },
  { id: 'bs', kind: 'service', title: 'bookstore', sub: 'cds watch bookstore', grow: 1.15,
    info: { what: 'The bookstore app, another process. It listens to the topic and keeps each book\'s rating up to date.', like: 'A listener tuned in to the radio channel.' },
    stations: [
      { id: 'on', title: 'on', code: "'cap/msg/system/review/reviewed'", does: 'Writes the rating to Books',
        info: { what: 'The receiving handler. Registering it on a topic subscribes the bookstore to that topic. The payload arrives in <code>msg.data</code>.',
          like: 'A mailbox labelled with one address: only letters for that address land in it.',
          capire: 'The necessary topic subscriptions are automatically created.',
          code: "messaging.on('cap/msg/system/review/reviewed', msg => {\n  const { subject, rating } = msg.data\n  return cds.run(UPDATE(Books, subject).with({ rating }))\n})", href: `${MSG}#receiving-events` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: "bookstore's db", grow: 1.65, min: 250, inCaption: 'SQL in', outCaption: 'Done',
    info: { what: 'The bookstore\'s own database. The reviews app never writes to it directly.', like: 'The bookstore\'s own notebook, which only the bookstore writes in.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'rating'], rows: BOOKS,
      info: { what: 'Books with their average rating, kept up to date from the messages.', like: 'A price board that is updated whenever a note comes in.' } } },
];

/* ---------- the simulation ---------- */

const TOPIC_RE = /^[\w/.-]+$/;

function simulate(v) {
  const et = String(v.emitTopic ?? '').trim(), rt = String(v.onTopic ?? '').trim();
  if (!et || !TOPIC_RE.test(et) || !rt || !TOPIC_RE.test(rt)) throw new LabError('Write topics with letters, digits and / . - _ only, like cap/msg/system/review/reviewed.');
  const p = parseJson(v.payload, 'The payload');
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new LabError('The payload must be one JSON object, like { "subject": "201", "rating": 4.5 }.');
  if (!('subject' in p) || !('rating' in p)) throw new LabError('The receiver reads subject and rating from msg.data: put both in the payload.');
  if (typeof p.subject !== 'string' && typeof p.subject !== 'number') throw new LabError('Give subject as the book\'s ID, like "201".');
  const sid = Number(p.subject);
  const book = BOOKS.find((b) => b.ID === sid);
  if (!book) throw new LabError('Use a subject that is a book in the bookstore: 201, 207 or 251. Updates of missing rows aren\'t modelled here.');
  if (typeof p.rating !== 'number') throw new LabError('Make rating a number, like 4.5.');
  const extra = Object.keys(p).filter((k) => !['subject', 'rating'].includes(k));
  if (!['running', 'down'].includes(v.receiver) || !['ok', 'once', 'always'].includes(v.handler) || !['commit', 'rollback'].includes(v.tx)) throw new LabError('Pick one of the options offered.');

  const payload = JSON.stringify(p).replace(/"(\w+)":/g, '$1: ').replace(/,/g, ', ');
  const code = { emit: emitterFor(et, payload), recv: receiverFor(rt, v.handler) };
  const UPDATED = BOOKS.map((b) => (b.ID === sid ? { ...b, rating: p.rating } : b));
  const T = (rows = BOOKS, x = {}) => ({ db: { rows, ...x } });
  const http = { title: 'HTTP request', meta: 'POST', pill: 'POST Reviews', lines: ['/reviews/Reviews', `{"subject":"${sid}",`, ' "rating":5}'] };
  const g0 = { user: { ...http, title: 'Sent' } };
  const msgLines = [['subject', JSON.stringify(p.subject)], ['rating', String(p.rating)], ...extra.map((k) => [k, JSON.stringify(p[k])])];
  const msg = (meta = 'message') => ({ title: `'${et}'`, meta, pill: 'message', lines: msgLines });
  const ok = { title: 'Response', meta: '201 Created', lines: ['review created'] };
  const emitted = { title: 'Emitted', meta: 'sent', lines: [et, payload.length > 22 ? `${payload.slice(0, 21)}…` : payload] };
  const S = [];
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code });

  S.push({ at: 'user', token: http, tables: T(), file: 'emit', code: [],
    cap: `A user posts a review for book ${sid} in the reviews app. The reviews app and the bookstore run as separate processes.`,
    simple: 'Someone writes a review in the reviews app.' });
  S.push({ at: 'after', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', "'CREATE'"], ['target', 'Reviews'], ['data', `{ subject: '${sid}', … }`]] }, ghosts: g0,
    notes: { after: 'Runs after the CREATE' }, tables: T(), file: 'emit', code: ["this.after(['CREATE', 'UPDATE', 'DELETE'], 'Reviews'", 'const { subject } = req.data', 'SELECT.one'],
    cap: 'The review is created. Then the <code>after</code> handler runs: it takes the <code>subject</code> from <code>req.data</code> and reads the new average rating for it with <code>SELECT.one</code>.',
    simple: 'The reviews app saves it, then works out the book\'s new average rating.' });
  S.push({ at: 'after', token: { ...msg('emit'), lines: ['messaging.emit', `('${et}',`, ...msgLines.map(([k, x]) => `  ${k}: ${x}`)] }, ghosts: g0,
    notes: { after: 'Emits, sends once committed' }, tables: T(), file: 'emit', code: [`await messaging.emit('${et}'`],
    cap: `It emits the payload to the topic <code>${et}</code>. The message isn't sent yet: messages are sent once the transaction is successful. By default, a persistent queue is used.`,
    simple: `It writes a note for the topic "${et}", but holds it until its own work is safely saved.` });

  if (v.tx === 'rollback') {
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rolled back', pill: 'error', lines: ['the transaction fails', 'and is rolled back'] }, ghosts: g0,
      dim: ['box', 'on'], notes: { after: 'Emitted, never sent', box: 'Nothing arrives', on: 'Never called' }, tables: T(), file: 'emit', code: [`await messaging.emit('${et}'`],
      cap: 'Something later in the same request fails and the transaction is rolled back. The message was waiting for a successful transaction, so it\'s never sent: the bookstore never hears about a rating that didn\'t happen.',
      simple: 'Then something goes wrong and the change is undone. The note is thrown away, so the bookstore never hears about it.' });
    return out('Not sent: transaction rolled back', 'Messages are sent once the transaction is successful.');
  }

  const g1 = { ...g0, after: emitted, 'user:back': ok };
  S.push({ at: 'box', token: { ...msg('in the queue'), lines: [`{"data":{"subject":${JSON.stringify(p.subject)},`, `"rating":${p.rating}…},…}`] }, ghosts: g1,
    notes: { box: 'Stored in the file' }, tables: T(), file: 'config', code: ['"file-based-messaging"'],
    cap: 'The transaction succeeds: the user gets the response, and the message goes to the message channel. With <code>file-based-messaging</code>, a simple broker for development, that\'s the file <code>~/.cds-msg-box</code>.',
    simple: 'The change is saved, so the note goes to the post office: a file on your computer.' });

  if (et !== rt) {
    S.push({ at: 'box', token: { ...msg('no subscriber'), lines: [`topic: ${et}`, `bookstore listens to:`, `  ${rt}`], em: [2] }, ghosts: g1,
      dim: ['on'], notes: { box: `No one on ${et.length > 14 ? 'this topic' : et}`, on: 'Not subscribed' }, tables: T(), file: 'recv', code: [`messaging.on('${rt}'`],
      cap: `The bookstore registered its handler on <code>${rt}</code>, so that is the topic it is subscribed to. Nothing receives <code>${et}</code>, and the handler never runs. capire doesn't say what this development broker does with such a message, so the picture stops here.`,
      simple: `The bookstore only listens for "${rt}", not "${et}", so it never gets the note.` });
    return out('Not received: no handler for this topic', 'Topics must match exactly.');
  }

  if (v.receiver === 'down') {
    S.push({ at: 'box', token: { ...msg('waiting'), lines: ['receiver is down', 'message stays', 'in the queue'] }, ghosts: g1,
      dim: ['on'], notes: { box: 'Keeps the message', on: 'Server terminated' }, tables: T(), file: 'config', code: ['"file-based-messaging"'],
      cap: 'The bookstore server is down, terminated with <code>Ctrl + C</code>. If a receiving service goes offline for a while, event messages are safely stored.',
      simple: 'The bookstore is switched off, so the note waits at the post office.' });
    S.push({ at: 'box', token: { ...msg('delivered'), lines: ['cds watch bookstore', 'receiver is back:', 'deliver the message'] }, ghosts: g1,
      notes: { box: 'Delivers it now', on: 'Restarted' }, tables: T(), file: 'config', code: ['"file-based-messaging"'],
      cap: 'Restart the receiver with <code>cds watch bookstore</code>. Messages emitted while it was down stayed in the queue and are delivered when the server is back.',
      simple: 'When the bookstore is switched on again, the waiting note is delivered.' });
  }

  const recv = (n) => S.push({ at: 'on', token: { title: 'msg.data', meta: n ? 'sent again' : 'received', pill: 'msg', lines: msgLines }, ghosts: g1,
    notes: { on: n ? `Try ${n + 1}` : 'Handler runs' }, tables: T(), file: 'recv', code: [`messaging.on('${rt}'`, 'const { subject, rating } = msg.data'],
    cap: n ? 'The broker sends the message again, and the handler runs once more.'
      : `The bookstore registered a handler on the same topic; the necessary topic subscription was created automatically. The payload is in <code>msg.data</code>${extra.length ? `; the handler only reads <code>subject</code> and <code>rating</code>, so ${extra.map((k) => `<code>${k}</code>`).join(', ')} is ignored` : ''}.`,
    simple: n ? 'The post office delivers the same note again.' : 'The bookstore gets the note and opens it.' });
  const fail = (last) => {
    S.push({ at: 'on', token: { title: 'Error', meta: 'thrown', pill: 'error', lines: ['the handler throws'] }, ghosts: g1,
      notes: { on: 'Throws' }, tables: T(), file: 'recv', code: [v.handler === 'always' ? 'throw new Error' : 'return cds.run(UPDATE(Books, subject)'],
      cap: 'The handler throws an error, for example because the database is briefly unavailable. Nothing is written.', simple: 'Something goes wrong in the bookstore, and nothing is written.' });
    S.push({ at: 'box', route: 'direct', token: { ...msg('not consumed'), lines: ['not consumed properly:', 'the broker sends', 'the message again'] }, ghosts: g1,
      notes: { box: last ? 'Again and again' : 'Sends it again', on: 'Failed' }, tables: T(), file: 'recv', code: [`messaging.on('${rt}'`],
      cap: 'If one handler throws an error, the message broker is informed that the message couldn\'t be consumed properly, and sends it again.',
      simple: 'The post office hears it didn\'t work and sends the note again.' });
  };

  recv(0);
  if (v.handler === 'always') {
    fail(false); recv(1); fail(true);
    S.push({ at: 'box', token: { ...msg('endless'), lines: ['throws every time:', 'sent again,', 'and again…'] }, ghosts: g1,
      notes: { box: 'Endless cycle', on: 'Throws every time' }, tables: T(), file: 'recv', code: ['throw new Error'],
      cap: 'The handler throws every time, so the message is never acknowledged and keeps coming back. To avoid endless cycles, consider catching all errors.',
      simple: 'Because it fails every time, the note keeps coming back forever. Catching errors stops this.' });
    return out('Error: sent again and again', 'To avoid endless cycles, consider catching all errors.');
  }
  if (v.handler === 'once') { fail(false); recv(1); }
  S.push({ at: 'db', token: { title: 'SQL', meta: 'to the db', pill: 'UPDATE', lines: ['UPDATE Books', 'SET rating = ?', 'WHERE ID = ?', `[${p.rating}, ${sid}]`], em: [3] }, ghosts: g1, active: ['on'],
    tables: T(UPDATED, { cells: { [sid]: ['rating'] }, old: { [sid]: { rating: book.rating } } }), file: 'recv', code: ['return cds.run(UPDATE(Books, subject).with({ rating }))'],
    cap: `The handler updates the book: in row ${sid}, <code>rating</code> goes from ${book.rating} to ${p.rating}.`,
    simple: `The bookstore writes the new rating, ${p.rating}, next to book ${sid}.` });
  S.push({ at: 'box', route: 'direct', token: { title: 'acknowledged', meta: 'consumed', pill: 'ack', lines: ['all handlers succeeded:', 'message acknowledged'] }, ghosts: { ...g1, db: { title: 'Updated', meta: 'Books', lines: [`rating ${p.rating}`] } },
    notes: { box: 'Acknowledged' }, tables: T(UPDATED), file: 'recv', code: [`messaging.on('${rt}'`],
    cap: 'Once all handlers are executed successfully, the message is acknowledged. The emitter never knew who received it: emitters are decoupled from receivers.',
    simple: 'The bookstore says "got it", and the post office crosses the note off.' });
  return out('Done: Books updated, message acknowledged');
}

/* ---------- presets and the four buttons ---------- */

const DEFAULTS = { emitTopic: 'cap/msg/system/review/reviewed', onTopic: 'cap/msg/system/review/reviewed', payload: '{ "subject": "201", "rating": 4.5 }', receiver: 'running', handler: 'ok', tx: 'commit' };
const PRESETS = [
  { label: 'Receiver running', values: {}, expect: 'Done: Books updated, message acknowledged', note: 'The topics match, the handler succeeds, and the message is acknowledged.' },
  { label: 'Receiver down', values: { receiver: 'down' }, expect: 'Done: Books updated, message acknowledged', note: 'The message is safely stored and delivered when the receiver is back online.' },
  { label: 'Handler throws once', values: { handler: 'once' }, expect: 'Done: Books updated, message acknowledged', note: 'The broker sends the message again, and the second try succeeds.' },
  { label: 'Handler always throws', values: { handler: 'always' }, expect: 'Error: sent again and again', note: 'Every failure makes the broker send the message again: an endless cycle unless you catch errors.' },
  { label: 'Emitter rolls back', values: { tx: 'rollback' }, expect: 'Not sent: transaction rolled back', note: 'Messages are sent once the transaction is successful, so a rolled-back emit is never sent.' },
  { label: 'Topic typo', values: { onTopic: 'cap/msg/system/review/reviewd' }, expect: 'Not received: no handler for this topic', note: 'The bookstore is subscribed only to the topic its handler is registered on.' },
  { label: 'Rating for 251', values: { payload: '{ "subject": "251", "rating": 3.9, "reviewer": "bob" }' }, expect: 'Done: Books updated, message acknowledged', note: 'The handler only reads <code>subject</code> and <code>rating</code>; other fields in <code>msg.data</code> are ignored by this code.' },
];
const BUTTONS = { online: {}, down: { receiver: 'down' }, throws: { handler: 'once' }, rollback: { tx: 'rollback' } };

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

export function mountMessaging(stage) {
  const host = stage.querySelector('#ms-flow');
  const choices = stage.querySelector('#ms-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'An event from the reviews app through the message broker to the bookstore and its table' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.online;
  const code = codePanel(stage.querySelector('#ms-code'), [
    { id: 'emit', label: 'reviews: emitter', lang: 'js', code: emitterFor('cap/msg/system/review/reviewed', '{ subject, rating }') },
    { id: 'recv', label: 'bookstore: receiver', lang: 'js', code: receiverFor('cap/msg/system/review/reviewed', 'ok') },
    { id: 'config', label: 'package.json', lang: 'js', code: CONFIG },
  ], { label: 'Emitter, receiver and messaging configuration' });
  const station = host.querySelector('.fl-station[data-station="on"] .fl-st-code');
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Event flow' });
  const load = (r, custom) => {
    code.setCode('emit', custom ? r.code.emit : emitterFor('cap/msg/system/review/reviewed', '{ subject, rating }'));
    code.setCode('recv', r.code.recv);
    const t = r.code.recv.match(/messaging\.on\('([^']+)'/)[1];
    if (station) station.textContent = `'${t}'`;
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc], false);
  });

  mountLab(stage, {
    summary: 'Change the topics, the payload and what goes wrong',
    intro: 'Pick the topic the reviews app emits to and the topic the bookstore listens on, edit the payload, and decide what fails. The flow and the code follow.',
    fields: [
      { id: 'emitTopic', label: '<code>emit</code> topic', type: 'text', hint: 'In the reviews app' },
      { id: 'onTopic', label: '<code>on</code> topic', type: 'text', hint: 'In the bookstore' },
      { id: 'payload', label: 'Payload (JSON)', type: 'json', rows: 2, wide: true, hint: 'The receiver reads subject and rating. Books: 201, 207, 251.' },
      { id: 'tx', label: "Emitter's transaction", type: 'select', options: [['commit', 'succeeds'], ['rollback', 'fails, rolled back']] },
      { id: 'receiver', label: 'Bookstore server', type: 'select', options: [['running', 'running'], ['down', 'down, then restarted']] },
      { id: 'handler', label: 'Receiving handler', type: 'select', options: [['ok', 'succeeds'], ['once', 'throws once, then succeeds'], ['always', 'throws every time']] },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'ms-typo', title: 'Fix the subscription',
        task: 'The bookstore never gets the message. Make it receive it and update the book, without changing what the reviews app emits.',
        start: { onTopic: 'cap/msg/system/reviews/reviewed' },
        outcome: 'Done: Books updated, message acknowledged',
        check: (v) => (String(v.emitTopic).trim() === DEFAULTS.emitTopic ? true : 'Leave the emit topic as it is; fix the receiving side.'),
        hint: 'Compare the two topics letter by letter.',
        solution: { onTopic: 'cap/msg/system/review/reviewed' },
        done: 'capire: when you use the <code>on</code> method on the connected service, the necessary topic subscriptions are automatically created, for exactly that topic.' },
      { id: 'ms-raven', title: 'Rate The Raven while the store is down',
        task: 'Send rating 4.8 for book 251 while the bookstore server is down, and still have <code>Books</code> updated in the end.',
        start: {},
        outcome: 'Done: Books updated, message acknowledged',
        check: (v) => {
          let p; try { p = JSON.parse(v.payload); } catch { return 'Fix the JSON in the payload.'; }
          if (String(p.subject) !== '251' || p.rating !== 4.8) return 'The payload must carry subject "251" and rating 4.8.';
          return v.receiver === 'down' ? true : 'Set the bookstore server to down, then restarted.';
        },
        hint: 'Change the payload, and pick "down, then restarted" for the bookstore.',
        solution: { payload: '{ "subject": "251", "rating": 4.8 }', receiver: 'down' },
        done: 'capire: if a receiving service goes offline for a while, event messages are safely stored, and guaranteed to be delivered to the receiver as soon as it goes online again.' },
      { id: 'ms-retry', title: 'Survive one failure',
        task: 'The receiving handler throws every time, so the message keeps coming back. Make the update land with the handler failing only once.',
        start: { handler: 'always' },
        outcome: 'Done: Books updated, message acknowledged',
        check: (v) => (v.handler === 'once' ? true : 'Keep one failure: pick "throws once, then succeeds".'),
        hint: 'What does the broker do after a failed handler?',
        solution: { handler: 'once' },
        done: 'capire: if one handler throws an error, the broker sends the message again. Once all handlers are executed successfully, the message is acknowledged.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r, true);
    },
    onReset() { choices.querySelector('[data-sc="online"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'The emitter calls <code>messaging.emit()</code>, then its transaction is rolled back. Does the receiver get the message?', options: ['Yes, it was already emitted', 'No, it is never sent'], answer: 1,
      why: 'The messages are sent once the transaction is successful. A rolled-back transaction sends nothing.' },
    { q: 'The receiving server is down when the message is emitted. What happens?', options: ['The message is lost', 'It waits and is delivered later'], answer: 1,
      why: 'If a receiving service goes offline for a while, event messages are safely stored, and delivered as soon as it goes online again.' },
    { q: 'A <code>messaging.on</code> handler throws. What does the broker do?', options: ['Drops the message', 'Sends the message again', 'Sends it to the emitter'], answer: 1,
      why: 'The broker is informed that the message couldn\'t be consumed properly and sends it again. To avoid endless cycles, consider catching all errors.' },
    { q: 'How does the bookstore get subscribed to <code>cap/msg/system/review/reviewed</code>?', options: ['By registering messaging.on on it', 'By configuring the emitter', 'By a manual broker setting only'], answer: 0,
      why: 'When you use the <code>on</code> method on the connected service, the necessary topic subscriptions are automatically created.' },
    { q: 'In <code>composite-messaging</code> routes, which glob matches any number of characters except <code>/</code> and <code>.</code>?', options: ['**', '*', '?'], answer: 1,
      why: 'In the routes, <code>**</code> will match any number of characters, <code>*</code> will match any number of characters except <code>/</code> and <code>.</code>, and <code>?</code> will match a single character.' },
  ], { href: MSG });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
