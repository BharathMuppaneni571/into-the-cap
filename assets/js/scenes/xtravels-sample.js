// Scene: capire's XTravels sample for AI. You ask "Plan a trip to sapphire 27". With MCP only, a
// generic AI client (OpenCode) runs the ReAct loop and uses the @mcp services. With custom agents,
// the root agent TravelAgentService (served at /agent) connects to the FlightsService via MCP and to
// the EventsService and HotelsService subagents via A2A, delegates subtasks in natural language, and
// asks before calling createTravel (@agent.hitl). Every log line, port, prompt and service name is
// taken from capire (guides/ai/xtravels-sample).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const XT = 'https://cap.cloud.sap/docs/guides/ai/xtravels-sample';
const AG = 'https://cap.cloud.sap/docs/guides/ai/cap-agents';

/* ---------- code panel files ---------- */

const cdsFor = (o) => {
  if (o.approach === 'mcp') {
    const travel = o.mcpTravel === 'TravelService'
      ? `// xtravels/srv/travel-service/service.cds
@mcp service TravelService { ... }`
      : `// xtravels/srv/travel-agent/services.cds
@mcp service TravelAgentService {

  @readonly entity Customers as projection on s4.Customers;

  action createTravel (
    Customer_ID : String(6) @mandatory,
    Description : String  @mandatory,
    Bookings : many {
      Flight_ID     : String;
      Flight_date   : Date;
      FlightPrice   : Decimal;
      Currency_code : String;
    }
  ) returns {
    ID        : Integer;
    BeginDate : Date;
    EndDate   : Date;
  };
}`;
    return `// xtravels/srv/events/services.cds
@mcp service EventsService { ... }

// xtravels/srv/hotels/services.cds
@mcp service HotelsService { ... }

// xflights/srv/data-service.cds
@mcp service FlightsService { ... }

${travel}`;
  }
  return `// xtravels/srv/travel-agent/service.cds
@agent:'/agent' service TravelAgentService { ... }
// its createTravel action: ${o.hitl ? 'annotated with @agent.hitl' : 'not annotated with @agent.hitl'}

// xtravels/srv/events/services.cds
@agent service EventsService { ... }

// xtravels/srv/hotels/services.cds
@agent service HotelsService { ... }

// xflights/srv/data-service.cds, kept on MCP
@mcp service FlightsService { ... }`;
};

const termFor = (o) => {
  const client = o.client === 'opencode'
    ? '# in a separate terminal\nopencode'
    : '# then open the Chat Preview\n# http://localhost:4005/agent/preview';
  if (o.run === 'separate') {
    return `# each in its own terminal, in this order
cds w xtravels/srv/events
cds w xtravels/srv/hotels
cds w xflights
cds w xtravels

${client}`;
  }
  return `cds watch xtravels

${client}`;
};

const LLM = `[agents] - cds.connect.to 'llm' with: {
  kind: 'anthropic',
  model: 'claude-sonnet-4-6',
  credentials: {
    anthropicApiUrl: 'http://localhost:6655/anthropic/',
    apiKey: '***'
  }
}`;

const MOCKS = `[cds] - mocking sap.capire.events.EventsService { ... }
[cds] - mocking sap.capire.hotels.HotelsService { ...  }
[cds] - mocking sap.capire.flights.FlightsService { ... }
[cds] - mocking sap.capire.s4.business-partner { ... }
[cds] - serving TravelService { ... }
[cds] - server listening on { url: 'http://localhost:4005' }`;

const TRAVELS_LOG = `${LLM}
[agents] - sap.capire.travels.TravelAgentService request {
  conversation: '-',
  method: 'message/stream',
  text: 'Plan a trip to sapphire 27'
}
[agents:mcp] - Connecting to MCP service sap.capire.flights.FlightsService {
  at: 'http://localhost:4006/mcp/flights'
}
[agents:a2a] - Connecting to subagent sap.capire.hotels.HotelsService {
  at: 'http://localhost:4008/a2a/hotels'
}
[agents:a2a] - Connecting to subagent sap.capire.events.EventsService {
  at: 'http://localhost:4007/a2a/events'
}
[agents:a2a] - Sending message to sap.capire.events.EventsService {
  messageId: '59e07fd2-2227-4522-824c-40cc8272dbc4'
}

Find SAP Sapphire 2027 and tell me the event dates, city, venue, and prices.`;

