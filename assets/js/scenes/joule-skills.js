// Scene: custom skills in Joule Work, from the SAP Help Portal (Joule Work: Skills, Create a Custom
// Skill, Skill Structure and Best Practices, Working with Skills, Conversation Modes). You write a
// skill folder with SKILL.md, package it, import and enable it in the skills catalog, and Joule
// selects it in agentic thinking mode when a request matches its description. The lab checks the
// rules the pages state.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const W = 'https://help.sap.com/docs/joule-work/services/';
const SKILLS = `${W}skills`;
const CREATE = `${W}create-custom-skill`;
const BEST = `${W}skill-structure-and-best-practices`;
const WORK = `${W}working-with-skills`;
const MODES = `${W}conversation-modes`;

const INSTR = `When the user wants to take time off, confirm the dates,
then create the leave request in the HR system.
If the date falls on a public holiday, point that out
before submitting.

Check the employee's remaining leave balance before
submitting the request. If the balance is insufficient,
inform the user and suggest alternative dates.`;

// SAP's own placeholder, for any skill other than its leave request example
const PLACEHOLDER = `[Write your step-by-step instructions here, describing
what should happen when a user needs this skill. Include
any special cases, edge conditions, or validation steps.]`;
const isLeave = (o) => o.name === 'leave-request';

const skillMd = (o) => `---
name: ${o.name}
description: ${o.description}
---

${isLeave(o) ? INSTR : PLACEHOLDER}${o.network ? `

Then call the external API to ...   # not possible: no network` : ''}`;

