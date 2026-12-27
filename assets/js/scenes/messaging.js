// Scene: Events and Messaging as an actor flow. A user updates a review in the reviews app;
// its after handler emits an event to the messaging service; the message goes through the
// message broker (file-based-messaging in development: the file ~/.cds-msg-box) to the
// bookstore, whose messaging.on handler updates the Books table.
// Code is capire's (node.js/messaging: Emitting Events, Receiving Events); configuration,
// resilience and transaction behaviour follow guides/events/messaging and node.js/messaging.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const EMITTER = `const messaging = await cds.connect.to('messaging')

this.after(['CREATE', 'UPDATE', 'DELETE'], 'Reviews', async (_, req) => {
  const { ID } = req.data
  const { rating } = await cds.run(
    SELECT.one(['round(avg(rating),2) as rating'])
    .from(Reviews)
    .where({ ID }))

  // send to a topic
  await messaging.emit('my/custom/topic',
   { ID, rating })
})`;

const RECEIVER = `const messaging = await cds.connect.to('messaging')

// listen to a topic
messaging.on('my/custom/topic', msg => {
  const { ID, rating } = msg.data
  return cds.run(UPDATE(Books, ID).with({ rating }))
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
const UPDATED = BOOKS.map((b) => (b.ID === 201 ? { ...b, rating: 4.5 } : b));

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.8, min: 150 },
  { id: 'rev', kind: 'service', title: 'reviews', sub: 'ReviewsService', grow: 1.15, stations: [
    { id: 'after', title: 'after', code: "'UPDATE', 'Reviews'" },
  ] },
  { id: 'msg', kind: 'service', title: 'messaging', sub: 'file-based-messaging', grow: 1.15, stations: [
    { id: 'box', title: 'queue', code: '~/.cds-msg-box' },
  ] },
  { id: 'bs', kind: 'service', title: 'bookstore', sub: 'cds watch bookstore', grow: 1.15, stations: [
    { id: 'on', title: 'on', code: "'my/custom/topic'" },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: "bookstore's db", grow: 1.65, min: 250, inCaption: 'SQL in', outCaption: 'Done',
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'rating'], rows: BOOKS } },
];

