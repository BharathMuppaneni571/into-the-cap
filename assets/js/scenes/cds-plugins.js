// Scene: cds.plugins at work when a CLI command starts. It walks the project's
// dependencies, picks the packages that have a cds-plugin.js, adds their cds config to
// cds.env and loads their cds-plugin.js, whose cds.on() handler then reacts to a
// lifecycle event. The four steps follow capire (node.js/cds-plugins). The cds.env results
// were checked with cds env (@sap/cds-dk 10.2.2) against @cap-js/sqlite and a sample plugin.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-plugins';

const SQLITE_PKG = `// node_modules/@cap-js/sqlite/package.json (excerpt)
{
  "cds": {
    "requires": {
      "db": "sql",
      "kinds": {
        "sql": {
          "[development]": {
            "kind": "sqlite"
          }
        },
        "sqlite": {
          "impl": "@cap-js/sqlite"
        }
      },
    }
  }
}`;

const EVENTS = { served: "cds.on('served', ()=>{ ... })", bootstrap: "cds.on('bootstrap', app => { ... })", listening: "cds.on('listening', ({ server, url }) => { ... })" };
const pluginJs = (o) => (o.event === 'none' ? '// node_modules/my-plugin/cds-plugin.js\n// (empty: this plugin only registers new settings)' : `// node_modules/my-plugin/cds-plugin.js\nconst cds = require('@sap/cds')\n${EVENTS[o.event]}`);
const myPkg = (o) => (o.myCds ? `// node_modules/my-plugin/package.json
{
  "name": "my-plugin",
  "cds": {
    "requires": {
      "my-service": { "kind": "my-kind" },
      "kinds": { "my-kind": { "impl": "my-plugin/srv" } }
    }
  }
}` : '// node_modules/my-plugin/package.json\n{\n  "name": "my-plugin"\n}');
function projectPkg(o) {
  const dep = { '@sap/cds': '^10' };
  const dev = {};
  if (o.myListed) dep['my-plugin'] = '^1';
  if (o.sqlite === 'dep') dep['@cap-js/sqlite'] = '^3';
  if (o.sqlite === 'dev') dev['@cap-js/sqlite'] = '^3';
  const p = { name: 'bookshop', dependencies: dep };
  if (Object.keys(dev).length) p.devDependencies = dev;
  return `// package.json of your project\n${JSON.stringify(p, null, 2)}`;
}

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'project root', outCaption: 'Runs a command', inCaption: 'Output', grow: 1.05, min: 190,
    info: { what: 'CLI commands activate the plugin mechanism with <code>await cds.plugins</code>. Currently these support plugins: <code>cds-serve</code>, <code>cds watch</code>, <code>cds run</code>, <code>cds env</code>, <code>cds deploy</code>, <code>cds build</code> and <code>cds.test()</code>.',
      like: 'Opening the shop: before the doors open, every add-on you bought gets unpacked.',
      capire: 'The plugin mechanism is activated by adding this to CLI commands: <code>await cds.plugins</code>', code: 'await cds.plugins', href: `${CAPIRE}#cds-plugins` } },
  { id: 'pl', kind: 'service', title: 'cds.plugins', sub: 'plugin machinery', grow: 2.6,
    info: { what: 'A module that fetches and loads installed plugins, in four steps.',
      like: 'Someone who goes through your delivery boxes, keeps the ones with an instruction sheet, files the settings, then follows the instructions.',
      capire: 'This property refers to a module that implements the plugin machinery in cds, by fetching and loading installed plugins.', href: `${CAPIRE}#cds-plugins` },
    stations: [
      { id: 'deps', title: '1 dependencies', code: 'package.json', does: 'Goes through all dependencies',
        info: { what: 'Step 1: every entry in your <em>package.json</em>\'s <code>dependencies</code> and <code>devDependencies</code> is looked at. A package that isn\'t listed there is never considered.',
          like: 'Checking every box on the delivery list.', capire: 'For all entries in your <em>package.json</em>\'s <code>dependencies</code> and <code>devDependencies</code> ...', href: `${CAPIRE}#cds-plugins` } },
      { id: 'select', title: '2 select', code: 'cds-plugin.js?', does: 'Keeps packages with a cds-plugin.js',
        info: { what: 'Step 2: only packages with a <code>cds-plugin.js</code> file in their root are plugins. Add one next to the <em>package.json</em> of your package to have it detected.',
          like: 'Keeping only the boxes that came with an instruction sheet.', capire: 'Select all target packages having a <code>cds-plugin.js</code> file in their roots ...', href: `${CAPIRE}#add-a-cds-plugin-js` } },
      { id: 'load', title: '4 load', code: "require('cds-plugin.js')", lane: 'out', does: 'Loads each cds-plugin.js',
        info: { what: 'Step 4: each plugin\'s <code>cds-plugin.js</code> module is loaded. In there, a plugin uses the <code>cds</code> facade to register to lifecycle events, like a custom <em>server.js</em>. The file can also be empty.',
          like: 'Following each instruction sheet: "when the doors open, put up my sign".', capire: 'Load all target packages\' <code>cds-plugin.js</code> module', code: "const cds = require('@sap/cds')\ncds.on('served', ()=>{ ... })", href: `${CAPIRE}#add-a-cds-plugin-js` } },
      { id: 'hook', title: 'your handler', code: 'cds.on(event)', lane: 'out', does: 'Runs when the event is emitted',
        info: { what: 'The handler your plugin registered. It runs when the server emits that lifecycle event, the very same way as in a custom <em>server.js</em>. Commands that start no server emit no server events.',
          like: 'Your sign goes up the moment the doors open.', capire: 'For example, they can react to lifecycle events, the very same way as in custom <code>server.js</code> modules', href: `${CAPIRE}#add-a-cds-plugin-js` } },
    ] },
  { id: 'env', kind: 'db', title: 'cds.env', sub: 'effective config', grow: 1.5, min: 260, inCaption: 'cds entries merged in', outCaption: 'Config ready',
    info: { what: 'Step 3: each plugin\'s <code>cds</code> section of its <em>package.json</em> is added to <code>cds.env</code>, as if it were in your project\'s <em>package.json</em>. This is how plugins provide auto-configuration.',
      like: 'Filing each add-on\'s settings into the shop\'s rule book.', capire: 'Add all target packages\' <code>cds</code> entry in their <em>package.json</em> to <code>cds.env</code>', href: `${CAPIRE}#auto-configuration` },
    table: { name: 'cds.env.requires', key: 'setting', columns: ['setting', 'value', 'from'], rows: [],
      info: { what: 'The settings the plugins contribute, as <code>cds env</code> reports them after loading.', like: 'The rule book entries, with who wrote them.' } } },
];

