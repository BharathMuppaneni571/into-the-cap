// Scene: Joule Studio's intent-based development in the web UI, from the SAP Help Portal (Joule
// Studio: What Is Joule Studio?, Intent Analysis, Requirements, Specification, Creating a Solution,
// Testing, Preparing for Deployment). Your intent goes through the clarifying questions and the
// AI-driven discovery, then requirements, specification, solution, testing and the hand-off to an
// administrator. The artifacts table fills with the files each step produces.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const J = 'https://help.sap.com/docs/joule-studio/joule-studio/';
const WHAT = `${J}what-is-joule-studio`;
const INTENT = `${J}intent`;
const REQ = `${J}requirements`;
const SPEC = `${J}specification`;
const CREATE = `${J}creating-new-solution`;
const TEST = `${J}testing`;
const DEPLOY = `${J}promoting-solution-to-production`;

const INTENT_TXT = `# Intent statement, SAP's example (Creating a Solution)
# Name: Finance Controller

Create an agent for Finance Controllers that enables
natural language querying of cost center data in
SAP S/4HANA Controlling — delivering instant answers
on total count of cost centers and top 5 cost centers,
so that controllers can answer department questions
without running manual SAP transactions.`;

const CHAT = `# What you type in the Joule chat to move on

Build requirement for this project
# (or Create Requirement on the Idea Board card)

Build specification for this project

# Release (Develop > File tree > solution.yaml)
metadata:
  version: 1.0.0   # increase it, then Git: Push, Release`;

