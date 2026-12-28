// Scene: Receiving Events from SAP S/4HANA Cloud Systems as an actor flow.
// SAP S/4HANA sends a BusinessPartner event to SAP Event Mesh or SAP Cloud Application Event Hub;
// the app's messaging service subscribes to it (CAP creates the technical topic), the event
// declaration added to the imported API maps it to BusinessPartner.Changed, and the handler
// registered on the connected API_BUSINESS_PARTNER service receives msg.data.
// Source: guides/events/s4 (Find & Import APIs, Add Missing Event Declarations,
// Consume Events Agnostically, Configure CAP, Using Low-Level Messaging).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const S4 = 'https://cap.cloud.sap/docs/guides/events/s4';
const TL = (t) => [t.slice(0, t.indexOf('v1.')), `  ${t.slice(t.indexOf('v1.'))}`];
const TYPE = (ev) => `sap.s4.beh.businesspartner.v1.BusinessPartner.${ev}.v1`;

const MODEL = `// filling in missing events as found on SAP Business Accelerator Hub
using { API_BUSINESS_PARTNER as S4 } from './API_BUSINESS_PARTNER';
extend service S4 with {
  event BusinessPartner.Created @(topic:'sap.s4.beh.businesspartner.v1.BusinessPartner.Created.v1') {
    BusinessPartner : String
  }
  event BusinessPartner.Changed @(topic:'sap.s4.beh.businesspartner.v1.BusinessPartner.Changed.v1') {
    BusinessPartner : String
  }
}`;
const MODEL_NONE = `// cds import <downloaded edmx file>
// imported API_BUSINESS_PARTNER: entities, no events
using { API_BUSINESS_PARTNER as S4 } from './API_BUSINESS_PARTNER';`;

const agnostic = (ev) => `const S4Bupa = await cds.connect.to ('API_BUSINESS_PARTNER')
S4bupa.on ('${ev}', msg => {...})`;
const lowlevel = (ev) => `const messaging = await cds.connect.to ('messaging')
messaging.on ('${ev}', (msg) => {
  const { BusinessPartner } = msg.data
  console.log('--> Event received: BusinessPartner changed (ID="'+BusinessPartner+'")')
})`;

const CONFIG = {
  'event-mesh': `"cds": {
  "requires": {
    "messaging": {
      "kind": "enterprise-messaging-shared",
      "format": "cloudevents",
      // implicitly applied default prefixes
      "publishPrefix": "$namespace/ce/",
      "subscribePrefix": "+/+/+/ce/"
    }
  }
}`,
  'event-broker': `"cds": {
  "requires": {
    "messaging": {
      "kind": "event-broker"
    }
  }
}`,
};
const BROKER = { 'event-mesh': 'SAP Event Mesh', 'event-broker': 'SAP Cloud Application Event Hub' };

