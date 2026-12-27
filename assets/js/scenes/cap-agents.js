// Scene: a user chats with a CAP-level agent. The @cap-js/agents plugin serves an @agent
// CatalogService via A2A, runs a ReAct loop with the configured LLM, and uses the service's
// entities and actions as MCP tools. Prompts, log lines, @agent.hitl, quotas and cds.requires.llm
// kinds follow capire (guides/ai/cap-agents); submitOrder is capire's bookshop action.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const AG = 'https://cap.cloud.sap/docs/guides/ai/cap-agents';

const cdsFor = (o = {}) => `using { CatalogService  } from './cat-service';
annotate CatalogService with @agent;${o.hitl ? '\nannotate CatalogService.submitOrder with @agent.hitl;' : ''}`;

const cfgFor = (o = {}) => `{
  "cds": {
    "requires": {
      "llm": {
        "kind": "${o.llm || 'auto'}"${o.llm === 'aicore' ? ',\n        "model": "anthropic--claude-4.6-sonnet"' : ''}
      }
    },
    "agents": {
      "quotas": {
        "maxIncomingMessageLength": ${o.maxLen ?? 5000}
      }
    }
  }
}`;

const LOG = `[agents] - cds.connect.to 'llm' with: {
  kind: 'anthropic',
  model: 'claude-sonnet-4-6',
  ...
}
[cds] - serving CatalogService {
  at: [ ..., '/a2a/browse' ]
}
[agents] - CatalogService request {
  text: 'list books', ...
}
[mcp] - CatalogService describe {
  entities: [ 'Books' ]
}
[mcp] - CatalogService query {
  cql: 'SELECT ID, title, author, genre, ... from Books'
}
[agents] - CatalogService request {
  text: 'order wuthering heights', ...
}
[mcp] - CatalogService - call submitOrder {
  book: 201, quantity: 1
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 207, title: 'Jane Eyre', stock: 11 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 252, title: 'Eleonora', stock: 555 },
  { ID: 271, title: 'Catweazle', stock: 22 },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'Chat Preview, browser', outCaption: 'Sends a prompt', inCaption: 'Gets the answer', grow: 1.05, min: 200,
    info: { what: 'Someone chatting with your app, here in the Chat Preview at <code>/a2a/browse/preview/</code>. They need no local AI client and no access to an LLM of their own.',
      like: 'A customer talking to a shop assistant instead of filling in forms.',
      capire: 'Also the end user doesn\'t need any local AI client like <em>OpenCode</em>, nor do they need access to an LLM directly.', href: `${AG}#test-drive-locally` } },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: '@agent, served at /a2a/browse', grow: 3,
    info: { what: 'Your service, annotated with <code>@agent</code>. The <code>@cap-js/agents</code> plugin turns it into an agent served via the A2A protocol.',
      like: 'The shop gets its own assistant who knows every shelf.',
      capire: 'With that, the plugin auto-generates MCP tools from the service\'s entities and actions, creates a ReAct loop, and serves it via A2A protocol — no code required.', href: `${AG}#using-agent-annotation` },
    stations: [
      { id: 'a2a', title: 'A2A', code: '/a2a/browse', does: 'Starts a task, checks the quotas',
        info: { what: 'The agent\'s endpoint. Each prompt starts a task. Pre-request limits from <code>cds.agents.quotas</code> are checked before anything else runs.',
          like: 'The front desk that takes your request and checks you aren\'t over your limit.',
          capire: 'Pre-request limits are checked before graph execution starts.', href: `${AG}#pre-request-limits-http-429` } },
      { id: 'react', title: 'ReAct loop', code: 'cds.requires.llm', does: 'The LLM picks the next tool',
        info: { what: 'The agent loop: the configured LLM reads the prompt and the tool results so far, and decides which tool to use next, until it can answer.',
          like: 'An assistant who thinks, checks something, thinks again, then answers.',
          capire: 'The LLM used by an agent is configured via <code>cds.requires.llm</code>.', href: `${AG}#cdsrequiresllm` } },
      { id: 'tool', title: 'MCP tools', code: 'describe, query, call', does: 'Runs describe, query or call',
        info: { what: 'The service\'s entities and actions, offered to the agent as the MCP tools <code>describe</code>, <code>query</code> and <code>call</code>.',
          like: 'The assistant\'s hands: looking up the catalogue, placing an order.',
          capire: 'All entities and actions/functions defined in the CAP service are automatically made available as MCP tools to the agent locally.', href: `${AG}#autowired-tools-via-mcp` } },
      { id: 'reply', title: 'answer', code: 'LLM', lane: 'out', does: 'The LLM writes the answer',
        info: { what: 'With the tool results in hand, the LLM writes the answer that goes back over A2A.',
          like: 'The assistant telling you what they found.', href: AG } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.25, min: 240, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'The primary database. The tools read and write your data here; the plugin also keeps the agent\'s short-term memory in it.', like: 'The storeroom, and the assistant\'s notebook.',
      capire: 'The CAP-based agent harness provides short-term memory out-of-the-box via the connected primary database – that is in <em>SQLite</em> in local dev, <em>SAP HANA</em> in production.', href: `${AG}#persistence` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'The bookshop\'s books.', like: 'A shelf of index cards, one per book.' } } },
];

