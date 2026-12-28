// Scene: pro-code development with the Joule Studio CLI, from the SAP Help Portal (Joule Studio:
// Developing with Joule Studio CLI, Create an Agent with the CLI, Solution Structure, Preparing for
// Deployment). The jl CLI sets up the project, an AI coding agent drives intent, requirements and
// specification, and jl validates, builds and deploys. The lab edits the documented fields of
// solution.yaml and runs the validation rules SAP lists.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const J = 'https://help.sap.com/docs/joule-studio/joule-studio/';
const CLI = `${J}joule-studio-for-cli-pro-code-development-in-joule-studio`;
const TUT = `${J}create-agent-with-cli`;
const STRUCT = `${J}solution-structure`;
const DEPLOY = `${J}promoting-solution-to-production`;

const AGENTS = { claude: 'Claude Code', opencode: 'OpenCode', cline: 'Cline', copilot: 'GitHub Copilot' };

const term = (o) => `# Create an Agent with the CLI
npm install -g @sap/joule-studio-cli
jl v
jl login '<your Sign-in URL>'

mkdir ${o.name} && cd ${o.name}
jl init ${o.agent}

# then, in your AI coding agent: describe your intent
#${o.fast ? ' ... Fast track.' : ' (it asks clarifying questions)'}

jl solution validate
${o.separate ? `jl solution build\njl solution deploy ./build/${o.name}-${o.version}.zip` : 'jl solution deploy'}
jl solution deploy status
jl solution list

# release: increase metadata.version, then
git add .
git commit -m "update version"
git push
git tag -a v${o.version} <commit-sha> -m "Release version ${o.version}"
git push origin v${o.version}`;

