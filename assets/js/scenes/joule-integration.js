// Scene: capire's "Integration to Joule" guide, which is under construction. It names the paths
// CAP-level MCP services and agents will take into SAP Joule Work and SAP Joule Studio, deploying to
// the Joule Studio runtime, and governance with the SAP MCP Gateway. The flow shows each path and
// lands on the capire section that describes it. Only the CAP side (@mcp, @agent) is documented in
// detail today, in the MCP adapter and CAP-level Agents guides; the picture says so.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const JI = 'https://cap.cloud.sap/docs/guides/ai/joule-integration';
const CAP = 'https://cap.cloud.sap/docs/';

const SECTIONS = [
  { id: 'why', section: 'Why CAP-level Agents & AI?', status: 'under construction' },
  { id: 'work-mcp', section: 'CAP MCP Services in Joule Work', status: 'under construction' },
  { id: 'studio-mcp', section: 'CAP MCP Services in Joule Studio', status: 'under construction' },
  { id: 'agents', section: 'CAP Agents in Joule Work / Studio', status: 'under construction' },
  { id: 'runtime', section: 'Deploying to Joule Studio Runtime', status: 'under construction' },
  { id: 'gateway', section: 'Governance with SAP MCP Gateway', status: 'under construction' },
];

const cdsFor = (o) => (o.cap === 'agent'
  ? `// srv/cat-service-agent.cds, as in CAP-level Agents
using { CatalogService  } from './cat-service';
annotate CatalogService with @agent;`
  : `// srv/cat-service.cds, as in the MCP adapter guide
annotate CatalogService with @mcp;`);