const REMOTE_LOG = `// events process
[agents] - sap.capire.events.EventsService request {
  conversation: '-',
  method: 'message/send',
  text: 'Find SAP Sapphire 2027 and tell me the event dates, city, venue, and prices.'
}
[mcp] - sap.capire.events.EventsService describe { entities: [ 'Events' ] }
[mcp] - sap.capire.events.EventsService query {
  cql: "SELECT from Events {
    ID, name, startDate, endDate, city, venue, price
  } WHERE name like '%Sapphire%' AND year(startDate) = 2027"
}
[agents] - sap.capire.events.EventsService completed {
  conversation: 'd5fdcec4',
  duration: '7.9s'
}

// xflights process
[mcp] - sap.capire.flights.FlightsService describe {
  entities: [ 'Flights', 'Airlines', 'Airports', 'Supplements' ],
  actions: [ 'ReserveSeats', 'ReleaseSeats' ]
}
[mcp] - sap.capire.flights.FlightsService query {
  cql: "SELECT ID, name, city FROM Airports WHERE city = 'Orlando'"
}
[mcp] - sap.capire.flights.FlightsService query {
  cql: "SELECT ID, date, origin.city, destination.city, ... from Flights
  WHERE destination_ID = 'MCO' AND date = '2027-05-17' AND free_seats > 0"
}

// events process, later
[agents] - sap.capire.events.EventsService request {
  conversation: '-',
  method: 'message/send',
  text: \`Book 1 attendee pass for SAP Sapphire 2027 in Orlando
    for guest "Mrs. Anne Marie Pratt".\`
}
[mcp] - sap.capire.events.EventsService - call bookTicket {
  eventId: '4505f22c-817c-4db1-841c-afa9351b93ca',
  guest: 'Mrs. Anne Marie Pratt',
  seats: 1
}
[agents] - sap.capire.events.EventsService completed {
  conversation: '790039b6',
  duration: '9.1s'
}`;

const logFor = (o) => {
  if (o.approach === 'mcp') return MOCKS;
  if (o.run === 'separate') return TRAVELS_LOG;
  return `${MOCKS}\n${LLM}`;
};

/* ---------- the flow ---------- */

const rowsFor = (o) => {
  const sep = o.approach === 'agents' && o.run === 'separate';
  const as = (svc) => (o.approach === 'agents' && svc !== 'Flights' ? '@agent' : '@mcp');
  return [
    { service: 'Events', as: as('Events'), at: sep ? ':4007' : 'mocked', log: '' },
    { service: 'Hotels', as: as('Hotels'), at: sep ? ':4008' : 'mocked', log: '' },
    { service: 'Flights', as: as('Flights'), at: sep ? ':4006' : 'mocked', log: '' },
  ];
};

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'Chat Preview or OpenCode', outCaption: 'Sends a prompt', inCaption: 'Gets the answer', grow: 1.05, min: 200,
    info: { what: 'You, planning a trip. With MCP only you chat in a generic AI client such as OpenCode. With custom agents you chat in the Chat Preview of the agents plugin.',
      like: 'A traveller telling a travel agent where they want to go, instead of filling in booking forms.',
      capire: 'But instead of using OpenCode as a generic client, we use the Chat Preview provided by the <code>cap-js/agent</code> plugin, which you can open from <code>Preview</code> links that are available in the <em>index.html</em> for A2A agent endpoints – or simply open http://localhost:4005/agent/preview.', href: `${XT}#test-drive-with-chat-client` } },
  { id: 'srv', kind: 'service', title: 'xtravels', sub: 'TravelAgentService, :4005', grow: 3,
    info: { what: 'The xtravels app. Its <code>TravelAgentService</code> is either a tailored <code>@mcp</code> service, or, annotated with <code>@agent:\'/agent\'</code>, the root agent that composes the other services.',
      like: 'The lead travel agent, who phones the event desk and the hotel desk and looks up flights.',
      capire: 'Actually, with the need for tight integration gone, the services have no knowledge about or dependency on each other.', href: `${XT}#run-services-separately` },
    stations: [
      { id: 'req', title: 'request', code: 'message/stream', does: 'Starts a task for your prompt',
        info: { what: 'The root agent\'s A2A endpoint at <code>/agent</code>. Your prompt arrives here and starts a task.',
          like: 'The lead agent picking up the phone.',
          capire: 'The <code>TravelAgentService</code> is our root agent that coordinates travel planning and booking across multiple destinations.', href: `${XT}#agentify-given-services` } },
      { id: 'mcp', title: 'MCP', code: 'FlightsService', does: 'Asks the flights service over MCP',
        info: { what: 'The root agent keeps using the <code>FlightsService</code> via MCP; it is not turned into an agent. When run separately, the agent connects to it at <code>http://localhost:4006/mcp/flights</code>.',
          like: 'Looking up a timetable yourself instead of asking a colleague.',
          capire: 'Means that the <code>TravelAgentService</code> is auto-wired to the <code>FlightsService</code> through the MCP protocol, allowing it to request flight information as part of handling the user\'s travel planning request.', href: `${XT}#calling-remote-mcp-services` } },
      { id: 'a2a', title: 'A2A', code: 'Events, Hotels', does: 'Hands subtasks to subagents in words',
        info: { what: 'The <code>EventsService</code> and <code>HotelsService</code> are agents of their own. The root agent delegates subtasks to them as natural language messages over A2A.',
          like: 'Asking the event desk, in plain words, to find a conference and book a pass.',
          capire: 'This happens through natural language requests sent via A2A, as we can see in the subsequent log outputs of the <code>travels</code> app:', href: `${XT}#delegation-to-subagents` } },
      { id: 'react', title: 'ReAct loop', code: "cds.connect.to 'llm'", does: 'The LLM plans the next step',
        info: { what: 'The root agent\'s loop: the LLM decides the next step, guided by the <code>AGENTS.md</code> and <code>*/SKILL.md</code> files next to the service definition.',
          like: 'The lead agent thinking: what do I still need, and whom do I ask?',
          capire: 'In order to provide additional instructions and make move to a more deterministic behavior for the <code>TravelAgent</code>, we add an <code>AGENTS.md</code> as well as <code>*/SKILL.md</code> files for the individual subtasks.', href: `${XT}#add-custom-markdowns` } },
      { id: 'hitl', title: 'createTravel', code: 'action', lane: 'out', does: 'Saves the travel request',
        info: { what: 'The action of the tailored <code>TravelAgentService</code> that creates the travel request. In the custom agents setup it is annotated with <code>@agent.hitl</code>, so you approve it first.',
          like: 'The agent asking: shall I book this for you?',
          capire: 'Finally, allow the agent to call the <code>createTravel</code> action – which is annotated with <code>@agent.hitl</code> – when prompted:', href: `${XT}#test-drive-with-chat-client` } },
    ] },
  { id: 'db', kind: 'db', title: 'Other services', sub: 'mocked, or own processes', grow: 1.35, min: 260, inCaption: 'Request in', outCaption: 'Result out',
    info: { what: 'The services xtravels composes. Run all-in-one, they are mocked in the xtravels process. Run separately, each has its own terminal and port.',
      like: 'Independent desks, each run by its own team.',
      capire: 'We could also think of them as being developed and operated by independent teams, and only composed by the travel planning agent.', href: `${XT}#run-services-separately` },
    table: { name: 'services', key: 'service', columns: ['service', 'as', 'at', 'log'], rows: rowsFor({ approach: 'agents', run: 'separate' }),
      info: { what: 'One row per service: whether it is an agent or an MCP service, where it runs, and the latest thing its log shows.',
        like: 'A row of terminal windows.',
        capire: 'Run each of the lines below in a separate terminal, in the given order:', href: `${XT}#run-services-separately` } } },
];