const ACTORS = [
  { id: 's4', kind: 'user', title: 'SAP S/4HANA', sub: 'Cloud system', outCaption: 'Sends an event', inCaption: 'Delivered', grow: 0.85, min: 150,
    info: { what: 'The SAP S/4HANA system. It must be configured to send out specific event messages to your SAP Event Mesh or SAP Cloud Application Event Hub instance; capire leaves that configuration to the S/4HANA documentation.',
      like: 'A head office that sends out notices whenever a customer\'s details change.',
      capire: 'SAP S/4HANA integrates SAP Event Mesh as well as SAP Cloud Application Event Hub for messaging.', href: `${S4}#configure-sap-s4hana` } },
  { id: 'broker', kind: 'service', title: 'Broker', sub: 'SAP Event Mesh', grow: 1.05,
    info: { what: 'The message broker that S/4HANA sends to and your app subscribes at.', like: 'The postal service between head office and your branch.',
      capire: 'All the other information on this page can be ignored, as it\'s about standard CloudEvents wire format attributes, which are always the same, and handled automatically by CAP behind the scenes for you.', href: `${S4}#find-information-about-events` },
    stations: [
      { id: 'bk', title: 'deliver', code: 'CloudEvents message', does: 'Passes the event to subscribers',
        info: { what: 'The broker carries the event in the CloudEvents wire format and delivers it to the queues subscribed to it.', like: 'Sorting the notice into the pigeonholes of everyone who asked for it.', href: `${S4}#configure-cap` } },
    ] },
  { id: 'msg', kind: 'service', title: 'messaging', sub: 'your app', grow: 1.05,
    info: { what: 'Your app\'s messaging service, bound to the broker instance that S/4HANA sends to.', like: 'Your branch\'s mail room.',
      capire: 'CAP has built-in support for SAP Event Mesh as well as SAP Cloud Application Event Hub.', href: `${S4}#configure-cap` },
    stations: [
      { id: 'sub', title: 'subscription', code: '+/+/+/ce/', does: 'Subscribes to the S/4 event type',
        info: { what: 'CAP works out the technical topic for the S/4HANA event and adds the subscription to your queue, from the event names you entered.',
          like: 'Telling the post office which kinds of notices to put in your box.',
          capire: 'All the complex processes, like determining the correct technical topic to subscribe to and adding this subscription to a queue, will be done automatically in the background.', href: `${S4}#using-low-level-messaging` } },
    ] },
  { id: 'app', kind: 'service', title: 'API_BUSINESS_PARTNER', sub: 'imported, connected', grow: 1.5,
    info: { what: 'The imported S/4HANA API, extended with the events it lacks, and connected with <code>cds.connect.to</code>.', like: 'Your branch\'s copy of head office\'s rule book, with the missing page added.',
      capire: 'In contrast to CAP, the asynchronous APIs of SAP S/4HANA are separate from synchronous APIs (that is, OData, REST). On CAP side, you need to fill this gap.', href: `${S4}#add-missing-event-declarations` },
    stations: [
      { id: 'decl', title: 'event', code: '@topic', does: 'Maps the S/4 type to your event',
        info: { what: 'The event declaration you add to the imported service. Its <code>@topic</code> is the event name as found on SAP Business Accelerator Hub.',
          like: 'A label that says: notices of this type are "BusinessPartner changed".',
          capire: 'With that, your developers can enter event names as they\'re found on SAP Business Accelerator Hub.',
          code: "event BusinessPartner.Changed\n  @(topic:'sap.s4.beh.businesspartner.v1.BusinessPartner.Changed.v1') {\n  BusinessPartner : String\n}", href: `${S4}#add-missing-event-declarations` } },
      { id: 'on', title: 'on', code: "'BusinessPartner.Changed'", does: 'Receives msg.data',
        info: { what: 'Your handler, registered on the connected S/4HANA service, the same way as on CAP services.',
          like: 'The clerk who reads each notice.',
          capire: 'With agnostic consumption, you can easily receive events from SAP S/4HANA the same way as from CAP services.',
          code: "const S4Bupa = await cds.connect.to ('API_BUSINESS_PARTNER')\nS4bupa.on ('BusinessPartner.Changed', msg => {...})", href: `${S4}#consume-events-agnostically` } },
    ] },
  { id: 'db', kind: 'db', title: 'Your handler', sub: 'what it receives', grow: 1.6, min: 260, inCaption: 'msg in', outCaption: '',
    info: { what: 'What reaches your handler: the event name it registered on, and the payload in <code>msg.data</code>.', like: 'The notices on the clerk\'s desk.' },
    table: { name: 'msg', key: 'n', columns: ['event', 'BusinessPartner'], rows: [],
      info: { what: 'One row per message the handler received.', like: 'A list of the notices that arrived.' } } },
];

/* ---------- the simulation ---------- */