const OUTLINE = `# Integration to Joule  (under construction)

## Why CAP-level Agents & AI?
## Using CAP MCP Services in SAP Joule Work
## Using CAP MCP Services in SAP Joule Studio
## Using CAP Agents in SAP Joule Work / Studio
## Deploying CAP Apps to SAP Joule Studio Runtime
## Governance with SAP MCP Gateway`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'Joule user or developer', outCaption: 'Starts it', inCaption: 'Gets the result', grow: 1, min: 190,
    info: { what: 'A person in the Joule ecosystem: someone chatting in SAP Joule Work, or a developer building agents in SAP Joule Studio.',
      like: 'One person at the front of the shop, another in the workshop behind it.',
      capire: 'The CAP-level AI features seamlessly integrate with <em>SAP Joule Work</em> and <em>SAP Joule Studio</em>, providing a unified environment for developing, deploying, and managing AI-driven agents, and facilitating seamless collaboration between human users and AI agents.', href: JI } },
  { id: 'joule', kind: 'service', title: 'SAP Joule', sub: 'Work and Studio', grow: 2.2,
    info: { what: 'SAP\'s side. capire\'s guide names Joule Work, Joule Studio and the SAP MCP Gateway, and is still under construction.',
      like: 'The building your CAP services move into.',
      capire: 'This guide is currently empty, yet we still decided to publish it to provide early visibility into <strong>(a)</strong> the fact that we are actively working in these areas, of course, <strong>(b)</strong> some hints about the preliminary ideas and approaches we are exploring, and <strong>(c)</strong> the directions we are heading with Joule integration overall.', href: JI },
    stations: [
      { id: 'work', title: 'Joule Work', code: 'AI client', does: 'Your AI client for CAP services',
        info: { what: 'SAP Joule Work, used as the AI client for CAP MCP services and CAP agents.',
          like: 'The chat window people already use at work.',
          capire: 'Use CAP MCP Services from SAP Joule Work as your AI client.', href: `${JI}#using-cap-mcp-services-in-sap-joule-work` } },
      { id: 'studio', title: 'Joule Studio', code: 'intent-based', does: 'Builds agents that use CAP services',
        info: { what: 'SAP Joule Studio, where you build agents. Its agents can use MCP services provided by CAP applications.',
          like: 'The workshop where new assistants are put together.',
          capire: 'Build agents in SAP Joule Studio that interact with MCP services provided by CAP applications, e.g., from Joule Studio-built agents, leveraging Joule Studio\'s unique intent-based development capabilities.', href: `${JI}#using-cap-mcp-services-in-sap-joule-studio` } },
      { id: 'gw', title: 'SAP MCP Gateway', code: 'governance', does: 'Manages and monitors agents and MCP',
        info: { what: 'Governance for CAP-level agents and MCP services within the Joule ecosystem: managing and monitoring them.',
          like: 'The supervisor who keeps an eye on every assistant and every tool.',
          capire: 'The SAP MCP Gateway provides governance capabilities for managing and monitoring CAP-level agents and MCP services within the Joule ecosystem.', href: `${JI}#governance-with-sap-mcp-gateway` } },
    ] },
  { id: 'cap', kind: 'service', title: 'Your CAP app', sub: 'yours, or Joule Studio runtime', grow: 2.2,
    info: { what: 'Your CAP application with its services. This side is documented today: <code>@mcp</code> in the MCP adapter guide, <code>@agent</code> in the CAP-level Agents guide.',
      like: 'Your own shop, with its own staff and stock.',
      capire: 'By deploying CAP applications to the SAP Joule Studio runtime, you can leverage the full capabilities of CAP-level agents and MCP services within the Joule ecosystem.', href: `${JI}#deploying-cap-apps-to-sap-joule-studio-runtime` },
    stations: [
      { id: 'mcp', title: '@mcp service', code: 'describe, query, call', does: 'Serves entities and actions as tools',
        info: { what: 'A CAP service annotated with <code>@mcp</code>. The MCP adapter serves it with the tools <code>describe</code>, <code>query</code> and <code>call</code>.',
          like: 'A counter where any assistant can look things up and place orders.',
          capire: 'Given <code>@mcp</code>-annotated service definitions, the plugin automatically creates an MCP server per CAP service, each serving three generic tools, <code>describe</code>, <code>query</code>, and <code>call</code> as outlined in the sections below.', href: `${CAP}guides/ai/cap-mcp#served-out-of-the-box` } },
      { id: 'agent', title: '@agent service', code: 'A2A', does: 'Runs its own agent loop',
        info: { what: 'A CAP service annotated with <code>@agent</code>: an agent of its own, served via A2A.',
          like: 'Your shop\'s own assistant, who knows every shelf.',
          capire: 'Similar to using MCP services, CAP agents can be leveraged within both SAP Joule Work and Studio to enable intelligent interactions and automation, with delegated decision-making and execution of sub-tasks to CAP-based sub agents.', href: `${JI}#using-cap-agents-in-sap-joule-work--studio` } },
      { id: 'sub', title: 'sub agents', code: 'CAP-based', does: 'Take over delegated sub-tasks',
        info: { what: 'Further CAP agents that take over sub-tasks, as the travel agent in the XTravels sample delegates to its subagents.',
          like: 'Colleagues the assistant hands parts of the job to.',
          capire: 'Similar to using MCP services, CAP agents can be leveraged within both SAP Joule Work and Studio to enable intelligent interactions and automation, with delegated decision-making and execution of sub-tasks to CAP-based sub agents.', href: `${JI}#using-cap-agents-in-sap-joule-work--studio` } },
    ] },
  { id: 'db', kind: 'db', title: 'capire\'s outline', sub: 'Integration to Joule', grow: 1.6, min: 270, inCaption: 'Section', outCaption: 'Status',
    info: { what: 'The guide\'s sections. Each path in the picture ends at the section that describes it. All of them are still under construction.',
      like: 'A table of contents with the chapters still to be written.',
      capire: 'Understand the benefits and rationale behind using CAP-level agents within the Joule ecosystem, and how they nicely complement and promote the capabilities of SAP Joule Work and Joule Studio.', href: `${JI}#why-cap-level-agents--ai` },
    table: { name: 'sections', key: 'id', columns: ['section', 'status'], rows: SECTIONS,
      info: { what: 'One row per heading of capire\'s guide.', like: 'Chapter titles on an index card.' } } },
];