const PROMPT = /^plan a trip to sapphire 27$/i;

function simulate(o) {
  const text = String(o.prompt ?? '').trim();
  if (!PROMPT.test(text)) throw new LabError('This simulation follows capire\'s prompt: Plan a trip to Sapphire 27. Any other prompt is up to the LLM, which a simulation can\'t model faithfully.');
  const steps = [];
  const base = rowsFor(o);
  const rows = (edit = {}) => base.map((r) => ({ ...r, ...(edit[r.service] || {}) }));
  const T = (edit, extra = {}) => ({ db: { rows: rows(edit), ...extra } });
  const code = cdsFor(o);
  const res = (outcome, tone, more = {}) => ({ steps, outcome, tone, code, ...more });

  if (o.approach === 'mcp') {
    if (o.client === 'preview') {
      steps.push({ at: 'user', token: { title: 'Chat Preview', meta: 'no agent', pill: 'preview', lines: [['open', 'localhost:4005/agent/preview']] }, tables: T(), file: 'term', code: ['agent/preview'],
        cap: 'You try to open the Chat Preview. It is provided by the agents plugin, from <code>Preview</code> links in the <em>index.html</em> for A2A agent endpoints.', simple: 'You look for the chat window of the travel agent.' });
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'no preview', meta: 'no A2A endpoint', pill: 'none', lines: ['No @agent service,', 'so no agent endpoint', 'and no Chat Preview'] }, dim: ['req', 'mcp', 'a2a', 'react', 'hitl'], tables: T(), file: 'cds', code: ['@mcp service'],
        cap: 'With only <code>@mcp</code> annotations there is no A2A agent endpoint to preview. Use an MCP client instead: capire uses OpenCode, Claude Code, or any other MCP client.', simple: 'There is no travel agent to chat with yet, only tools for an AI client.' });
      return res('no Chat Preview: no A2A endpoint', 'fail');
    }
    if (o.run === 'separate') throw new LabError('capire test-drives the MCP-only setup all-in-one, with cds w xtravels, and shows no log for running it separately. Switch Run to all-in-one.');
    steps.push({ at: 'user', token: { title: 'prompt', meta: 'OpenCode', pill: 'prompt', lines: [['client', 'opencode'], ['text', `'${text}'`]] }, tables: T(), file: 'term', code: ['opencode'],
      cap: `With the server running in one terminal, you start OpenCode in a separate terminal and enter the prompt <code>${text}</code>.`, simple: 'You ask an AI app on your laptop to plan a trip.' });
    if (o.mcpTravel === 'TravelService') {
      steps.push({ at: 'db', route: 'direct', token: { title: 'describe', meta: '@mcp TravelService', pill: 'describe', lines: ['a lot of entities,', 'mostly for value helps'] }, dim: ['req', 'mcp', 'a2a', 'react', 'hitl'], notes: { react: 'Runs in OpenCode' }, tables: T(), file: 'cds', code: ['@mcp service TravelService'],
        cap: 'capire chose not to <code>@mcp</code>-enable the existing <code>TravelService</code>: it is tailored for Fiori clients and exposes a lot of entities, mostly for value helps, which would pollute context windows.', simple: 'The AI gets a huge menu, mostly of things it doesn\'t need.' });
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'not as in capire', meta: 'context polluted', pill: 'polluted', lines: ['Prefer a tailored,', 'use case-oriented service'] }, dim: ['req', 'mcp', 'a2a', 'react', 'hitl'], notes: { react: 'Runs in OpenCode' }, tables: T(), file: 'cds', code: [],
        cap: 'capire\'s tip: always prefer tailored, use case-oriented services, to avoid polluting and eating up context windows. Switch to the tailored <code>TravelAgentService</code>.', simple: 'Give the AI a small menu made for the job instead.' });
      return res('context polluted: TravelService', 'fail');
    }
    const dimMcp = { dim: ['req', 'mcp', 'a2a', 'react'], notes: { react: 'Runs in OpenCode', req: 'No agent here', a2a: 'No agents here' } };
    steps.push({ at: 'db', route: 'direct', token: { title: 'MCP tools', meta: 'from OpenCode', pill: 'MCP', lines: ['describe, query, call', 'on the @mcp services'] }, ...dimMcp, tables: T({ Events: { log: 'MCP tools' }, Hotels: { log: 'MCP tools' }, Flights: { log: 'MCP tools' } }, { hi: ['Events', 'Hotels', 'Flights'] }), file: 'cds', code: ['@mcp service EventsService', '@mcp service HotelsService', '@mcp service FlightsService'],
      cap: 'The generic <code>build</code> agent in OpenCode runs the ReAct loop itself and uses the MCP services. Run all-in-one, the required services are mocked in the xtravels process.', simple: 'The AI app looks up events, hotels and flights itself.' });
    steps.push({ at: 'user:back', token: { title: 'trip plan', meta: 'proposed', pill: 'plan', lines: ['proposed trip plan:', 'event, hotel, flights', 'customer name?'] }, ...dimMcp, tables: T({ Events: { log: 'MCP tools' }, Hotels: { log: 'MCP tools' }, Flights: { log: 'MCP tools' } }), file: 'cds', code: [],
      cap: 'You see a proposed trip plan with coordinated event, hotel, and flight details. Answer the questions the agent asks you back.', simple: 'You get a plan, and a question back.' });
    steps.push({ at: 'user', token: { title: 'answer', meta: 'you', pill: 'reply', lines: [['customer', 'Anne Pratt']] }, ...dimMcp, tables: T(), file: 'cds', code: ['Customer_ID'],
      cap: 'When asked to provide a customer name, you enter <em>Anne Pratt</em>.', simple: 'You say who is travelling.' });
    steps.push({ at: 'hitl', route: 'direct', token: { title: 'createTravel', meta: 'MCP call', pill: 'call', lines: [['Customer_ID', 'String(6)'], ['Description', 'String'], ['Bookings', 'many { Flight_ID, … }']] }, ...dimMcp, notes: { ...dimMcp.notes, hitl: 'Called via MCP' }, tables: T(), file: 'cds', code: ['action createTravel'],
      cap: 'OpenCode calls the <code>createTravel</code> action of the tailored <code>TravelAgentService</code>. The parameters shown are the action\'s signature; the values come from the conversation.', simple: 'The trip is saved.' });
    steps.push({ at: 'user:back', token: { title: 'booked', meta: 'travel details', pill: 'booked', lines: ['event attendance,', 'accommodation and', 'transportation booked'] }, ...dimMcp, notes: { ...dimMcp.notes, hitl: 'Done' }, tables: T(), file: 'cds', code: ['returns {'],
      cap: 'You see the confirmed, booked travel details. All of it with MCP alone, because travel planning is a well-known domain that most LLMs understand.', simple: 'You see your booked trip.' });
    return res('booked via MCP, from OpenCode', 'ok');
  }

  // custom agents
  if (o.client === 'opencode') throw new LabError('capire test-drives the custom agents step by step in the Chat Preview. It mentions OpenCode as another way but shows no log for it, so this simulation doesn\'t model it. Pick the Chat Preview.');
  steps.push({ at: 'user', token: { title: 'prompt', meta: 'Chat Preview', pill: 'prompt', lines: [['open', 'localhost:4005/agent/preview'], ['text', `'${text}'`]] }, tables: T(), file: 'term', code: ['agent/preview'],
    cap: `You open the Chat Preview at <code>http://localhost:4005/agent/preview</code> and enter the prompt <code>${text}</code>.`, simple: 'You ask the travel agent to plan a trip.' });
  steps.push({ at: 'req', token: { title: 'request', meta: 'TravelAgentService', pill: 'request', lines: [['conversation', "'-'"], ['method', "'message/stream'"], ['text', `'${text}'`]] }, notes: { req: 'Task started' }, tables: T(), file: o.run === 'separate' ? 'log' : 'cds', code: o.run === 'separate' ? ["method: 'message/stream'"] : ["@agent:'/agent'"],
    cap: 'The root agent served by <code>TravelAgentService</code> at <code>/agent</code> receives the request.', simple: 'The travel agent picks up your message.' });

  if (o.run === 'all') {
    steps.push({ at: 'react', route: 'direct', token: { title: 'LLM', meta: "cds.connect.to 'llm'", pill: 'LLM', lines: [['kind', "'anthropic'"], ['model', "'claude-sonnet-4-6'"]] }, notes: { req: 'Task started', react: 'Plans' }, tables: T(), file: 'log', code: ["kind: 'anthropic'"],
      cap: 'At startup the log showed the agent connecting to the LLM; capire points to Automatic Config in the CAP Agents guide for details. The ReAct loop now plans.', simple: 'The agent\'s brain starts planning.' });
    const all = { Events: { log: 'in-process' }, Hotels: { log: 'in-process' }, Flights: { log: 'in-process' } };
    steps.push({ at: 'db', token: { title: 'mocked services', meta: 'same process', pill: 'mocked', lines: ['Events, Hotels, Flights', 'mocked out of the box'] }, notes: { req: 'Task started', react: 'Plans' }, active: ['react'], tables: T(all, { hi: ['Events', 'Hotels', 'Flights'] }), file: 'log', code: ['mocking sap.capire.events', 'mocking sap.capire.hotels', 'mocking sap.capire.flights'],
      cap: 'Run all-in-one, all required services are mocked out of the box in the xtravels process. capire shows the individual calls only for the separate run: switch Run to separately to see them.', simple: 'The other desks are all in the same building this time.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'question', meta: 'from the agent', pill: 'ask', lines: ['traveller\'s name?', 'airport?', 'preferred hotel?'] }, tables: T(all), file: 'log', code: [],
      cap: 'When the agent asks you for more details or clarifications, provide them, for example the traveller\'s name, airport, and preferred hotel.', simple: 'The agent asks you a few questions.' });
    steps.push({ at: 'user', token: { title: 'answer', meta: 'you', pill: 'reply', lines: [['traveller', 'Anne Pratt'], ['airport', 'your pick'], ['hotel', 'your pick']] }, tables: T(all), file: 'log', code: [],
      cap: 'You answer in the chat.', simple: 'You answer.' });
    return finish(steps, o, T(all), res);
  }

  steps.push({ at: 'mcp', token: { title: 'connect', meta: 'MCP', pill: 'MCP', lines: [['to', 'FlightsService'], ['at', "'http://localhost:4006/mcp/flights'"]] }, notes: { req: 'Task started', mcp: 'Connected' }, tables: T(), file: 'log', code: ['Connecting to MCP service', '4006/mcp/flights'],
    cap: 'As soon as the <code>TravelAgentService</code> starts in response to the initial user request, it immediately connects to the remote <code>FlightsService</code> via MCP.', simple: 'It plugs into the flights desk.' });
  steps.push({ at: 'a2a', token: { title: 'connect', meta: 'A2A', pill: 'A2A', lines: [['subagent', 'HotelsService'], ['at', "':4008/a2a/hotels'"], ['subagent', 'EventsService'], ['at', "':4007/a2a/events'"]] }, notes: { req: 'Task started', mcp: 'Connected', a2a: '2 subagents' }, tables: T(), file: 'log', code: ['Connecting to subagent sap.capire.hotels', 'Connecting to subagent sap.capire.events'],
    cap: 'Immediately after, it also connects to the <code>HotelsService</code> and <code>EventsService</code>, this time through the A2A protocol.', simple: 'And it rings the hotel desk and the event desk.' });
  const n1 = { req: 'Task started', mcp: 'Connected', a2a: '2 subagents', react: 'Plans' };
  steps.push({ at: 'react', token: { title: 'LLM', meta: 'ReAct', pill: 'LLM', lines: [['model', "'claude-sonnet-4-6'"], ['next', 'ask EventsService']] }, notes: n1, tables: T(), file: 'log', code: ["model: 'claude-sonnet-4-6'"],
    cap: 'The ReAct loop asks the LLM for the next step, guided by the agent\'s <code>AGENTS.md</code> and skills. The first subtask goes to the events subagent.', simple: 'The agent\'s brain decides: first, find the event.' });
  steps.push({ at: 'a2a', token: { title: 'message', meta: 'to EventsService', pill: 'A2A', lines: ['Find SAP Sapphire 2027 and tell me', 'the event dates, city, venue,', 'and prices.'] }, notes: n1, tables: T(), file: 'log', code: ['Sending message to sap.capire.events', 'Find SAP Sapphire 2027'],
    cap: 'The root agent delegates the subtask through a natural language request sent via A2A.', simple: 'It asks the event desk, in plain words, to find the conference.' });
  const ev1 = { Events: { log: 'query Events' } };
  steps.push({ at: 'db', token: { title: 'EventsService', meta: ':4007, own process', pill: 'events', lines: [['method', "'message/send'"], ['describe', "[ 'Events' ]"], ['query', "name like '%Sapphire%'"], ['', 'AND year(startDate) = 2027']] }, notes: n1, active: ['a2a'], tables: T(ev1, { hi: ['Events'], cells: { Events: ['log'] } }), file: 'remote', code: ["method: 'message/send'", "like '%Sapphire%'"],
    cap: 'In the events process, the <code>EventsService</code> subagent receives the A2A message and processes it via service-local MCP queries.', simple: 'The event desk looks the conference up in its own list.' });
  steps.push({ at: 'db:back', token: { title: 'completed', meta: 'EventsService', pill: 'done', lines: [['conversation', "'d5fdcec4'"], ['duration', "'7.9s'"]] }, notes: n1, active: ['a2a'], tables: T(ev1), file: 'remote', code: ["duration: '7.9s'"],
    cap: 'The subagent completes after 7.9 seconds and answers the root agent.', simple: 'The event desk answers.' });
  steps.push({ at: 'mcp', token: { title: 'query', meta: 'to FlightsService', pill: 'MCP', lines: ['SELECT ID, name, city', 'FROM Airports', "WHERE city = 'Orlando'"] }, notes: n1, tables: T(ev1), file: 'remote', code: ["WHERE city = 'Orlando'"],
    cap: 'For flights, the root agent uses the <code>FlightsService</code> directly via MCP tools, not as a subagent.', simple: 'Now it looks up flights to Orlando itself.' });
  const ev2 = { ...ev1, Flights: { log: 'query Flights' } };
  steps.push({ at: 'db', token: { title: 'FlightsService', meta: ':4006, own process', pill: 'flights', lines: [['describe', "[ 'Airports', 'Flights' ]"], ['query', '… from Flights'], ['', "WHERE destination_ID = 'MCO'"], ['', "AND date = '2027-05-17'"], ['', 'AND free_seats > 0']] }, notes: n1, active: ['mcp'], tables: T(ev2, { hi: ['Flights'], cells: { Flights: ['log'] } }), file: 'remote', code: ["destination_ID = 'MCO'"],
    cap: 'In the xflights process, the incoming MCP requests from the <code>TravelAgentService</code> are received and processed by the <code>FlightsService</code>.', simple: 'The flights desk finds flights with free seats.' });
  steps.push({ at: 'user:back', route: 'direct', token: { title: 'question', meta: 'from the agent', pill: 'ask', lines: ['traveller\'s name?', 'airport?', 'preferred hotel?'] }, notes: n1, tables: T(ev2), file: 'remote', code: [],
    cap: 'When the agent asks you for more details or clarifications, provide them, for example the traveller\'s name, airport, and preferred hotel.', simple: 'The agent asks you a few questions.' });
  steps.push({ at: 'a2a', route: 'direct', token: { title: 'message', meta: 'to EventsService', pill: 'A2A', lines: ['Book 1 attendee pass for SAP', 'Sapphire 2027 in Orlando for', 'guest "Mrs. Anne Marie Pratt".'] }, notes: n1, tables: T(ev2), file: 'remote', code: ['Book 1 attendee pass'],
    cap: 'With your answers, the booking subtask is delegated to the <code>EventsService</code> later on.', simple: 'It asks the event desk to book a pass.' });
  const ev3 = { ...ev2, Events: { log: 'call bookTicket' } };
  steps.push({ at: 'db', token: { title: 'EventsService', meta: 'call', pill: 'bookTicket', lines: [['call', 'bookTicket'], ['guest', "'Mrs. Anne Marie Pratt'"], ['seats', '1']] }, notes: n1, active: ['a2a'], tables: T(ev3, { hi: ['Events'], cells: { Events: ['log'] } }), file: 'remote', code: ['call bookTicket', 'seats: 1'],
    cap: 'The subagent processes it by <code>call</code>-ing its local action <code>bookTicket</code>, and completes after 9.1 seconds.', simple: 'The event desk books the pass.' });
  return finish(steps, o, T(ev3), res);
}