const yaml = (o) => `# solution.yaml, the required fields
apiVersion: ${o.api}
kind: ${o.kind}
metadata:
  name: ${o.name}
  version: ${o.version}
assets:
  # references to asset definitions in assets/
  # (format: the JSON schema bundled with the CLI)`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'terminal and IDE', outCaption: 'Commands', inCaption: 'Deployed', grow: 1, min: 180,
    info: { what: 'A professional developer, working in a terminal and a local IDE, with full control over code, file structure and CI/CD.',
      like: 'Building the furniture yourself in your own workshop, from the same plans.',
      capire: 'As a professional developer, you can build Joule Studio solutions from your local and preferred IDE instead of the web UI. You gain full control over your code, file structure, and CI/CD integration while following the same intent-based development process.', href: CLI } },
  { id: 'cli', kind: 'service', title: 'jl CLI', sub: '@sap/joule-studio-cli', grow: 2.2,
    info: { what: 'The jl command-line interface, installed from the npm registry. It scaffolds, validates, builds and deploys solutions.',
      like: 'Your toolbox.',
      capire: 'You use the jl command-line interface (CLI) to scaffold, validate, build, and deploy your solutions.', href: CLI },
    stations: [
      { id: 'install', title: 'Install, sign in', code: 'npm, jl login', does: 'CLI on your machine',
        info: { what: 'npm install -g @sap/joule-studio-cli, check with jl v, then jl login with the sign-in URL of your landscape. You need Node.js 24 or later.',
          like: 'Unpacking the toolbox and showing your badge.',
          capire: 'Prerequisites: Node.js version 24 or later installed. Access to a Joule Studio landscape.', href: TUT } },
      { id: 'init', title: 'jl init', code: 'skills + MCP', does: 'Wires your coding agent',
        info: { what: 'Fetches the latest Joule Studio skills from the backend and writes the MCP server configuration for your AI coding agent. The skills become slash commands there.',
          like: 'Teaching your assistant the workshop\'s routines.',
          capire: 'This command fetches the latest Joule Studio skills from the backend and writes the MCP server configuration for your AI coding agent. The skills appear as slash commands inside your AI coding agent.', href: TUT } },
    ] },
  { id: 'agent', kind: 'service', title: 'AI coding agent', sub: 'Claude Code, OpenCode, ...', grow: 3,
    info: { what: 'Your local AI coding agent. You drive intent, requirements and specification with it; it runs the same AI-driven discovery as the web UI.',
      like: 'An apprentice who knows the routines and does the drafting.',
      capire: 'You drive the first three steps (intent, requirements, and specification) with an AI coding agent such as Claude Code or OpenCode. You drive the later steps (solution, testing, and deployment) from the CLI directly, with optional support from your coding agent.', href: CLI },
    stations: [
      { id: 'intent', title: 'Intent', code: 'clarifying questions', does: 'Questions and discovery',
        info: { what: 'You describe your intent; the agent asks clarifying questions and runs discovery: SAP LeanIX, the SAP Knowledge Graph, fit-gap, the Reference Business Architecture. Ending your prompt with "Fast track." skips the questions.',
          like: 'The apprentice asking what you really need.',
          capire: 'Add Fast track. at the end of your prompt to skip the clarifying questions and go directly to specification and code generation.', href: TUT } },
      { id: 'prd', title: 'Requirements', code: 'PRD', does: 'Personas, requirements',
        info: { what: 'A PRD with value proposition and business context, personas and goals, functional and non-functional requirements, and the solution architecture.',
          like: 'The written brief.',
          capire: 'Working with your AI coding agent, produce a Product Requirements Document (PRD).', href: TUT } },
      { id: 'spec', title: 'Specification', code: 'blueprint', does: 'Architecture, APIs, tasks',
        info: { what: 'Architecture and components, data model and API integrations, implementation tasks and the security model, with SAP APIs from SAP Business Accelerator Hub.',
          like: 'The blueprint.',
          capire: 'The specification references relevant SAP APIs from the SAP Business Accelerator Hub.', href: TUT } },
      { id: 'gen', title: 'Generated solution', code: 'solution.yaml, assets/', does: 'Code in your folder',
        info: { what: 'The agent writes solution.yaml at the project root and the assets/ directory, with the business logic, secure connections to the SAP APIs and error handling.',
          like: 'The parts, cut and ready.',
          capire: 'The AI coding agent generates the solution code in your project folder, including a solution.yaml manifest at the project root and an assets/ directory containing the generated assets.', href: TUT } },
    ] },
  { id: 'run', kind: 'service', title: 'jl solution', sub: 'validate, build, deploy', grow: 2.2,
    info: { what: 'The jl solution commands that take the generated folder to your landscape.',
      like: 'Inspection, packing and delivery.',
      capire: 'You drive the later steps (solution, testing, and deployment) from the CLI directly.', href: CLI },
    stations: [
      { id: 'validate', title: 'validate', code: 'jl solution validate', does: 'Checks the structure',
        info: { what: 'Checks that solution.yaml exists, that all referenced assets resolve to real files, and that each asset passes its plugin-specific checks.',
          like: 'The inspector with the checklist.',
          capire: 'The validation checks that solution.yaml exists, that all referenced assets resolve to real files, and that each asset passes its plugin-specific checks.', href: TUT } },
      { id: 'deploy', title: 'deploy', code: 'jl solution deploy', does: 'Create, validate, build, deploy',
        info: { what: 'Runs a full create, validate, build, deploy cycle, or deploys a zip you built with jl solution build. jl solution deploy status and logs show progress.',
          like: 'Packing the van and driving it over.',
          capire: 'The command runs a full create → validate → build → deploy cycle automatically.', href: TUT } },
      { id: 'release', title: 'release', code: 'git tag', does: 'Version, tag, hand-off', lane: 'out',
        info: { what: 'Increase metadata.version, commit and push, then create and push a release tag. An administrator starts the pipeline to production.',
          like: 'Labelling the box and calling the caretaker.',
          capire: 'You do not trigger the production deployment yourself. Your job is to validate the solution in dev, push it to GitHub, and hand off to an administrator.', href: DEPLOY } },
    ] },
  { id: 'db', kind: 'db', title: 'Your project folder', sub: 'Solution Structure', grow: 1.8, min: 290, inCaption: 'Writes', outCaption: 'In Git',
    info: { what: 'A folder with the solution.yaml manifest and one folder per asset under assets/. Commit solution.yaml, assets/ and optionally .mcp.json; leave build/ out.',
      like: 'The project box.',
      capire: 'When you create a pro-code solution, you work with a folder on disk that contains a manifest file and one or more asset folders.', href: STRUCT },
    table: { name: 'files', key: 'path', columns: ['path', 'commit'], rows: [],
      info: { what: 'One row per file or folder of the project.', like: 'What\'s in the box.' } } },
];

