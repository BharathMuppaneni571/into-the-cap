// Scene: a .ts service implementation on its way to a running service. The runner decides
// how TypeScript is handled: cds watch detects tsconfig.json and runs tsx, cds-tsx uses tsx,
// cds-ts uses ts-node, Node.js 24 can load .ts natively (strips types, no type check), and for
// production the code is precompiled with cds build. Follows capire node.js/typescript and the
// "Native TypeScript" note of the October 2026 release.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/typescript';
const REL = 'https://cap.cloud.sap/docs/releases/2026/oct26';

function tsFile(o) {
  const L = ["import cds, { Request } from '@sap/cds'", ''];
  if (o.code === 'enum') L.push('enum Genre { Fiction, Drama }', '');
  L.push('function myHandler(req: Request) {');
  L.push(o.code === 'typeerror' ? "  const stock: number = 'many'   // a type error" : '  const stock: number = req.data.stock');
  if (o.code === 'enum') L.push('  const genre = Genre.Fiction');
  L.push('}', '', 'export class CatalogService extends cds.ApplicationService { init() {', "  this.before('CREATE', 'Books', myHandler)", '  return super.init()', '}}');
  return L.join('\n');
}
const TSCONFIG = `// tsconfig.json, added by: cds add typescript
{
  "compilerOptions": { … }
}`;

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'project root', outCaption: 'Starts the app', inCaption: 'Server log', grow: 1.05, min: 190,
    info: { what: 'Where you start the project. Which command you use decides how the TypeScript files are run: <code>cds watch</code>, <code>cds-tsx</code>, <code>cds-ts</code>, or a precompiled build.',
      like: 'Choosing which translator reads your letter out loud.',
      capire: 'Preferably use <code>cds watch</code> in a TypeScript project as if it was a JavaScript project.', code: 'cds watch', href: `${CAPIRE}#cds-watch` } },
  { id: 'run', kind: 'service', title: 'TypeScript runner', sub: 'how .ts gets run', grow: 2.7,
    info: { what: 'Node.js runs JavaScript. A TypeScript file has to be turned into JavaScript first: by a loader like tsx or ts-node, by Node.js 24\'s native support, or ahead of time with a build.',
      like: 'A translator between the language you write and the language the machine speaks.',
      capire: 'Once you have setup everything correctly, you can start using TypeScript files instead of JavaScript files. This setup applies for service handlers, and to a custom <em>server.ts</em> file, or database <em>init.ts</em> seeding files as well.', href: `${CAPIRE}#writing-typescript-files` },
    stations: [
      { id: 'detect', title: 'engine', code: 'tsconfig.json?', does: 'Picks how .ts files are run',
        info: { what: '<code>cds watch</code> detects TypeScript mode based on a <code>tsconfig.json</code> and runs <code>cds-tsx</code> under the hood. <code>cds-tsx</code> and <code>cds-ts</code> pick their engine themselves. On Node.js 24 or later, .ts files can also be loaded natively, without a <code>tsconfig.json</code>.',
          like: 'Picking the translator.',
          capire: 'It detects TypeScript mode based on a <code>tsconfig.json</code> and run <code>cds-tsx</code> under the hood.', href: `${CAPIRE}#cds-watch` } },
      { id: 'check', title: 'type check', code: 'types', does: 'Checks types, if this engine does',
        info: { what: 'Whether type errors are found depends on the engine. tsx doesn\'t perform type checks, which makes it faster than ts-node. Native loading strips type annotations but doesn\'t type-check.',
          like: 'A proofreader. Some translators have one, some don\'t.',
          capire: 'In general, <code>tsx</code> is the better choice, as <code>tsx</code> is considerably faster than <code>ts-node</code> because it doesn\'t perform type checks.', href: `${CAPIRE}#cds-ts` } },
      { id: 'js', title: 'to JavaScript', code: 'strip / transpile', does: 'Turns the file into JavaScript',
        info: { what: 'The engine turns TypeScript into JavaScript: tsx and ts-node transpile on the fly, native loading only strips type annotations, and a build writes JavaScript files ahead of time. Features that need transformation, such as enums, still need a compiler or loader.',
          like: 'The actual translation.',
          capire: 'Under the hood, the <a href="https://tsx.is/">tsx</a> engine is used to run the files instead of the default <code>node</code> engine.', href: `${CAPIRE}#cds-tsx` } },
    ] },
  { id: 'srv', kind: 'db', title: 'Running service', sub: 'cds serve', grow: 1.5, min: 260, inCaption: 'Implementation loaded', outCaption: 'Serving',
    info: { what: 'The CAP server, serving <code>CatalogService</code> with the implementation it loaded.',
      like: 'The shop, open with your rules in place.',
      capire: '<code>[cds] serving TravelService { impl: \'srv/travel-service.ts\', path: \'/processor\' }</code>', href: `${CAPIRE}#cds-watch` },
    table: { name: 'served', key: 'service', columns: ['service', 'impl', 'via'], rows: [],
      info: { what: 'Which service is served, from which implementation file, and through which engine.', like: 'The sign on the shop door.' } } },
];