// the last part of the custom-agents run: approve createTravel (or not), then the answer
function finish(steps, o, tables, res) {
  const n = { req: 'Task started', react: 'Plans' };
  const call = { title: 'createTravel', meta: 'TravelAgentService', pill: 'call', lines: [['Customer_ID', 'String(6)'], ['Description', 'String'], ['Bookings', 'many { Flight_ID, … }']] };
  if (o.hitl) {
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'approve?', meta: '@agent.hitl', pill: 'approve?', lines: ['Allow the agent to call', 'createTravel?'] }, notes: { ...n, hitl: 'Waits for you' }, tables, file: 'cds', code: ['createTravel action'],
      cap: '<code>createTravel</code> is annotated with <code>@agent.hitl</code>, so the agent pauses and asks for your approval before it calls the action.', simple: 'Before saving the trip, the agent asks: is that OK?' });
    const yes = o.decision === 'approve';
    steps.push({ at: 'user', token: { title: yes ? 'approve' : 'reject', meta: 'you', pill: yes ? 'approve' : 'reject', lines: [yes ? 'Yes, call createTravel' : 'No, don\'t call it'] }, notes: { ...n, hitl: 'Waits for you' }, tables, file: 'cds', code: ['createTravel action'],
      cap: yes ? 'You allow the agent to call the <code>createTravel</code> action.' : 'You don\'t allow it.', simple: yes ? 'You say yes.' : 'You say no.' });
    if (!yes) {
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'answer', meta: 'not created', pill: 'answer', lines: ['createTravel was', 'not called'] }, dim: ['hitl'], notes: { ...n, hitl: 'Not run' }, tables, file: 'cds', code: [],
        cap: 'Without your approval the agent may not execute the action, so no travel request is created. The wording of the answer is illustrative.', simple: 'Nothing is saved.' });
      return res('createTravel not run: rejected', 'ok');
    }
  }
  steps.push({ at: 'hitl', route: 'direct', token: call, notes: { ...n, hitl: o.hitl ? 'Approved, runs' : 'Runs at once' }, tables, file: 'cds', code: ['createTravel action'],
    cap: o.hitl ? 'Approved, the agent calls <code>createTravel</code>. The parameters shown are the action\'s signature from capire; the values come from the conversation.' : 'Without <code>@agent.hitl</code> the agent calls <code>createTravel</code> right away, without asking you.', simple: 'The trip is saved.' });
  steps.push({ at: 'user:back', token: { title: 'travel request', meta: 'created', pill: 'created', lines: [['returns', '{ ID, BeginDate, EndDate }']] }, notes: { ...n, hitl: 'Done' }, tables, file: 'cds', code: [],
    cap: 'The travel request is created and shows up in the travels app\'s list, which is left to display and approve travel requests.', simple: 'Your trip request is saved.' });
  return res(o.hitl ? 'travel created after approval' : 'travel created, no approval asked', 'ok');
}

