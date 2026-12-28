// Scene: cds add runs a plugin: requires() first, then run() for the command itself,
// then combine() of every plugin, which merges into files like mta.yaml. The plugin is
// capire's "cds add postgres" example (tools/apis/cds-add). Which files change was recorded
// by running cds add (@sap/cds-dk 10.2.2) on a small bookshop with that plugin installed.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/tools/apis/cds-add';

// recorded: key = command|project has mta.yaml|plugin has combine()|plugin has requires()
const REC = {"postgres|0|0|0":{"pg":"pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres|0|0|1":{"pg":"pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"postgres|0|1|0":{"pg":"pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres|0|1|1":{"pg":"pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"postgres|1|0|0":{"pg":"pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres|1|0|1":{"pg":"pg.yaml","mta":"changed","pgInMta":false,"authInMta":true,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"postgres|1|1|0":{"pg":"pg.yaml","mta":"changed","pgInMta":true,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres|1|1|1":{"pg":"pg.yaml","mta":"changed","pgInMta":true,"authInMta":true,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"postgres --out docker|0|0|0":{"pg":"docker/pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres --out docker|0|0|1":{"pg":"docker/pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"postgres --out docker|0|1|0":{"pg":"docker/pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres --out docker|0|1|1":{"pg":"docker/pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"postgres --out docker|1|0|0":{"pg":"docker/pg.yaml","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres --out docker|1|0|1":{"pg":"docker/pg.yaml","mta":"changed","pgInMta":false,"authInMta":true,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"postgres --out docker|1|1|0":{"pg":"docker/pg.yaml","mta":"changed","pgInMta":true,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["postgres"]},"postgres --out docker|1|1|1":{"pg":"docker/pg.yaml","mta":"changed","pgInMta":true,"authInMta":true,"xs":true,"pkg":true,"xssec":true,"facets":["xsuaa","postgres"]},"mta|0|0|0":{"pg":"","mta":"new","pgInMta":false,"authInMta":false,"xs":false,"pkg":true,"xssec":false,"facets":["mta"]},"mta|0|0|1":{"pg":"","mta":"new","pgInMta":false,"authInMta":false,"xs":false,"pkg":true,"xssec":false,"facets":["mta"]},"mta|0|1|0":{"pg":"","mta":"new","pgInMta":true,"authInMta":false,"xs":false,"pkg":true,"xssec":false,"facets":["mta"]},"mta|0|1|1":{"pg":"","mta":"new","pgInMta":true,"authInMta":false,"xs":false,"pkg":true,"xssec":false,"facets":["mta"]},"mta|1|0|0":{"pg":"","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["mta"]},"mta|1|0|1":{"pg":"","mta":"","pgInMta":false,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["mta"]},"mta|1|1|0":{"pg":"","mta":"changed","pgInMta":true,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["mta"]},"mta|1|1|1":{"pg":"","mta":"changed","pgInMta":true,"authInMta":false,"xs":false,"pkg":false,"xssec":false,"facets":["mta"]}};

const REGISTER = `// cds-plugin.js of the plugin package
cds.add?.register?.('postgres', require('./lib/add'))`;

function addJs(o) {
  const L = ["const cds = require('@sap/cds-dk') //> load from cds-dk", 'const { copy, path } = cds.utils, { join } = path'];
  if (o.combine) L.push('const { readProject, merge, registries } = cds.add', 'const { srv4 } = registries.mta');
  L.push('', 'module.exports = class extends cds.add.Plugin {', '  options() {', '    return {', "      'out': {", "        type: 'string',", "        short: 'o',", "        help: 'The output directory for the pg.yaml file.',", '      }', '    }', '  }');
  if (o.requires) L.push('  requires() {', "    return ['xsuaa'] //> runs 'cds add xsuaa' before plugin is run", '  }');
  L.push('  async run() {', "    const pg = join(__dirname, 'pg.yaml')", "    await copy(pg).to(cds.cli.options.out, 'pg.yaml') //> 'to' is relative to cds.root", '  }');
  if (o.combine) L.push('  async combine() {', '    const project = readProject()', '    const { hasMta, srvPath } = project', '    if (hasMta) {', '      const srv = srv4(srvPath) // Node.js or Java server module',
    "      const postgres = { in: 'resources',", "        where: { 'parameters.service': 'postgresql-db' }", '      }', "      const postgresDeployer = { in: 'modules',", "        where: { type: 'nodejs', path: 'gen/pg' }", '      }',
    "      await merge(__dirname, 'add/mta.yml.hbs').into('mta.yaml', {", '        project, // for Mustache replacements', '        additions: [srv, postgres, postgresDeployer],', '        relationships: [ /* ... */ ]', '      })', '    }', '  }');
  L.push('}');
  return L.join('\n');
}

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'project root', outCaption: 'Runs cds add', inCaption: 'Result', grow: 1.05, min: 190,
    info: { what: '<code>cds add</code> commands add project configuration to your CAP project. Many plugins are built into <code>@sap/cds-dk</code>; packages can register their own.',
      like: 'Asking a builder to add one more room to the house.',
      capire: '<code>cds add</code> commands add project configuration to your CAP project.', code: 'cds add postgres', href: CAPIRE } },
  { id: 'add', kind: 'service', title: 'cds add', sub: '@sap/cds-dk', grow: 2.9,
    info: { what: 'Runs the named plugin and lets every plugin react. Built-in plugins use the same public APIs as yours.',
      like: 'A builder who adds the room you asked for, and then lets every other trade adjust their part of the house.',
      capire: 'Many plugins are already part of <code>@sap/cds-dk</code>, and all are implemented using the public APIs documented here.', href: `${CAPIRE}#built-in` },
    stations: [
      { id: 'reg', title: 'register', code: "register('postgres')", does: 'Finds your plugin in cds-plugin.js',
        info: { what: 'The plugin package registers itself under a name in its <code>cds-plugin.js</code>. That name is the command: <code>cds add postgres</code>.',
          like: 'Putting your name on the list of trades the builder can call.',
          capire: 'Register a plugin for <code>cds add</code> by providing a name and plugin implementation', code: REGISTER, href: `${CAPIRE}#registername-impl` } },
      { id: 'req', title: 'requires()', code: "['xsuaa']", does: 'Runs prerequisite plugins first',
        info: { what: 'Lists other plugins that need to run as a prerequisite. capire asks to use this sparingly.',
          like: 'The electrician must be done before the painter starts.',
          capire: 'The <code>requires</code> function allows to specify other plugins that need to be run as a prerequisite', code: "requires() {\n  return ['xsuaa'] //> runs 'cds add xsuaa' before plugin is run\n}", href: `${CAPIRE}#requires` } },
      { id: 'own', title: 'mta', code: 'built-in plugin', does: 'Built-in plugin writes mta.yaml',
        info: { what: 'The built-in <code>mta</code> plugin of <code>@sap/cds-dk</code>, which generates the <em>mta.yaml</em> deployment descriptor for Cloud Foundry.',
          like: 'Another trade, already on the builder\'s list.',
          capire: 'Typically integrations are for deployment descriptors (<code>cds add mta</code> and <code>cds add kyma</code>), security descriptors (<code>cds add xsuaa</code>), or changes that might impact your plugin configuration (<code>cds add multitenancy</code>).', href: `${CAPIRE}#create-a-plugin-from-scratch` } },
      { id: 'run', title: 'run()', code: 'copy(pg).to(...)', does: 'Adds pg.yaml, once',
        info: { what: 'Invoked when <code>cds add</code> is run for your plugin. Do modifications that don\'t depend on other plugins and must run once only.',
          like: 'Building the room itself.',
          capire: 'This method is invoked when <code>cds add</code> is run for your plugin. In here, do any modifications that are not depending on other plugins and must be run once only.', href: `${CAPIRE}#run` } },
      { id: 'combine', title: 'combine()', code: 'merge().into(mta.yaml)', does: 'Merges into other plugins\' files',
        info: { what: 'Invoked when <code>cds add</code> is run for other plugins too. Here your plugin adjusts files that belong to others, like <em>mta.yaml</em>, <em>values.yaml</em> or <em>xs-security.json</em>.',
          like: 'After any new room, each trade checks whether its wiring or pipes need to reach it.',
          capire: 'This method is invoked, when <code>cds add</code> is run for other plugins. In here, do any modifications with dependencies on other plugins.', href: `${CAPIRE}#combine` } },
    ] },
  { id: 'proj', kind: 'db', title: 'Project folder', sub: 'bookshop/', grow: 1.6, min: 270, inCaption: 'Files changed', outCaption: 'Done',
    info: { what: 'Your project\'s source files. In contrast to <code>cds build</code>, <code>cds add</code> is concerned with files outside <em>gen</em>, which are usually checked in to version control.',
      like: 'The house itself, not the moving boxes.',
      capire: 'In contrast to <code>cds build</code>, <code>cds add</code> is concerned with source files outside of your <em>gen</em> folder.', href: `${CAPIRE}#consider-cds-add-vs-cds-build` },
    table: { name: 'changed files', key: 'file', columns: ['file', 'change'], rows: [],
      info: { what: 'Which files the command changed, as recorded with <code>git status</code> after a real run.', like: 'The list of rooms that look different afterwards.' } } },
];

function simulate(o) {
  const cmd = o.out ? 'postgres --out docker' : o.command;
  if (o.command === 'mta' && o.out) throw new LabError('--out is your plugin\'s own option. It isn\'t an option of cds add mta here: switch it off, or pick cds add postgres.');
  const r = REC[[cmd, o.hasMta ? 1 : 0, o.combine ? 1 : 0, o.requires ? 1 : 0].join('|')];
  if (!r) throw new LabError('This combination wasn\'t recorded.');
  const mine = o.command === 'postgres';
  const full = `cds add ${cmd}`;
  const rows = [];
  const tbl = (fresh = []) => ({ proj: { rows: rows.map((x) => ({ ...x })), fresh, empty: 'No changes yet' } });
  const add = (file, change) => { rows.push({ file, change }); return file; };
  const steps = [];
  const tok = { title: 'command', meta: o.hasMta ? 'project has mta.yaml' : 'no mta.yaml yet', pill: full, lines: [full] };
  const g = { term: { ...tok, title: 'Ran' } };
  steps.push({ at: 'term', token: tok, tables: tbl(), code: [], file: 'add', cap: `<code>${full}</code> runs in the project root${o.hasMta ? ', which already has an <em>mta.yaml</em>' : ''}.`, simple: 'You ask cds add for one more feature.' });
  const notes = {};
  if (!mine) { notes.req = 'Not run: not your command'; notes.run = 'Not run: not your command'; }
  if (mine) notes.own = 'Not run: not this command';
  if (mine && !o.requires) notes.req = 'Not run: no requires()';
  if (!o.combine) notes.combine = 'Not run: no combine()';
  steps.push({ at: 'reg', token: { title: 'plugins', meta: 'from cds-plugin.js', pill: 'register', lines: ["'postgres' (your package)", "'mta', 'xsuaa', … (built-in)"] }, ghosts: g, notes: { ...notes, reg: 'Registered' }, tables: tbl(), code: ["register?.('postgres'"], file: 'reg',
    cap: 'Your plugin package registered <code>postgres</code> in its <code>cds-plugin.js</code>, next to the built-in plugins.', simple: 'cds add finds your plugin on its list.' });
  if (mine && o.requires) {
    const f = [add('xs-security.json', 'added'), add('package.json', '+ @sap/xssec, cds.requires.auth')];
    if (r.authInMta) f.push(add('mta.yaml', '+ bookshop-auth (by xsuaa)'));
    steps.push({ at: 'req', token: { title: 'cds add xsuaa', meta: 'prerequisite', pill: 'xsuaa', lines: f }, ghosts: g, notes: { ...notes, req: 'Runs xsuaa first' }, tables: tbl(f), code: ['requires()', "return ['xsuaa']"], file: 'add',
      cap: `<code>requires()</code> returns <code>['xsuaa']</code>, so <code>cds add xsuaa</code> runs before your plugin: it adds <em>xs-security.json</em> and auth settings${r.authInMta ? ', and its own combine adds the auth resource to <em>mta.yaml</em>' : ''}.`,
      simple: 'Your plugin needs login set up first, so that runs before it.' });
  }
  if (!mine) {
    const f = r.mta === 'new' ? [add('mta.yaml', 'added'), add('package.json', '+ @sap/cds-dk devDependency')] : [];
    steps.push({ at: 'own', token: { title: 'cds add mta', meta: r.mta === 'new' ? 'new mta.yaml' : 'already there', pill: 'mta', lines: f.length ? f : ['mta.yaml exists already'] }, ghosts: g, notes: { ...notes, own: r.mta === 'new' ? 'Writes mta.yaml' : 'Nothing new' }, tables: tbl(f), code: [], file: 'add',
      cap: r.mta === 'new' ? 'The built-in <code>mta</code> plugin writes a new <em>mta.yaml</em>. Your plugin\'s <code>run()</code> doesn\'t run: in contrast to <code>combine</code>, <code>run</code> is not invoked when other <code>cds add</code> commands are run.' : 'The project already has an <em>mta.yaml</em>, so the built-in plugin adds nothing new to it here.',
      simple: r.mta === 'new' ? 'The built-in plugin writes the deployment file.' : 'The deployment file is already there.' });
  } else {
    const f = [add(r.pg, 'added')];
    steps.push({ at: 'run', token: { title: 'run()', meta: o.out ? '--out docker' : 'relative to cds.root', pill: 'run', lines: [r.pg] }, ghosts: g, notes: { ...notes, run: 'Adds pg.yaml' }, tables: tbl(f), code: ['async run()', "copy(pg).to(cds.cli.options.out"], file: 'add',
      cap: `<code>run()</code> copies the Docker configuration to <em>${r.pg}</em>${o.out ? ', using the plugin\'s own <code>--out</code> option' : ''}. This is the part that doesn't depend on other plugins.`,
      simple: 'Your plugin adds its own file, once.' });
  }
  if (o.combine) {
    const merged = () => {
      const row = rows.find((x) => x.file === 'mta.yaml');
      if (!row) return add('mta.yaml', '+ postgres-deployer, postgres');
      row.change = r.mta === 'new' ? 'added, with postgres parts' : `${row.change}, + postgres-deployer, postgres`;
      return 'mta.yaml';
    };
    const f = r.pgInMta && (r.mta === 'changed' || r.mta === 'new') ? [merged()] : [];
    steps.push({ at: 'combine', token: { title: 'combine()', meta: r.pgInMta ? 'hasMta: true' : 'hasMta: false', pill: 'combine', lines: f.length ? ['merge into mta.yaml:', '+ module bookshop-postgres-deployer', '+ resource bookshop-postgres'] : ['hasMta is false', 'nothing to merge'] },
      ghosts: g, notes: { ...notes, combine: f.length ? 'Merges into mta.yaml' : 'Nothing to merge' }, tables: tbl(f), code: f.length ? ['async combine()', "merge(__dirname, 'add/mta.yml.hbs')"] : ['async combine()', 'if (hasMta)'], file: 'add',
      cap: f.length ? `<code>combine()</code> runs ${mine ? 'too' : 'even though you ran <code>cds add mta</code>'}: <code>readProject()</code> reports <code>hasMta</code>, so it merges the deployer module and the PostgreSQL resource into <em>mta.yaml</em>.`
        : '<code>combine()</code> runs, but <code>readProject()</code> reports no <em>mta.yaml</em>, so there is nothing to merge.',
      simple: f.length ? 'Your plugin also adds its part to the deployment file.' : 'There is no deployment file yet, so your plugin has nothing to add there.' });
  }
  steps.push({ at: 'term:back', token: { title: 'Result', meta: `${rows.length ? new Set(rows.map((x) => x.file)).size : 0} files changed`, pill: 'done', lines: r.facets.map((x) => `Adding facet: ${x}`).concat(['Successfully added features']) }, ghosts: g, notes, tables: tbl(), code: [], file: 'add',
    cap: `The log shows ${r.facets.map((x) => `<code>Adding facet: ${x}</code>`).join(' and ')}. Review the changed files before you check them in.`, simple: 'Done. The new files are in your project.' });
  const files = new Set(rows.map((x) => x.file));
  return { steps, outcome: files.size ? [...files].sort().join(', ') : 'no changes', code: addJs(o) };
}

const DEF = { command: 'postgres', out: false, hasMta: false, combine: true, requires: false };
const SCEN = {
  fresh: { ...DEF },
  withMta: { ...DEF, hasMta: true },
  mta: { ...DEF, command: 'mta' },
  req: { ...DEF, hasMta: true, requires: true },
  out: { ...DEF, out: true },
};

export function mountCdsAddPlugins(stage) {
  const choices = stage.querySelector('#ca-choices');
  const flow = new Flow(stage.querySelector('#ca-flow'), { actors: ACTORS, label: 'cds add running your plugin' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#ca-code'), [
    { id: 'add', label: 'lib/add.js', lang: 'js', code: S.fresh.code },
    { id: 'reg', label: 'cds-plugin.js', lang: 'js', code: REGISTER },
  ], { label: 'Your cds add plugin' });
  let run = S.fresh;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'add', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'cds add flow' });
  const load = (r) => { run = r; code.setCode('add', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the command, the project and the plugin methods',
    intro: 'Pick the command, say whether the project already has an <em>mta.yaml</em>, and choose which methods your plugin implements. Then run it and see which files change.',
    simulated: 'The changed files were recorded by running cds add with @sap/cds-dk 10.2.2. Your browser replays them; it does not run CAP.',
    fields: [
      { id: 'command', label: 'Command', type: 'select', options: [['postgres', 'cds add postgres (your plugin)'], ['mta', 'cds add mta (built-in)']] },
      { id: 'out', label: 'Pass <code>--out docker</code>', type: 'toggle' },
      { id: 'hasMta', label: 'Project already has <em>mta.yaml</em>', type: 'toggle' },
      { id: 'combine', label: 'Plugin implements <code>combine()</code>', type: 'toggle' },
      { id: 'requires', label: "Plugin implements <code>requires()</code> returning <code>['xsuaa']</code>", type: 'toggle' },
    ],
    defaults: DEF,
    presets: [
      { label: 'Fresh project', values: {}, expect: 'pg.yaml', note: 'No <em>mta.yaml</em> yet, so <code>combine()</code> has nothing to merge.' },
      { label: 'Project with mta.yaml', values: { hasMta: true }, expect: 'mta.yaml, pg.yaml', note: '<code>combine()</code> augments the existing <em>mta.yaml</em>.' },
      { label: 'Later: cds add mta', values: { command: 'mta' }, expect: 'mta.yaml, package.json', note: '<code>combine()</code> is executed when any <code>cds add</code> command is run, so the new <em>mta.yaml</em> already has the PostgreSQL parts.' },
      { label: 'cds add mta, no combine()', values: { command: 'mta', combine: false }, expect: 'mta.yaml, package.json', note: 'Same files, but this time <em>mta.yaml</em> has no PostgreSQL parts.' },
      { label: 'With requires()', values: { requires: true }, expect: 'package.json, pg.yaml, xs-security.json', note: '<code>cds add xsuaa</code> runs before the plugin.' },
      { label: 'Your --out option', values: { out: true }, expect: 'docker/pg.yaml', note: 'The plugin\'s own option, from <code>options()</code>.' },
      { label: 'requires() not run for mta', values: { command: 'mta', hasMta: true, requires: true }, expect: 'mta.yaml', note: '<code>requires()</code> belongs to your command; <code>cds add mta</code> only triggers <code>combine()</code>.' },
    ],
    challenges: [
      { id: 'ca-mta-later', title: 'PostgreSQL in mta.yaml, without cds add postgres',
        task: 'In a fresh project, get the PostgreSQL deployer into <em>mta.yaml</em> without running <code>cds add postgres</code>.',
        start: { combine: false, command: 'mta' }, outcome: 'mta.yaml, package.json',
        check: (v, r) => (v.command !== 'mta' ? 'Run cds add mta, not cds add postgres.' : r.steps.some((s) => s.at === 'combine' && s.notes.combine === 'Merges into mta.yaml') ? true : 'mta.yaml was written, but without the PostgreSQL parts.'),
        hint: 'Which method is invoked when other <code>cds add</code> commands run?', solution: { command: 'mta', combine: true },
        done: 'In contrast to <code>run</code>, <code>combine</code> is invoked when other <code>cds add</code> commands are run.' },
      { id: 'ca-only-pg', title: 'Just the one file',
        task: 'The project has an <em>mta.yaml</em>. Make <code>cds add postgres</code> change only <em>pg.yaml</em>, keeping the <em>mta.yaml</em>.',
        start: { hasMta: true, requires: true }, outcome: 'pg.yaml',
        check: (v) => (v.hasMta && v.command === 'postgres' ? true : 'Keep the mta.yaml and the cds add postgres command.'),
        hint: 'Two methods reach beyond the plugin\'s own file.', solution: { hasMta: true, requires: false, combine: false },
        done: 'Without <code>combine()</code> and <code>requires()</code>, only <code>run()</code> changes the project.' },
      { id: 'ca-out', title: 'pg.yaml somewhere else',
        task: 'Make <code>cds add postgres</code> write the Docker configuration to <em>docker/pg.yaml</em> instead of the project root.',
        start: {}, outcome: 'docker/pg.yaml',
        check: (v) => (v.command === 'postgres' ? true : 'Run your own command, cds add postgres.'),
        hint: 'Your plugin defines its own command option in <code>options()</code>.', solution: { out: true },
        done: 'The <code>options()</code> method lets users override the output path with <code>cds add postgres --out &lt;dir&gt;</code>; <code>run()</code> passes <code>cds.cli.options.out</code> to <code>copy().to()</code>.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="fresh"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A user runs <code>cds add mta</code>. Which of your plugin\'s methods runs?', options: ['run()', 'combine()', 'Neither'], answer: 1,
      why: '<code>combine()</code> is invoked when <code>cds add</code> is run for other plugins. In contrast to <code>combine</code>, <code>run</code> is not invoked when other <code>cds add</code> commands are run.' },
    { q: 'Where should a plugin that writes many generated files do that work?', options: ['In cds add', 'In a cds build plugin'], answer: 1,
      why: 'If your <code>cds add</code> plugin creates or modifies a large number of files, capire suggests checking the defaults, and considering generating the files in a <code>cds build</code> plugin instead.' },
    { q: 'What does <code>cds.add.readProject()</code> return?', options: ['A project descriptor with has… and is… properties', 'The project\'s package.json'], answer: 0,
      why: 'It retrieves a project descriptor for the productive environment. Every <code>cds add</code> plugin can be availability-checked, for example <code>hasMta</code> or <code>isJava</code>.' },
    { q: 'Should the design-time APIs of <code>@sap/cds-dk</code> be loaded in a deployed app?', options: ['Yes', 'No'], answer: 1,
      why: '<code>@sap/cds-dk</code> is a design-time dependency that runs locally or in CI pipelines. Avoid loading it at application runtime in deployed applications.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ca-flow'));
  }
  return { flow, player };
}
