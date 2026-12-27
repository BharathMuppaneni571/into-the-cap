// Scene: the WebSocket plugin (@cap-js-community/websocket). A browser sends the
// ChatService's message function over a socket; the handler emits the received event,
// which the plugin pushes to connected clients. The service definition is capire's
// (plugins/#websocket). Handler, client code, kind option and @ws.user filtering come
// from the plugin's README, which capire links, and are labelled so on the page.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const WS = 'https://cap.cloud.sap/docs/plugins/#websocket';

const cdsFor = (o) => `${o.anno === 'none' ? '' : "@protocol: 'websocket'\n"}service ChatService {
  function message(text: String) returns String;${o.user !== 'none' ? `\n  @ws.user: '${o.user}'` : ''}
  event received {
    text: String;
  }
}`;
const IMPL = `module.exports = (srv) => {
  srv.on("message", async (req) => {
    await srv.emit("received", req.data);
    return req.data.text;
  });
};`;
const clientFor = (o) => (o.kind === 'socket.io' ? `const socket = io("/ws/chat");

socket.emit("message", { text: "Hello World" });

socket.on("received", (message) => {
  console.log(message.text);
});` : `const protocol = window.location.protocol === "https:" ? "wss://" : "ws://";
const socket = new WebSocket(protocol + window.location.host + "/ws/chat");

socket.send(
  JSON.stringify({
    event: "message",
    data: { text: input.value },
  }),
);

socket.addEventListener("message", (message) => {
  const payload = JSON.parse(message.data);
  switch (payload.event) {
    case "received":
      console.log(payload.data.text);
      break;
  }
});`);
const cfgFor = (o) => `{
  "cds": {
    "websocket": {
      "kind": "${o.kind}"
    }
  }
}`;

const CLIENTS = [
  { client: 'A', user: 'alice', where: 'this browser' },
  { client: 'B', user: 'bob', where: 'another browser' },
  { client: 'C', user: 'alice', where: 'a second tab' },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Browser A', sub: 'alice, chat page', outCaption: 'Sends a message', inCaption: 'Gets the return value', grow: 1.1, min: 210,
    info: { what: 'A chat page in alice\'s browser, connected to the service over a WebSocket (or Socket.IO) connection at <code>/ws/chat</code>.', like: 'Someone on a walkie-talkie channel.', href: WS } },
  { id: 'srv', kind: 'service', title: 'ChatService', sub: "@protocol: 'websocket'", grow: 2.6,
    info: { what: 'A CDS service exposed via the WebSocket protocol. It has a function <code>message</code> and an event <code>received</code>.', like: 'The channel\'s base station.',
      capire: 'Exposes a WebSocket protocol via WebSocket standard or Socket.IO for CDS services.', code: cdsFor({ anno: 'websocket', user: 'none' }), href: WS },
    stations: [
      { id: 'ws', title: 'WebSocket adapter', code: '/ws/chat', does: 'Turns a socket message into a call',
        info: { what: 'The plugin\'s adapter. It processes websocket messages as calls of the service\'s functions, actions and CRUD operations (from the plugin\'s README).', like: 'The radio operator who turns what you say into a written request.', href: WS } },
      { id: 'on', title: 'on', code: "'message'", does: 'Runs your handler, which emits received',
        info: { what: 'Your handler for the <code>message</code> function. It emits the <code>received</code> event and returns the text (code from the plugin\'s README).', like: 'The base station repeating your message to everyone on the channel.', code: IMPL, href: WS } },
      { id: 'ret', title: 'return', code: 'req.data.text', lane: 'out', does: 'Sends the function result back',
        info: { what: 'The function\'s return value goes back to the client that called it.', like: 'The base station saying "got it" to you alone.', href: WS } },
    ] },
  { id: 'db', kind: 'db', title: 'Connected clients', sub: 'websocket connections', grow: 1.5, min: 270, inCaption: 'Event in', outCaption: 'Pushed',
    info: { what: 'Every client connected to ChatService. Emitted events are broadcast to them; tenant and service isolation always apply (from the plugin\'s README).', like: 'Everyone tuned in to the channel.', href: WS },
    table: { name: 'clients', key: 'client', columns: ['client', 'user', 'received'], rows: CLIENTS.map((c) => ({ ...c, received: '' })),
      info: { what: 'Three open connections: alice in this browser and in a second tab, and bob.', like: 'Three walkie-talkies.' } } },
];