function simulate(v) {
  if (!BROKER[v.broker] || !['agnostic', 'lowlevel'].includes(v.style) || !['Changed', 'Created'].includes(v.s4event)) throw new LabError('Pick one of the options offered.');
  const bp = String(v.bp ?? '').trim();
  if (!/^\d{1,10}$/.test(bp)) throw new LabError('Give the BusinessPartner as digits, like 000001.');
  const onEv = String(v.onEvent ?? '').trim();
  if (!/^[\w.]+$/.test(onEv)) throw new LabError('Write the event name with letters, digits, dots and underscores, like BusinessPartner.Changed.');
  if (v.broker === 'event-broker' && !v.filterOk) throw new LabError('The subscribeFilter is a setting of the SAP Event Mesh instance. Pick Event Mesh, or leave the box ticked.');
  const low = v.style === 'lowlevel';
  if (low && onEv.startsWith('BusinessPartner.')) throw new LabError('With low-level messaging, register on the event type as found on SAP Business Accelerator Hub, like sap.s4.beh.businesspartner.v1.BusinessPartner.Changed.v1.');
  if (!low && onEv.startsWith('sap.s4.beh.')) throw new LabError('With agnostic consumption, register on the declared event name, like BusinessPartner.Changed.');
  if (!low && !['BusinessPartner.Changed', 'BusinessPartner.Created'].includes(onEv)) throw new LabError('This model declares BusinessPartner.Created and BusinessPartner.Changed. Register on one of them.');

  const type = TYPE(v.s4event), sentName = `BusinessPartner.${v.s4event}`;
  const em = v.broker === 'event-mesh';
  const code = { model: v.declared ? MODEL : MODEL_NONE, srv: low ? lowlevel(onEv) : agnostic(onEv), config: CONFIG[v.broker] };
  const S = [];
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code, broker: v.broker, onEv, low });
  const T = (rows = [], x = {}) => ({ db: { rows, ...x } });
  const sent = { title: 'Sent', meta: 'event', lines: [`BusinessPartner ${v.s4event.toLowerCase()}`, `ID ${bp}`] };
  const g0 = { s4: sent };
  const handlerKey = low ? 'messaging.on' : 'S4bupa.on';

  S.push({ at: 's4', token: { title: 'Event', meta: 'from S/4HANA', pill: 'event', lines: [...TL(type), ['data', `{ BusinessPartner: '${bp}' }`]], em: [0, 1] }, tables: T(), file: 'model', code: [],
    cap: `In SAP S/4HANA, business partner ${bp} is ${v.s4event === 'Changed' ? 'changed' : 'created'}. The system is configured to send this event to your ${BROKER[v.broker]} instance. The event name, as found on SAP Business Accelerator Hub, is <code>${type}</code>.`,
    simple: `Head office sends a notice: customer ${bp} was ${v.s4event === 'Changed' ? 'changed' : 'created'}.` });
  S.push({ at: 'bk', token: { title: 'CloudEvents message', meta: BROKER[v.broker], pill: 'message', lines: ['type', ...TL(type), ['data', `{ BusinessPartner: '${bp}' }`]] }, ghosts: g0,
    notes: { bk: em ? 'Event Mesh' : 'Event Hub' }, tables: T(), file: 'config', code: [em ? '"kind": "enterprise-messaging-shared"' : '"kind": "event-broker"'],
    cap: `${BROKER[v.broker]} carries the event. Apart from the event name and the <code>data</code> payload, its attributes are standard CloudEvents wire format attributes, which are always the same, and handled automatically by CAP behind the scenes.`,
    simple: 'The post office carries the notice to whoever asked for this kind of notice.' });

  if (em && !v.filterOk) {
    S.push({ at: 'sub', token: { title: 'Subscription', meta: 'not allowed', pill: 'subscribe', lines: [['subscribePrefix', '+/+/+/ce/'], 'instance restricts', 'subscribeFilter to', '${namespace}'], em: [1, 2, 3] }, ghosts: g0,
      dim: ['decl', 'on'], notes: { sub: 'Filter too narrow', on: 'Never called' }, tables: T(), file: 'config', code: ['"subscribePrefix": "+/+/+/ce/"'],
      cap: 'Your Event Mesh instance restricts its <code>subscribeFilter</code>s to <code>${namespace}</code>, as the default configuration in the SAP Event Mesh documentation recommends. S/4HANA\'s events come from another namespace, so the subscription <code>+/+/+/ce/…</code> isn\'t allowed. capire: ensure you configure your service instance to allow the pattern <code>+/+/+/ce/*</code> for subscriptions. capire doesn\'t show the resulting error, so the picture stops.',
      simple: 'Your post office box only accepts notices from your own office, so notices from head office are turned away.' });
    return out('Not received: subscription not allowed', 'Allow the pattern +/+/+/ce/* for subscriptions on the Event Mesh instance.');
  }

  if (!low && !v.declared) {
    S.push({ at: 'decl', token: { title: 'No event', meta: 'not declared', pill: 'event', lines: ['API_BUSINESS_PARTNER', 'has entities only:', `no ${onEv}`], em: [2] }, ghosts: g0,
      dim: ['on'], notes: { sub: 'No topic known', decl: 'Missing', on: 'Never called' }, tables: T(), file: 'model', code: ['imported API_BUSINESS_PARTNER'],
      cap: `The imported API came from the EDMX spec, which describes OData only. The asynchronous APIs of SAP S/4HANA are separate from synchronous APIs, so <code>${onEv}</code> isn't declared and CAP doesn't know which S/4HANA event it stands for. On CAP side, you need to fill this gap. capire doesn't describe what happens without it, so the picture stops.`,
      simple: 'Your rule book has no page for this notice, so nobody knows it is meant for you.' });
    return out('Not received: event declaration missing', 'Add the event declarations found on SAP Business Accelerator Hub.');
  }

  const wanted = low ? onEv : TYPE(onEv.split('.')[1]);
  S.push({ at: 'sub', token: { title: 'Subscription', meta: 'created by CAP', pill: 'subscribe', lines: [...(em ? [['subscribePrefix', '+/+/+/ce/']] : [['kind', 'event-broker']]), 'event', ...TL(wanted)] }, ghosts: g0,
    notes: { sub: 'Created automatically' }, tables: T(), file: low ? 'srv' : 'config', code: low ? [`messaging.on ('${onEv}'`] : [em ? '"subscribePrefix": "+/+/+/ce/"' : '"kind": "event-broker"'],
    cap: `${low ? `The handler is registered directly on the messaging service, on the event's <code>type</code>. ` : `From the event declaration's <code>@topic</code>, `}CAP determines the correct technical topic to subscribe to and adds the subscription to the queue, automatically in the background.${em ? ' For SAP Event Mesh, <code>format: cloudevents</code> implicitly applies the prefixes <code>$namespace/ce/</code> and <code>+/+/+/ce/</code>.' : ''}`,
    simple: 'Your app tells the post office which notices it wants.' });

  if (wanted !== type) {
    S.push({ at: 'sub', token: { title: 'Not subscribed', meta: 'other event', pill: 'event', lines: [['arrives', sentName], ['subscribed', low ? onEv.replace('sap.s4.beh.businesspartner.v1.', '') : onEv]], em: [0] }, ghosts: g0,
      dim: ['decl', 'on'], notes: { sub: `Only ${low ? 'that type' : onEv}`, on: 'Not for this event' }, tables: T(), file: 'srv', code: [low ? `messaging.on ('${onEv}'` : `S4bupa.on ('${onEv}'`],
      cap: `S/4HANA sent <code>${type}</code>, but the only handler is registered on ${low ? `<code>${onEv}</code>` : `<code>${onEv}</code>, which is <code>${wanted}</code>`}. Without a handler for it, there is no subscription for this event, and nothing reaches your code.`,
      simple: 'Your app only asked for the other kind of notice, so this one never comes.' });
    return out('Not received: no handler for this event', 'Register a handler on the event that S/4HANA sends.');
  }

  if (low) {
    S.push({ at: 'decl', token: { title: 'Skipped', meta: 'low-level', pill: 'msg', lines: ['no CDS declaration', 'needed: the handler', 'uses the type itself'] }, ghosts: g0,
      dim: ['decl'], notes: { decl: 'Not used here' }, tables: T(), file: 'srv', code: [`messaging.on ('${onEv}'`],
      cap: 'With low-level messaging you don\'t add the events to a CDS service model. The <code>messaging</code> service is bound directly to the broker instance S/4HANA sends to, and the handler names the event\'s <code>type</code>.',
      simple: 'This app skips the rule book and asks for the notice by its full official name.' });
  } else {
    S.push({ at: 'decl', token: { title: 'Event', meta: '@topic matches', pill: 'event', lines: [['event', onEv], '@topic', ...TL(type)], em: [0] }, ghosts: g0,
      notes: { decl: 'Matches the @topic' }, tables: T(), file: 'model', code: [`event ${onEv} @(topic`],
      cap: `The event declaration you added says that <code>${onEv}</code> has the <code>@topic</code> <code>${type}</code>, with one element <code>BusinessPartner : String</code>. So the message becomes the event <code>${onEv}</code> of the connected service.`,
      simple: `The rule book says: this notice is "${onEv}".` });
  }
  const row = { n: 1, event: low ? onEv : onEv, BusinessPartner: bp };
  S.push({ at: 'on', token: { title: 'msg', meta: 'received', pill: 'msg', lines: [...(low ? ['event', ...TL(onEv)] : [['event', `'${onEv}'`]]), ['data', `{ BusinessPartner: '${bp}' }`]] }, ghosts: g0,
    notes: { on: low ? `Logs ID="${bp}"` : 'Handler runs' }, tables: T(), file: 'srv', code: low ? [`messaging.on ('${onEv}'`, 'const { BusinessPartner } = msg.data', 'console.log'] : [`S4bupa.on ('${onEv}'`],
    cap: low ? `The handler runs and reads <code>BusinessPartner</code> from <code>msg.data</code>. It logs <code>--&gt; Event received: BusinessPartner changed (ID="${bp}")</code>.`
      : `Your handler on <code>${onEv}</code> runs, the same way as for events from CAP services. The payload is in <code>msg.data</code>.`,
    simple: 'Your app\'s clerk gets the notice and reads which customer it is about.' });
  S.push({ at: 'db', token: { title: 'msg.data', meta: 'in your handler', pill: 'data', lines: [['BusinessPartner', `'${bp}'`]] }, ghosts: { ...g0, 's4:back': { title: 'Delivered', meta: 'consumed', lines: ['to your app'] } }, active: ['on'],
    tables: T([row], { fresh: [1] }), file: 'srv', code: low ? ['console.log'] : [`S4bupa.on ('${onEv}'`],
    cap: `The handler has the business partner's ID, <code>${bp}</code>, and can act on it. What it does next is your code: capire's example leaves it as <code>{...}</code>${low ? ', the low-level one logs it' : ''}.`,
    simple: `The app now knows customer ${bp} changed and can do something about it.` });
  return out('Done: event received');
}