const LABEL = { 'work-mcp': 'MCP services in Joule Work', 'studio-mcp': 'MCP services in Joule Studio', agents: 'CAP agents in Joule Work / Studio' };

function simulate(o) {
  if (o.client === 'opencode') {
    if (o.deploy === 'runtime' || o.gateway) throw new LabError('The Joule Studio runtime and the SAP MCP Gateway are described within the Joule ecosystem. With a local client like OpenCode, switch both off.');
    if (o.cap === 'agent') throw new LabError('This guide is about Joule. Outside Joule, capire\'s CAP-level Agents guide test-drives an @agent service in its Chat Preview, not in OpenCode.');
  }
  const steps = [];
  const code = cdsFor(o);
  const key = o.client === 'opencode' ? null : o.cap === 'agent' ? 'agents' : `${o.client}-mcp`;
  const hit = [key, o.deploy === 'runtime' && 'runtime', o.gateway && 'gateway'].filter(Boolean);
  const T = (extra = {}) => ({ db: { rows: SECTIONS, ...extra } });
  const capNote = o.deploy === 'runtime' ? 'On Joule Studio runtime' : '';
  const n = (more = {}) => ({ ...(capNote ? { [o.cap === 'agent' ? 'agent' : 'mcp']: capNote } : {}), ...more });

  if (o.client === 'opencode') {
    steps.push({ at: 'user', token: { title: 'prompt', meta: 'OpenCode', pill: 'prompt', lines: ['a local MCP client,', 'not Joule'] }, tables: T(), file: 'cds', code: ['@mcp'],
      cap: 'You use a local MCP client such as OpenCode instead of Joule.', simple: 'You use an AI app on your own laptop.' });
    steps.push({ at: 'mcp', route: 'direct', token: { title: 'MCP tools', meta: '@mcp service', pill: 'MCP', lines: ['describe, query, call'] }, dim: ['work', 'studio', 'gw', 'agent', 'sub'], notes: { work: 'Not used', studio: 'Not used', gw: 'Not used' }, tables: T(), file: 'cds', code: ['@mcp'],
      cap: 'The client uses the <code>@mcp</code> service\'s tools. That is documented in the Model Context Protocol Adapter guide, not in this one.', simple: 'The app uses your service\'s tools directly.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'not Joule', meta: 'see MCP adapter', pill: 'MCP guide', lines: ['Model Context', 'Protocol Adapter'] }, dim: ['work', 'studio', 'gw', 'agent', 'sub'], tables: T(), file: 'outline', code: [],
      cap: 'None of this guide\'s sections applies: see the Model Context Protocol Adapter topic.', simple: 'This is the plain MCP case, explained on another page.' });
    return { steps, outcome: 'outside Joule: MCP adapter guide', tone: 'ok', code };
  }

  const isWork = o.client === 'work';
  steps.push({ at: 'user', token: { title: isWork ? 'ask' : 'build an agent', meta: isWork ? 'Joule Work user' : 'Joule Studio developer', pill: isWork ? 'ask' : 'build', lines: [isWork ? 'a request in Joule Work' : 'an agent in Joule Studio'] }, tables: T(), file: 'outline', code: ['# Integration to Joule'],
    cap: isWork ? 'You work in SAP Joule Work.' : 'You build an agent in SAP Joule Studio.', simple: isWork ? 'You ask Joule for something.' : 'You put a new Joule assistant together.' });
  const client = isWork ? 'work' : 'studio';
  steps.push({ at: client, ...(isWork ? {} : { route: 'direct' }), token: isWork
    ? { title: 'AI client', meta: 'Joule Work', pill: 'Joule', lines: ['Joule Work as', 'your AI client'] }
    : { title: 'agent', meta: 'Joule Studio', pill: 'Joule', lines: ['intent-based', 'development'] },
  notes: { [client]: isWork ? 'AI client' : 'Builds the agent' }, dim: isWork ? ['studio'] : ['work'], tables: T(), file: 'outline', code: [o.cap === 'agent' ? 'Using CAP Agents' : isWork ? 'in SAP Joule Work' : 'in SAP Joule Studio'],
    cap: isWork ? (o.cap === 'agent' ? 'Joule Work is where CAP agents get leveraged.' : 'capire: use CAP MCP services from SAP Joule Work as your AI client.') : (o.cap === 'agent' ? 'Joule Studio is where CAP agents get leveraged.' : 'capire: build agents in SAP Joule Studio that interact with MCP services provided by CAP applications, leveraging Joule Studio\'s intent-based development capabilities.'),
    simple: isWork ? 'Joule is the chat you talk to.' : 'Joule Studio is where the assistant is made.' });
  const base = { [client]: isWork ? 'AI client' : 'Builds the agent' };
  if (o.gateway) {
    steps.push({ at: 'gw', route: 'direct', token: { title: 'governance', meta: 'SAP MCP Gateway', pill: 'govern', lines: ['managing and monitoring', 'agents and MCP services'] }, notes: { ...base, gw: 'Governs' }, dim: [isWork ? 'studio' : 'work'], tables: T(), file: 'outline', code: ['Governance with SAP MCP Gateway'],
      cap: 'The SAP MCP Gateway provides governance for managing and monitoring CAP-level agents and MCP services, ensuring compliance with organizational policies, security standards, and operational best practices.', simple: 'A supervisor keeps an eye on what the assistants do.' });
    base.gw = 'Governs';
  }
  const dimJ = [isWork ? 'studio' : 'work', ...(o.gateway ? [] : ['gw'])];
  if (o.cap === 'agent') {
    steps.push({ at: 'agent', route: 'direct', token: { title: 'CAP agent', meta: '@agent service', pill: 'A2A', lines: ['intelligent interactions', 'and automation'] }, notes: n({ ...base, agent: capNote || 'CAP agent' }), dim: [...dimJ, 'mcp'], tables: T(), file: 'cds', code: ['@agent'],
      cap: 'CAP agents can be leveraged within both SAP Joule Work and Studio to enable intelligent interactions and automation.', simple: 'Your app\'s own assistant takes the job.' });
    steps.push({ at: 'sub', token: { title: 'sub-tasks', meta: 'delegated', pill: 'sub-task', lines: ['delegated decision-making', 'and execution of sub-tasks'] }, notes: n({ ...base, agent: capNote || 'CAP agent', sub: 'Sub-tasks' }), dim: [...dimJ, 'mcp'], tables: T(), file: 'cds', code: ['@agent'],
      cap: '…with delegated decision-making and execution of sub-tasks to CAP-based sub agents.', simple: 'It hands parts of the job to other CAP assistants.' });
  } else {
    steps.push({ at: 'mcp', route: 'direct', token: { title: 'MCP tools', meta: '@mcp service', pill: 'MCP', lines: ['describe, query, call'] }, notes: n({ ...base, mcp: capNote || 'Serves tools' }), dim: [...dimJ, 'agent', 'sub'], tables: T(), file: 'cds', code: ['@mcp'],
      cap: 'On the CAP side, an <code>@mcp</code> service offers the tools <code>describe</code>, <code>query</code> and <code>call</code>, as documented in the MCP adapter guide.', simple: 'Your service offers its tools.' });
  }
  if (o.deploy === 'runtime') {
    const st = o.cap === 'agent' ? 'agent' : 'mcp';
    steps.push({ at: st, token: { title: 'runtime', meta: 'Joule Studio runtime', pill: 'runtime', lines: ['reduced TCO,', 'improved operational', 'efficiency'] }, notes: n({ ...base }), dim: [...dimJ, ...(o.cap === 'agent' ? ['mcp'] : ['agent', 'sub'])], tables: T(), file: 'outline', code: ['Deploying CAP Apps'],
      cap: 'Your CAP app is deployed to the SAP Joule Studio runtime, to leverage the full capabilities of CAP-level agents and MCP services within the Joule ecosystem, with reduced TCO and improved operational efficiency.', simple: 'Your app moves in with Joule, which costs less to run.' });
  }
  const label = [LABEL[key], o.deploy === 'runtime' && 'on Joule Studio runtime', o.gateway && 'governed by SAP MCP Gateway'].filter(Boolean).join(', ');
  steps.push({ at: 'db', token: { title: 'capire', meta: `${hit.length} section${hit.length > 1 ? 's' : ''}`, pill: 'sections', lines: hit.map((h) => SECTIONS.find((s) => s.id === h).section) }, notes: n({ ...base }), active: [o.cap === 'agent' ? 'sub' : 'mcp'], tables: T({ hi: hit }), file: 'outline', code: hit.map((h) => ({ 'work-mcp': 'in SAP Joule Work', 'studio-mcp': 'in SAP Joule Studio', agents: 'Using CAP Agents', runtime: 'Deploying CAP Apps', gateway: 'Governance with' }[h])),
    cap: `This path is described in ${hit.length > 1 ? 'these sections' : 'this section'} of capire's guide, which ${hit.length > 1 ? 'are' : 'is'} still under construction.`, simple: 'Here is where the docs will explain it.' });
  steps.push({ at: 'db:back', token: { title: 'status', meta: 'under construction', pill: 'planned', lines: ['directions, not', 'yet step-by-step'] }, notes: n({ ...base }), tables: T({ hi: hit }), file: 'outline', code: ['under construction'],
    cap: 'capire published the guide to give early visibility into the directions; the details are still to come.', simple: 'The chapter isn\'t written yet.' });
  steps.push({ at: 'user:back', token: { title: 'result', meta: 'planned path', pill: 'path', lines: [label] }, notes: n({ ...base }), tables: T({ hi: hit }), file: 'cds', code: [],
    cap: `Your path: ${label}.`, simple: 'You know which way your CAP app goes into Joule.' });
  return { steps, outcome: label, tone: 'ok', code };
}