function simulate(o) {
  const text = String(o.text ?? '').trim();
  if (!text) throw new LabError('Type a message to send.');
  if (text.length > 60) throw new LabError('Keep the message under 60 characters for the picture.');
  const steps = [];
  const rows0 = CLIENTS.map((c) => ({ ...c, received: '' }));
  const T = (x = {}, rows = rows0) => ({ db: { rows, ...x } });
  const isIO = o.kind === 'socket.io';
  steps.push({ at: 'user', token: { title: 'message', meta: isIO ? 'socket.io' : 'ws', pill: 'message', lines: isIO ? ['socket.emit("message",', `  { text: "${text}" })`] : ['{ event: "message",', `  data: { text: "${text}" } }`] }, tables: T(), file: 'client', code: [isIO ? 'socket.emit("message"' : 'event: "message"'],
    cap: isIO ? 'With <code>kind: socket.io</code>, the browser emits <code>message</code> on its Socket.IO connection to <code>/ws/chat</code>.' : 'With the default <code>kind: ws</code>, the browser sends a JSON message naming the event <code>message</code> on its WebSocket to <code>/ws/chat</code>.',
    simple: 'alice types a chat message and sends it.' });
  const g = { user: { title: 'message', meta: 'sent' } };
  if (o.anno === 'none') {
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'no endpoint', meta: '/ws/chat', pill: 'no socket', lines: ['ChatService isn\'t served', 'via WebSocket'] }, ghosts: g, dim: ['ws', 'on', 'ret'], notes: { ws: 'Not served', on: 'Not run', ret: 'Not run' }, tables: T(), file: 'cds', code: ['service ChatService'],
      cap: 'Without <code>@protocol: \'websocket\'</code>, the service is served with the default protocol, OData V4, and there is no socket endpoint to connect to.', simple: 'The service doesn\'t listen on a socket, so nothing happens.' });
    return { steps, outcome: 'Not served via WebSocket', tone: 'fail' };
  }
  steps.push({ at: 'ws', token: { title: 'req', meta: 'message', pill: 'req', lines: [['event', "'message'"], ['data', `{ text: '${text}' }`], ['user', "'alice'"]] }, ghosts: g, notes: { ws: 'Calls message()' }, tables: T(), file: 'cds', code: ['function message'],
    cap: 'The adapter turns the socket message into a call of the service\'s <code>message</code> function, in the context of the connection\'s user, alice.', simple: 'The adapter turns the chat message into a call to the service.' });
  steps.push({ at: 'on', token: { title: 'srv.emit', meta: 'received', pill: 'emit', lines: [['event', "'received'"], ['data', `{ text: '${text}' }`]] }, ghosts: g, notes: { on: 'Emits received' }, tables: T(), file: 'impl', code: ['srv.on("message"', 'await srv.emit("received", req.data)'],
    cap: 'Your handler emits the <code>received</code> event with the same data.', simple: 'Your code announces: a message was received.' });
  const who = CLIENTS.filter((c) => (o.user === 'includeCurrent' ? c.user === 'alice' : o.user === 'excludeCurrent' ? c.user !== 'alice' : true));
  const names = who.map((c) => c.client);
  const rows = CLIENTS.map((c) => ({ ...c, received: names.includes(c.client) ? text : '' }));
  const rule = o.user === 'includeCurrent' ? 'only clients of the current user, alice' : o.user === 'excludeCurrent' ? 'every client except those of the current user, alice' : 'all connected clients, including the sender\'s own';
  steps.push({ at: 'db', token: { title: 'received', meta: `to ${names.join(', ')}`, pill: 'broadcast', lines: [`{ text: '${text}' }`, `to ${names.join(', ')}`] }, ghosts: g, active: ['on'], tables: T({ hi: names, cells: Object.fromEntries(names.map((n) => [n, ['received']])) }, rows), file: o.user === 'none' ? 'impl' : 'cds', code: o.user === 'none' ? ['await srv.emit'] : ['@ws.user'],
    cap: `The plugin broadcasts <code>received</code> to ${rule}.${o.user !== 'none' ? ` That is what <code>@ws.user: '${o.user}'</code> on the event does, according to the plugin's README.` : ''}`,
    simple: names.length === 3 ? 'Everyone on the channel gets the message, alice\'s own tabs too.' : names.includes('B') ? 'Only bob gets it.' : 'Only alice\'s own tabs get it.' });
  steps.push({ at: 'db:back', token: { title: 'pushed', meta: `${names.length} clients`, pill: 'pushed', lines: who.map((c) => `${c.client}  ${c.user}: ${text}`) }, ghosts: g, active: ['on'], tables: T({}, rows), file: 'client', code: [isIO ? 'socket.on("received"' : 'case "received":'],
    cap: 'Each receiving client\'s listener for <code>received</code> runs and shows the text.', simple: 'The message pops up on their screens.' });
  steps.push({ at: 'ret', token: { title: 'return', meta: 'message()', pill: 'return', lines: [`'${text}'`] }, ghosts: g, notes: { ret: 'Returns the text' }, tables: T({}, rows), file: 'impl', code: ['return req.data.text'],
    cap: 'The handler returns <code>req.data.text</code> as the function\'s result.', simple: 'The service also answers alice directly.' });
  steps.push({ at: 'user:back', token: { title: 'result', meta: 'message()', pill: 'result', lines: [`'${text}'`] }, ghosts: g, tables: T({}, rows), file: 'impl', code: [],
    cap: 'Browser A gets the return value of its call.', simple: 'alice\'s browser gets the answer.' });
  return { steps, outcome: `received by ${names.join(', ')}`, tone: 'ok', names };
}