function steps(k) {
  const S = [];
  const T = (rows = BOOKS, x = {}) => ({ db: { rows, ...x } });
  const http = { title: 'HTTP request', meta: 'PATCH', pill: 'PATCH Reviews', lines: ['/reviews/', 'Reviews(201)', '{"rating":5}'] };
  const g0 = { user: { ...http, title: 'Sent' } };
  const msg = (meta = 'message') => ({ title: "'my/custom/topic'", meta, pill: 'message', lines: [['ID', '201'], ['rating', '4.5']] });
  const ok = { title: 'Response', meta: '200 OK', lines: ['review updated'] };
  const emitted = { title: 'Emitted', meta: 'sent', lines: ['my/custom/', '  topic', '{ ID, rating }'] };

  S.push({ at: 'user', token: http, tables: T(), file: 'emit', code: [],
    cap: 'A user changes a review\'s rating in the reviews app. The reviews app and the bookstore run as separate processes.' });
  S.push({ at: 'after', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', "'UPDATE'"], ['target', 'Reviews'], ['data', '{ ID: 201, … }']] }, ghosts: g0,
    notes: { after: 'Runs after the update' }, tables: T(), file: 'emit', code: ["this.after(['CREATE', 'UPDATE', 'DELETE'], 'Reviews'", 'const { ID } = req.data', 'SELECT.one'],
    cap: 'The review is updated. Then the <code>after</code> handler runs and reads the new average rating with <code>SELECT.one</code>.' });
  S.push({ at: 'after', token: { ...msg('emit'), lines: ['messaging.emit', "('my/custom/", "  topic', {", '  ID: 201,', '  rating: 4.5 })'] }, ghosts: g0,
    notes: { after: 'Emits, sends once committed' }, tables: T(), file: 'emit', code: ["await messaging.emit('my/custom/topic'", '{ ID, rating })'],
    cap: 'It emits the new rating to a topic. The message isn\'t sent yet: messages are sent once the transaction is successful. By default, a persistent queue is used.' });

  if (k === 'rollback') {
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rolled back', pill: 'error', lines: ['the transaction fails', 'and is rolled back'] }, ghosts: g0,
      dim: ['box', 'on'], notes: { after: 'Emitted, never sent', box: 'Nothing arrives', on: 'Never called' }, tables: T(), file: 'emit', code: ["await messaging.emit('my/custom/topic'"],
      cap: 'Suppose something later in the same request fails and the transaction is rolled back. The message was waiting for a successful transaction, so it\'s never sent: the bookstore never hears about a rating that didn\'t happen.' });
    return S;
  }

  const g1 = { ...g0, after: emitted, 'user:back': ok };
  S.push({ at: 'box', token: { ...msg('in the queue'), lines: ['{"data":{"ID":201,', '"rating":4.5},…}'] }, ghosts: g1,
    notes: { box: 'Stored in the file' }, tables: T(), file: 'config', code: ['"file-based-messaging"'],
    cap: 'The transaction succeeds: the user gets the response, and the message goes to the message channel. With <code>file-based-messaging</code>, a simple broker for development, that\'s the file <code>~/.cds-msg-box</code>.' });

  if (k === 'down') {
    S.push({ at: 'box', token: { ...msg('waiting'), lines: ['receiver is down', 'message stays', 'in the queue'] }, ghosts: g1,
      dim: ['on'], notes: { box: 'Keeps the message', on: 'Server terminated' }, tables: T(), file: 'config', code: ['"file-based-messaging"'],
      cap: 'The bookstore server is down, terminated with <code>Ctrl + C</code>. If a receiving service goes offline for a while, event messages are safely stored.' });
    S.push({ at: 'box', token: { ...msg('delivered'), lines: ['cds watch bookstore', 'receiver is back:', 'deliver the message'] }, ghosts: g1,
      notes: { box: 'Delivers it now', on: 'Restarted' }, tables: T(), file: 'config', code: ['"file-based-messaging"'],
      cap: 'Restart the receiver with <code>cds watch bookstore</code>. All messages emitted while the receiver was down stayed in the messaging queue and are delivered when the server is back.' });
  }

  const recv = (again) => S.push({ at: 'on', token: { title: 'msg.data', meta: again ? 'sent again' : 'received', pill: 'msg', lines: [['ID', '201'], ['rating', '4.5']] }, ghosts: g1,
    notes: { on: again ? 'Second try' : 'Handler runs' }, tables: T(), file: 'recv', code: ["messaging.on('my/custom/topic'", 'const { ID, rating } = msg.data'],
    cap: again ? 'The broker sends the message again, and the handler runs once more.'
      : 'The bookstore registered a handler on the same topic; the necessary topic subscription was created automatically. The payload is in <code>msg.data</code>.' });

  recv(false);
  if (k === 'throws') {
    S.push({ at: 'on', token: { title: 'Error', meta: 'thrown', pill: 'error', lines: ['the handler throws'] }, ghosts: g1,
      notes: { on: 'Throws' }, tables: T(), file: 'recv', code: ['return cds.run(UPDATE(Books, ID)'],
      cap: 'Suppose the handler throws an error, for example because the database is briefly unavailable. Nothing is written.' });
    S.push({ at: 'box', route: 'direct', token: { ...msg('not consumed'), lines: ['not consumed properly:', 'the broker sends', 'the message again'] }, ghosts: g1,
      notes: { box: 'Sends it again', on: 'Failed' }, tables: T(), file: 'recv', code: ["messaging.on('my/custom/topic'"],
      cap: 'If one handler throws an error, the message broker is informed that the message couldn\'t be consumed properly, and sends it again. To avoid endless cycles, consider catching all errors.' });
    recv(true);
  }
  S.push({ at: 'db', token: { title: 'SQL', meta: 'to the db', pill: 'UPDATE', lines: ['UPDATE Books', 'SET rating = ?', 'WHERE ID = ?', '[4.5, 201]'], em: [3] }, ghosts: g1, active: ['on'],
    tables: T(UPDATED, { cells: { 201: ['rating'] }, old: { 201: { rating: 4 } } }), file: 'recv', code: ['return cds.run(UPDATE(Books, ID).with({ rating }))'],
    cap: 'The handler updates the book: in row 201, <code>rating</code> goes from 4 to 4.5.' });
  S.push({ at: 'box', route: 'direct', token: { title: 'acknowledged', meta: 'consumed', pill: 'ack', lines: ['all handlers succeeded:', 'message acknowledged'] }, ghosts: { ...g1, db: { title: 'Updated', meta: 'Books', lines: ['rating 4.5'] } },
    notes: { box: 'Acknowledged' }, tables: T(UPDATED), file: 'recv', code: ["messaging.on('my/custom/topic'"],
    cap: 'Once all handlers are executed successfully, the message is acknowledged. The emitter never knew who received it: emitters are decoupled from receivers.' });
  return S;
}

const CASES = ['online', 'down', 'throws', 'rollback'];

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
  const S = Object.fromEntries(CASES.map((k) => [k, steps(k)]));
  let k = 'online';
  const code = codePanel(stage.querySelector('#ms-code'), [
    { id: 'emit', label: 'reviews: emitter', lang: 'js', code: EMITTER },
    { id: 'recv', label: 'bookstore: receiver', lang: 'js', code: RECEIVER },
    { id: 'config', label: 'package.json', lang: 'js', code: CONFIG },
  ], { label: 'Emitter, receiver and messaging configuration' });
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Event flow' });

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