const tree = (o) => `${o.folder}/
├── SKILL.md${o.files ? `
├── scripts/
│   └── your-script.sh
└── assets/
    └── your-template.txt` : ''}

# Package: compress the folder into a single file,
# for example a ZIP archive, and import it in Joule Work.`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'skill author', outCaption: 'Writes', inCaption: 'Skill in use', grow: 1, min: 180,
    info: { what: 'Someone with permission to create and manage custom skills in Joule Work, who knows the workflow and can write it as clear, sequential steps.',
      like: 'Writing down how your team does a task, so a new colleague can follow it.',
      capire: 'A custom skill teaches Joule how to handle specific tasks that are unique to your organization.', href: CREATE } },
  { id: 'pkg', kind: 'service', title: 'Your skill folder', sub: 'on your machine', grow: 3,
    info: { what: 'A folder with a SKILL.md file, and optional supporting files. Custom skills follow the open Agent Skills standard.',
      like: 'A recipe card in a folder, with any tools the recipe needs.',
      capire: 'A custom skill consists of a folder containing a special file called SKILL.md. This file contains the instructions that Joule reads when using your skill. You can also include supporting files such as scripts, templates, or reference data.', href: BEST },
    stations: [
      { id: 'folder', title: 'Folder', code: 'your-skill-name/', does: 'Lowercase, with hyphens',
        info: { what: 'A new folder on your machine, named for the skill: descriptive, lowercase letters with hyphens.',
          like: 'The label on the recipe folder.',
          capire: 'The folder name must be descriptive and use lowercase letters with hyphens (for example, leave-request or expense-approval).', href: CREATE } },
      { id: 'meta', title: 'SKILL.md metadata', code: 'name, description', does: 'How Joule finds the skill',
        info: { what: 'The section at the top of SKILL.md. Joule uses the name and description to decide whether your skill matches a request.',
          like: 'The recipe\'s title and one line on what it\'s for.',
          capire: 'Metadata section: Contains the skill name and description that Joule uses to determine whether your skill matches a user\'s request.', href: BEST } },
      { id: 'instr', title: 'Instructions', code: 'natural language', does: 'The steps Joule follows',
        info: { what: 'Below the metadata: the step-by-step procedure, in natural language, with special cases and validation steps.',
          like: 'The recipe steps, including what to watch out for.',
          capire: 'Instructions section: Contains the step-by-step procedure that Joule follows when executing your skill.', href: BEST } },
      { id: 'files', title: 'Supporting files', code: 'scripts/, assets/', does: 'Optional scripts, templates',
        info: { what: 'Optional subfolders for scripts, templates or reference data. Reference them in the instructions so Joule knows when and how to use them.',
          like: 'The measuring cup and the printed template in the folder.',
          capire: 'If part of your workflow involves a fixed command, calculation, or data transformation, include a script file that Joule can run rather than describing the process in the instructions.', href: BEST } },
      { id: 'zip', title: 'Package', code: 'ZIP archive', does: 'One file to import',
        info: { what: 'The skill folder compressed into a single file, for example a ZIP archive.',
          like: 'Sealing the folder in an envelope.',
          capire: 'Compress your skill folder into a single file (for example, a ZIP archive) that you can import into Joule Work.', href: CREATE } },
    ] },
  { id: 'work', kind: 'service', title: 'Joule Work', sub: 'skills catalog', grow: 2,
    info: { what: 'The skills catalog, from your user menu, Explore Skills. Tabs: All Skills, Published by SAP, My Skills.',
      like: 'The shelf where all the recipe folders stand.',
      capire: 'You can enable, disable, import, download, and view details for skills in the skills catalog.', href: WORK },
    stations: [
      { id: 'import', title: 'Import', code: 'Explore Skills', does: 'Uploads the skill file',
        info: { what: 'Explore Skills, Import in the upper right, select the skill definition file. Your system administrator must enable skill imports for your tenant.',
          like: 'Putting your folder on the shelf, once the shelf is open to you.',
          capire: 'Your system administrator must enable skill imports for your tenant. To request this capability, contact your system administrator.', href: WORK } },
      { id: 'enable', title: 'Enable', code: 'toggle on the card', does: 'Blue: Joule may use it',
        info: { what: 'The toggle on the skill card. Blue: available to Joule in agentic thinking mode. Gray: Joule does not invoke it; the skill stays and can be re-enabled.',
          like: 'Switching the recipe on for the kitchen.',
          capire: 'Each skill can be individually enabled or disabled using the toggle on its card. This controls whether the skill is available to Joule when operating in agentic thinking mode. The change takes effect immediately.', href: WORK } },
    ] },
  { id: 'joule', kind: 'service', title: 'Agentic thinking', sub: 'a conversation in Joule Work', grow: 3,
    info: { what: 'A conversation mode in which Joule plans, decomposes and executes tasks step by step. Skills work only in this mode.',
      like: 'The cook who reads the right recipe for the order.',
      capire: 'Skills enable Joule to handle complex scenarios by selecting and combining the appropriate skills dynamically based on your request; therefore, agentic thinking mode must be enabled.', href: SKILLS },
    stations: [
      { id: 'mode', title: 'Agentic Thinking', code: 'Select Mode', does: 'Chosen for the conversation',
        info: { what: 'You start a new conversation and choose Agentic Thinking in the input field. The mode stays for the whole conversation.',
          like: 'Telling the kitchen this is a complex order.',
          capire: 'To enable advanced orchestration for complex tasks, start a new conversation and then, in the input field, click (Upload Files or Select Mode) and then select Agentic Thinking.', href: MODES } },
      { id: 'pick', title: 'Skill selection', code: 'matches description', does: 'Joule picks the skill',
        info: { what: 'When a request matches the skill\'s purpose, Joule selects and uses the skill. It can combine several skills.',
          like: 'The cook pulls the recipe that fits the order.',
          capire: 'When a user\'s request matches the skill\'s purpose, Joule automatically selects and uses that skill to complete the task.', href: CREATE } },
      { id: 'run', title: 'Sandbox', code: 'no network', does: 'Runs the instructions',
        info: { what: 'Custom skills run in an isolated sandbox without external network connectivity. They can process data provided in requests and the files in the skill package.',
          like: 'A closed kitchen: it uses what is brought in and what is in the folder, nothing from outside.',
          capire: 'For security reasons, custom skills execute in an isolated sandbox environment. This environment does not support external network connectivity, which means that custom skills cannot make outbound HTTP requests, call external APIs, or access Internet resources.', href: SKILLS } },
    ] },
  { id: 'db', kind: 'db', title: 'Skills catalog', sub: 'My Skills tab', grow: 1.6, min: 270, inCaption: 'Card', outCaption: 'Status',
    info: { what: 'Each skill appears as a card: name, author, a badge for SAP or custom, description, last updated, and the status toggle.',
      like: 'The index cards on the shelf.',
      capire: 'You can access the skills catalog from your user menu by selecting Explore Skills.', href: SKILLS },
    table: { name: 'skills', key: 'skill', columns: ['skill', 'type', 'status'], rows: [],
      info: { what: 'Your custom skill\'s card in the catalog.', like: 'One index card.' } } },
];