const DEF = { text: 'Hello World!', kind: 'ws', anno: 'websocket', user: 'none' };
const PRESETS = [
  { label: 'Broadcast to all', values: {}, expect: 'received by A, B, C', note: 'Events are broadcast to all websocket clients of the service.' },
  { label: "@ws.user: 'includeCurrent'", values: { user: 'includeCurrent' }, expect: 'received by A, C', note: 'Only alice\'s connections (README).' },
  { label: "@ws.user: 'excludeCurrent'", values: { user: 'excludeCurrent' }, expect: 'received by B', note: 'Everyone but alice\'s connections (README).' },
  { label: 'Socket.IO', values: { kind: 'socket.io' }, expect: 'received by A, B, C', note: 'Same service, Socket.IO on the wire.' },
  { label: 'Socket.IO, exclude current user', values: { kind: 'socket.io', user: 'excludeCurrent' }, expect: 'received by B', note: 'The filter is on the event, whatever the kind.' },
  { label: 'No protocol annotation', values: { anno: 'none' }, expect: 'Not served via WebSocket', note: 'The default protocol is OData V4.' },
];
const SCV = { all: DEF, incl: { ...DEF, user: 'includeCurrent' }, excl: { ...DEF, user: 'excludeCurrent' }, io: { ...DEF, kind: 'socket.io' } };

