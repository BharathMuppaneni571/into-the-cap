// Scene: Messaging via message brokers (SAP Event Mesh, Event Mesh in SAP Integration Suite,
// SAP Cloud Application Event Hub, SAP Integration Suite, advanced event mesh) as an actor flow.
// The reviews app emits to its messaging service; the configured kind decides the broker and
// how the topic is built (publishPrefix, subscribePrefix, CloudEvents defaults); the broker keeps
// the message in a queue until the bookstore's handler takes it and updates Books.
// Sources: guides/events/event-mesh, guides/events/event-hub, guides/events/is-aem,
// node.js/messaging (Message Brokers, Topic Prefixes, Topic Manipulations), plugins/#event-hub.
// Every run, the buttons included, comes from one simulation of those rules.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MSG = 'https://cap.cloud.sap/docs/node.js/messaging';
const EM = 'https://cap.cloud.sap/docs/guides/events/event-mesh';
const EH = 'https://cap.cloud.sap/docs/guides/events/event-hub';

const NS = 'my/own/namespace'; // sample value for the instance's namespace
const EVENT = 'cap/msg/system/review/reviewed';

const KINDS = {
  'enterprise-messaging': { broker: 'SAP Event Mesh', proto: 'HTTP', em: true, http: true },
  'enterprise-messaging-shared': { broker: 'SAP Event Mesh', proto: 'AMQP', em: true },
  'event-mesh': { broker: 'Event Mesh in SAP Integration Suite', proto: 'HTTP', http: true, beta: true },
  'event-mesh-shared': { broker: 'Event Mesh in SAP Integration Suite', proto: 'AMQP', beta: true },
  'event-broker': { broker: 'SAP Cloud Application Event Hub', proto: 'HTTP', plugin: '@cap-js/event-broker', http: true },
  'advanced-event-mesh': { broker: 'SAP Integration Suite, advanced event mesh', plugin: '@cap-js/advanced-event-mesh', beta: true },
  'local-messaging': { broker: 'no broker', local: true },
};

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', rating: 4 },
  { ID: 207, title: 'Jane Eyre', rating: 3.5 },
  { ID: 251, title: 'The Raven', rating: 4.2 },
];

const EMIT = `const messaging = await cds.connect.to('messaging')

// in the reviews app, after a review is written
await messaging.emit('${EVENT}',
  { subject, rating })`;

const recvFor = (topic) => `const messaging = await cds.connect.to('messaging')

// in the bookstore
messaging.on('${topic}', msg => {
  const { subject, rating } = msg.data
  return cds.run(UPDATE(Books, subject).with({ rating }))
})`;

function configFor(v) {
  const profile = v.where === 'hybrid' ? 'hybrid' : 'production';
  const inner = [`"kind": "${v.kind}"`];
  if (v.format === 'cloudevents') inner.push('"format": "cloudevents"');
  if (v.publishPrefix) inner.push(`"publishPrefix": "${v.publishPrefix}"`);
  if (v.subscribePrefix) inner.push(`"subscribePrefix": "${v.subscribePrefix}"`);
  if (v.queueName) inner.push(`"queue": { "name": "${v.queueName}" }`);
  const body = inner.length === 1 ? `{ ${inner[0]} }` : `{\n        ${inner.join(',\n        ')}\n      }`;
  return `"cds": {
  "requires": {
    "messaging": {
      "[${profile}]": ${body}
    }
  }
}`;
}