function simulate(o) {
  const cmd = { watch: 'cds watch', tsx: 'cds-tsx watch', ts: 'cds-ts watch', build: 'cds build && cd gen/srv && npm start' }[o.runner];
  let engine, checks, strips = false;
  if (o.runner === 'watch') {
    if (o.tsconfig) engine = 'tsx';
    else if (o.node === '24') { engine = 'native'; strips = true; }
    else throw new LabError('Without a tsconfig.json, cds watch only runs TypeScript natively on Node.js 24 or later. capire doesn\'t describe this case on Node.js 22: add a tsconfig.json, or pick Node.js 24.');
  } else if (o.runner === 'tsx') engine = 'tsx';
  else if (o.runner === 'ts') engine = 'ts-node';
  else {
    if (!o.tsconfig) throw new LabError('This page models the build of a project set up with cds add typescript, which adds tsconfig.json. Switch tsconfig.json on.');
    if (o.code === 'typeerror') throw new LabError('capire doesn\'t say how the typescript build task reports type errors, so this simulation doesn\'t guess. Fix the code, or pick another runner.');
    engine = 'build';
  }
  checks = engine === 'ts-node';
  const label = { tsx: 'tsx', native: 'native', 'ts-node': 'ts-node', build: 'precompiled JS' }[engine];
  const rows = [];
  const tbl = (x = {}) => ({ srv: { rows: rows.map((r) => ({ ...r })), empty: 'Nothing served yet', ...x } });
  const steps = [];
  const tok = { title: 'command', meta: `Node.js ${o.node}`, pill: cmd.split(' ')[0], lines: [cmd] };
  const g = { term: { ...tok, title: 'Ran' } };
  steps.push({ at: 'term', token: tok, tables: tbl(), code: [], file: 'ts',
    cap: `<code>${cmd}</code> starts the project${o.tsconfig ? ', which has a <code>tsconfig.json</code>' : ', which has no <code>tsconfig.json</code>'}.${engine === 'build' ? ' <code>cds build</code> creates the JavaScript files first.' : ''}`,
    simple: 'You start the app from the terminal.' });
  const why = {
    tsx: o.runner === 'watch' ? '<code>cds watch</code> detects the <code>tsconfig.json</code> and runs <code>cds-tsx</code> under the hood: <em>Detected tsconfig.json. Running with tsx.</em>' : '<code>cds-tsx</code> uses the tsx engine instead of the default <code>node</code> engine.',
    native: 'There is no <code>tsconfig.json</code>, and on Node.js 24 or later the CAP runtime can load .ts service implementations using Node.js\'s native TypeScript support.',
    'ts-node': '<code>cds-ts</code> uses the ts-node engine under the hood.',
    build: 'A dedicated build task for <code>cds build</code> is provided as part of the <code>cds-typer</code> package. It writes JavaScript to <code>gen/srv</code>.',
  }[engine];
  steps.push({ at: 'detect', token: { title: 'engine', meta: label, pill: label, lines: [engine === 'native' ? 'Node.js native TypeScript' : engine === 'build' ? "cds build: { for: 'typescript' }" : engine] }, ghosts: g, tables: tbl(), code: [], file: o.tsconfig ? 'cfg' : 'ts',
    cap: why, simple: { tsx: 'The tsx translator is picked.', native: 'Node.js reads the TypeScript file by itself.', 'ts-node': 'The ts-node translator is picked.', build: 'The code is translated ahead of time.' }[engine] });
  const bad = o.code === 'typeerror';
  if (checks && bad) {
    steps.push({ at: 'check', token: { title: 'type error', meta: 'ts-node', pill: 'type error', lines: ['srv/cat-service.ts', "const stock: number = 'many'", "'string' isn't 'number'"] }, ghosts: g, notes: { check: 'Finds the type error', js: 'Not run' }, tables: tbl(), code: ["const stock: number = 'many'"], file: 'ts',
      cap: 'ts-node performs type checks, so it reports the type error before the service runs.', simple: 'The proofreader finds the mistake and stops.' });
    steps.push({ at: 'term:back', route: 'direct', token: { title: 'error', meta: 'not served', pill: 'error', lines: ['type error in', 'srv/cat-service.ts'] }, ghosts: g, dim: ['js'], notes: { check: 'Found a type error', js: 'Not run' }, tables: tbl(), code: [], file: 'ts',
      cap: 'The service isn\'t served until the type error is fixed. This check costs time on every start, which is why capire calls tsx the faster choice.', simple: 'The app doesn\'t start until you fix it.' });
    return { steps, outcome: `${label}: type error reported`, code: tsFile(o) };
  }
  steps.push({ at: 'check', token: { title: checks ? 'types ok' : 'no type check', meta: label, pill: checks ? 'checked' : 'skipped', lines: checks ? ['no type errors'] : [bad ? 'type error not noticed' : 'types not checked'] }, ghosts: g, notes: { check: checks ? 'Types checked' : engine === 'build' ? 'Not modelled here' : 'Not run: no type check' }, tables: tbl(), code: bad ? ["const stock: number = 'many'"] : [], file: 'ts',
    cap: checks ? 'ts-node checks the types and finds no errors.' : engine === 'native' ? `Native loading strips type annotations but doesn't type-check.${bad ? ' The type error goes unnoticed.' : ''}` : engine === 'build' ? 'capire doesn\'t say whether the build task type-checks, so this step isn\'t shown as a check.' : `tsx doesn't perform type checks.${bad ? ' The type error goes unnoticed: it only shows up in your editor.' : ''}`,
    simple: checks ? 'The proofreader finds nothing wrong.' : bad ? 'Nobody proofreads, so the mistake slips through.' : 'Nobody proofreads here.' });
  if (strips && o.code === 'enum') {
    steps.push({ at: 'js', token: { title: 'enum', meta: 'needs transformation', pill: 'error', lines: ['enum Genre { … }', 'needs a compiler or loader'] }, ghosts: g, notes: { js: 'Can\'t strip an enum' }, tables: tbl(), code: ['enum Genre'], file: 'ts',
      cap: 'Native loading only strips type annotations. TypeScript features that require transformation, such as enums, still need a compiler or loader.', simple: 'This part can\'t just be erased, so Node.js can\'t read the file on its own.' });
    steps.push({ at: 'term:back', route: 'direct', token: { title: 'error', meta: 'not served', pill: 'error', lines: ['srv/cat-service.ts', "couldn't be loaded natively"] }, ghosts: g, tables: tbl(), code: [], file: 'ts',
      cap: 'The file can\'t be loaded natively. Add a <code>tsconfig.json</code> so <code>cds watch</code> runs tsx, or drop the enum.', simple: 'The app doesn\'t start. Use a translator, or leave out the enum.' });
    return { steps, outcome: `${label}: enum needs a compiler or loader`, code: tsFile(o) };
  }
  const impl = engine === 'build' ? 'srv/cat-service.js' : 'srv/cat-service.ts';
  steps.push({ at: 'js', token: { title: 'JavaScript', meta: label, pill: 'js', lines: [engine === 'native' ? 'type annotations stripped' : engine === 'build' ? 'gen/srv/srv/cat-service.js' : 'transpiled in memory'] }, ghosts: g, notes: { js: engine === 'native' ? 'Strips types' : engine === 'build' ? 'Precompiled' : 'Transpiles' }, tables: tbl(), code: ['function myHandler(req: Request)'], file: 'ts',
    cap: { tsx: 'tsx transpiles the file and runs it instead of the default <code>node</code> engine.', native: 'Node.js strips the type annotations and runs what is left as JavaScript.', 'ts-node': 'ts-node transpiles the file and runs it.', build: 'The build wrote JavaScript into <code>gen/srv</code>. For productive usage, always precompile TypeScript code to JavaScript for best performance and use <code>cds-serve</code> as usual.' }[engine],
    simple: 'The TypeScript becomes plain JavaScript that Node.js can run.' });
  rows.push({ service: 'CatalogService', impl, via: label });
  steps.push({ at: 'srv', token: { title: '[cds] serving', meta: label, pill: 'serving', lines: [`CatalogService { impl: '${impl}' }`] }, ghosts: g, tables: tbl({ fresh: ['CatalogService'] }), code: ['export class CatalogService'], file: 'ts',
    cap: `CAP serves <code>CatalogService</code> with the implementation from <code>${impl}</code>.`, simple: 'The service is open, with your code in place.' });
  const dev = engine === 'tsx' || engine === 'ts-node';
  steps.push({ at: 'term:back', token: { title: 'server log', meta: dev ? 'development only' : 'ok', pill: 'serving', lines: [...(o.runner === 'watch' && engine === 'tsx' ? ['Detected tsconfig.json. Running with tsx.'] : []), `[cds] serving CatalogService { impl: '${impl}' }`] }, ghosts: g, tables: tbl(), code: [], file: 'ts',
    cap: dev ? 'It runs. Use <code>cds-watch</code> and <code>cds-tsx</code> / <code>tsx</code> during development only: for productive usage, always precompile TypeScript code to JavaScript.' : engine === 'native' ? 'It runs, with no <code>tsconfig.json</code>, no extra loader and no compilation step.' : 'This is how the application runs on the cloud: from the <code>gen/srv</code> folder.',
    simple: 'The app is running.' });
  return { steps, outcome: `${label}: served`, code: tsFile(o) };
}