const DEF = { client: 'work', cap: 'mcp', deploy: 'local', gateway: false };
const SC = {
  'work-mcp': DEF,
  'studio-mcp': { ...DEF, client: 'studio' },
  agents: { ...DEF, cap: 'agent' },
  runtime: { ...DEF, client: 'studio', deploy: 'runtime', gateway: true },
};
const PRESETS = [
  { label: 'MCP services in Joule Work', values: {}, expect: 'MCP services in Joule Work', note: 'Joule Work as your AI client.' },
  { label: 'MCP services in Joule Studio', values: SC['studio-mcp'], expect: 'MCP services in Joule Studio', note: 'Agents built in Joule Studio use your MCP services.' },
  { label: 'CAP agents in Joule Work', values: SC.agents, expect: 'CAP agents in Joule Work / Studio', note: 'With sub-tasks delegated to CAP-based sub agents.' },
  { label: 'CAP agents in Joule Studio', values: { ...SC.agents, client: 'studio' }, expect: 'CAP agents in Joule Work / Studio', note: 'Same section, for both.' },
  { label: 'Runtime and gateway', values: SC.runtime, expect: 'MCP services in Joule Studio, on Joule Studio runtime, governed by SAP MCP Gateway', note: 'Reduced TCO, and governance.' },
  { label: 'OpenCode instead of Joule', values: { client: 'opencode' }, expect: 'outside Joule: MCP adapter guide', note: 'That case lives in the MCP adapter guide.' },
];