const ACTORS = [
  { id: 'app', kind: 'user', title: 'reviews', sub: 'your code', outCaption: 'Emits', inCaption: 'Done', grow: 0.8, min: 150,
    info: { what: 'The reviews app. After a review is written, it emits the book\'s new average rating. Its code is the same for every broker.',
      like: 'Someone posting a letter: they don\'t care which postal company carries it.',
      capire: 'CAP provides out-of-the-box support for SAP Event Mesh, and automatically handles many things behind the scenes, so that application coding stays agnostic and focused on conceptual messaging.', href: EM } },
  { id: 'msg', kind: 'service', title: 'messaging', sub: 'cds.requires.messaging', grow: 1.15,
    info: { what: 'The messaging service your code connects to. Its <code>kind</code> in <code>cds.requires.messaging</code> decides which broker it talks to.',
      like: 'The post counter: you hand over the letter, the counter decides which carrier takes it.',
      capire: 'In CDS, you can configure one of the available broker services in your <code>requires</code> section.', href: `${MSG}#message-brokers` },
    stations: [
      { id: 'topic', title: 'topic', code: 'kind', does: 'Picks the broker, builds the topic',
        info: { what: 'Reads the configured <code>kind</code> and turns the event name into the topic the broker expects, adding a <code>publishPrefix</code> if one is set.',
          like: 'Writing the full address, with postcode, on the envelope.',
          capire: 'If you want the topics to start with a certain string, you can set a publish and/or a subscribe prefix in your message broker.',
          code: '"publishPrefix": "$namespace/",\n"subscribePrefix": "$namespace/"', href: `${MSG}#topic-prefixes` } },
    ] },
  { id: 'broker', kind: 'service', title: 'Broker', sub: 'SAP Event Mesh', grow: 1.15,
    info: { what: 'The message broker on SAP BTP. It keeps messages in queues, so they aren\'t lost when the receiver isn\'t available.',
      like: 'The postal company\'s depot, where letters wait until they can be delivered.',
      capire: 'All relevant incoming messages are first stored in those queues before they\'re consumed. This way messages aren\'t lost when the consuming application isn\'t available.', href: `${MSG}#message-brokers` },
    stations: [
      { id: 'queue', title: 'queue', code: 'chosen automatically', does: 'Keeps messages for the receiver',
        info: { what: 'The receiver\'s queue with its topic subscriptions. CAP creates both for you, from the handlers you register.',
          like: 'A pigeonhole with your name on it in the depot.',
          capire: 'You don\'t need to manually create queues or queue subscriptions as CAP takes care for that automatically based on declared events and subscriptions.',
          code: '"queue": { "name": "$namespace/my/own/queue" }', href: `${EM}#optional-configure-queue-names` } },
    ] },
  { id: 'bs', kind: 'service', title: 'bookstore', sub: 'receiver', grow: 1.15,
    info: { what: 'The bookstore app, a separate process. It listens to the topic and keeps each book\'s rating up to date.', like: 'The person the letter is addressed to.' },
    stations: [
      { id: 'on', title: 'on', code: `'${EVENT}'`, does: 'Writes the rating to Books',
        info: { what: 'The receiving handler. Registering it creates the subscription. The payload arrives in <code>msg.data</code>.',
          like: 'Opening the letter and noting what it says.',
          capire: 'The necessary topic subscriptions are automatically created.',
          code: `messaging.on('${EVENT}', msg => {\n  const { subject, rating } = msg.data\n  ...\n})`, href: `${MSG}#receiving-events` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: "bookstore's db", grow: 1.5, min: 250, inCaption: 'SQL in', outCaption: 'Done',
    info: { what: 'The bookstore\'s own database. Only the bookstore writes to it.', like: 'The bookstore\'s own notebook.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'rating'], rows: BOOKS,
      info: { what: 'Books with their average rating, kept up to date from the messages.', like: 'A price board updated whenever a note comes in.' } } },
];

/* ---------- the simulation ---------- */

const TOPIC_RE = /^[\w/.$+-]*$/;

// '+' in a subscription stands for exactly one topic level
function matches(sub, pub) {
  const a = sub.split('/'), b = pub.split('/');
  return a.length === b.length && a.every((x, i) => x === '+' || x === b[i]);
}

function simulate(v) {
  const K = KINDS[v.kind];
  if (!K || !['cloud', 'hybrid'].includes(v.where) || !['default', 'cloudevents'].includes(v.format)) throw new LabError('Pick one of the options offered.');
  const pp = String(v.publishPrefix ?? '').trim(), sp = String(v.subscribePrefix ?? '').trim();
  const qn = String(v.queueName ?? '').trim(), onTopic = String(v.onTopic ?? '').trim();
  if (!onTopic || !TOPIC_RE.test(onTopic) || !TOPIC_RE.test(pp) || !TOPIC_RE.test(sp) || !TOPIC_RE.test(qn)) throw new LabError('Write topics, prefixes and queue names with letters, digits and / . - _ $ + only.');
  if (onTopic.includes('+') || onTopic.includes('$')) throw new LabError('Put wildcards and $namespace into the subscribePrefix, not into the handler\'s topic.');
  if (K.local && (pp || sp || qn || v.format !== 'default')) throw new LabError('local-messaging runs inside one Node.js process: prefixes, queues and CloudEvents are shown for broker kinds only.');
  if (K.local && v.where === 'cloud') throw new LabError('capire describes local-messaging for one Node.js process, especially for automated tests. Pick "locally".');
  if ((v.kind === 'event-broker' || v.kind === 'advanced-event-mesh') && (pp || sp || qn || v.format !== 'default')) throw new LabError(`For ${v.kind}, capire points to the plugin's setup guide for options. The picture models prefixes, queue names and CloudEvents for the Event Mesh kinds only.`);
  if (v.format === 'cloudevents' && !K.em) throw new LabError('capire documents the CloudEvents default prefixes for the SAP Event Mesh kinds (enterprise-messaging and enterprise-messaging-shared).');
  if (K.http && v.where === 'hybrid' && v.kind !== 'event-broker') throw new LabError(`For local tests, capire uses ${v.kind === 'event-mesh' ? 'event-mesh-shared, best suited for local hybrid testing' : 'enterprise-messaging-shared, which uses AMQP by default and requires much less setup for local tests than the HTTP-based production variant'}. The picture doesn't model webhooks to your machine.`);
  if (v.kind === 'advanced-event-mesh' && v.where === 'hybrid') throw new LabError('capire leaves local setups for advanced event mesh to the plugin\'s setup guide.');

  const ce = v.format === 'cloudevents';
  const pubP = pp || (ce ? '$namespace/ce/' : ''), subP = sp || (ce ? '+/+/+/ce/' : '');
  const name = ce ? EVENT.replace(/\//g, '.') : EVENT;
  const onName = ce ? onTopic.replace(/\//g, '.') : onTopic;
  const res = (p) => p.replace(/\$namespace/g, NS);
  const pub = res(pubP) + name, sub = res(subP) + onName;
  const profile = v.where === 'hybrid' ? 'hybrid' : 'production';
  const code = { config: configFor({ ...v, publishPrefix: pp, subscribePrefix: sp, queueName: qn }), recv: recvFor(onTopic) };
  const T = (rows = BOOKS, x = {}) => ({ db: { rows, ...x } });
  const S = [];
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code, kind: v.kind, broker: K.broker, queue: K.local ? 'same process' : qn || (v.kind === 'event-broker' ? 'webhook' : 'chosen automatically') });
  const sid = 201, rating = 4.5;
  const emitted = { title: 'Emitted', meta: 'once committed', lines: [EVENT] };
  const g0 = { app: emitted };

  S.push({ at: 'app', token: { title: 'messaging.emit', meta: 'event', pill: 'emit', lines: [`'${EVENT}'`, ['subject', `'${sid}'`], ['rating', String(rating)]] },
    tables: T(), file: 'emit', code: [`await messaging.emit('${EVENT}'`],
    cap: `The reviews app emits the new average rating of book ${sid}. The code is the same whatever broker carries it: application coding stays agnostic and focused on conceptual messaging.${v.where === 'hybrid' ? ` It runs locally with <code>cds watch reviews --profile hybrid</code>, bound to the cloud instance with <code>cds bind</code>.` : ''}`,
    simple: 'The reviews app sends out a note: book 201 now has a 4.5 rating.' });

  const cfgLines = [['kind', v.kind], ['profile', `[${profile}]`]];
  if (ce) cfgLines.push(['format', 'cloudevents']);
  if (pubP) cfgLines.push(['publishPrefix', pubP]);
  cfgLines.push(['topic', pub]);
  const topicCap = K.local
    ? 'With <code>kind: local-messaging</code> there is no broker: you can use local messaging to communicate inside one Node.js process. It\'s especially useful in your automated tests.'
    : `The messaging service is configured with <code>kind: ${v.kind}</code>${K.plugin ? `, provided by the plugin <code>${K.plugin}</code>` : ''}. ${ce && !pp ? 'With <code>format: cloudevents</code>, the default prefixes <code>$namespace/ce/</code> and <code>+/+/+/ce/</code> are set, and slashes in the event name are replaced by dots. ' : ''}${pubP ? `The <code>publishPrefix</code> goes in front of the topic${pubP.includes('$namespace') ? `; <code>$namespace</code> is resolved from the instance's configured <code>namespace</code> (here the sample <code>${NS}</code>)` : ''}.` : 'No prefix is set, so the topic is the event name.'}`;
  S.push({ at: 'topic', token: { title: 'Topic', meta: v.kind, pill: 'topic', lines: cfgLines, em: [cfgLines.length - 1] }, ghosts: g0,
    notes: { topic: K.local ? 'No broker' : K.plugin ? `Plugin ${K.plugin}` : `${K.proto}` }, tables: T(), file: 'config', code: [`"kind": "${v.kind}"`, ...(pp ? ['"publishPrefix"'] : []), ...(ce ? ['"format"'] : [])],
    cap: topicCap,
    simple: K.local ? 'There is no post office: both apps run in the same program, so the note is handed over directly.' : `The settings say which post office to use (${K.broker}) and how to write the address on the note.` });

  const qLabel = K.local ? 'same process' : qn ? res(qn) : v.kind === 'event-broker' ? 'webhook' : 'chosen automatically';
  const g1 = { ...g0, 'app:back': { title: 'Done', meta: 'sent', lines: ['message handed to', K.local ? 'the same process' : K.broker] } };

  if (v.kind === 'event-broker' && v.where === 'hybrid') {
    S.push({ at: 'queue', token: { title: 'Event Hub', meta: 'HTTP', pill: 'HTTP', lines: ['sends events via HTTP', 'to a webhook URL:', 'not your laptop'], em: [2] }, ghosts: g0,
      dim: ['on'], notes: { queue: 'Can\'t reach localhost', on: 'Never called' }, tables: T(), file: 'config', code: ['"kind": "event-broker"'],
      cap: 'Since SAP Cloud Application Event Hub sends events via HTTP, you won\'t be able to receive events on your local machine unless you use a tunneling service. Therefore capire recommends a messaging service of kind <code>local-messaging</code> for local testing.',
      simple: 'This post office only delivers to addresses on the internet. Your laptop isn\'t one, so the note never arrives.' });
    return out('Not received locally: use local-messaging', 'capire recommends local-messaging for local tests with Event Hub.');
  }

  const qCap = K.local
    ? 'No broker and no queue: the message is passed on inside the same Node.js process.'
    : v.kind === 'event-broker'
      ? 'SAP Cloud Application Event Hub is the new default offering for messaging in SAP BTP. It delivers events to your app via HTTP, to the webhook URL configured for the instance, for example <code>~{incidents-srv-api/cert-url}/-/cds/event-broker/webhook</code> in capire\'s mta.yaml.'
      : v.kind === 'advanced-event-mesh'
        ? 'SAP Integration Suite, advanced event mesh (beta) is integrated with the plugin <code>@cap-js/advanced-event-mesh</code>. capire points to the plugin\'s setup guide for its details, so the picture shows only that the broker keeps the message.'
        : `${K.broker} keeps the message in the receiver's queue. ${qn ? `The queue name is configured with <code>queue.name</code>: if the queue already exists it's reused, otherwise it's created.` : 'CAP creates a queue for each receiver process automatically, chooses its name and adds the receiver\'s subscriptions.'} ${K.http ? 'Messages are transferred through HTTP; for incoming messages, a webhook is used.' : 'This shared variant is for single-tenant usage and uses AMQP by default.'}`;
  S.push({ at: 'queue', token: { title: 'In the queue', meta: K.local ? 'no broker' : K.proto || 'plugin', pill: 'message', lines: [['topic', pub], ['queue', qLabel], `{ subject: '${sid}', rating: ${rating} }`] }, ghosts: g1,
    notes: { queue: K.local ? 'Not needed' : K.http ? 'HTTP, webhook in' : K.proto ? 'AMQP' : 'Stored' }, tables: T(), file: 'config', code: qn ? ['"queue"'] : [`"kind": "${v.kind}"`],
    cap: qCap,
    simple: K.local ? 'The note goes straight to the bookstore in the same program.' : 'The post office keeps the note in the bookstore\'s box until it is picked up.' });

  if (!matches(sub, pub)) {
    S.push({ at: 'queue', token: { title: 'No match', meta: 'subscription', pill: 'message', lines: [['topic', pub], ['subscribed', sub]], em: [1] }, ghosts: g1,
      dim: ['on'], notes: { queue: 'No subscriber for it', on: 'Not subscribed' }, tables: T(), file: 'recv', code: [`messaging.on('${onTopic}'`],
      cap: `The bookstore's subscription is <code>${sub}</code>${sp ? `, built from its <code>subscribePrefix</code>` : ''}, but the message's topic is <code>${pub}</code>. They don't match, so the handler never runs. capire doesn't say what the broker does with such a message, so the picture stops here.`,
      simple: 'The bookstore asked for notes with a different address, so it never gets this one.' });
    return out('Not received: topics don\'t match', 'Publish and subscribe prefixes must lead to the same topic.');
  }

  S.push({ at: 'on', token: { title: 'msg.data', meta: 'received', pill: 'msg', lines: [['subject', `'${sid}'`], ['rating', String(rating)]] }, ghosts: g1,
    notes: { on: sub === onName ? 'Handler runs' : `Subscribed as ${sub.length > 18 ? 'prefix + topic' : sub}` }, tables: T(), file: 'recv', code: [`messaging.on('${onTopic}'`, 'const { subject, rating } = msg.data'],
    cap: `The bookstore registered its handler on <code>${onTopic}</code>; the subscription <code>${sub}</code> was created automatically${subP ? `, with the <code>subscribePrefix</code> in front` : ''}. ${K.em ? `Handling all broker-specific handshaking and acknowledgments is done by the <code>${v.kind}</code> implementation.` : ''}`,
    simple: 'The bookstore picks up the note and reads it.' });
  const UPDATED = BOOKS.map((b) => (b.ID === sid ? { ...b, rating } : b));
  S.push({ at: 'db', token: { title: 'SQL', meta: 'to the db', pill: 'UPDATE', lines: ['UPDATE Books', 'SET rating = ?', 'WHERE ID = ?', `[${rating}, ${sid}]`], em: [3] }, ghosts: g1, active: ['on'],
    tables: T(UPDATED, { cells: { [sid]: ['rating'] }, old: { [sid]: { rating: 4 } } }), file: 'recv', code: ['return cds.run(UPDATE(Books, subject).with({ rating }))'],
    cap: `The handler updates the book: in row ${sid}, <code>rating</code> goes from 4 to ${rating}.`,
    simple: `The bookstore writes 4.5 next to book ${sid}.` });
  S.push({ at: 'queue', route: 'direct', token: { title: 'acknowledged', meta: 'consumed', pill: 'ack', lines: K.local ? ['all handlers succeeded', 'same process'] : ['all handlers succeeded:', 'message acknowledged'] }, ghosts: { ...g1, db: { title: 'Updated', meta: 'Books', lines: [`rating ${rating}`] } },
    notes: { queue: K.local ? 'Done' : 'Acknowledged' }, tables: T(UPDATED), file: 'recv', code: [`messaging.on('${onTopic}'`],
    cap: `${K.local ? 'The handler has run inside the same process.' : 'Once all handlers are executed successfully, the message is acknowledged.'} Neither app\'s code mentions the broker: changing the <code>kind</code> is a configuration change.`,
    simple: 'The bookstore says "got it", and the note is crossed off.' });
  return out('Done: Books updated, message acknowledged');
}

/* ---------- presets and buttons ---------- */

const DEFAULTS = { kind: 'enterprise-messaging', where: 'cloud', format: 'default', publishPrefix: '', subscribePrefix: '', queueName: '', onTopic: EVENT };
const PRESETS = [
  { label: 'SAP Event Mesh, deployed', values: {}, expect: 'Done: Books updated, message acknowledged', note: 'HTTP-based <code>enterprise-messaging</code>: queues and subscriptions are created automatically.' },
  { label: 'Event Mesh, hybrid test', values: { kind: 'enterprise-messaging-shared', where: 'hybrid' }, expect: 'Done: Books updated, message acknowledged', note: 'The shared variant uses AMQP and needs much less setup for local tests.' },
  { label: 'Namespace prefixes', values: { publishPrefix: '$namespace/', subscribePrefix: '$namespace/' }, expect: 'Done: Books updated, message acknowledged', note: 'CAP enforces the prefixing rules for both emitting and subscribing.' },
  { label: 'Only a publish prefix', values: { publishPrefix: '$namespace/' }, expect: 'Not received: topics don\'t match', note: 'The receiver subscribes to the plain topic, the sender publishes with a prefix.' },
  { label: 'CloudEvents format', values: { kind: 'enterprise-messaging-shared', format: 'cloudevents' }, expect: 'Done: Books updated, message acknowledged', note: 'Default prefixes <code>$namespace/ce/</code> and <code>+/+/+/ce/</code>, slashes replaced by dots.' },
  { label: 'Event Hub, deployed', values: { kind: 'event-broker' }, expect: 'Done: Books updated, message acknowledged', note: 'Plugin <code>@cap-js/event-broker</code>, events arrive via HTTP.' },
  { label: 'Event Hub on your laptop', values: { kind: 'event-broker', where: 'hybrid' }, expect: 'Not received locally: use local-messaging', note: 'Event Hub sends events via HTTP, so it can\'t reach your machine without a tunnel.' },
  { label: 'Advanced event mesh', values: { kind: 'advanced-event-mesh' }, expect: 'Done: Books updated, message acknowledged', note: 'Plugin <code>@cap-js/advanced-event-mesh</code>; the details are in its setup guide.' },
  { label: 'local-messaging test', values: { kind: 'local-messaging', where: 'hybrid' }, expect: 'Done: Books updated, message acknowledged', note: 'Inside one Node.js process, no broker at all.' },
];
const BUTTONS = { em: {}, shared: { kind: 'enterprise-messaging-shared', where: 'hybrid' }, ns: { publishPrefix: '$namespace/', subscribePrefix: '$namespace/' }, hub: { kind: 'event-broker' }, hubLocal: { kind: 'event-broker', where: 'hybrid' } };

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

export function mountMessageBrokers(stage) {
  const host = stage.querySelector('#mb-flow');
  const choices = stage.querySelector('#mb-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'An event from the reviews app through the configured message broker to the bookstore and its table' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.em;
  const code = codePanel(stage.querySelector('#mb-code'), [
    { id: 'config', label: 'package.json', lang: 'js', code: S.em.code.config },
    { id: 'emit', label: 'reviews: emitter', lang: 'js', code: EMIT },
    { id: 'recv', label: 'bookstore: receiver', lang: 'js', code: S.em.code.recv },
  ], { label: 'Messaging configuration, emitter and receiver' });
  const msgSub = host.querySelector('.fl-actor[data-actor="msg"] .fl-name small');
  const brokerSub = host.querySelector('.fl-actor[data-actor="broker"] .fl-name small');
  const kindCode = host.querySelector('.fl-station[data-station="topic"] .fl-st-code');
  const qCode = host.querySelector('.fl-station[data-station="queue"] .fl-st-code');
  const onCode = host.querySelector('.fl-station[data-station="on"] .fl-st-code');
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Broker flow' });
  const label = (r) => {
    if (msgSub) msgSub.textContent = r.kind;
    if (brokerSub) brokerSub.textContent = r.broker;
    if (kindCode) kindCode.textContent = r.kind;
    if (qCode) qCode.textContent = r.queue;
    if (onCode) onCode.textContent = `'${r.code.recv.match(/messaging\.on\('([^']+)'/)[1]}'`;
  };
  const load = (r) => {
    code.setCode('config', r.code.config);
    code.setCode('recv', r.code.recv);
    label(r);
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };
  label(S.em);

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Switch the broker kind, prefixes and where it runs',
    intro: 'Pick the <code>kind</code>, where the apps run, the format and the prefixes, and the topic the bookstore listens on. The flow, the configuration and the topics follow.',
    fields: [
      { id: 'kind', label: '<code>kind</code>', type: 'select', options: Object.keys(KINDS) },
      { id: 'where', label: 'The apps run', type: 'select', options: [['cloud', 'deployed, [production] profile'], ['hybrid', 'locally, [hybrid] profile with cds bind']] },
      { id: 'format', label: '<code>format</code>', type: 'select', options: [['default', 'default'], ['cloudevents', 'cloudevents']] },
      { id: 'publishPrefix', label: '<code>publishPrefix</code>', type: 'text', hint: 'Empty for none. $namespace is resolved from the instance.' },
      { id: 'subscribePrefix', label: '<code>subscribePrefix</code>', type: 'text', hint: 'Empty for none. + stands for one topic level.' },
      { id: 'queueName', label: '<code>queue.name</code>', type: 'text', hint: 'Empty: chosen automatically' },
      { id: 'onTopic', label: 'Bookstore listens on', type: 'text', wide: true, hint: `The reviews app emits ${EVENT}` },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'mb-prefix', title: 'Follow the namespace rule',
        task: 'The reviews app now publishes with <code>$namespace/</code> in front, and nothing arrives. Make the bookstore receive it again, keeping the publish prefix.',
        start: { publishPrefix: '$namespace/' },
        outcome: 'Done: Books updated, message acknowledged',
        check: (v) => (String(v.publishPrefix).trim() === '$namespace/' ? true : 'Keep the publishPrefix $namespace/.'),
        hint: 'Event Mesh recommends the prefix both when emitting and when subscribing.',
        solution: { publishPrefix: '$namespace/', subscribePrefix: '$namespace/' },
        done: 'capire: SAP Event Mesh documentation recommends to prefix all event names with the service instance\'s configured namespace, both, when emitting as well as when subscribing to events.' },
      { id: 'mb-local', title: 'Test Event Hub logic on your laptop',
        task: 'Production uses Event Hub. Get the update to land in a local test run, the way capire recommends.',
        start: { kind: 'event-broker', where: 'hybrid' },
        outcome: 'Done: Books updated, message acknowledged',
        check: (v) => (v.where === 'hybrid' ? true : 'Stay with a local run.'),
        hint: 'Event Hub sends events via HTTP. Which kind does capire recommend for local testing?',
        solution: { kind: 'local-messaging', where: 'hybrid' },
        done: 'capire: we recommend to use a messaging service of kind <code>local-messaging</code> for local testing.' },
      { id: 'mb-queue', title: 'Name your own queue',
        task: 'Manage the queue yourself: name it <code>$namespace/my/own/queue</code> on SAP Event Mesh, and still get the update.',
        start: {},
        outcome: 'Done: Books updated, message acknowledged',
        check: (v) => (String(v.queueName).trim() === '$namespace/my/own/queue' ? true : 'Set queue.name to $namespace/my/own/queue.'),
        hint: 'Use the queue.name field.',
        solution: { queueName: '$namespace/my/own/queue' },
        done: 'capire: in both cases, automatically chosen queue names or explicitly configured ones, if the queue already exists it\'s reused, otherwise it\'s created.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="em"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You move from SAP Event Mesh to SAP Cloud Application Event Hub. What changes in your <code>emit</code> and <code>on</code> code?', options: ['Nothing, only the configuration', 'Every topic name', 'The handler signatures'], answer: 0,
      why: 'CAP handles the broker behind the scenes, so application coding stays agnostic and focused on conceptual messaging. You change <code>kind</code> (and add the plugin for Event Hub).' },
    { q: 'Do you create queues and subscriptions for SAP Event Mesh by hand?', options: ['Yes, before the first run', 'No, CAP creates them'], answer: 1,
      why: 'You don\'t need to manually create queues or queue subscriptions as CAP takes care for that automatically based on declared events and subscriptions.' },
    { q: 'Which kind does capire suggest for running against SAP Event Mesh from your laptop?', options: ['enterprise-messaging', 'enterprise-messaging-shared', 'file-based-messaging'], answer: 1,
      why: 'The <code>enterprise-messaging-shared</code> variant uses AMQP by default and requires much less setup for local tests than the HTTP-based production variant.' },
    { q: 'Why can\'t you receive SAP Cloud Application Event Hub events on your local machine?', options: ['It sends events via HTTP', 'It needs Java', 'It has no queues'], answer: 0,
      why: 'Since it sends events via HTTP, you won\'t be able to receive events locally unless you use a tunneling service. capire recommends <code>local-messaging</code> for local testing.' },
    { q: 'Your app is authenticated with XSUAA and uses <code>kind: enterprise-messaging</code>. What must you grant to SAP Event Mesh?', options: ['The scope $XSAPPNAME.emcallback', 'Nothing, webhooks need no scope'], answer: 0,
      why: 'SAP Event Mesh needs the scope <code>$XSAPPNAME.emcallback</code> to be able to trigger the handshake and send messages to the webhook.' },
  ], { href: `${MSG}#message-brokers` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