const DEF = { prompt: 'Plan a trip to Sapphire 27', approach: 'agents', client: 'preview', run: 'separate', mcpTravel: 'TravelAgentService', hitl: true, decision: 'approve' };
const SC = {
  agents: DEF,
  mcp: { ...DEF, approach: 'mcp', client: 'opencode', run: 'all' },
  all: { ...DEF, run: 'all' },
  untailored: { ...DEF, approach: 'mcp', client: 'opencode', run: 'all', mcpTravel: 'TravelService' },
};
const PRESETS = [
  { label: 'Custom agents, run separately', values: {}, expect: 'travel created after approval', note: 'MCP to the flights, A2A to the subagents, approval before <code>createTravel</code>.' },
  { label: 'MCP only, from OpenCode', values: SC.mcp, expect: 'booked via MCP, from OpenCode', note: 'The generic <code>build</code> agent in OpenCode does the planning.' },
  { label: 'Custom agents, all-in-one', values: SC.all, expect: 'travel created after approval', note: 'Required services are mocked in one process.' },
  { label: 'Reject createTravel', values: { decision: 'reject' }, expect: 'createTravel not run: rejected', note: 'No approval, no action.' },
  { label: 'Without @agent.hitl', values: { hitl: false }, expect: 'travel created, no approval asked', note: 'The agent calls the action right away.' },
  { label: '@mcp on the Fiori TravelService', values: SC.untailored, expect: 'context polluted: TravelService', note: 'capire prefers a tailored service.' },
  { label: 'Chat Preview with MCP only', values: { ...SC.mcp, client: 'preview' }, expect: 'no Chat Preview: no A2A endpoint', note: 'The Chat Preview is for A2A agent endpoints.' },
];