const PROMPTS = { 'list books': 'list', 'order wuthering heights': 'order' };

function simulate(o) {
  const text = String(o.prompt ?? '');
  const steps = [];
  const T = (extra = {}, rows = BOOKS) => ({ db: { rows, ...extra } });
  const audit = [];
  const ev = (e) => { if (o.audit) audit.push(e); };
  const max = o.maxLen;
  if (max === '' || !Number.isInteger(max) || max < 1) throw new LabError('Give maxIncomingMessageLength a whole number, like 5000.');
  const pTok = { title: 'prompt', meta: 'message/send', pill: 'prompt', lines: [['text', `'${text.length > 40 ? `${text.slice(0, 40)}…` : text}'`]] };
  steps.push({ at: 'user', token: pTok, tables: T(), file: 'cds', code: ['@agent;'],
    cap: `The user types <code>${text.length > 40 ? 'a long message' : text}</code> in the Chat Preview, which sends it to the agent's A2A endpoint.`, simple: 'You type a message to the shop\'s assistant.' });
  const g = { user: { title: 'prompt', meta: 'sent' } };
  if (text.length > max) {
    ev('IncomingMessageExceedingLength');
    steps.push({ at: 'a2a', token: { title: 'quota check', meta: 'pre-request', pill: 'quota', lines: [['length', String(text.length)], ['maxIncomingMessageLength', String(max)]] }, ghosts: g, notes: { a2a: 'Over the limit' }, tables: T(), file: 'cfg', code: ['maxIncomingMessageLength'],
      cap: `The message has ${text.length} characters, more than <code>maxIncomingMessageLength</code> (${max}). This pre-request limit is checked before graph execution starts.`, simple: 'The message is longer than allowed.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP 400', meta: 'Bad Request', pill: '400', lines: ['message exceeds', 'maxIncomingMessageLength'] }, ghosts: g, dim: ['react', 'tool', 'reply'], notes: { a2a: 'Rejected', react: 'Not run', tool: 'Not run', reply: 'Not run' }, tables: T(), file: 'cfg', code: [],
      cap: `capire's quota table lists HTTP 400 for <code>maxIncomingMessageLength</code>. The LLM is never called.${o.audit ? ' Audit event: <code>IncomingMessageExceedingLength</code>.' : ''}`, simple: 'The assistant refuses before even thinking about it.' });
    return { steps, outcome: '400: message too long', tone: 'fail', audit, code: cdsFor(o) };
  }
  const key = PROMPTS[text.trim().toLowerCase()];
  if (!key) throw new LabError('This simulation follows capire\'s two prompts: list books, and order wuthering heights. A real agent lets its LLM decide what to do with any other text, which a simulation can\'t model faithfully.');
  ev('AgentTaskStarted');
  steps.push({ at: 'a2a', token: { title: 'task', meta: 'started', pill: 'task', lines: [['text', `'${text}'`], ['quotas', 'within limits']] }, ghosts: g, notes: { a2a: 'Task started' }, tables: T(), file: 'log', code: ["text: '" + text + "'"],
    cap: `The A2A endpoint starts a new task. The log shows <code>[agents] - CatalogService request { text: '${text}' }</code>.${o.audit ? ' Audit event: <code>AgentTaskStarted</code>.' : ''}`, simple: 'The front desk opens a new job for your message.' });

  if (o.llm === 'mock') {
    ev('AgentDecision'); ev('AgentTaskCompleted');
    steps.push({ at: 'react', token: { title: 'LLM', meta: 'kind: mock', pill: 'mock', lines: ['dummy response'] }, ghosts: g, notes: { react: 'Mock LLM' }, tables: T(), file: 'cfg', code: ['"kind": "mock"'],
      cap: 'With <code>kind: mock</code>, the LLM is a pure mock for development: it provides dummy responses when called.', simple: 'A pretend brain answers with a placeholder.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'answer', meta: 'dummy', pill: 'answer', lines: ['(dummy response)'] }, ghosts: g, notes: { react: 'Mock LLM', tool: 'Not run' }, dim: ['tool'], tables: T(), file: 'cfg', code: [],
      cap: 'The user gets the dummy response. capire doesn\'t say what is in it, so the picture doesn\'t guess, and doesn\'t show tools being called.', simple: 'You get a placeholder answer.' });
    return { steps, outcome: 'completed: dummy response', tone: 'ok', audit, code: cdsFor(o) };
  }
  const llmLine = o.llm === 'aicore' ? ['llm', "aicore, 'anthropic--claude-4.6-sonnet'"] : ['llm', "auto: local Claude Code, Codex or OpenCode"];
  ev('AgentDecision');
  if (key === 'list') {
    steps.push({ at: 'react', token: { title: 'LLM decides', meta: 'ReAct', pill: 'think', lines: [llmLine, ['next', 'describe Books, then query']] }, ghosts: g, notes: { react: 'Picks describe, query' }, tables: T(), file: 'cfg', code: ['"kind"'],
      cap: `The ReAct loop asks the LLM what to do. ${o.llm === 'aicore' ? 'With <code>kind: aicore</code> it connects to SAP AI Core.' : 'In development, <code>kind: auto</code> fetches missing credentials from a local Claude Code, Codex or OpenCode installation.'}`, simple: 'The assistant\'s brain decides to look at the catalogue.' });
    ev('ToolInvocation');
    steps.push({ at: 'tool', token: { title: 'describe', meta: 'MCP tool', pill: 'describe', lines: [['entities', "[ 'Books' ]"]] }, ghosts: g, notes: { tool: 'describe' }, tables: T(), file: 'log', code: ['describe {'],
      cap: 'First the agent calls the <code>describe</code> tool to learn about <code>Books</code>.', simple: 'It reads the menu.' });
    ev('ToolInvocation');
    steps.push({ at: 'tool', token: { title: 'query', meta: 'MCP tool', pill: 'query', lines: [['cql', 'SELECT ID, title, … from Books']] }, ghosts: g, notes: { tool: 'query' }, tables: T(), file: 'log', code: ['query {', "cql: 'SELECT"],
      cap: 'Then it calls the <code>query</code> tool with a CQL query, as capire\'s log shows.', simple: 'Then it asks for the list of books.' });
    steps.push({ at: 'db', token: { title: 'query', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ID, title, …', 'from Books'] }, ghosts: g, active: ['tool'], tables: T({ hi: BOOKS.map((b) => b.ID) }), file: 'log', code: ["cql: 'SELECT"],
      cap: 'All five books match and light up.', simple: 'All the books light up.' });
    steps.push({ at: 'db:back', token: { title: 'rows', meta: '5 rows', pill: '5 rows', lines: BOOKS.map((b) => `${b.ID}  ${b.title}`) }, ghosts: g, active: ['tool'], tables: T(), file: 'log', code: [],
      cap: 'The rows go back to the ReAct loop as the tool result.', simple: 'The list goes back to the assistant.' });
    ev('AgentTaskCompleted');
    steps.push({ at: 'reply', token: { title: 'answer', meta: 'LLM', pill: 'answer', lines: ['Here are the books:', 'Wuthering Heights, Jane Eyre,', 'The Raven, Eleonora, Catweazle'] }, ghosts: g, notes: { reply: 'Writes the answer' }, tables: T(), file: 'log', code: [],
      cap: 'With the rows in hand, the LLM writes the answer.', simple: 'The assistant writes you a reply.' });
    steps.push({ at: 'user:back', token: { title: 'answer', meta: 'completed', pill: 'answer', lines: ['Here are the books:', 'Wuthering Heights, Jane Eyre,', 'The Raven, Eleonora, Catweazle'] }, ghosts: g, tables: T(), file: 'log', code: [],
      cap: `The task completes and the user reads the answer in the chat.${o.audit ? ` Audit events: <code>${audit.join('</code>, <code>')}</code>.` : ''}`, simple: 'You get the list of books.' });
    return { steps, outcome: 'completed: 5 books', tone: 'ok', audit, code: cdsFor(o) };
  }

  // order wuthering heights
  steps.push({ at: 'react', token: { title: 'LLM decides', meta: 'ReAct', pill: 'think', lines: [llmLine, ['next', 'call submitOrder'], ['book', '201'], ['quantity', '1']] }, ghosts: g, notes: { react: 'Picks call submitOrder' }, tables: T(), file: 'cfg', code: ['"kind"'],
    cap: 'The LLM decides to call the <code>submitOrder</code> action for book 201.', simple: 'The assistant\'s brain decides to place the order.' });
  let pre = [];
  if (o.hitl) {
    ev('AgentInputRequired');
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'input-required', meta: 'approve?', pill: 'approve?', lines: ['Approve call of', 'submitOrder { book: 201,', '  quantity: 1 }?'] }, ghosts: g, notes: { react: 'Paused: input-required', tool: 'Waits for approval' }, tables: T(), file: 'cds', code: ['@agent.hitl'],
      cap: `<code>submitOrder</code> has <code>@agent.hitl</code>. When the agent decides to call the action, the task pauses and transitions to the A2A <code>input-required</code> state instead of running the action immediately.${o.audit ? ' Audit event: <code>AgentInputRequired</code>.' : ''}`,
      simple: 'Before ordering, the assistant stops and asks you: is that OK?' });
    const yes = o.decision === 'approve';
    ev('AgentTaskResumed');
    steps.push({ at: 'user', token: { title: yes ? 'approve' : 'reject', meta: 'HITL', pill: yes ? 'approve' : 'reject', lines: [yes ? 'Yes, run submitOrder' : 'No, don\'t run it'] }, ghosts: g, notes: { react: 'Resumes' }, tables: T(), file: 'cds', code: ['@agent.hitl'],
      cap: `The user ${yes ? 'approves' : 'rejects'} the call, and the task resumes.${o.audit ? ' Audit event: <code>AgentTaskResumed</code>.' : ''}`, simple: yes ? 'You say yes.' : 'You say no.' });
    if (!yes) {
      ev('AgentTaskCompleted');
      steps.push({ at: 'reply', route: 'direct', token: { title: 'answer', meta: 'LLM', pill: 'answer', lines: ['submitOrder was not', 'approved, so no order', 'was placed'] }, ghosts: g, notes: { tool: 'Not run', reply: 'Writes the answer' }, dim: ['tool'], tables: T(), file: 'cds', code: [],
        cap: 'Without approval the agent may not execute the action, so <code>submitOrder</code> never runs and the table is untouched.', simple: 'No order is placed, and the stock stays as it was.' });
      steps.push({ at: 'user:back', token: { title: 'answer', meta: 'completed', pill: 'answer', lines: ['No order placed.'] }, ghosts: g, tables: T(), file: 'cds', code: [],
        cap: `The user reads the answer.${o.audit ? ` Audit events: <code>${audit.join('</code>, <code>')}</code>.` : ''} The wording of the answer is illustrative.`, simple: 'You get told nothing was ordered.' });
      return { steps, outcome: 'completed: submitOrder rejected', tone: 'ok', audit, code: cdsFor(o), stock: 12 };
    }
    pre = [{ route: 'direct' }];
  }
  ev('ToolInvocation');
  steps.push({ at: 'tool', ...(pre[0] || {}), token: { title: 'call', meta: 'MCP tool', pill: 'call', lines: [['action', 'submitOrder'], ['book', '201'], ['quantity', '1']] }, ghosts: g, notes: { tool: 'call submitOrder' }, tables: T(), file: 'log', code: ['call submitOrder', 'book: 201, quantity: 1'],
    cap: 'The agent invokes the action via the <code>call</code> tool. The log shows <code>[mcp] - CatalogService - call submitOrder { book: 201, quantity: 1 }</code>.', simple: 'The order goes to the shop\'s order code.' });
  const rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 11 } : b));
  steps.push({ at: 'db', token: { title: 'UPDATE', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', 'SET stock = stock - 1', 'WHERE ID = 201', 'AND stock >= 1'] }, ghosts: g, active: ['tool'], tables: { db: { rows, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }, file: 'log', code: ['call submitOrder'],
    cap: 'The bookshop\'s <code>submitOrder</code> handler reduces the stock of book 201 from 12 to 11.', simple: 'One copy of Wuthering Heights is taken off the shelf.' });
  steps.push({ at: 'db:back', token: { title: 'result', meta: 'affected 1', pill: 'done', lines: ['submitOrder done'] }, ghosts: g, active: ['tool'], tables: T({}, rows), file: 'log', code: [],
    cap: 'The tool result goes back to the ReAct loop.', simple: 'The assistant hears it worked.' });
  ev('AgentTaskCompleted');
  steps.push({ at: 'reply', token: { title: 'answer', meta: 'LLM', pill: 'answer', lines: ['Ordered 1 copy of', 'Wuthering Heights.'] }, ghosts: g, notes: { reply: 'Writes the answer' }, tables: T({}, rows), file: 'log', code: [],
    cap: 'The LLM writes the answer. Its wording is illustrative.', simple: 'The assistant writes you a reply.' });
  steps.push({ at: 'user:back', token: { title: 'answer', meta: 'completed', pill: 'answer', lines: ['Ordered 1 copy of', 'Wuthering Heights.'] }, ghosts: g, tables: T({}, rows), file: 'log', code: [],
    cap: `The task completes.${o.audit ? ` Audit events: <code>${audit.join('</code>, <code>')}</code>.` : ''}`, simple: 'You are told the order went through.' });
  return { steps, outcome: `completed${o.hitl ? ' after approval' : ''}: stock 12 to 11`, tone: 'ok', audit, code: cdsFor(o), stock: 11 };
}