function simulate(o) {
  const prod = o.profile === 'production';
  const cmd = { watch: 'cds watch', env: 'cds env requires', build: 'cds build' }[o.command] + (prod ? ' --profile production' : '');
  if (o.command === 'build' && prod) throw new LabError('Use cds build --production for a production build. This page only models cds build in development.');
  const listed = [['@sap/cds', true], ...(o.myListed ? [['my-plugin', o.myJs]] : []), ...(o.sqlite !== 'none' ? [['@cap-js/sqlite', true]] : [])];
  const plugins = listed.filter(([n, js]) => js && n !== '@sap/cds').map(([n]) => n);
  const rows = [];
  const tbl = (x = {}) => ({ env: { rows: rows.map((r) => ({ ...r })), empty: 'Nothing from plugins yet', ...x } });
  const steps = [];
  const tok = { title: 'command', meta: o.profile, pill: cmd.split(' ').slice(0, 2).join(' '), lines: [cmd] };
  const g = { term: { ...tok, title: 'Ran' } };
  steps.push({ at: 'term', token: tok, tables: tbl(), code: [], file: 'pkg', cap: `<code>${cmd}</code> starts. It supports plugins, so it runs <code>await cds.plugins</code> first.`, simple: 'You start a cds command, and it first unpacks your plugins.' });
  steps.push({ at: 'deps', token: { title: 'dependencies', meta: 'and devDependencies', pill: `${listed.length} packages`, lines: listed.map(([n]) => n) }, ghosts: g, tables: tbl(), code: ['"dependencies"', '"devDependencies"'], file: 'pkg',
    cap: `Step 1: <code>cds.plugins</code> goes through the ${listed.length} entries in <code>dependencies</code> and <code>devDependencies</code>.${!o.myListed ? ' <code>my-plugin</code> sits in <em>node_modules</em> but isn\'t listed, so it isn\'t considered.' : ''}`,
    simple: 'It looks at every package your project lists.' });
  steps.push({ at: 'select', token: { title: 'plugins', meta: 'have cds-plugin.js', pill: `${plugins.length} plugin${plugins.length === 1 ? '' : 's'}`, lines: plugins.length ? plugins : ['(none)'] }, ghosts: g, tables: tbl(), code: [], file: 'plugin',
    cap: `Step 2: only packages with a <code>cds-plugin.js</code> in their root count${plugins.length ? `: ${plugins.map((p) => `<code>${p}</code>`).join(' and ')}` : ', and there are none here'}.${o.myListed && !o.myJs ? ' <code>my-plugin</code> has no <code>cds-plugin.js</code>, so it is skipped, settings and all.' : ''}`,
    simple: plugins.length ? 'It keeps only the packages that are plugins.' : 'None of the packages is a plugin.' });
  const fresh = [];
  const db = plugins.includes('@cap-js/sqlite') && !prod;
  if (db) { rows.push({ setting: 'db.kind', value: 'sqlite', from: '@cap-js/sqlite' }, { setting: 'db.impl', value: '@cap-js/sqlite', from: '@cap-js/sqlite' }); fresh.push('db.kind', 'db.impl'); }
  const my = plugins.includes('my-plugin') && o.myCds;
  if (my) { rows.push({ setting: 'my-service.kind', value: 'my-kind', from: 'my-plugin' }); fresh.push('my-service.kind'); }
  const merged = plugins.filter((p) => p === '@cap-js/sqlite' || o.myCds);
  steps.push({ at: 'env', token: { title: 'cds entries', meta: 'to cds.env', pill: 'merge', lines: merged.length ? merged.map((p) => (p === 'my-plugin' ? 'my-plugin: requires.my-service' : '@cap-js/sqlite: requires.db = "sql"')) : ['(nothing to add)'] },
    ghosts: g, active: ['select'], tables: tbl({ fresh }), code: plugins.includes('@cap-js/sqlite') ? ['"[development]"', '"kind": "sqlite"'] : [], file: 'sqlite',
    cap: `Step 3: each plugin's <code>cds</code> entry is added to <code>cds.env</code>.${plugins.includes('@cap-js/sqlite') ? (prod ? ' <code>@cap-js/sqlite</code> sets <code>db</code> to the <code>sql</code> preset, but that preset only chooses <code>sqlite</code> in <code>[development]</code>, so in production no <code>db</code> is configured.' : ' <code>@cap-js/sqlite</code> configures <code>db</code> with the <code>sql</code> preset, which uses the <code>sqlite</code> preset in development, implemented by the plugin itself.') : ''}${my ? ' <code>my-plugin</code> adds <code>my-service</code>.' : plugins.includes('my-plugin') ? ' <code>my-plugin</code> has no <code>cds</code> section.' : ''}`,
    simple: rows.length ? 'The plugins\' settings go into the project\'s settings, as if you had written them.' : 'No plugin adds settings here.' });
  steps.push({ at: 'env:back', token: { title: 'cds.env.requires', meta: 'effective', pill: 'config', lines: [`db: ${db ? "{ kind: 'sqlite', … }" : 'undefined'}`, `my-service: ${my ? "{ kind: 'my-kind', … }" : 'undefined'}`] }, ghosts: g, tables: tbl({ hi: rows.map((r) => r.setting) }), code: [], file: 'pkg',
    cap: `<code>cds.env</code> now holds the merged settings: <code>requires.db</code> is ${db ? '<code>sqlite</code>' : '<code>undefined</code>'} and <code>requires.my-service</code> is ${my ? '<code>my-kind</code>' : '<code>undefined</code>'}.`,
    simple: 'The settings are ready.' });
  const myLoaded = plugins.includes('my-plugin');
  steps.push({ at: 'load', token: { title: 'cds-plugin.js', meta: 'loaded', pill: 'load', lines: plugins.length ? plugins.map((p) => (p === 'my-plugin' ? (o.event === 'none' ? 'my-plugin (empty file)' : `my-plugin: cds.on('${o.event}')`) : `${p} (empty file)`)) : ['(nothing to load)'] },
    ghosts: g, notes: { load: plugins.length ? 'Loaded' : 'Nothing to load' }, tables: tbl(), code: myLoaded && o.event !== 'none' ? [EVENTS[o.event]] : [], file: 'plugin',
    cap: `Step 4: each <code>cds-plugin.js</code> is loaded. <code>@cap-js/sqlite</code>'s file is empty: it only registers settings.${myLoaded ? (o.event === 'none' ? ' <code>my-plugin</code>\'s file is empty too.' : ` <code>my-plugin</code> registers a handler with <code>cds.on('${o.event}')</code>.`) : ''}`,
    simple: myLoaded && o.event !== 'none' ? 'Your plugin\'s code runs and says what to do when the server reaches a certain moment.' : 'The plugin files are loaded. They have no code to run.' });
  const server = o.command === 'watch';
  const fires = myLoaded && o.event !== 'none' && server;
  steps.push({ at: 'hook', token: fires ? { title: `'${o.event}'`, meta: 'lifecycle event', pill: o.event, lines: [`your cds.on('${o.event}') runs`] } : { title: 'no handler run', meta: !myLoaded ? 'plugin not loaded' : o.event === 'none' ? 'empty file' : 'no server started', pill: 'skip', lines: [!myLoaded ? 'my-plugin not loaded' : o.event === 'none' ? 'nothing registered' : `${cmd.split(' ').slice(0, 2).join(' ')} starts no server`] },
    ghosts: g, notes: { hook: fires ? `Runs on '${o.event}'` : 'Not run' }, tables: tbl(), code: fires ? [EVENTS[o.event]] : [], file: 'plugin',
    cap: fires ? `The server bootstraps and emits <code>${o.event}</code>, so your plugin's handler runs, the very same way as in a custom <em>server.js</em>.` : !myLoaded ? 'Your plugin wasn\'t loaded, so no handler of it runs.' : o.event === 'none' ? 'The file registered nothing, so nothing runs here.' : `<code>${cmd.split(' ').slice(0, 2).join(' ')}</code> doesn't start a server, so the server's lifecycle events aren't emitted and the handler doesn't run.`,
    simple: fires ? 'At that moment, your plugin\'s code runs.' : 'Your plugin\'s code doesn\'t run this time.' });
  const out = o.command === 'env' ? [`db: ${db ? "{ kind: 'sqlite', … }" : 'undefined'}`, `my-service: ${my ? "{ kind: 'my-kind', … }" : 'undefined'}`] : o.command === 'build' ? ['done > wrote output to:', '   gen/srv/…'] : ['[cds] - serving CatalogService', ...(fires ? [`(your '${o.event}' handler ran)`] : []), '[cds] - server listening'];
  steps.push({ at: 'term:back', token: { title: 'output', meta: o.command, pill: 'done', lines: out }, ghosts: g, tables: tbl(), code: [], file: 'pkg',
    cap: o.command === 'env' ? '<code>cds env</code> prints the effective configuration, plugin settings included.' : o.command === 'build' ? '<code>cds build</code> goes on with the merged configuration.' : 'The server is up, with the plugins\' settings and handlers in place.',
    simple: 'The command finishes with the plugins taken into account.' });
  return { steps, outcome: `db: ${db ? 'sqlite' : 'none'}, my-service: ${my ? 'my-kind' : 'none'}${fires ? `, ran on ${o.event}` : ''}`, o };
}