const NAME_OK = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function simulate(o) {
  if (!NAME_OK.test(o.folder)) throw new LabError('The folder name must be descriptive and use lowercase letters with hyphens (for example, leave-request or expense-approval).');
  if (o.name !== o.folder) throw new LabError('The name in the metadata must match your folder name.');
  if (!o.description.trim()) throw new LabError('The description must clearly state the skill\'s purpose in one sentence.');
  const steps = [];
  const card = (status) => ({ db: { rows: [{ skill: o.name, type: 'custom', status }] } });
  const none = { db: { rows: [], empty: 'Not imported yet' } };
  const dimF = o.files ? [] : ['files'];
  steps.push({ at: 'user', token: { title: 'workflow', meta: 'your process', pill: 'start', lines: ['clear, sequential', 'steps you know'] }, dim: dimF, tables: none, file: 'tree', code: [],
    cap: 'You know the workflow and can describe its steps in clear, sequential instructions.', simple: 'You know how the task is done.' });
  steps.push({ at: 'folder', token: { title: `${o.folder}/`, meta: 'new folder', pill: 'folder', lines: ['lowercase letters', 'with hyphens'] }, notes: { folder: 'Created' }, dim: dimF, tables: none, file: 'tree', code: [`${o.folder}/`],
    cap: 'You create a folder for your skill. Its name is descriptive and uses lowercase letters with hyphens.', simple: 'You make a labelled folder.' });
  steps.push({ at: 'meta', token: { title: 'SKILL.md', meta: 'metadata', pill: 'metadata', lines: [`name: ${o.name}`, `description: ${o.description}`] }, notes: { folder: 'Created', meta: 'Written' }, dim: dimF, tables: none, file: 'md', code: ['name:', 'description:'],
    cap: 'In SKILL.md you add the metadata at the top. The name matches the folder; the description states the skill\'s purpose in one sentence. It is what Joule reads first.', simple: 'You write the title and what the skill is for.' });
  steps.push({ at: 'instr', token: { title: 'instructions', meta: 'natural language', pill: 'steps', lines: isLeave(o) ? ['confirm the dates,', 'check the balance,', 'watch for holidays'] : ['your steps, special cases,', 'edge conditions, validation'] }, notes: { folder: 'Created', meta: 'Written', instr: 'Written' }, dim: dimF, tables: none, file: 'md', code: isLeave(o) ? ['When the user wants', 'If the date falls', 'Check the employee'] : ['[Write your'],
    cap: isLeave(o) ? 'Below the metadata, you write the procedure like a procedure: first do this, then that, and what to watch for, including edge cases such as a public holiday or an insufficient balance.' : 'Below the metadata, you write your step-by-step procedure in natural language, with special cases, edge conditions and validation steps. SAP shows this as a placeholder.', simple: 'You write the steps, and the special cases.' });
  if (o.files) {
    steps.push({ at: 'files', token: { title: 'supporting files', meta: 'optional', pill: 'files', lines: ['scripts/ for fixed steps,', 'assets/ for templates'] }, notes: { folder: 'Created', meta: 'Written', instr: 'Written', files: 'Added' }, tables: none, file: 'tree', code: ['scripts/', 'assets/'],
      cap: 'You add scripts for fixed commands or calculations, and templates in assets/, and reference them in the instructions so Joule knows when and how to use them.', simple: 'You add tools the recipe needs.' });
  }
  const n0 = { folder: 'Created', meta: 'Written', instr: 'Written', ...(o.files ? { files: 'Added' } : {}) };
  steps.push({ at: 'zip', ...(o.files ? {} : { route: 'direct' }), token: { title: 'package', meta: 'ZIP archive', pill: 'zip', lines: ['the folder as', 'a single file'] }, notes: { ...n0, zip: 'Packed' }, dim: dimF, tables: none, file: 'tree', code: ['# Package'],
    cap: 'You compress the skill folder into a single file, for example a ZIP archive.', simple: 'You seal the folder in one file.' });
  const n1 = { ...n0, zip: 'Packed' };
  if (!o.imports) {
    steps.push({ at: 'import', token: { title: 'Import', meta: 'not enabled', pill: 'import', lines: ['skill imports are not', 'enabled for your tenant'] }, notes: { ...n1, import: 'Not enabled' }, dim: dimF, tables: none, file: 'tree', code: [],
      cap: 'Your system administrator must enable skill imports for your tenant.', simple: 'The shelf is closed to you for now.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'error', meta: 'ask your administrator', pill: 'error', lines: ['imports not enabled', 'for the tenant'] }, notes: { ...n1, import: 'Not enabled' }, dim: dimF, tables: none, file: 'tree', code: [],
      cap: 'To request this capability, contact your system administrator.', simple: 'Ask your administrator to open it.' });
    return { steps, outcome: 'not imported: imports not enabled for the tenant', tone: 'err' };
  }
  steps.push({ at: 'import', token: { title: 'Import', meta: 'Explore Skills', pill: 'import', lines: ['the skill file', 'lands on My Skills'] }, notes: { ...n1, import: 'Imported' }, dim: dimF, tables: { db: { ...card('disabled').db, fresh: [o.name] } }, file: 'tree', code: [],
    cap: 'From your user menu, Explore Skills, Import: you select the skill file. It appears on the My Skills tab of the catalog.', simple: 'Your folder is on the shelf.' });
  const n2 = { ...n1, import: 'Imported' };
  if (!o.enabled) {
    steps.push({ at: 'enable', token: { title: 'toggle gray', meta: 'disabled', pill: 'disabled', lines: ['Joule does not invoke it'] }, notes: { ...n2, enable: 'Gray' }, dim: dimF, tables: card('disabled'), file: 'tree', code: [],
      cap: 'The skill is disabled: its toggle is gray, so Joule does not invoke it in agentic thinking mode. It stays in the catalog and you can enable it any time.', simple: 'The recipe is switched off.' });
    return { steps, outcome: 'imported, not used: the skill is disabled', tone: 'err' };
  }
  steps.push({ at: 'enable', token: { title: 'toggle blue', meta: 'enabled', pill: 'enabled', lines: ['available to Joule in', 'agentic thinking mode'] }, notes: { ...n2, enable: 'Blue' }, dim: dimF, tables: { db: { ...card('enabled').db, cells: { [o.name]: ['status'] }, old: { [o.name]: { status: 'disabled' } } } }, file: 'tree', code: [],
    cap: 'You enable the skill with the toggle on its card. The change takes effect immediately.', simple: 'You switch the recipe on.' });
  const n3 = { ...n2, enable: 'Blue' };
  if (o.mode !== 'agentic') {
    steps.push({ at: 'mode', token: { title: 'Standard', meta: 'conversation mode', pill: 'standard', lines: ['skills need agentic', 'thinking mode'] }, notes: { ...n3, mode: 'Standard' }, dim: dimF, tables: card('enabled'), file: 'md', code: [],
      cap: 'In standard conversation mode, Joule routes to a capability and runs a predefined workflow. Skills need agentic thinking mode, and you can\'t switch modes within an active conversation.', simple: 'This is the everyday mode; it doesn\'t use skills.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'not used', meta: 'standard mode', pill: 'skip', lines: ['start a new conversation', 'in Agentic Thinking'] }, notes: { ...n3, mode: 'Standard' }, dim: dimF, tables: card('enabled'), file: 'md', code: [],
      cap: 'To use a different mode, start a new conversation.', simple: 'Start a new chat in the other mode.' });
    return { steps, outcome: 'not used: standard conversation mode', tone: 'err' };
  }
  steps.push({ at: 'mode', token: { title: 'Agentic Thinking', meta: 'new conversation', pill: 'agentic', lines: ['plan, decompose,', 'execute step by step'] }, notes: { ...n3, mode: 'Agentic' }, dim: dimF, tables: card('enabled'), file: 'md', code: [],
    cap: 'A user starts a new conversation and selects Agentic Thinking. Joule uses a reasoning engine to plan, decompose and execute tasks step by step.', simple: 'The chat is set to the thinking mode.' });
  const n4 = { ...n3, mode: 'Agentic' };
  if (!o.match) {
    steps.push({ at: 'pick', token: { title: 'no match', meta: 'other request', pill: 'skip', lines: ['the request does not', 'match the description'] }, notes: { ...n4, pick: 'Not picked' }, dim: [...dimF, 'run'], tables: card('enabled'), file: 'md', code: ['description:'],
      cap: 'Joule selects a skill when the request matches the skill\'s purpose. This request is about something else, so Joule does not use this skill.', simple: 'This order needs a different recipe.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'not selected', meta: 'description', pill: 'skip', lines: ['Joule reads the', 'description first'] }, notes: { ...n4, pick: 'Not picked' }, dim: [...dimF, 'run'], tables: card('enabled'), file: 'md', code: ['description:'],
      cap: 'The description is what Joule reads first to decide whether your skill fits a request.', simple: 'Your skill waits for a matching request.' });
    return { steps, outcome: 'not selected: the request does not match the description', tone: 'err' };
  }
  steps.push({ at: 'pick', token: { title: o.name, meta: 'selected', pill: 'skill', lines: ['the request matches', 'the description'] }, notes: { ...n4, pick: 'Picked' }, dim: dimF, tables: { db: { ...card('enabled').db, hi: [o.name] } }, file: 'md', code: ['description:'],
    cap: 'The request matches the skill\'s description, so Joule automatically selects the skill and uses it.', simple: 'Joule picks your recipe.' });
  if (o.network) {
    steps.push({ at: 'run', token: { title: 'sandbox', meta: 'no network', pill: 'blocked', lines: ['no outbound HTTP,', 'no external APIs'] }, notes: { ...n4, pick: 'Picked', run: 'Blocked' }, dim: dimF, tables: card('enabled'), file: 'md', code: ['external API'],
      cap: 'Custom skills run in an isolated sandbox without external network connectivity. They cannot make outbound HTTP requests, call external APIs or access Internet resources.', simple: 'The closed kitchen can\'t phone outside.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'error', meta: 'external call', pill: 'error', lines: ['the external call', 'is not possible'] }, notes: { ...n4, pick: 'Picked', run: 'Blocked' }, dim: dimF, tables: card('enabled'), file: 'md', code: ['external API'],
      cap: 'If your workflow requires external connectivity, contact your administrator to discuss alternative approaches using built-in skills.', simple: 'Ask your administrator about built-in skills.' });
    return { steps, outcome: 'fails in the sandbox: no external network', tone: 'err' };
  }
  steps.push({ at: 'run', token: { title: 'instructions', meta: 'sandbox', pill: 'run', lines: ['request data and', 'the package\'s files'] }, notes: { ...n4, pick: 'Picked', run: 'Done' }, dim: dimF, tables: card('enabled'), file: 'md', code: isLeave(o) ? ['When the user wants', 'Check the employee'] : ['[Write your'],
    cap: 'Joule follows the skill\'s instructions in the sandbox, with the data provided in the request and the files in the skill package.', simple: 'Joule follows your steps.' });
  steps.push({ at: 'db', token: { title: 'My Skills', meta: 'catalog', pill: 'catalog', lines: [`${o.name}: custom,`, 'enabled'] }, notes: { ...n4, pick: 'Picked', run: 'Done' }, dim: dimF, tables: { db: { ...card('enabled').db, hi: [o.name] } }, file: 'tree', code: [],
    cap: 'Your skill\'s card stays on the My Skills tab. Only skills you created show a detailed view and can be downloaded.', simple: 'Your recipe stays on the shelf.' });
  steps.push({ at: 'user:back', token: { title: 'refine', meta: 'real usage', pill: 'done', lines: ['watch how Joule uses it,', 'refine the text'] }, notes: { ...n4, pick: 'Picked', run: 'Done' }, dim: dimF, tables: card('enabled'), file: 'md', code: [],
    cap: 'Monitor how Joule uses your skill in real conversations, and refine its description and instructions to improve it.', simple: 'You watch it work and improve it.' });
  return { steps, outcome: `used by Joule: ${o.name}`, tone: 'ok' };
}