const TYPES = {
  agent: { name: 'agent', lines: ['understands natural language,', 'accesses SAP data,', 'executes tasks'] },
  n8n: { name: 'SAP-managed n8n workflow', lines: ['a trigger, then', 'nodes that process', 'or act on data'] },
  ext: { name: 'agent extension', lines: ['instructions, tools, hooks', 'on a target agent', 'from the Agent Catalog'] },
};

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'Joule Work, Develop', outCaption: 'Intent', inCaption: 'Handed off', grow: 1, min: 180,
    info: { what: 'You open Joule Work and choose Develop. You describe the outcome you want, in natural language. No local tooling is needed.',
      like: 'Telling a builder what you want the room to do, not how to lay the bricks.',
      capire: 'Joule Studio follows the intent-based development approach. Users start by describing the outcome they want, and Joule Studio helps translate that intent into working solutions.', href: WHAT } },
  { id: 'intent', kind: 'service', title: 'Intent', sub: 'step 1', grow: 2.4,
    info: { what: 'The Intent step: clarifying questions and AI-driven discovery. Its single output is intent.md.',
      like: 'The builder asks questions and walks through your house before drawing anything.',
      capire: 'The Intent step consists of AI-driven discovery as well as clarifying questions (disambiguation).', href: INTENT },
    stations: [
      { id: 'q', title: 'Clarifying questions', code: 'disambiguation', does: 'Pain points, success criteria',
        info: { what: 'Multiple-choice or free-text questions that define the scope and validate the AI\'s assumptions. Joule Studio then shows the business goals for you to confirm or edit.',
          like: 'The builder checking they understood you.',
          capire: 'Joule Studio captures and validates your business problem through clarifying questions. These questions help define the solution scope and validate the AI\'s assumptions about your business challenge.', href: INTENT } },
      { id: 'leanix', title: 'SAP LeanIX', code: 'your landscape', does: 'Systems, interfaces, initiatives',
        info: { what: 'Discovers your SAP landscape: business capabilities, applications, interfaces, IT components and ongoing initiatives.',
          like: 'A map of what is already in your house.',
          capire: 'SAP LeanIX Query: Discovers your SAP landscape (business capabilities, applications, interfaces, IT components, and ongoing initiatives).', href: INTENT } },
      { id: 'kg', title: 'SAP Knowledge Graph', code: 'RBA, APIs, fit-gap', does: 'Process, APIs, fit or gap',
        info: { what: 'Maps the challenge to SAP\'s process hierarchy (Reference Business Architecture), identifies relevant SAP APIs, and weighs standard assets against custom development.',
          like: 'The catalogue of parts SAP already makes, and what still needs building.',
          capire: 'Fit-Gap Analysis and API Discovery via SAP Knowledge Graph: Identifies relevant SAP APIs and evaluates standard assets versus custom development needs.', href: INTENT } },
      { id: 'dm', title: 'SAP Domain Models', code: 'best practices', does: 'SAP architecture patterns',
        info: { what: 'Applies SAP-opinionated architecture patterns and best practices.',
          like: 'The builder\'s rulebook.',
          capire: 'SAP Domain Models Consultation: Applies SAP-opinionated architecture patterns and best practices.', href: INTENT } },
    ] },
  { id: 'studio', kind: 'service', title: 'Joule Studio', sub: 'steps 2 to 6', grow: 3,
    info: { what: 'The rest of the six steps. They are not a rigid sequence: you can revisit earlier steps, refine your intent, or loop back after testing.',
      like: 'Plan, blueprint, build, test, hand over the keys.',
      capire: 'The six steps guide you from idea to deployment, but they are not a rigid sequence. You can revisit earlier steps, refine your intent after seeing the generated specification, or loop back after testing to adjust requirements.', href: WHAT },
    stations: [
      { id: 'req', title: 'Requirements', code: 'PRD', does: 'Personas, user stories, scope',
        info: { what: 'A Product Requirements Document: purpose, personas, requirements R01, R02 grouped as must-have, high-want and nice-to-have, milestones M1, M2, and the solution architecture.',
          like: 'The written brief you sign off before any drawing.',
          capire: 'The Requirements step produces a Product Requirements Document (PRD) based on validated intent analysis.', href: REQ } },
      { id: 'spec', title: 'Specification', code: 'per asset', does: 'Implementation blueprint',
        info: { what: 'Architecture decisions, API references, data models and a prioritized task list, one panel per asset. It discovers SAP APIs from SAP Business Accelerator Hub.',
          like: 'The builder\'s detailed blueprint.',
          capire: 'The Specification step translates requirements into an implementation blueprint. While the PRD is the preferred input, the specification can also be generated directly from the intent analysis.', href: SPEC } },
      { id: 'sol', title: 'Solution', code: 'agents, workflows', does: 'Generates the solution',
        info: { what: 'Production-ready agents, automations and applications tailored to your SAP landscape. Solution types: Agents, SAP-Managed n8n Workflows, Agent Extensions.',
          like: 'The actual building work.',
          capire: 'The AI generates production-ready agents, automations, and applications tailored to your SAP landscape.', href: CREATE } },
      { id: 'test', title: 'Testing', code: 'Preview, Sandbox', does: 'Validates before production',
        info: { what: 'Automated tests with a report; Develop, Preview to try the agent; the Sandbox from Manage, Try; policies tested from Joule Work conversations.',
          like: 'Trying every tap and switch before moving in.',
          capire: 'Joule Studio runs automated tests against the generated code and reports the results on the Testing page; you can also interact with the running agent on the Solution page to confirm it behaves as expected.', href: TEST } },
      { id: 'deploy', title: 'Deployment', code: 'hand-off', does: 'Release, admin runs pipeline',
        info: { what: 'You validate in dev, push to Git and release. An administrator starts the pipeline that deploys to production.',
          like: 'Handing the keys to the caretaker, who opens the doors.',
          capire: 'You do not trigger the production deployment yourself. Your job is to validate the solution in dev, push it to GitHub, and hand off to an administrator.', href: DEPLOY } },
    ] },
  { id: 'db', kind: 'db', title: 'Solution artifacts', sub: 'what each step writes', grow: 1.8, min: 290, inCaption: 'Writes', outCaption: 'Files',
    info: { what: 'The files the steps produce. Web UI users and CLI users produce the same artifacts: PRD, specification, solution code.',
      like: 'The folder that grows as the project goes.',
      capire: 'Both you and web UI users produce the same artifacts (PRD, specification, solution code) and deploy to the same managed runtime service.', href: `${J}joule-studio-for-cli-pro-code-development-in-joule-studio` },
    table: { name: 'artifacts', key: 'file', columns: ['file', 'step'], rows: [],
      info: { what: 'One row per artifact.', like: 'The project folder.' } } },
];