const DEF = { command: 'watch', profile: 'development', sqlite: 'dev', myListed: true, myJs: true, myCds: true, event: 'served' };
const SCEN = {
  watch: { ...DEF },
  env: { ...DEF, command: 'env' },
  nojs: { ...DEF, myJs: false },
  nolist: { ...DEF, myListed: false },
  prod: { ...DEF, profile: 'production' },
};

export function mountCdsPlugins(stage) {
  const choices = stage.querySelector('#cp-choices');
  const flow = new Flow(stage.querySelector('#cp-flow'), { actors: ACTORS, label: 'cds.plugins loading plugins into cds.env' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#cp-code'), [
    { id: 'pkg', label: 'package.json', lang: 'js', code: projectPkg(DEF) },
    { id: 'plugin', label: 'my-plugin/cds-plugin.js', lang: 'js', code: pluginJs(DEF) },
    { id: 'mypkg', label: 'my-plugin/package.json', lang: 'js', code: myPkg(DEF) },
    { id: 'sqlite', label: '@cap-js/sqlite', lang: 'js', code: SQLITE_PKG },
  ], { label: 'Project and plugin files' });
  let run = S.watch;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'pkg', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Plugin loading' });
  const load = (r) => {
    run = r;
    code.setCode('pkg', projectPkg(r.o)); code.setCode('plugin', r.o.myJs ? pluginJs(r.o) : '// my-plugin has no cds-plugin.js'); code.setCode('mypkg', myPkg(r.o));
    flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play();
  };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Write a tiny plugin and change what is installed',
    intro: 'Pick what <code>my-plugin</code>\'s three-line <code>cds-plugin.js</code> hooks into, whether it has a <code>cds</code> section, and what the project lists. Then run a command.',
    fields: [
      { id: 'command', label: 'Command', type: 'select', options: [['watch', 'cds watch'], ['env', 'cds env requires'], ['build', 'cds build']] },
      { id: 'profile', label: 'Profile', type: 'select', options: ['development', 'production'] },
      { id: 'event', label: '<code>my-plugin/cds-plugin.js</code> registers', type: 'select', options: [['served', "cds.on('served', …)"], ['bootstrap', "cds.on('bootstrap', …)"], ['listening', "cds.on('listening', …)"], ['none', 'nothing (empty file)']] },
      { id: 'myJs', label: '<code>my-plugin</code> has a <code>cds-plugin.js</code>', type: 'toggle' },
      { id: 'myCds', label: '<code>my-plugin</code>\'s package.json has a <code>cds</code> section', type: 'toggle' },
      { id: 'myListed', label: 'Your package.json lists <code>my-plugin</code>', type: 'toggle' },
      { id: 'sqlite', label: '<code>@cap-js/sqlite</code> is listed in', type: 'select', options: [['dev', 'devDependencies'], ['dep', 'dependencies'], ['none', 'not listed']] },
    ],
    defaults: DEF,
    presets: [
      { label: 'cds watch', values: {}, expect: 'db: sqlite, my-service: my-kind, ran on served', note: 'Both plugins add settings, and the served handler runs.' },
      { label: 'No cds-plugin.js', values: { myJs: false }, expect: 'db: sqlite, my-service: none', note: 'Without the file, the package isn\'t a plugin, so its <code>cds</code> section is ignored too.' },
      { label: 'Not listed', values: { myListed: false }, expect: 'db: sqlite, my-service: none', note: 'Only entries in <code>dependencies</code> and <code>devDependencies</code> are looked at.' },
      { label: 'Empty cds-plugin.js', values: { event: 'none' }, expect: 'db: sqlite, my-service: my-kind', note: 'Sometimes <code>cds-plugin.js</code> files can also be empty, for example if your plugin only registers new settings.' },
      { label: 'No SQLite plugin', values: { sqlite: 'none' }, expect: 'db: none, my-service: my-kind, ran on served', note: 'The database configuration came from the plugin.' },
      { label: 'Production', values: { profile: 'production' }, expect: 'db: none, my-service: my-kind, ran on served', note: 'The <code>sql</code> preset picks <code>sqlite</code> only in <code>[development]</code>.' },
      { label: 'cds env', values: { command: 'env' }, expect: 'db: sqlite, my-service: my-kind', note: '<code>cds env</code> supports plugins, but starts no server, so no lifecycle event fires.' },
    ],
    challenges: [
      { id: 'cp-settings-only', title: 'Settings without code',
        task: '<code>my-plugin</code> should only register <code>my-service</code>, with no code at all in <code>cds-plugin.js</code>. Make <code>my-service</code> show up again.',
        start: { event: 'none', myJs: false }, outcome: 'db: sqlite, my-service: my-kind',
        check: (v) => (v.event === 'none' ? true : 'Keep cds-plugin.js empty: register nothing.'),
        hint: 'What makes a package a plugin in step 2?', solution: { event: 'none', myJs: true },
        done: 'A <code>cds-plugin.js</code> file marks the package as a plugin, even an empty one, and then its <code>cds</code> section is added to <code>cds.env</code>.' },
      { id: 'cp-db-back', title: 'Where did the database go?',
        task: 'In production, <code>requires.db</code> is undefined. Get <code>sqlite</code> back without changing what is installed.',
        start: { profile: 'production' }, outcome: 'db: sqlite, my-service: my-kind, ran on served',
        check: (v) => (v.sqlite !== 'none' && v.myListed && v.myJs && v.myCds ? true : 'Keep all plugins installed and listed.'),
        hint: 'Look at the <code>sql</code> preset in the <code>@cap-js/sqlite</code> tab.', solution: { profile: 'development' },
        done: 'The <code>sql</code> preset is configured to use the <code>sqlite</code> preset in development only.' },
      { id: 'cp-bootstrap', title: 'Hook in before the services',
        task: 'Make your plugin\'s handler run on <code>bootstrap</code> during <code>cds watch</code>.',
        start: { event: 'served', command: 'env' }, outcome: 'db: sqlite, my-service: my-kind, ran on bootstrap',
        check: () => true,
        hint: 'Two things: the event, and a command that starts a server.', solution: { event: 'bootstrap', command: 'watch' },
        done: 'Plugins react to lifecycle events the very same way as custom <em>server.js</em> modules, and only commands that start a server emit them.' },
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
    { q: 'What turns an npm package into a CDS plugin?', options: ['A cds-plugin.js next to its package.json', 'A cds section in its package.json', 'Its name starts with @cap-js'], answer: 0,
      why: 'Add a file <code>cds-plugin.js</code> next to the <code>package.json</code> of your package to have it detected and loaded automatically.' },
    { q: 'Can a <code>cds-plugin.js</code> file be empty?', options: ['Yes', 'No'], answer: 0,
      why: 'Sometimes <code>cds-plugin.js</code> files can also be empty, for example if your plugin only registers new settings in its <code>cds</code> section.' },
    { q: 'A plugin is in <em>node_modules</em> but not in your <em>package.json</em>. Is it loaded?', options: ['Yes', 'No'], answer: 1,
      why: 'cds.plugins looks at all entries in your <em>package.json</em>\'s <code>dependencies</code> and <code>devDependencies</code> only.' },
    { q: 'Which schema contribution point adds a new build task type?', options: ['buildTaskType', 'databaseType', 'cds'], answer: 0,
      why: 'Plugins declare schema additions below <code>schema</code>: <code>buildTaskType</code>, <code>databaseType</code>, or <code>cds</code> for top level settings.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cp-flow'));
  }
  return { flow, player };
}