const DEF = { folder: 'leave-request', name: 'leave-request', description: 'Submit and manage employee leave requests', files: false, network: false, imports: true, enabled: true, mode: 'agentic', match: true };
const SC = { std: DEF, files: { ...DEF, folder: 'expense-approval', name: 'expense-approval', description: 'Approve employee expense reports', files: true }, standard: { ...DEF, mode: 'standard' }, net: { ...DEF, network: true } };
const PRESETS = [
  { label: 'SAP\'s leave request skill', values: {}, expect: 'used by Joule: leave-request', note: 'The example from Create a Custom Skill.' },
  { label: 'With scripts and assets', values: SC.files, expect: 'used by Joule: expense-approval', note: 'Like SAP\'s expense-approval folder.' },
  { label: 'Standard mode', values: SC.standard, expect: 'not used: standard conversation mode', note: 'Skills need agentic thinking mode.' },
  { label: 'Calls an external API', values: SC.net, expect: 'fails in the sandbox: no external network', note: 'No outbound HTTP from the sandbox.' },
  { label: 'Imports not enabled', values: { imports: false }, expect: 'not imported: imports not enabled for the tenant', note: 'The administrator enables imports.' },
  { label: 'Left disabled', values: { enabled: false }, expect: 'imported, not used: the skill is disabled', note: 'A gray toggle: Joule does not invoke it.' },
  { label: 'Unrelated request', values: { match: false }, expect: 'not selected: the request does not match the description', note: 'Joule reads the description first.' },
];