const ART = {
  intent: { file: 'intent.md', step: 'Intent' },
  prd: { file: 'product-requirements-document.md', step: 'Requirements' },
  spec: { file: 'specification.md', step: 'Specification' },
  guide: { file: 'guidelines.md', step: 'Specification' },
  aspec: { file: '<asset>/specification.md', step: 'Specification' },
  mcp: { file: '<asset>/mcp-specs/', step: 'Specification' },
  sol: { file: 'solution.yaml', step: 'Solution' },
};

function simulate(o) {
  if (o.type !== 'agent' && o.type !== 'ext' && o.type !== 'n8n') throw new LabError('Pick a solution type.');
  const steps = [];
  const files = [];
  const art = (k) => (k === 'gtype' ? { file: o.type === 'agent' ? 'guidelines-agent.md' : 'guidelines-<type>.md', step: 'Specification' } : ART[k]);
  const add = (...ks) => { const fresh = ks.map((k) => art(k).file); files.push(...ks.map((k) => art(k))); return { db: { rows: [...files], fresh } }; };
  const keep = () => ({ db: { rows: [...files] } });
  const T = TYPES[o.type];
  steps.push({ at: 'user', token: { title: 'intent', meta: o.quick ? 'Quick Create' : 'Guided', pill: 'intent', lines: o.type === 'ext' ? ['extend a target agent', 'from the Agent Catalog'] : o.type === 'n8n' ? ['the automation you need', 'and your challenge'] : ['natural language query of', 'cost center data in', 'SAP S/4HANA Controlling'] }, tables: keep(), file: 'intent', code: o.type === 'agent' ? ['Create an agent'] : [],
    cap: `In Joule Work you choose Develop, pick the ${T.name} tile or use the chat, and describe the solution and your challenge${o.quick ? ', with Quick Create selected' : ''}.`, simple: 'You say what you want in plain words.' });
  const notes = {};
  if (o.quick) {
    steps.push({ at: 'q', token: { title: 'skipped', meta: 'Quick Create', pill: 'skip', lines: ['no clarifying questions,', 'start building directly'] }, notes: { q: 'Skipped' }, tables: keep(), file: 'intent', code: [],
      cap: 'Quick Create skips the clarifying questions and starts building directly. Guided would let you refine your intent by answering them.', simple: 'You skip the questions.' });
    notes.q = 'Skipped';
  } else {
    steps.push({ at: 'q', token: { title: 'questions', meta: 'disambiguation', pill: 'questions', lines: ['pain points,', 'success criteria'] }, notes: { q: 'Answered' }, tables: keep(), file: 'intent', code: ['so that controllers'],
      cap: 'The AI asks clarifying questions about pain points and success criteria, as check boxes or free text. You answer and choose Submit Answer.', simple: 'The builder asks what hurts and what success looks like.' });
    notes.q = 'Answered';
  }
  steps.push({ at: 'leanix', token: { title: 'landscape', meta: 'SAP LeanIX', pill: 'landscape', lines: ['capabilities, applications,', 'interfaces, IT components'] }, notes: { ...notes, leanix: 'Discovered' }, tables: keep(), file: 'intent', code: [],
    cap: 'In the background, SAP LeanIX discovers your SAP landscape, so the solution works within it.', simple: 'It looks at what you already have.' });
  steps.push({ at: 'kg', token: { title: 'APIs, fit-gap', meta: 'SAP Knowledge Graph', pill: 'fit-gap', lines: ['process hierarchy,', 'relevant SAP APIs,', 'standard vs custom'] }, notes: { ...notes, leanix: 'Discovered', kg: 'Mapped' }, tables: keep(), file: 'intent', code: [],
    cap: 'The SAP Knowledge Graph maps the challenge to SAP\'s process hierarchy, finds relevant SAP APIs, and weighs standard assets against custom development.', simple: 'It finds what SAP already offers, and what is missing.' });
  steps.push({ at: 'dm', token: { title: 'intent.md', meta: 'Intent Analysis Summary', pill: 'intent.md', lines: ['RBA mapping, fit-gap,', 'recommendation'] }, notes: { ...notes, leanix: 'Discovered', kg: 'Mapped', dm: 'Applied' }, tables: add('intent'), file: 'intent', code: [],
    cap: 'SAP Domain Models apply SAP-opinionated patterns. The results appear in the Intent Analysis Summary, and intent.md consolidates the RBA mapping, fit-gap analysis and solution recommendation. You approve it.', simple: 'One summary file comes out, and you approve it.' });
  const n1 = { ...notes, leanix: 'Discovered', kg: 'Mapped', dm: 'Applied' };
  if (o.skipPrd) {
    steps.push({ at: 'req', token: { title: 'not used', meta: 'Requirements', pill: 'skip', lines: ['specification straight', 'from the intent analysis'] }, notes: { ...n1, req: 'Not used' }, tables: keep(), file: 'chat', code: [],
      cap: 'The PRD is the preferred input, but the specification can also be generated directly from the intent analysis.', simple: 'You go straight to the blueprint.' });
  } else {
    steps.push({ at: 'req', token: { title: 'PRD', meta: 'Requirements', pill: 'PRD', lines: ['personas, R01, R02 ...', 'milestones M1, M2 ...', 'architecture'] }, notes: { ...n1, req: 'PRD' }, tables: add('prd'), file: 'chat', code: ['Build requirement for this project'],
      cap: 'You type "Build requirement for this project" (or Create Requirement on the Idea Board card). The PRD comes with personas, requirements R01, R02 as user stories with acceptance criteria and priority, milestones and the solution architecture.', simple: 'The written brief appears for you to check.' });
  }
  const n2 = { ...n1, req: o.skipPrd ? 'Not used' : 'PRD' };
  steps.push({ at: 'spec', token: { title: 'specification', meta: 'per asset', pill: 'spec', lines: ['setup, API and tools,', 'tasks per requirement,', 'tests, checklist'] }, notes: { ...n2, spec: 'Blueprint' }, tables: add('spec', 'guide', 'gtype', 'aspec', 'mcp'), file: 'chat', code: ['Build specification for this project'],
    cap: 'You type "Build specification for this project". Per asset: setup tasks, API and tool integration with tool schemas as JSON, implementation tasks per requirement, instrumentation, configuration files, testing tasks and a validation checklist.', simple: 'The detailed blueprint appears, one per part.' });
  const n3 = { ...n2, spec: 'Blueprint' };
  steps.push({ at: 'sol', token: { title: T.name, meta: 'Solution', pill: 'solution', lines: T.lines }, notes: { ...n3, sol: o.type === 'agent' ? 'Agent' : o.type === 'n8n' ? 'Workflow' : 'Extension' }, tables: add('sol'), file: 'chat', code: [],
    cap: {
      agent: 'The AI generates the agent: an AI-powered assistant that understands natural language, accesses SAP data and executes tasks.',
      n8n: 'The AI generates an SAP-managed n8n workflow: a visual automation that starts with a trigger, followed by nodes that process, transform or act on data.',
      ext: 'The AI generates an agent extension: instructions, tools and hooks that customize the target agent at runtime without modifying it. Its extension points are Instruction, Pre-hooks, Post-hooks and MCP Servers.',
    }[o.type], simple: 'The solution is built.' });
  const n4 = { ...n3, sol: o.type === 'agent' ? 'Agent' : o.type === 'n8n' ? 'Workflow' : 'Extension' };
  steps.push({ at: 'test', token: { title: 'tests', meta: 'Testing', pill: 'test', lines: ['automated tests, report,', 'Develop > Preview,', 'Sandbox: Manage > Try'] }, notes: { ...n4, test: 'Passed' }, tables: keep(), file: 'chat', code: [],
    cap: 'Joule Studio runs automated tests and reports the results. You try it in Develop, Preview, deploy to the Sandbox and validate from Manage, Try, and you can ask the chat to fix failing tests.', simple: 'Everything gets tried before real users see it.' });
  const n5 = { ...n4, test: 'Passed' };
  if (!o.git) {
    steps.push({ at: 'deploy', token: { title: 'no Git', meta: 'Preparing for Deployment', pill: 'blocked', lines: ['connect the solution', 'to a Git repository first'] }, notes: { ...n5, deploy: 'Waiting' }, tables: keep(), file: 'chat', code: [],
      cap: 'Preparing for deployment needs an administrator\'s one-time Git Setup and your solution connected to a Git repository.', simple: 'You can\'t hand over yet: there is no repository.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'not released', meta: 'prerequisite missing', pill: 'error', lines: ['Git Setup and', 'Connecting to Git'] }, notes: { ...n5, deploy: 'Waiting' }, tables: keep(), file: 'chat', code: [],
      cap: 'The solution stays in dev until it is connected to Git.', simple: 'It stays in the workshop for now.' });
    return { steps, outcome: 'tested, not released: connect to Git first', tone: 'err' };
  }
  steps.push({ at: 'deploy', token: { title: 'release', meta: 'metadata.version', pill: 'release', lines: ['increase the version,', 'Git: Push, Release'] }, notes: { ...n5, deploy: 'Released' }, tables: keep(), file: 'chat', code: ['version: 1.0.0'],
    cap: 'In solution.yaml you increase metadata.version, then Git, Push and Git, Release. Or from Manage, Life Cycle Management, Versions you choose Deploy and ask your administrator.', simple: 'You mark a new version and release it.' });
  steps.push({ at: 'db', token: { title: 'artifacts', meta: 'in Git', pill: 'files', lines: [`${files.length} artifacts`, 'in the repository'] }, notes: { ...n5, deploy: 'Released' }, tables: keep(), file: 'chat', code: ['Git: Push'],
    cap: 'The solution and its artifacts are pushed to the repository. Pipeline files are pushed only if they don\'t exist there yet.', simple: 'The whole folder is in the repository.' });
  steps.push({ at: 'user:back', token: { title: 'hand-off', meta: 'administrator', pill: 'admin', lines: ['the admin starts the', 'pipeline to production'] }, notes: { ...n5, deploy: 'Released' }, tables: keep(), file: 'chat', code: [],
    cap: 'You don\'t trigger the production deployment. Your administrator starts the workflow or pipeline: an explicit hand-over step.', simple: 'The caretaker opens the doors.' });
  return { steps, outcome: `${T.name}: handed to the administrator${o.quick ? ', Quick Create' : ''}${o.skipPrd ? ', spec from intent' : ''}`, tone: 'ok' };
}