const DEF = { runner: 'watch', tsconfig: true, node: '24', code: 'ok' };
const SCEN = {
  watch: { ...DEF },
  native: { ...DEF, tsconfig: false },
  cdsts: { ...DEF, runner: 'ts', code: 'typeerror' },
  slip: { ...DEF, code: 'typeerror' },
  build: { ...DEF, runner: 'build' },
};

export function mountTypescript(stage) {
  const choices = stage.querySelector('#ts-choices');
  const flow = new Flow(stage.querySelector('#ts-flow'), { actors: ACTORS, label: 'A TypeScript handler on its way to a running service' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#ts-code'), [
    { id: 'ts', label: 'srv/cat-service.ts', lang: 'js', code: S.watch.code },
    { id: 'cfg', label: 'tsconfig.json', lang: 'js', code: TSCONFIG },
  ], { label: 'TypeScript service implementation' });
  let run = S.watch;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'ts', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'TypeScript flow' });
  const load = (r) => { run = r; code.setCode('ts', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Switch the runner and break the types',
    intro: 'Pick how you start the project, whether it has a <code>tsconfig.json</code> and which Node.js it runs on. Then put a type error or an enum into the handler and see where it is caught.',
    fields: [
      { id: 'runner', label: 'Start with', type: 'select', options: [['watch', 'cds watch'], ['tsx', 'cds-tsx watch'], ['ts', 'cds-ts watch'], ['build', 'cds build, then npm start in gen/srv']] },
      { id: 'node', label: 'Node.js version', type: 'select', options: ['22', '24'] },
      { id: 'tsconfig', label: 'Project has a <code>tsconfig.json</code>', type: 'toggle' },
      { id: 'code', label: 'Handler code', type: 'select', options: [['ok', 'correct types'], ['typeerror', "a type error: stock: number = 'many'"], ['enum', 'uses an enum']] },
    ],
    defaults: DEF,
    presets: [
      { label: 'cds watch with tsconfig', values: {}, expect: 'tsx: served', note: 'Detected tsconfig.json. Running with tsx.' },
      { label: 'Type error, tsx', values: { code: 'typeerror' }, expect: 'tsx: served', note: 'tsx doesn\'t perform type checks.' },
      { label: 'Type error, cds-ts', values: { runner: 'ts', code: 'typeerror' }, expect: 'ts-node: type error reported', note: 'ts-node checks types; that is why tsx is faster.' },
      { label: 'Node 24, no tsconfig', values: { tsconfig: false }, expect: 'native: served', note: 'Native TypeScript support, no loader, no compilation step.' },
      { label: 'Native and a type error', values: { tsconfig: false, code: 'typeerror' }, expect: 'native: served', note: 'Native loading strips type annotations but doesn\'t type-check.' },
      { label: 'Native and an enum', values: { tsconfig: false, code: 'enum' }, expect: 'native: enum needs a compiler or loader', note: 'Features that require transformation still need a compiler or loader.' },
      { label: 'Production build', values: { runner: 'build' }, expect: 'precompiled JS: served', note: 'Always precompile TypeScript for productive usage.' },
    ],
    challenges: [
      { id: 'ts-catch', title: 'Catch the type error before it runs',
        task: 'The handler has a type error, and <code>cds watch</code> serves it anyway. Make the type error get reported instead, without fixing the code.',
        start: { code: 'typeerror' }, outcome: 'ts-node: type error reported',
        check: (v) => (v.code === 'typeerror' ? true : 'Keep the type error in the code.'),
        hint: 'Which engine performs type checks?', solution: { code: 'typeerror', runner: 'ts' },
        done: 'ts-node performs type checks. tsx and native loading don\'t, which makes them faster.' },
      { id: 'ts-enum', title: 'Keep the enum, drop the setup',
        task: 'On Node.js 24 without a <code>tsconfig.json</code>, the enum stops the app. Get it served with <code>cds watch</code>, keeping the enum.',
        start: { tsconfig: false, code: 'enum' }, outcome: 'tsx: served',
        check: (v) => (v.code === 'enum' && v.runner === 'watch' ? true : 'Keep the enum and cds watch.'),
        hint: 'Enums need a compiler or loader. When does cds watch use a loader?', solution: { tsconfig: true, code: 'enum' },
        done: 'With a <code>tsconfig.json</code>, <code>cds watch</code> runs tsx, a loader that transforms the enum.' },
      { id: 'ts-prod', title: 'Run it as in production',
        task: 'Start the project the way capire recommends for productive usage, with the correct handler code.',
        start: { runner: 'tsx' }, outcome: 'precompiled JS: served',
        check: (v) => (v.code === 'ok' ? true : 'Use the handler with correct types.'),
        hint: 'For productive usage, TypeScript is never run through a loader.', solution: { runner: 'build' },
        done: 'For productive usage, always precompile TypeScript code to JavaScript for best performance; to test it as it runs on the cloud, start it from <code>gen/srv</code>.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="watch"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'How does <code>cds watch</code> know a project is a TypeScript project?', options: ['From a tsconfig.json', 'From .ts files in srv/', 'From a flag'], answer: 0,
      why: '<code>cds watch</code> detects TypeScript mode based on a <code>tsconfig.json</code> and runs <code>cds-tsx</code> under the hood.' },
    { q: 'Why is tsx faster than ts-node?', options: ['It doesn\'t perform type checks', 'It caches the files'], answer: 0,
      why: '<code>tsx</code> is considerably faster than <code>ts-node</code> because it doesn\'t perform type checks.' },
    { q: 'How should TypeScript run in production?', options: ['With cds-tsx serve', 'Precompiled to JavaScript, with cds-serve'], answer: 1,
      why: 'Use <code>cds-watch</code> and <code>cds-tsx</code> / <code>tsx</code> during development only. For productive usage, always precompile TypeScript code to JavaScript and use <code>cds-serve</code> as usual.' },
    { q: 'Where should you import cds types from?', options: ["'@sap/cds'", "'@sap/cds/apis/events'"], answer: 0,
      why: 'Import types through the <code>cds</code> facade class only. Never code against paths inside <code>@sap/cds/apis/</code>.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ts-flow'));
  }
  return { flow, player };
}