const DNS = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

function check(o) {
  const errs = [];
  if (o.api !== 'solution.sap/v1') errs.push('apiVersion must be solution.sap/v1');
  if (o.kind !== 'Solution') errs.push('kind must be Solution');
  if (!DNS.test(o.name)) errs.push('metadata.name must be DNS-compatible: 1 to 63 lowercase letters, digits and hyphens, starting and ending with a letter or digit');
  if (!o.assetOk) errs.push('a referenced asset does not resolve to a real file');
  return errs;
}

function simulate(o) {
  if (!o.version) throw new LabError('metadata.version is a required field, for example 1.0.0.');
  const steps = [];
  const files = [];
  const add = (...r) => { files.push(...r); return { db: { rows: [...files], fresh: r.map((x) => x.path) } }; };
  const keep = (extra = {}) => ({ db: { rows: [...files], ...extra } });
  const ag = AGENTS[o.agent];
  steps.push({ at: 'user', token: { title: 'terminal', meta: 'Node.js 24+', pill: 'start', lines: ['a Joule Studio landscape,', `and ${ag}`] }, tables: keep(), file: 'term', code: ['# Create an Agent'],
    cap: `You work from your terminal, with Node.js 24 or later, access to a Joule Studio landscape and ${ag} as your AI coding agent.`, simple: 'You open your terminal.' });
  steps.push({ at: 'install', token: { title: 'jl', meta: 'npm registry', pill: 'install', lines: ['npm install -g', '@sap/joule-studio-cli', 'jl login'] }, notes: { install: 'Signed in' }, tables: keep(), file: 'term', code: ['npm install -g', 'jl v', 'jl login'],
    cap: 'You install the CLI from npm, check it with jl v, and sign in to your landscape with jl login and your sign-in URL.', simple: 'You install the toolbox and show your badge.' });
  steps.push({ at: 'init', token: { title: `jl init ${o.agent}`, meta: o.name, pill: 'init', lines: ['skills from the backend,', 'MCP server configuration'] }, notes: { install: 'Signed in', init: o.agent }, tables: add({ path: '.mcp.json', commit: 'optional' }), file: 'term', code: ['mkdir', `jl init ${o.agent}`],
    cap: `You create the folder and run jl init ${o.agent}. It fetches the latest Joule Studio skills and writes the MCP server configuration for ${ag}; the skills appear as slash commands.`, simple: 'Your assistant learns the routines.' });
  const n0 = { install: 'Signed in', init: o.agent };
  steps.push({ at: 'intent', token: { title: 'intent', meta: o.fast ? 'Fast track.' : 'clarifying questions', pill: 'intent', lines: ['matching purchase orders', 'with supplier invoices'] }, notes: { ...n0, intent: o.fast ? 'Fast track' : 'Answered' }, tables: keep(), file: 'term', code: ['describe your intent'],
    cap: o.fast
      ? 'You describe your intent and end the prompt with "Fast track.": no clarifying questions, straight to specification and code generation. The questions that surface hidden assumptions don\'t run.'
      : 'You describe your intent, SAP\'s example being finance teams matching purchase orders with supplier invoices by hand. The agent asks clarifying questions and runs the discovery: SAP LeanIX, the SAP Knowledge Graph, fit-gap and the Reference Business Architecture.',
    simple: o.fast ? 'You skip the questions.' : 'You explain the problem; the assistant asks and looks around.' });
  const n1 = { ...n0, intent: o.fast ? 'Fast track' : 'Answered' };
  if (o.fast) {
    steps.push({ at: 'spec', route: 'direct', token: { title: 'specification', meta: 'Fast track', pill: 'spec', lines: ['straight to specification', 'and code generation'] }, notes: { ...n1, prd: 'Skipped', spec: 'Blueprint' }, dim: ['prd'], tables: keep(), file: 'term', code: ['Fast track.'],
      cap: 'With Fast track, the agent goes directly to specification and code generation.', simple: 'Straight to the blueprint.' });
  } else {
    steps.push({ at: 'prd', token: { title: 'PRD', meta: 'Requirements', pill: 'PRD', lines: ['personas and goals,', 'requirements,', 'architecture'] }, notes: { ...n1, prd: 'Reviewed' }, tables: keep(), file: 'term', code: [],
      cap: 'With your agent you produce the PRD: value proposition, personas and goals, functional and non-functional requirements, solution architecture. You review it and ask for changes.', simple: 'The brief is written and checked.' });
    steps.push({ at: 'spec', token: { title: 'specification', meta: 'blueprint', pill: 'spec', lines: ['components, data model,', 'APIs, tasks, security'] }, notes: { ...n1, prd: 'Reviewed', spec: 'Reviewed' }, tables: keep(), file: 'term', code: [],
      cap: 'The PRD becomes a technical specification: architecture, data model and API integrations from SAP Business Accelerator Hub, implementation tasks and the security model.', simple: 'The blueprint is ready.' });
  }
  const n2 = { ...n1, prd: o.fast ? 'Skipped' : 'Reviewed', spec: o.fast ? 'Blueprint' : 'Reviewed' };
  steps.push({ at: 'gen', token: { title: 'generated', meta: 'your folder', pill: 'code', lines: ['solution.yaml,', 'assets/<agent>/asset.yaml'] }, notes: { ...n2, gen: 'Written' }, dim: o.fast ? ['prd'] : [], tables: add({ path: 'solution.yaml', commit: 'yes' }, { path: 'assets/<agent>/asset.yaml', commit: 'yes' }), file: 'yaml', code: ['apiVersion', 'kind', 'name:', 'version:'],
    cap: 'The agent writes solution.yaml at the project root and the assets/ directory with the generated agent. You review the files and change them directly or through the agent.', simple: 'The parts land in your folder.' });
  const n3 = { ...n2, gen: 'Written' };
  const errs = check(o);
  const dimF = o.fast ? ['prd'] : [];
  if (errs.length) {
    steps.push({ at: 'validate', token: { title: 'validate', meta: `${errs.length} error${errs.length > 1 ? 's' : ''}`, pill: 'validate', lines: errs.map((e) => e.split(':')[0]).slice(0, 3) }, notes: { ...n3, validate: 'Errors' }, dim: dimF, tables: keep({ hi: ['solution.yaml'] }), file: 'yaml', code: errs.map((e) => (e.startsWith('apiVersion') ? 'apiVersion' : e.startsWith('kind') ? 'kind' : e.startsWith('metadata.name') ? 'name:' : 'assets:')),
      cap: `jl solution validate reports: ${errs.join('; ')}.`, simple: 'The inspector finds problems.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'validation failed', meta: 'fix, then validate again', pill: 'error', lines: errs.map((e) => e.split(':')[0]).slice(0, 3) }, notes: { ...n3, validate: 'Errors' }, dim: dimF, tables: keep({ hi: ['solution.yaml'] }), file: 'yaml', code: [],
      cap: 'Fix the reported errors before you continue.', simple: 'You fix them first.' });
    return { steps, outcome: `validation failed: ${errs.map((e) => e.split(' must')[0].split(':')[0]).join(', ')}`, tone: 'err' };
  }
  steps.push({ at: 'validate', token: { title: 'valid', meta: 'jl solution validate', pill: 'validate', lines: ['solution.yaml exists,', 'assets resolve,', 'plugin checks pass'] }, notes: { ...n3, validate: 'Valid' }, dim: dimF, tables: keep({ hi: ['solution.yaml'] }), file: 'term', code: ['jl solution validate'],
    cap: 'jl solution validate: solution.yaml exists, all referenced assets resolve to real files, and each asset passes its plugin-specific checks.', simple: 'The inspector is happy.' });
  const zip = `build/${o.name}-${o.version}.zip`;
  steps.push({ at: 'deploy', token: { title: 'deploy', meta: o.separate ? 'build, then deploy' : 'full cycle', pill: 'deploy', lines: o.separate ? ['jl solution build,', `deploy ${zip}`] : ['create → validate', '→ build → deploy'] }, notes: { ...n3, validate: 'Valid', deploy: 'Deployed' }, dim: dimF, tables: add({ path: o.separate ? zip : 'build/', commit: 'no' }), file: 'term', code: o.separate ? ['jl solution build', 'jl solution deploy ./build'] : ['jl solution deploy', 'jl solution deploy status'],
    cap: o.separate
      ? `jl solution build writes ${zip}, and jl solution deploy deploys it. jl solution deploy status shows progress; jl solution list shows the registered agent.`
      : 'jl solution deploy runs a full create, validate, build, deploy cycle. jl solution deploy status shows progress; jl solution list shows the registered agent.',
    simple: 'It is packed and delivered to your landscape.' });
  const n4 = { ...n3, validate: 'Valid', deploy: 'Deployed' };
  steps.push({ at: 'db', token: { title: 'commit', meta: 'version control', pill: 'commit', lines: ['solution.yaml, assets/,', '.mcp.json if shared;', 'not build/'] }, notes: { ...n4 }, dim: dimF, tables: keep({ hi: ['solution.yaml', 'assets/<agent>/asset.yaml'], struck: [o.separate ? zip : 'build/'] }), file: 'term', code: ['git add .', 'git commit', 'git push'],
    cap: 'Keep solutions under version control: commit solution.yaml and the assets/ directory, optionally .mcp.json; ignore the generated build/ output.', simple: 'You save the right files in Git.' });
  steps.push({ at: 'db:back', token: { title: 'version', meta: 'metadata.version', pill: 'version', lines: [`version: ${o.version}`, 'the tag matches it'] }, notes: { ...n4 }, dim: dimF, tables: keep({ hi: ['solution.yaml'], struck: [o.separate ? zip : 'build/'] }), file: 'yaml', code: ['version:'],
    cap: 'For each new release, you increase metadata.version in solution.yaml, then commit and push. The release tag uses that version.', simple: 'The version number decides the tag.' });
  steps.push({ at: 'release', token: { title: `v${o.version}`, meta: 'release tag', pill: 'tag', lines: ['git tag -a, then', `git push origin v${o.version}`] }, notes: { ...n4, release: 'Tagged' }, dim: dimF, tables: keep({ struck: [o.separate ? zip : 'build/'] }), file: 'term', code: ['git tag -a', 'git push origin'],
    cap: `You create the release tag v${o.version}, matching the version in solution.yaml, and push it.`, simple: 'You label the release.' });
  steps.push({ at: 'user:back', token: { title: 'hand-off', meta: 'administrator', pill: 'admin', lines: ['the admin runs the', 'pipeline to production'] }, notes: { ...n4, release: 'Tagged' }, dim: dimF, tables: keep({ struck: [o.separate ? zip : 'build/'] }), file: 'term', code: [],
    cap: 'An administrator runs the deployment pipeline to production. Your deployed agent answers jl a2a message from the CLI, or users in Joule Work once it is registered as a Joule Capability.', simple: 'The caretaker takes it from here.' });
  return { steps, outcome: `deployed and tagged v${o.version}${o.fast ? ', fast track' : ''}${o.separate ? ', built separately' : ''}`, tone: 'ok' };
}