const DEF = { type: 'agent', quick: false, skipPrd: false, git: true };
const SC = { guided: DEF, quick: { ...DEF, quick: true }, ext: { ...DEF, type: 'ext' }, n8n: { ...DEF, type: 'n8n' } };
const PRESETS = [
  { label: 'Guided agent', values: {}, expect: 'agent: handed to the administrator', note: 'SAP\'s Finance Controller example.' },
  { label: 'Quick Create', values: SC.quick, expect: 'agent: handed to the administrator, Quick Create', note: 'No clarifying questions.' },
  { label: 'Specification from the intent', values: { skipPrd: true }, expect: 'agent: handed to the administrator, spec from intent', note: 'The PRD is preferred, not required.' },
  { label: 'Agent extension', values: SC.ext, expect: 'agent extension: handed to the administrator', note: 'Instruction, Pre-hooks, Post-hooks, MCP Servers.' },
  { label: 'n8n workflow', values: SC.n8n, expect: 'SAP-managed n8n workflow: handed to the administrator', note: 'A trigger, then nodes.' },
  { label: 'No Git yet', values: { git: false }, expect: 'tested, not released: connect to Git first', note: 'Git Setup is a prerequisite for deployment.' },
];

export function mountJouleStudio(stage) {
  const choices = stage.querySelector('#jt-choices');
  const flow = new Flow(stage.querySelector('#jt-flow'), { actors: ACTORS, label: 'Intent-based development in Joule Studio' });
  const code = codePanel(stage.querySelector('#jt-code'), [
    { id: 'intent', label: 'Intent', lang: 'yaml', code: INTENT_TXT },
    { id: 'chat', label: 'Chat and release', lang: 'yaml', code: CHAT },
  ], { label: 'SAP\'s example intent and the chat commands' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.guided;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'intent', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Joule Studio flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick the solution type and how you go',
    intro: 'Choose what you build and how. The flow runs the six steps as the SAP Help Portal describes them, and the table fills with the files each step writes.',
    simulated: 'This is a simulation in your browser that follows the SAP Help Portal. It does not run Joule Studio.',
    fields: [
      { id: 'type', label: 'Solution type', type: 'select', options: [['agent', 'Agent'], ['n8n', 'SAP-Managed n8n Workflow'], ['ext', 'Agent Extension']] },
      { id: 'quick', label: 'Quick Create (skip the clarifying questions)', type: 'toggle' },
      { id: 'skipPrd', label: 'Generate the specification directly from the intent analysis', type: 'toggle' },
      { id: 'git', label: 'Admin did the Git Setup, and the solution is connected to Git', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'jt-git', title: 'Get it to production',
        task: 'Your tested agent can\'t be released. Fix what\'s missing.',
        start: { git: false }, outcome: 'agent: handed to the administrator',
        hint: 'Read the prerequisites of Preparing for Deployment.', solution: { git: true },
        done: 'An administrator has completed the one-time Git Setup, and your solution is connected to a Git repository.' },
      { id: 'jt-ext', title: 'Change an existing agent without touching it',
        task: 'Add a business rule to an agent from the Agent Catalog without modifying the base agent.',
        start: {}, outcome: 'agent extension: handed to the administrator',
        hint: 'One solution type customizes agents at runtime.', solution: { type: 'ext' },
        done: 'Agent extensions customize and extend agent capabilities dynamically at runtime without modifying the base agent.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="guided"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What is the single output artifact of the Intent step?', options: ['product-requirements-document.md', 'intent.md', 'solution.yaml'], answer: 1,
      why: 'intent.md consolidates the RBA mapping, fit-gap analysis and solution recommendation into one document.' },
    { q: 'What do you type in the Joule chat to move from Requirements to Specification?', options: ['Build specification for this project', 'Next step', 'Deploy now'], answer: 0,
      why: 'To advance from the Requirements step to the Specification step, type Build specification for this project in the Joule chat.' },
    { q: 'Must the six steps run strictly in order?', options: ['Yes', 'No, you can revisit earlier steps and loop back'], answer: 1,
      why: 'They are not a rigid sequence. You can revisit earlier steps, refine your intent, or loop back after testing.' },
    { q: 'Who triggers the production deployment?', options: ['You, with Deploy', 'An administrator, by starting the pipeline', 'Joule Studio, automatically after testing'], answer: 1,
      why: 'You do not trigger the production deployment yourself; you validate in dev, push, and hand off to an administrator.' },
    { q: 'Which extension points does an agent extension have?', options: ['Instruction, Pre-hooks, Post-hooks, MCP Servers', 'Before, On, After', 'Triggers and nodes'], answer: 0,
      why: 'The agent detail page shows the Extension Points: Instruction, Pre-hooks, Post-hooks and MCP Servers.' },
  ], { href: WHAT });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#jt-flow'));
  }
  return { flow, player };
}
