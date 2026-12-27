// Scene: how cds.env is merged. Settings from static project files, private and profile env
// files, and the process environment are applied from lower to higher order, with [profile]
// sections picked by the profile determined at bootstrap. Sources, order, profiles and the
// example values follow capire, node.js/cds-env.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-env';

const COMMANDS = {
  watch: { cmd: 'cds watch', profiles: ['development'], why: 'No profile is set, and if the profile is not set to production, the development profile is automatically enabled.' },
  prod: { cmd: 'cds run --production', profiles: ['production'], why: 'The <code>--production</code> command line argument comes first when the profile is determined.' },
  hybrid: { cmd: 'cds run --profile hybrid', profiles: ['hybrid', 'development'], why: '<code>--profile hybrid</code> sets the profile. It isn\'t production, so development is automatically enabled too.' },
  nodeenv: { cmd: 'NODE_ENV=production cds run', profiles: ['production'], why: 'The profile comes from the <code>NODE_ENV</code> property.' },
  custom: { cmd: 'CDS_ENV=my-custom-profile cds run', profiles: ['my-custom-profile', 'development'], why: 'The profile comes from <code>CDS_ENV</code>: a custom profile name. It isn\'t production, so development is automatically enabled too.' },
};

const EMPTY = [
  { setting: 'requires.db.kind', value: '', from: '' },
  { setting: 'requires.db.model', value: '', from: '' },
  { setting: 'my-app.myoption', value: '', from: '' },
];

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'project root', outCaption: 'Starts cds', inCaption: 'Effective setting', grow: 1.1, min: 200,
    info: { what: 'Where you start the server or the <code>cds env</code> command. The command line and the shell\'s environment variables decide the profile and can override settings.',
      like: 'The ignition key: how you start the car decides which driving mode it is in.',
      capire: 'Run the <code>cds env</code> command in the root folder of your project to see the effective configuration.', code: 'cds env               #> shortcut to `cds env ls`\ncds env get folders   #> prints the `folders` settings', href: `${CAPIRE}#cli` } },
  { id: 'env', kind: 'service', title: 'cds.env', sub: 'getter, loads on first use', grow: 2.75,
    info: { what: 'One object with the effective configuration. On first use it reads every source in a fixed order; a source of higher order overwrites values from a lower one.',
      like: 'Layers of tracing paper: whatever is drawn on a higher sheet covers the sheets below.',
      capire: '<code>cds.env</code> is actually a getter property, which on first usage loads settings from the following sources:', href: `${CAPIRE}#sources-for-cds-env` },
    stations: [
      { id: 'static', title: 'static', code: 'orders 1 to 4', does: 'Defaults and checked-in project settings',
        info: { what: 'Built-in defaults from <code>@sap/cds</code>, your user defaults in <code>~/.cdsrc.json</code>, then the project\'s <code>.cdsrc.json</code> and the <code>cds</code> section of <code>package.json</code>. <code>[profile]</code> sections apply only when their profile is active.',
          like: 'The printed rulebook every copy of the project ships with.',
          capire: 'Settings, which are essential to your project topology go into static project settings.', href: `${CAPIRE}#project-settings` } },
      { id: 'private', title: 'private', code: 'orders 5 to 8', does: 'Your local files, not committed',
        info: { what: '<code>.cdsrc-private.json</code>, then <code>.env</code> with lines of <code>name=value</code>, then a profile-specific file like <code>.hybrid.env</code>. They are for you only and should not be checked in.',
          like: 'Sticky notes on your own copy of the rulebook.',
          capire: 'Private files are for you only and should not be checked into your source code management.', href: `${CAPIRE}#private-project-settings` } },
      { id: 'process', title: 'process', code: 'orders 9 to 12', does: 'Shell or cloud environment wins',
        info: { what: '<code>CDS_CONFIG</code>, then plain environment variables like <code>CDS_REQUIRES_DB_KIND</code>, then service bindings. These come last, so they win.',
          like: 'A spoken instruction on the day, which beats anything written down.',
          capire: 'On UNIX-based systems (Mac, Linux) you can specify individual process env variables as prefixes to the command to start your server.', code: 'CDS_REQUIRES_DB_KIND=sql cds run', href: `${CAPIRE}#process-env` } },
    ] },
  { id: 'cfg', kind: 'db', title: 'Effective config', sub: 'cds.env', grow: 1.5, min: 250, inCaption: 'Merged in', outCaption: 'Read out',
    info: { what: 'The merged result your code reads, for example <code>cds.env.requires.db</code>.', like: 'The final picture when you hold all the tracing sheets up to the light.',
      capire: '<code>cds.env</code> provides one-stop convenient and transparent access to the effective configuration read from various sources.', href: `${CAPIRE}#cds-env` },
    table: { name: 'cds.env', key: 'setting', columns: ['setting', 'value'], rows: EMPTY,
      info: { what: 'Three settings of the merged configuration, and the source each value came from. The real object holds many more.', like: 'The answers sheet, with a note of who gave each answer.' } } },
];