const DEF = { prompt: 'list books', hitl: false, decision: 'approve', llm: 'auto', maxLen: 5000, audit: false };
const PRESETS = [
  { label: 'list books', values: {}, expect: 'completed: 5 books', note: 'describe, then query, as in capire\'s log.' },
  { label: 'order wuthering heights', values: { prompt: 'order wuthering heights' }, expect: 'completed: stock 12 to 11', note: 'The agent invokes <code>submitOrder</code> via the <code>call</code> tool.' },
  { label: 'Order with @agent.hitl, approved', values: { prompt: 'order wuthering heights', hitl: true }, expect: 'completed after approval: stock 12 to 11', note: 'The task pauses in <code>input-required</code> until the user approves.' },
  { label: 'Order with @agent.hitl, rejected', values: { prompt: 'order wuthering heights', hitl: true, decision: 'reject' }, expect: 'completed: submitOrder rejected', note: 'No approval, no action.' },
  { label: 'Message over the limit', values: { maxLen: 5 }, expect: '400: message too long', note: '<code>maxIncomingMessageLength</code> answers with HTTP 400.' },
  { label: 'Mock LLM', values: { llm: 'mock' }, expect: 'completed: dummy response', note: '<code>kind: mock</code> provides dummy responses when called.' },
  { label: 'With audit logging', values: { prompt: 'order wuthering heights', hitl: true, audit: true }, expect: 'completed after approval: stock 12 to 11', note: 'With <code>@cap-js/audit-logging</code> installed, task, decision and tool events are recorded.' },
];