const DEF = { agent: 'claude', fast: false, separate: false, api: 'solution.sap/v1', kind: 'Solution', name: 'po-invoice-matching-agent', version: '1.0.0', assetOk: true };
const SC = { std: DEF, fast: { ...DEF, fast: true }, build: { ...DEF, separate: true }, bad: { ...DEF, name: 'PO_Invoice_Agent' } };
const PRESETS = [
  { label: 'SAP\'s tutorial', values: {}, expect: 'deployed and tagged v1.0.0', note: 'The PO and supplier invoice matching agent.' },
  { label: 'Fast track', values: SC.fast, expect: 'deployed and tagged v1.0.0, fast track', note: 'Skips the clarifying questions.' },
  { label: 'Build, then deploy the zip', values: SC.build, expect: 'deployed and tagged v1.0.0, built separately', note: 'jl solution build, then jl solution deploy ./build/....zip.' },
  { label: 'Name with capitals', values: SC.bad, expect: 'validation failed: metadata.name', note: 'Names are DNS-compatible: lowercase.' },
  { label: 'Wrong apiVersion', values: { api: 'v1' }, expect: 'validation failed: apiVersion', note: 'It must be solution.sap/v1.' },
  { label: 'Missing asset file', values: { assetOk: false }, expect: 'validation failed: a referenced asset does not resolve to a real file', note: 'Every reference must resolve.' },
];