const v = (s) => String(s ?? '').trim();
function files(o) {
  const pkgDb = {};
  if (v(o.pkgDev)) pkgDb['[development]'] = { kind: v(o.pkgDev) };
  if (v(o.pkgProd)) pkgDb['[production]'] = { kind: v(o.pkgProd) };
  const pkg = { cds: { requires: { db: pkgDb } }, 'my-app': { myoption: 'value' } };
  const rc = { requires: { db: { ...(v(o.rcKind) ? { kind: v(o.rcKind) } : {}), model: './db' } } };
  return {
    pkg: JSON.stringify(pkg, null, 2),
    rc: JSON.stringify(rc, null, 2),
    env: [`# .env`, v(o.dotenv) ? `cds.requires.db.kind = ${v(o.dotenv)}` : '# (empty)', '', '# .hybrid.env', v(o.hybridEnv) ? `cds.requires.db.kind = ${v(o.hybridEnv)}` : '# (empty)'].join('\n'),
    term: `$ ${v(o.shell) ? `CDS_REQUIRES_DB_KIND=${v(o.shell)} ` : ''}${COMMANDS[o.command].cmd}`,
  };
}

function simulate(o) {
  const C = COMMANDS[o.command];
  ['rcKind', 'pkgDev', 'pkgProd', 'dotenv', 'hybridEnv', 'shell'].forEach((k) => {
    if (v(o[k]) && !/^[\w.@/-]+$/.test(v(o[k]))) throw new LabError(`Use a plain kind name like sqlite, hana, postgres or sql, not "${v(o[k])}".`);
  });
  if (v(o.shell) && o.command !== 'watch' && o.command !== 'prod') throw new LabError('Combine the shell variable with cds watch or cds run --production here, so only one variable prefix is on the command line.');
  const F = files(o);
  const active = C.profiles;
  const rows = EMPTY.map((r) => ({ ...r }));
  const set = (setting, value, from) => { const r = rows.find((x) => x.setting === setting); const old = r.value; r.value = `'${value}'`; r.from = from; return old; };
  const snap = () => rows.map((r) => ({ ...r, value: r.value ? `${r.value} from ${r.from}` : '' }));
  const steps = [];
  const tok0 = { title: 'command', meta: active.join(' + '), pill: 'cds', lines: [F.term.replace('$ ', ''), ['profiles', active.join(', ')]], em: [1] };
  const g = { term: { ...tok0, title: 'Started' } };
  steps.push({ at: 'term', token: tok0, tables: { cfg: { rows: snap() } }, code: [1], file: 'term',
    cap: `<code>${F.term.replace('$ ', '')}</code>. ${C.why}`, simple: `The project starts with the profile${active.length > 1 ? 's' : ''} ${active.join(' and ')}.` });

  // static: .cdsrc.json (3), package.json (4)
  const ch1 = [];
  const before1 = snap();
  if (v(o.rcKind)) { set('requires.db.kind', v(o.rcKind), '.cdsrc.json'); ch1.push('requires.db.kind'); }
  set('requires.db.model', './db', '.cdsrc.json'); ch1.push('requires.db.model');
  let pkgUsed = null;
  if (active.includes('production') && v(o.pkgProd)) pkgUsed = ['[production]', v(o.pkgProd)];
  else if (active.includes('development') && v(o.pkgDev)) pkgUsed = ['[development]', v(o.pkgDev)];
  if (pkgUsed) set('requires.db.kind', pkgUsed[1], `package.json ${pkgUsed[0]}`);
  if (pkgUsed && !ch1.includes('requires.db.kind')) ch1.push('requires.db.kind');
  set('my-app.myoption', 'value', 'package.json'); ch1.push('my-app.myoption');
  const old1 = {};
  if (pkgUsed && v(o.rcKind)) old1['requires.db.kind'] = { value: `'${v(o.rcKind)}'` };
  const lines1 = [['.cdsrc.json', v(o.rcKind) ? `kind ${v(o.rcKind)}, model ./db` : 'model ./db'], ['package.json', pkgUsed ? `${pkgUsed[0]} kind ${pkgUsed[1]}` : 'no matching [profile]']];
  steps.push({ at: 'static', token: { title: 'static', meta: '3 then 4', pill: 'static', lines: lines1, em: [1] }, ghosts: g, notes: { static: pkgUsed ? `Uses ${pkgUsed[0]}` : 'No profile match' }, tables: { cfg: { rows: snap(), cells: Object.fromEntries(ch1.map((k) => [k, ['value']])), old: old1 } }, code: pkgUsed ? [`"${pkgUsed[0]}"`] : ['"requires"'], file: pkgUsed ? 'pkg' : 'rc',
    cap: `Built-in defaults first, then <code>.cdsrc.json</code> (order 3), then <code>package.json</code> (order 4), which overwrites it. ${pkgUsed ? `Its <code>${pkgUsed[0]}</code> section matches an active profile.` : `None of its <code>[profile]</code> sections matches ${active.join(', ')}, so <code>.cdsrc.json</code>'s value stays.`}`,
    simple: pkgUsed ? `The project's own settings say: use ${pkgUsed[1]} for this profile.` : 'The project files have nothing for this profile, so the general setting stays.' });

  // private: .env (7), .hybrid.env (8)
  const before2 = snap(); const ch2 = [];
  if (v(o.dotenv)) { set('requires.db.kind', v(o.dotenv), '.env'); ch2.push('.env'); }
  const hy = active.includes('hybrid') && v(o.hybridEnv);
  if (hy) { set('requires.db.kind', v(o.hybridEnv), '.hybrid.env'); ch2.push('.hybrid.env'); }
  const changed2 = ch2.length ? { 'requires.db.kind': ['value'] } : {};
  const oldK2 = before2[0].value.split(' from ')[0];
  steps.push({ at: 'private', token: { title: 'private', meta: '5 to 8', pill: 'private', lines: [['.env', v(o.dotenv) ? `kind ${v(o.dotenv)}` : 'nothing'], ['.hybrid.env', !v(o.hybridEnv) ? 'nothing' : active.includes('hybrid') ? `kind ${v(o.hybridEnv)}` : 'not used: no hybrid profile']], em: ch2.length ? [0, 1] : [] }, ghosts: g, notes: { private: ch2.length ? `${ch2[ch2.length - 1]} wins` : 'Nothing set' }, tables: { cfg: { rows: snap(), cells: changed2, old: ch2.length && oldK2 ? { 'requires.db.kind': { value: oldK2 } } : {} } }, code: ch2.length ? ['cds.requires.db.kind'] : [], file: 'env',
    cap: ch2.length ? `Private project files come next. ${ch2.map((f) => `<code>${f}</code>`).join(' then ')} set <code>cds.requires.db.kind</code>${ch2.length > 1 ? ', and the profile-specific file, of higher order, wins' : ''}.${v(o.hybridEnv) && !active.includes('hybrid') ? ' <code>.hybrid.env</code> is skipped: hybrid isn\'t an active profile.' : ''}` : `Private files come next: <code>.cdsrc-private.json</code>, <code>.env</code> and profile files. Nothing in them sets the kind here.${v(o.hybridEnv) && !active.includes('hybrid') ? ' <code>.hybrid.env</code> is skipped: hybrid isn\'t an active profile.' : ''}`,
    simple: ch2.length ? 'Your own local notes change the setting.' : 'Your own local notes don\'t change anything.' });

  // process env (10)
  const before3 = snap();
  if (v(o.shell)) set('requires.db.kind', v(o.shell), 'process.env');
  steps.push({ at: 'process', token: { title: 'process', meta: '9 to 12', pill: 'process', lines: [['CDS_REQUIRES_DB_KIND', v(o.shell) || 'not set'], ['VCAP_SERVICES', 'not set']], em: v(o.shell) ? [0] : [] }, ghosts: g, notes: { process: v(o.shell) ? 'Overrides kind' : 'Nothing set' }, tables: { cfg: { rows: snap(), cells: v(o.shell) ? { 'requires.db.kind': ['value'] } : {}, old: v(o.shell) && before3[0].value ? { 'requires.db.kind': { value: before3[0].value.split(' from ')[0] } } : {} } }, code: v(o.shell) ? [1] : [], file: 'term',
    cap: v(o.shell) ? '<code>CDS_REQUIRES_DB_KIND</code> from the shell comes from <code>process.env</code> (order 10), so it overwrites every file.' : 'Last come <code>CDS_CONFIG</code>, environment variables and service bindings. None sets the kind here.',
    simple: v(o.shell) ? 'A setting typed with the start command beats everything written in files.' : 'Nothing extra was given with the start command.' });
  const final = snap();
  const k = rows[0];
  const kind = k.value.replace(/'/g, '');
  if (!kind) throw new LabError('No source sets requires.db.kind now. Give at least one source a value; built-in defaults aren\'t modelled here.');
  steps.push({ at: 'cfg', token: { title: 'cds.env', meta: 'merged', pill: 'env', lines: [`requires.db.kind = ${k.value}`, "requires.db.model = './db'"] }, ghosts: g, active: ['process'], tables: { cfg: { rows: final, hi: ['requires.db.kind'] } }, code: [], file: 'term',
    cap: `The merged result: <code>requires.db.kind</code> is <code>${k.value}</code>, from ${k.from}. <code>model</code> from <code>.cdsrc.json</code> stays, because no higher source changed it.`,
    simple: `All layers together give one answer: ${kind}.` });
  steps.push({ at: 'cfg:back', token: { title: 'read', meta: 'cds.env', pill: kind, lines: ['cds.env.requires.db.kind', `//> ${k.value}`] }, ghosts: g, tables: { cfg: { rows: final } }, code: [], file: 'term',
    cap: 'Your code and the runtime read it through <code>cds.env</code>.', simple: 'The program reads the answer.' });
  steps.push({ at: 'term:back', token: { title: 'effective', meta: k.from, pill: kind, lines: [`requires.db.kind = ${k.value}`, `(from ${k.from})`] }, ghosts: g, tables: { cfg: { rows: final } }, code: [], file: 'term',
    cap: `<code>cds env get requires.db</code> would show this kind. Change the profile or a source in the lab to see another layer win.`, simple: `The database kind is ${kind}.` });
  return { steps, outcome: `kind: ${kind} (from ${k.from})`, files: F, tone: 'ok' };
}

const LAB_DEFAULTS = { command: 'watch', rcKind: 'sql', pkgDev: 'sqlite', pkgProd: 'hana', dotenv: '', hybridEnv: '', shell: '' };
const PRESETS = [
  { label: 'cds watch', values: {}, expect: 'kind: sqlite (from package.json [development])', note: 'development is on by default, and package.json overwrites .cdsrc.json.' },
  { label: 'cds run --production', values: { command: 'prod' }, expect: 'kind: hana (from package.json [production])', note: 'The production profile picks the [production] section.' },
  { label: 'NODE_ENV=production', values: { command: 'nodeenv' }, expect: 'kind: hana (from package.json [production])', note: 'NODE_ENV sets the profile too.' },
  { label: 'CDS_REQUIRES_DB_KIND=sql', values: { shell: 'sql' }, expect: 'kind: sql (from process.env)', note: 'capire\'s command-line example: process env beats files.' },
  { label: 'Shell var in production', values: { command: 'prod', shell: 'sql' }, expect: 'kind: sql (from process.env)', note: 'Order 10 beats order 4, whatever the profile.' },
  { label: '.env sets sql', values: { dotenv: 'sql' }, expect: 'kind: sql (from .env)', note: '.env (order 7) overwrites package.json (order 4).' },
  { label: 'Hybrid with .hybrid.env', values: { command: 'hybrid', hybridEnv: 'hana' }, expect: 'kind: hana (from .hybrid.env)', note: 'The profile-specific env file applies only for its profile.' },
  { label: 'Hybrid, no .hybrid.env', values: { command: 'hybrid' }, expect: 'kind: sqlite (from package.json [development])', note: 'Not production, so development is on too.' },
  { label: 'No [development] kind', values: { pkgDev: '' }, expect: 'kind: sql (from .cdsrc.json)', note: 'Nothing of higher order sets it, so .cdsrc.json\'s value stays.' },
];

const SCEN = {
  watch: { ...LAB_DEFAULTS },
  prod: { ...LAB_DEFAULTS, command: 'prod' },
  shell: { ...LAB_DEFAULTS, shell: 'sql' },
  hybrid: { ...LAB_DEFAULTS, command: 'hybrid', hybridEnv: 'hana' },
};

export function mountCdsEnv(stage) {
  const choices = stage.querySelector('#ev-choices');
  const flow = new Flow(stage.querySelector('#ev-flow'), { actors: ACTORS, label: 'Configuration sources merged into cds.env' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, x]) => [k, simulate(x)]));
  const F0 = S.watch.files;
  const code = codePanel(stage.querySelector('#ev-code'), [
    { id: 'term', label: 'terminal', lang: 'text', code: F0.term },
    { id: 'rc', label: '.cdsrc.json', lang: 'js', code: F0.rc },
    { id: 'pkg', label: 'package.json', lang: 'js', code: F0.pkg },
    { id: 'env', label: '.env files', lang: 'text', code: F0.env },
  ], { label: 'Project configuration sources' });
  let run = S.watch;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Configuration flow' });
  const load = (r) => { run = r; Object.entries(r.files).forEach(([id, c]) => code.setCode(id, c)); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the command and the value in each source',
    intro: 'Pick how you start the app and what each source says for <code>cds.requires.db.kind</code>. Leave a field empty to remove that setting.',
    fields: [
      { id: 'command', label: 'Command', type: 'select', options: Object.entries(COMMANDS).map(([k, x]) => [k, x.cmd]) },
      { id: 'shell', label: 'Shell variable <code>CDS_REQUIRES_DB_KIND</code>', type: 'text', hint: 'Order 10, process.env' },
      { id: 'rcKind', label: '<code>.cdsrc.json</code> kind', type: 'text', hint: 'Order 3' },
      { id: 'pkgDev', label: '<code>package.json</code> <code>[development]</code> kind', type: 'text', hint: 'Order 4' },
      { id: 'pkgProd', label: '<code>package.json</code> <code>[production]</code> kind', type: 'text', hint: 'Order 4' },
      { id: 'dotenv', label: '<code>.env</code> kind', type: 'text', hint: 'Order 7' },
      { id: 'hybridEnv', label: '<code>.hybrid.env</code> kind', type: 'text', hint: 'Order 8, hybrid profile only' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'ev-rc', title: 'Let .cdsrc.json decide',
        task: 'With <code>cds watch</code>, make the kind come from <code>.cdsrc.json</code>, without changing <code>.cdsrc.json</code>.',
        start: {}, outcome: 'kind: sql (from .cdsrc.json)',
        check: (x) => (x.command === 'watch' && x.rcKind === 'sql' ? true : 'Keep cds watch and .cdsrc.json kind sql.'),
        hint: 'Which source of higher order sets the kind in development?', solution: { pkgDev: '' },
        done: 'Without a <code>[development]</code> kind in <code>package.json</code>, nothing of higher order overwrites <code>.cdsrc.json</code>.' },
      { id: 'ev-postgres', title: 'Override without touching files',
        task: 'Run in production but get <code>postgres</code>, changing no file.',
        start: { command: 'prod' }, outcome: 'kind: postgres (from process.env)',
        check: (x) => (x.command === 'prod' && x.rcKind === 'sql' && x.pkgDev === 'sqlite' && x.pkgProd === 'hana' && !v(x.dotenv) && !v(x.hybridEnv) ? true : 'Leave every file as it was.'),
        hint: 'Settings from the process environment come last.', solution: { command: 'prod', shell: 'postgres' },
        done: 'Process environment settings (order 10) overwrite all project files. That is how environment-specific options get in without changing static settings.' },
      { id: 'ev-hybrid', title: 'A kind for hybrid only',
        task: 'Make <code>cds run --profile hybrid</code> use <code>hana</code>, while <code>cds watch</code> keeps <code>sqlite</code>.',
        start: { command: 'hybrid' }, outcome: 'kind: hana (from .hybrid.env)',
        check: (x) => (x.command === 'hybrid' && !v(x.shell) && !v(x.dotenv) && simulate({ ...x, command: 'watch' }).outcome.startsWith('kind: sqlite') ? true : 'cds watch must still give sqlite, and keep .env and the shell empty.'),
        hint: 'One env file is read only for its profile.', solution: { command: 'hybrid', hybridEnv: 'hana' },
        done: '<code>./.&lt;profile&gt;.env</code> files, like <code>.hybrid.env</code>, are profile-specific project env, used only when that profile is active.' },
    ],
    run: (x) => simulate(x),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="watch"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: '<code>.cdsrc.json</code> and <code>package.json</code> both set a value. Which wins?', options: ['.cdsrc.json', 'package.json'], answer: 1,
      why: 'Settings are merged from lower to higher order. <code>package.json</code> is order 4, <code>.cdsrc.json</code> order 3.' },
    { q: 'You run <code>cds run --profile hybrid</code>. Which profiles are active?', options: ['hybrid only', 'hybrid and development'], answer: 1,
      why: 'If the profile is not set to production, the development profile is automatically enabled.' },
    { q: 'Where should environment-specific options go?', options: ['Static settings in package.json', 'Process environment, for example env variables'], answer: 1,
      why: 'Static settings are checked in and used in productive deployments; capire says not to add environment-specific options there, but to use the dynamic process environment options.' },
    { q: 'How do you read your own app-specific settings?', options: ["cds.env.for('my-app')", "require('my-app')"], answer: 0,
      why: 'Put them next to the <code>cds</code> section in <code>package.json</code> and access them with <code>cds.env.for(\'my-app\')</code>.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ev-flow'));
  }
  return { flow, player };
}