/* ---------- presets and buttons ---------- */

const DEFAULTS = { broker: 'event-mesh', style: 'agnostic', declared: true, s4event: 'Changed', onEvent: 'BusinessPartner.Changed', bp: '000001', filterOk: true };
const PRESETS = [
  { label: 'Event Mesh, agnostic', values: {}, expect: 'Done: event received', note: 'The declared event with its <code>@topic</code> lets your handler use the name <code>BusinessPartner.Changed</code>.' },
  { label: 'Event Hub, agnostic', values: { broker: 'event-broker' }, expect: 'Done: event received', note: 'Same code, <code>kind: event-broker</code>.' },
  { label: 'No event declaration', values: { declared: false }, expect: 'Not received: event declaration missing', note: 'The imported EDMX has no events: you need to fill this gap.' },
  { label: 'Low-level messaging', values: { style: 'lowlevel', onEvent: TYPE('Changed') }, expect: 'Done: event received', note: 'Register on the event\'s <code>type</code>; no CDS declaration needed.' },
  { label: 'Created, handler on Changed', values: { s4event: 'Created' }, expect: 'Not received: no handler for this event', note: 'Only the event you registered on is subscribed.' },
  { label: 'Restricted subscribeFilter', values: { filterOk: false }, expect: 'Not received: subscription not allowed', note: 'Do not restrict subscribeFilters to ${namespace}.' },
  { label: 'Low-level, BusinessPartner 000042', values: { style: 'lowlevel', onEvent: TYPE('Changed'), bp: '000042', broker: 'event-broker' }, expect: 'Done: event received', note: 'Works with Event Hub too.' },
];
const BUTTONS = { em: {}, hub: { broker: 'event-broker' }, missing: { declared: false }, low: { style: 'lowlevel', onEvent: TYPE('Changed') }, created: { s4event: 'Created' } };