function scenarios() {
  return {
    list: simulate(DEF).steps,
    order: simulate({ ...DEF, prompt: 'order wuthering heights' }).steps,
    hitl: simulate({ ...DEF, prompt: 'order wuthering heights', hitl: true, audit: true }).steps,
    long: simulate({ ...DEF, prompt: 'list books', maxLen: 5 }).steps,
  };
}

export function mountCapAgents(stage) {
  const choices = stage.querySelector('#ag-choices');
  const flow = new Flow(stage.querySelector('#ag-flow'), { actors: ACTORS, label: 'A chat with a CAP-level agent' });
  const code = codePanel(stage.querySelector('#ag-code'), [
    { id: 'cds', label: 'srv/cat-service-agent.cds', lang: 'cds', code: cdsFor(DEF) },
    { id: 'cfg', label: 'package.json', lang: 'js', code: cfgFor(DEF) },
    { id: 'log', label: 'server log', lang: 'text', code: LOG },
  ], { label: 'Agent definition, configuration and log' });
  const S = scenarios();
  const DEFS = { list: DEF, order: DEF, hitl: { ...DEF, hitl: true }, long: { ...DEF, maxLen: 5 } };
  let steps = S.list;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'cds', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Agent flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    code.setCode('cds', cdsFor(DEFS[b.dataset.sc])); code.setCode('cfg', cfgFor(DEFS[b.dataset.sc]));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the prompt, the approval, the LLM and the quota',
    intro: 'Type one of capire\'s prompts, switch <code>@agent.hitl</code> on, pick the LLM kind and the message limit, then run it.',
    fields: [
      { id: 'prompt', label: 'Prompt', type: 'text', wide: true, hint: 'capire\'s prompts: list books, order wuthering heights' },
      { id: 'llm', label: 'cds.requires.llm kind', type: 'select', options: [['auto', 'auto (development default)'], ['aicore', 'aicore (production and hybrid default)'], ['mock', 'mock']] },
      { id: 'decision', label: 'When asked to approve', type: 'select', options: [['approve', 'approve'], ['reject', 'reject']] },
      { id: 'maxLen', label: 'maxIncomingMessageLength', type: 'number' },
      { id: 'hitl', label: 'Annotate <code>submitOrder</code> with <code>@agent.hitl</code>', type: 'toggle' },
      { id: 'audit', label: 'Install <code>@cap-js/audit-logging</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'ag-ask', title: 'Ask before ordering',
        task: 'Make the agent stop and ask the user before it runs <code>submitOrder</code> for <code>order wuthering heights</code>.',
        start: { prompt: 'order wuthering heights' }, outcome: 'completed after approval: stock 12 to 11',
        hint: 'One annotation on the action.', solution: { prompt: 'order wuthering heights', hitl: true },
        done: 'With <code>@agent.hitl</code>, the task pauses in the A2A <code>input-required</code> state until a human approves.' },
      { id: 'ag-keep', title: 'Keep the stock',
        task: 'Send <code>order wuthering heights</code>, but make sure book 201 keeps its stock of 12. Don\'t change the prompt.',
        start: { prompt: 'order wuthering heights' }, outcome: 'completed: submitOrder rejected',
        check: (v, r) => (/order wuthering heights/i.test(v.prompt) && r.stock === 12 ? true : 'Keep the prompt, and keep stock at 12.'),
        hint: 'Require approval, then don\'t give it.', solution: { prompt: 'order wuthering heights', hitl: true, decision: 'reject' },
        done: 'The action needs human approval, and without it the agent may not execute it.' },
      { id: 'ag-limit', title: 'Trip the length limit',
        task: 'Make even <code>list books</code> be refused before the LLM is called.',
        start: {}, outcome: '400: message too long',
        hint: 'list books has 10 characters. Which quota checks the incoming message?', solution: { maxLen: 9 },
        done: 'Pre-request limits are checked before graph execution starts; <code>maxIncomingMessageLength</code> answers with HTTP 400.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('cds', r.code); code.setCode('cfg', cfgFor(v));
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="list"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Over which protocol does the plugin serve an <code>@agent</code> service?', options: ['OData', 'A2A', 'GraphQL'], answer: 1,
      why: 'capire: the plugin allows to easily create CAP-level agents, served via the A2A protocol out-of-the-box, by default at <code>/a2a/&lt;service&gt;</code>.' },
    { q: 'Where do the agent\'s tools come from?', options: ['You write them in JavaScript', 'They are MCP tools generated from the service\'s entities and actions', 'From the LLM vendor'], answer: 1,
      why: 'All entities and actions/functions defined in the CAP service are automatically made available as MCP tools to the agent.' },
    { q: 'What happens when the agent decides to call an action annotated with <code>@agent.hitl</code>?', options: ['It runs it at once', 'The task pauses in the input-required state', 'The action is removed'], answer: 1,
      why: 'The task pauses and transitions to the A2A <code>input-required</code> state instead of running the action immediately.' },
    { q: 'Which <code>cds.requires.llm</code> kind is the default in development?', options: ['aicore', 'auto', 'mock'], answer: 1,
      why: '<code>auto</code> is the default for development, using local Claude, Codex or OpenCode configuration; <code>aicore</code> is the default for production and hybrid.' },
  ], { href: AG });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ag-flow'));
  }
  return { flow, player };
}