export function mountXtravels(stage) {
  const choices = stage.querySelector('#xt-choices');
  const flow = new Flow(stage.querySelector('#xt-flow'), { actors: ACTORS, label: 'The XTravels sample planning a trip' });
  const code = codePanel(stage.querySelector('#xt-code'), [
    { id: 'cds', label: 'services.cds', lang: 'cds', code: cdsFor(DEF) },
    { id: 'term', label: 'terminal', lang: 'text', code: termFor(DEF) },
    { id: 'log', label: 'xtravels log', lang: 'text', code: logFor(DEF) },
    { id: 'remote', label: 'events and xflights logs', lang: 'text', code: REMOTE_LOG },
  ], { label: 'Annotations, commands and logs' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.agents;
  flow.reserve(Object.values(S).flat());
  const load = (o) => { code.setCode('cds', cdsFor(o)); code.setCode('term', termFor(o)); code.setCode('log', logFor(o)); };
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'cds', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'XTravels flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    load(SC[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the approach, the client, how it runs and the approval',
    intro: 'Pick MCP services or custom agents, the client, all-in-one or separate processes, and whether <code>createTravel</code> needs your approval. Then run capire\'s prompt.',
    fields: [
      { id: 'prompt', label: 'Prompt', type: 'text', wide: true, hint: 'capire\'s prompt: Plan a trip to Sapphire 27' },
      { id: 'approach', label: 'Approach', type: 'select', options: [['agents', 'Custom agents (@agent)'], ['mcp', 'MCP services (@mcp)']] },
      { id: 'client', label: 'Client', type: 'select', options: [['preview', 'Chat Preview'], ['opencode', 'OpenCode']] },
      { id: 'run', label: 'Run', type: 'select', options: [['separate', 'separately, one terminal each'], ['all', 'all-in-one, cds watch xtravels']] },
      { id: 'mcpTravel', label: 'Travels service with @mcp', type: 'select', options: [['TravelAgentService', 'tailored TravelAgentService'], ['TravelService', 'Fiori TravelService']] },
      { id: 'decision', label: 'When asked to approve', type: 'select', options: [['approve', 'approve'], ['reject', 'reject']] },
      { id: 'hitl', label: 'Annotate <code>createTravel</code> with <code>@agent.hitl</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'xt-split', title: 'Compose independent services',
        task: 'Start from MCP only in OpenCode. Change the setup so the root agent delegates to the events and hotels subagents over A2A, each service in its own process, and you approve the booking.',
        start: SC.mcp, outcome: 'travel created after approval',
        check: (v) => (v.run === 'separate' ? true : 'Run each service in its own terminal.'),
        hint: 'Agentify the services, chat in the Chat Preview, run separately.', solution: { approach: 'agents', client: 'preview', run: 'separate', hitl: true, decision: 'approve' },
        done: 'The <code>TravelAgentService</code> connects to the <code>FlightsService</code> via MCP and to the <code>HotelsService</code> and <code>EventsService</code> via A2A.' },
      { id: 'xt-clean', title: 'Keep the context window clean',
        task: 'The Fiori <code>TravelService</code> got <code>@mcp</code>. Get the trip booked from OpenCode the way capire recommends.',
        start: SC.untailored, outcome: 'booked via MCP, from OpenCode',
        hint: 'Which service did capire add just for MCP?', solution: { mcpTravel: 'TravelAgentService' },
        done: 'Prefer tailored, use case-oriented services, especially for AI-driven planning and booking.' },
      { id: 'xt-ask', title: 'Ask before booking',
        task: 'Make the agent stop and ask you before it calls <code>createTravel</code>, then don\'t let it.',
        start: { hitl: false }, outcome: 'createTravel not run: rejected',
        hint: 'One annotation on the action, then answer no.', solution: { hitl: true, decision: 'reject' },
        done: 'With <code>@agent.hitl</code>, the agent needs your approval before it may execute the action.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(v);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="agents"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Why does capire add a separate <code>TravelAgentService</code> for MCP instead of annotating the existing <code>TravelService</code>?', options: ['TravelService can\'t be annotated', 'TravelService is tailored for Fiori and exposes many value-help entities that would pollute context windows', 'MCP needs Java'], answer: 1,
      why: 'The TravelService is tailored for usage from Fiori clients and exposes a lot of entities, mostly for value helps, which would pollute context windows. capire prefers tailored, use case-oriented services.' },
    { q: 'How does the root agent talk to the <code>FlightsService</code>?', options: ['Via A2A, as a subagent', 'Via MCP', 'Via OData'], answer: 1,
      why: 'The TravelAgentService keeps using the FlightsService via MCP, so it isn\'t turned into an agent. It is auto-wired through the MCP protocol.' },
    { q: 'How are subtasks handed to the <code>EventsService</code> and <code>HotelsService</code>?', options: ['As CQL queries', 'As natural language requests sent via A2A', 'Through a shared database'], answer: 1,
      why: 'The root agent delegates individual subtasks through natural language requests sent via A2A; the subagent then uses its own service-local MCP queries.' },
    { q: 'When does the MCP-only setup with a generic client work well?', options: ['For well-known domains like travel planning', 'Only for specialized domains', 'Never, it needs custom agents'], answer: 0,
      why: 'Travel planning is a well-known domain most LLMs understand. For more specialized domains or unique workflows, custom agents fill the gap.' },
  ], { href: XT });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#xt-flow'));
  }
  return { flow, player, AG };
}