export function mountJoule(stage) {
  const choices = stage.querySelector('#jo-choices');
  const flow = new Flow(stage.querySelector('#jo-flow'), { actors: ACTORS, label: 'Paths of CAP services into SAP Joule' });
  const code = codePanel(stage.querySelector('#jo-code'), [
    { id: 'outline', label: 'capire outline', lang: 'text', code: OUTLINE },
    { id: 'cds', label: 'CAP side', lang: 'cds', code: cdsFor(DEF) },
  ], { label: 'The guide\'s outline and the CAP side' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S['work-mcp'];
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'outline', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Joule integration flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    code.setCode('cds', cdsFor(SC[b.dataset.sc]));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick the Joule side and the CAP side',
    intro: 'Choose where people meet your CAP app, what your app offers, where it runs and whether the SAP MCP Gateway governs it. The flow lands on the capire section for that path.',
    fields: [
      { id: 'client', label: 'Client', type: 'select', options: [['work', 'SAP Joule Work'], ['studio', 'SAP Joule Studio'], ['opencode', 'OpenCode, a local MCP client']] },
      { id: 'cap', label: 'Your CAP service', type: 'select', options: [['mcp', '@mcp service'], ['agent', '@agent service']] },
      { id: 'deploy', label: 'Runs on', type: 'select', options: [['local', 'your own deployment'], ['runtime', 'SAP Joule Studio runtime']] },
      { id: 'gateway', label: 'Govern with the SAP MCP Gateway', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'jo-studio', title: 'Serve agents built in Joule Studio',
        task: 'Keep your <code>@mcp</code> service, but let agents built in Joule Studio use it.',
        start: {}, outcome: 'MCP services in Joule Studio',
        hint: 'Change only the client.', solution: { client: 'studio' },
        done: 'Joule Studio-built agents can interact with MCP services provided by CAP applications.' },
      { id: 'jo-sub', title: 'Delegate sub-tasks to CAP',
        task: 'From Joule Work, have your CAP app make decisions and hand sub-tasks to CAP-based sub agents.',
        start: {}, outcome: 'CAP agents in Joule Work / Studio',
        hint: 'MCP services offer tools; which annotation makes an agent?', solution: { cap: 'agent' },
        done: 'CAP agents enable delegated decision-making and execution of sub-tasks to CAP-based sub agents.' },
      { id: 'jo-tco', title: 'Lower the TCO, keep control',
        task: 'For your <code>@mcp</code> service in Joule Work, follow the two sections about running costs and governance.',
        start: {}, outcome: 'MCP services in Joule Work, on Joule Studio runtime, governed by SAP MCP Gateway',
        hint: 'Where it runs, and who manages and monitors it.', solution: { deploy: 'runtime', gateway: true },
        done: 'Deploying to the Joule Studio runtime brings reduced TCO; the SAP MCP Gateway manages and monitors agents and MCP services.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('cds', r.code);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
      void v;
    },
    onReset() { choices.querySelector('[data-sc="work-mcp"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What state is capire\'s Joule integration guide in?', options: ['Complete, with step-by-step instructions', 'Under construction, published for early visibility', 'Deprecated'], answer: 1,
      why: 'capire: this guide is currently empty, yet it was published to provide early visibility into the work, preliminary ideas, and the directions of the Joule integration.' },
    { q: 'In which role does SAP Joule Work use CAP MCP services?', options: ['As your AI client', 'As a database', 'As an MCP server'], answer: 0,
      why: 'Use CAP MCP Services from SAP Joule Work as your AI client.' },
    { q: 'What does the SAP MCP Gateway provide?', options: ['A new OData protocol', 'Governance: managing and monitoring CAP-level agents and MCP services', 'An LLM'], answer: 1,
      why: 'It provides governance capabilities for managing and monitoring CAP-level agents and MCP services within the Joule ecosystem.' },
    { q: 'Which benefit does capire name for deploying CAP apps to the SAP Joule Studio runtime?', options: ['Reduced TCO and improved operational efficiency', 'No need for CDS models', 'Java support'], answer: 0,
      why: 'Not the least will you benefit from reduced TCO (Total Cost of Ownership) and improved operational efficiency.' },
  ], { href: JI });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#jo-flow'));
  }
  return { flow, player };
}