export function mountWebsocket(stage) {
  const choices = stage.querySelector('#ws-choices');
  const flow = new Flow(stage.querySelector('#ws-flow'), { actors: ACTORS, label: 'A chat message over WebSocket' });
  const code = codePanel(stage.querySelector('#ws-code'), [
    { id: 'cds', label: 'srv/chat-service.cds', lang: 'cds', code: cdsFor(DEF) },
    { id: 'impl', label: 'srv/chat-service.js', lang: 'js', code: IMPL },
    { id: 'client', label: 'index.html', lang: 'js', code: clientFor(DEF) },
    { id: 'cfg', label: 'package.json', lang: 'js', code: cfgFor(DEF) },
  ], { label: 'Service, handler, client and configuration' });
  const S = Object.fromEntries(Object.entries(SCV).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.all;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'cds', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'WebSocket flow' });
  const setCode = (o) => { code.setCode('cds', cdsFor(o)); code.setCode('client', clientFor(o)); code.setCode('cfg', cfgFor(o)); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    setCode(SCV[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Send your own message, pick the kind and who receives it',
    intro: 'Type a message, choose WebSocket standard or Socket.IO, and set who the <code>received</code> event goes to. alice sends from Browser A; bob is connected too, and alice has a second tab open.',
    fields: [
      { id: 'text', label: 'Message', type: 'text', wide: true },
      { id: 'kind', label: '<code>cds.websocket.kind</code>', type: 'select', options: [['ws', 'ws (default)'], ['socket.io', 'socket.io']] },
      { id: 'anno', label: 'Service annotation', type: 'select', options: [['websocket', "@protocol: 'websocket'"], ['none', 'none']] },
      { id: 'user', label: '<code>@ws.user</code> on the event', type: 'select', options: [['none', 'not set'], ['includeCurrent', "'includeCurrent'"], ['excludeCurrent', "'excludeCurrent'"]] },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'ws-bob', title: 'Only bob hears it',
        task: 'alice sends a message. Make only bob\'s browser get the <code>received</code> event, not alice\'s own tabs.',
        start: {}, outcome: 'received by B',
        hint: 'Annotate the event with a user filter that leaves out the current user.', solution: { user: 'excludeCurrent' },
        done: 'With <code>\'excludeCurrent\'</code>, clients established in the context of the current user are left out of the broadcast.' },
      { id: 'ws-tabs', title: 'Sync alice\'s tabs',
        task: 'Make the event reach only alice\'s own connections, in both her tabs.',
        start: {}, outcome: 'received by A, C',
        hint: 'The opposite filter.', solution: { user: 'includeCurrent' },
        done: 'With <code>\'includeCurrent\'</code>, only websocket clients established in the context of the current user are notified.' },
      { id: 'ws-io', title: 'Switch to Socket.IO',
        task: 'Serve the same chat over Socket.IO instead of the WebSocket standard, still reaching everyone.',
        start: {}, outcome: 'received by A, B, C',
        check: (v) => (v.kind === 'socket.io' ? true : 'The kind is still ws.'),
        hint: 'One configuration option picks the implementation.', solution: { kind: 'socket.io' },
        done: 'The service and handler stay the same; only the kind and the client code change.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setCode(v);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="all"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which annotation does capire show to expose a service via WebSocket?', options: ["@protocol: 'websocket'", '@odata', '@realtime'], answer: 0,
      why: 'capire\'s example annotates <code>ChatService</code> with <code>@protocol: \'websocket\'</code>.' },
    { q: 'Which two implementations can the plugin use?', options: ['WebSocket standard or Socket.IO', 'HTTP/2 or gRPC', 'Kafka or MQTT'], answer: 0,
      why: 'capire: the plugin exposes a WebSocket protocol via WebSocket standard or Socket.IO for CDS services.' },
    { q: 'In capire\'s ChatService, what do clients listen to?', options: ['The function message', 'The event received'], answer: 1,
      why: 'Clients call the function <code>message</code>, and listen for the event <code>received</code>, which carries the text.' },
  ], { href: WS });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ws-flow'));
  }
  return { flow, player };
}