export function mountJouleSkills(stage) {
  const choices = stage.querySelector('#jk-choices');
  const flow = new Flow(stage.querySelector('#jk-flow'), { actors: ACTORS, label: 'A custom skill from your folder to a Joule conversation' });
  const code = codePanel(stage.querySelector('#jk-code'), [
    { id: 'md', label: 'SKILL.md', lang: 'yaml', code: skillMd(DEF) },
    { id: 'tree', label: 'Folder', lang: 'yaml', code: tree(DEF) },
  ], { label: 'The skill file and folder' });
  const load = (o) => { code.setCode('md', skillMd(o)); code.setCode('tree', tree(o)); };
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.std;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'md', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Custom skill flow' });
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
    summary: 'Write your own skill and try it',
    intro: 'Name your skill, describe it and choose how it is set up and used. The flow checks the rules the SAP Help Portal states and shows whether Joule uses it.',
    simulated: 'This is a simulation in your browser that follows the SAP Help Portal. It does not run Joule.',
    fields: [
      { id: 'folder', label: 'Folder name', type: 'text', hint: 'Lowercase letters with hyphens.' },
      { id: 'name', label: 'name: in the metadata', type: 'text', hint: 'Must match the folder name.' },
      { id: 'description', label: 'description: in the metadata', type: 'text', wide: true, hint: 'The skill\'s purpose, in one sentence.' },
      { id: 'files', label: 'Add scripts/ and assets/', type: 'toggle' },
      { id: 'network', label: 'Instructions call an external API', type: 'toggle' },
      { id: 'imports', label: 'Skill imports are enabled for the tenant', type: 'toggle' },
      { id: 'enabled', label: 'Enable the skill in the catalog', type: 'toggle' },
      { id: 'mode', label: 'Conversation mode', type: 'select', options: [['agentic', 'Agentic Thinking'], ['standard', 'Standard']] },
      { id: 'match', label: 'The user\'s request matches the description', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'jk-name', title: 'Fix the skill name',
        task: 'Your folder is <code>expense-approval</code>, but the metadata says <code>ExpenseApproval</code>. Make the skill import.',
        start: { folder: 'expense-approval', name: 'ExpenseApproval', description: 'Approve employee expense reports' }, outcome: 'used by Joule: expense-approval',
        hint: 'The name must match the folder name.', solution: { name: 'expense-approval' },
        done: 'The name must match your folder name.' },
      { id: 'jk-mode', title: 'Make Joule use it',
        task: 'Your skill is enabled, but Joule ignores it in this conversation. Fix that.',
        start: { mode: 'standard' }, outcome: 'used by Joule: leave-request',
        hint: 'Skills work in one conversation mode only.', solution: { mode: 'agentic' },
        done: 'Skills are available to Joule in agentic thinking mode.' },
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
    { q: 'In which conversation mode does Joule use skills?', options: ['Standard', 'Agentic thinking', 'Space'], answer: 1,
      why: 'Skills extend what Joule can do in agentic thinking mode; therefore, agentic thinking mode must be enabled.' },
    { q: 'What must the name in SKILL.md match?', options: ['The ZIP file name', 'The folder name', 'Your user name'], answer: 1,
      why: 'The name must match your folder name and the description must clearly state the skill\'s purpose in one sentence.' },
    { q: 'Can a custom skill call an external API?', options: ['Yes, any API', 'Only SAP APIs', 'No, it runs in a sandbox without external network connectivity'], answer: 2,
      why: 'Custom skills cannot make outbound HTTP requests, call external APIs, or access Internet resources.' },
    { q: 'Which description does SAP call a good example?', options: ['Handle HR tasks', 'Submit and manage employee leave requests'], answer: 1,
      why: 'The description is what Joule reads first; make it clear and specific. "Handle HR tasks" is SAP\'s poor example.' },
    { q: 'What happens when you switch a skill\'s toggle to gray?', options: ['It is deleted', 'Joule does not invoke it, and you can re-enable it any time', 'It moves to Published by SAP'], answer: 1,
      why: 'Disabling a skill does not remove it from the system and you can re-enable it at any time.' },
  ], { href: CREATE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#jk-flow'));
  }
  return { flow, player };
}