export function mountJouleStudioCli(stage) {
  const choices = stage.querySelector('#jc-choices');
  const flow = new Flow(stage.querySelector('#jc-flow'), { actors: ACTORS, label: 'Pro-code development with the jl CLI' });
  const code = codePanel(stage.querySelector('#jc-code'), [
    { id: 'term', label: 'Terminal', lang: 'sh', code: term(DEF) },
    { id: 'yaml', label: 'solution.yaml', lang: 'yaml', code: yaml(DEF) },
  ], { label: 'The commands and solution.yaml' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.std;
  flow.reserve(Object.values(S).flat());
  const load = (o) => { code.setCode('term', term(o)); code.setCode('yaml', yaml(o)); };
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'term', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'jl CLI flow' });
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
    summary: 'Edit solution.yaml and the commands',
    intro: 'Change the required fields of solution.yaml and how you run the CLI. The flow runs the validation rules SAP lists, then deploys.',
    simulated: 'This is a simulation in your browser that follows the SAP Help Portal. It does not run the jl CLI.',
    fields: [
      { id: 'name', label: 'metadata.name', type: 'text', hint: 'Lowercase letters, digits and hyphens, 1 to 63 characters.' },
      { id: 'version', label: 'metadata.version', type: 'text' },
      { id: 'api', label: 'apiVersion', type: 'text' },
      { id: 'kind', label: 'kind', type: 'text' },
      { id: 'assetOk', label: 'Every referenced asset resolves to a real file', type: 'toggle' },
      { id: 'agent', label: 'AI coding agent (jl init ...)', type: 'select', options: Object.entries(AGENTS) },
      { id: 'fast', label: 'End the prompt with "Fast track."', type: 'toggle' },
      { id: 'separate', label: 'Build and deploy as separate steps', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'jc-name', title: 'Make the name valid',
        task: 'Validation fails on <code>PO_Invoice_Agent</code>. Rename the solution so it passes.',
        start: { name: 'PO_Invoice_Agent' }, outcome: 'deployed and tagged v1.0.0',
        hint: 'DNS-compatible: lowercase letters, digits and hyphens.', solution: { name: 'po-invoice-agent' },
        done: 'The name must be DNS-compatible: lowercase letters, digits, and hyphens, one to 63 characters, starting and ending with a letter or digit.' },
      { id: 'jc-rel', title: 'Release version 1.1.0',
        task: 'Release a new version 1.1.0 of the agent.',
        start: {}, outcome: 'deployed and tagged v1.1.0',
        hint: 'Which field in solution.yaml carries the version?', solution: { version: '1.1.0' },
        done: 'Increase metadata.version, commit, push, and push the tag v1.1.0.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load({ ...DEF, ...v });
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="std"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does jl init claude do?', options: ['Deploys the solution', 'Fetches Joule Studio skills and writes the MCP server configuration for your AI coding agent', 'Creates a Git repository'], answer: 1,
      why: 'It fetches the latest Joule Studio skills from the backend and writes the MCP server configuration; the skills appear as slash commands.' },
    { q: 'Which apiVersion must solution.yaml have?', options: ['v1', 'solution.sap/v1', 'cds/v1'], answer: 1,
      why: 'apiVersion: schema version. The value must be solution.sap/v1.' },
    { q: 'Which folder do you leave out of version control?', options: ['assets/', 'build/', 'the folder with solution.yaml'], answer: 1,
      why: 'Commit solution.yaml, the assets/ directory and optionally .mcp.json; exclude build/, which contains generated archives.' },
    { q: 'What does jl solution deploy run?', options: ['Only the deploy', 'A full create → validate → build → deploy cycle', 'The production pipeline'], answer: 1,
      why: 'The command runs a full create → validate → build → deploy cycle automatically.' },
    { q: 'Which steps do you drive with the AI coding agent?', options: ['Intent, requirements and specification', 'Only testing', 'None'], answer: 0,
      why: 'You drive intent, requirements and specification with an AI coding agent; solution, testing and deployment from the CLI directly.' },
  ], { href: CLI });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#jc-flow'));
  }
  return { flow, player };
}