function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'Table msg, scrolls sideways');
    t.before(w);
    w.appendChild(t);
  });
}

export function mountS4Events(stage) {
  const host = stage.querySelector('#s4-flow');
  const choices = stage.querySelector('#s4-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'An SAP S/4HANA BusinessPartner event through the broker and your app\'s subscription to your handler' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.em;
  const code = codePanel(stage.querySelector('#s4-code'), [
    { id: 'model', label: 's4 events.cds', lang: 'cds', code: MODEL },
    { id: 'srv', label: 'handler', lang: 'js', code: agnostic('BusinessPartner.Changed') },
    { id: 'config', label: 'package.json', lang: 'js', code: CONFIG['event-mesh'] },
  ], { label: 'Event declarations, handler and messaging configuration' });
  const brokerSub = host.querySelector('.fl-actor[data-actor="broker"] .fl-name small');
  const bkCode = host.querySelector('.fl-station[data-station="bk"] .fl-st-code');
  const subCode = host.querySelector('.fl-station[data-station="sub"] .fl-st-code');
  const onCode = host.querySelector('.fl-station[data-station="on"] .fl-st-code');
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'S/4HANA event flow' });
  const load = (r) => {
    code.setCode('model', r.code.model);
    code.setCode('srv', r.code.srv);
    code.setCode('config', r.code.config);
    if (brokerSub) brokerSub.textContent = BROKER[r.broker];
    if (bkCode) bkCode.textContent = r.broker === 'event-mesh' ? 'CloudEvents, AMQP' : 'CloudEvents, HTTP';
    if (subCode) subCode.textContent = r.broker === 'event-mesh' ? '+/+/+/ce/' : 'event-broker';
    if (onCode) onCode.textContent = r.low ? 'messaging.on' : `'${r.onEv}'`;
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Edit the event, the declaration and the handler',
    intro: 'Choose what S/4HANA sends, whether the event is declared, how your handler is registered, and the broker. The flow and the code follow.',
    fields: [
      { id: 'broker', label: 'Broker', type: 'select', options: [['event-mesh', 'SAP Event Mesh'], ['event-broker', 'Event Hub']] },
      { id: 's4event', label: 'S/4HANA sends', type: 'select', options: [['Changed', 'Changed event'], ['Created', 'Created event']] },
      { id: 'bp', label: 'BusinessPartner', type: 'text', hint: 'The payload, like 000001' },
      { id: 'style', label: 'Your handler', type: 'select', options: [['agnostic', 'agnostic: S4bupa.on'], ['lowlevel', 'low-level: messaging.on']] },
      { id: 'onEvent', label: 'Registered on', type: 'text', wide: true, hint: 'Agnostic: BusinessPartner.Changed. Low-level: the full sap.s4.beh... type.' },
      { id: 'declared', label: 'Event declarations added to the imported API', type: 'toggle' },
      { id: 'filterOk', label: 'Event Mesh instance allows +/+/+/ce/* subscriptions', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 's4-decl', title: 'Fill the gap',
        task: 'You imported the BusinessPartner API, but your <code>BusinessPartner.Changed</code> handler gets nothing. Make it receive the event, keeping the agnostic style.',
        start: { declared: false },
        outcome: 'Done: event received',
        check: (v) => (v.style === 'agnostic' ? true : 'Keep the agnostic handler on S4bupa.'),
        hint: 'The EDMX spec describes OData only. Where do the events come from?',
        solution: { declared: true },
        done: 'capire: the asynchronous APIs of SAP S/4HANA are separate from synchronous APIs; on CAP side, you need to fill this gap with event declarations.' },
      { id: 's4-created', title: 'Catch new business partners',
        task: 'S/4HANA now sends <code>Created</code> events for new business partners. Get them into your handler.',
        start: { s4event: 'Created' },
        outcome: 'Done: event received',
        check: (v) => (v.s4event === 'Created' ? true : 'Keep S/4HANA sending Created.'),
        hint: 'Which event is your handler registered on?',
        solution: { s4event: 'Created', onEvent: 'BusinessPartner.Created' },
        done: 'capire\'s declarations include both <code>BusinessPartner.Created</code> and <code>BusinessPartner.Changed</code>, each with its own <code>@topic</code>.' },
      { id: 's4-filter', title: 'Open the Event Mesh filter',
        task: 'With SAP Event Mesh, nothing arrives although the event is declared and the handler is right. Fix the setup.',
        start: { filterOk: false },
        outcome: 'Done: event received',
        check: (v) => (v.broker === 'event-mesh' ? true : 'Stay with SAP Event Mesh.'),
        hint: 'Read the note under "Configure CAP" about subscribeFilters.',
        solution: { filterOk: true },
        done: 'capire: ensure you configure your service instance to allow the pattern <code>+/+/+/ce/*</code> for subscriptions. That is, do not restrict <code>subscribeFilter</code>s to <code>${namespace}</code>!' },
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
    { q: 'You ran <code>cds import</code> on the BusinessPartner EDMX. Does the imported model contain the BusinessPartner events?', options: ['Yes, with all topics', 'No, you add them yourself'], answer: 1,
      why: 'The asynchronous APIs of SAP S/4HANA are separate from synchronous APIs (OData, REST). You add the missing event declarations, as found on SAP Business Accelerator Hub.' },
    { q: 'What does <code>@topic</code> on the declared event hold?', options: ['The S/4HANA event name, as on SAP Business Accelerator Hub', 'The queue name', 'Your namespace'], answer: 0,
      why: 'With CAP\'s built-in support, your developers can enter event names as they\'re found on SAP Business Accelerator Hub.' },
    { q: 'Which SAP Event Mesh instance setting does capire warn about?', options: ['Restricting subscribeFilters to ${namespace}', 'Using plan default', 'Enabling webhooks'], answer: 0,
      why: 'Ensure the instance allows the pattern <code>+/+/+/ce/*</code> for subscriptions; do not restrict <code>subscribeFilter</code>s to <code>${namespace}</code>.' },
    { q: 'With low-level messaging, what do you register your handler on?', options: ['The event\'s type', 'BusinessPartner.Changed', 'The queue'], answer: 0,
      why: 'You register a handler on the <code>type</code> of the event, for example <code>sap.s4.beh.businesspartner.v1.BusinessPartner.Changed.v1</code>.' },
  ], { href: S4 });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
