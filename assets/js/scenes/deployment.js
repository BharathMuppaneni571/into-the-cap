// Scene: deploying a CAP Node.js project to SAP BTP, Cloud Foundry, as capire's
// "Deploy to Cloud Foundry" guide describes it. Your terminal runs cds add (once), cds build,
// and cds up, which assembles an MTA archive with mbt build and deploys it with cf deploy.
// Build output parks on the tool stations; the apps and service instances land in your space.
// Commands, files and log lines follow capire, guides/deploy/to-cf, guides/deploy/build,
// guides/databases/hana and guides/security/authentication.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const TERMINAL = `cds add hana         # SAP HANA Cloud for production
cds add xsuaa        # XSUAA-based authentication
cds add mta          # mta.yaml deployment descriptor

cds build --production

cf login --sso
npm install --package-lock-only
cds up
cds up --overlay .deploy/eu10-prod.mtaext`;

const UP = `# Installing app dependencies, e.g.
npm i app/browse
npm i app/admin-books

# If package-lock.json doesn't exist
npm i --package-lock-only

# Final assembly and deployment...
mbt build -t gen --mtar mta.tar
cf deploy gen/mta.tar -f`;

const MTA = `modules:
  - name: bookshop-srv
    # [...]
    requires:
      - name: bookshop-auth

resources:
  - name: bookshop-auth
    type: org.cloudfoundry.managed-service
    parameters:
      service: xsuaa
      service-plan: application
      path: ./xs-security.json
      config:
        xsappname: bookshop-\${org}-\${space}
        tenant-mode: dedicated`;

const EXT = `_schema-version: 3.3.0
ID: bookshop-eu10-prod
extends: bookshop

modules:
  - name: bookshop-srv
    parameters:
      instances: 2`;

const TERMINAL_ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>';
const CLOUD_ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 25h15a6 6 0 0 0 .6-12A8 8 0 0 0 9.3 11.2 7 7 0 0 0 9 25z"/></svg>';

const DEP = 'https://cap.cloud.sap/docs/guides/deploy/to-cf';
const BUILD = 'https://cap.cloud.sap/docs/guides/deploy/build';

const ACTORS = [
  { id: 'src', kind: 'app', title: 'Your terminal', sub: 'bookshop project', outCaption: 'Runs a command', inCaption: 'Log output', grow: 0.9, min: 190,
    info: { what: 'Your project on your machine, and the terminal where you type the commands that prepare, build and deploy it.',
      like: 'Your workshop, where you pack the furniture before it is shipped.',
      capire: 'The <code>cds add &lt;facets&gt;</code> command ensures required services are configured correctly and their dependencies are added to your package.json.', href: `${DEP}#prepare-for-production` } },
  { id: 'tools', kind: 'service', title: 'CAP and MTA tools', sub: '@sap/cds-dk, mbt', grow: 2.9,
    info: { what: 'The command-line tools: <code>cds</code> from <code>@sap/cds-dk</code>, and the Cloud MTA Build Tool <code>mbt</code>, which packs everything into one archive.',
      like: 'The packing line: one machine labels the parts, the next one boxes them up.',
      capire: 'You use the Cloud MTA Build Tool to execute the deployment.', href: `${DEP}#add-mta-yaml` },
    stations: [
      { id: 'add', title: 'cds add', code: 'once per project', does: 'Configures production services and dependencies',
        info: { what: 'Adds production configuration to the project: SAP HANA, XSUAA authentication and the <code>mta.yaml</code> descriptor. You do it once.',
          like: 'Fitting the shipping crate once; after that, every delivery uses it.',
          capire: 'The previous steps are required only once in a project\'s lifetime.', code: 'cds add hana\ncds add xsuaa\ncds add mta', href: `${DEP}#prepare-for-production` } },
      { id: 'build', title: 'cds build', code: 'writes gen/', does: 'Compiles the project into gen/',
        info: { what: 'Compiles the CDS sources and writes what production needs into <code>gen/</code>: HDI artifacts for the database, and a self-contained copy of the Node.js app.',
          like: 'Cutting and labelling the parts, and leaving out tools and private notes.',
          capire: 'Build tasks are derived from the CDS configuration and project context.', code: 'cds build --production', href: BUILD } },
      { id: 'mbt', title: 'mbt build', code: 'writes the .mtar', does: 'Packs modules and services into one archive',
        info: { what: 'Assembles the modules and services listed in <code>mta.yaml</code> into one archive, <code>gen/mta.tar</code>.',
          like: 'Putting all parts into one big box with a packing list.',
          capire: 'The modules and services are configured in an mta.yaml deployment descriptor:', code: 'mbt build -t gen --mtar mta.tar', href: `${DEP}#add-mta-yaml` } },
    ] },
  { id: 'cf', kind: 'db', title: 'Cloud Foundry space', sub: 'SAP BTP, cf target', grow: 1.6, min: 280, inCaption: 'cf deploy', outCaption: 'Deploy log',
    info: { what: 'The space in SAP BTP, Cloud Foundry that you targeted. <code>cf deploy</code> creates the apps and service instances from the archive here.',
      like: 'The customer\'s house, where the box is unpacked and the furniture set up.',
      capire: 'You can use this URL to access the App Router as the entry point of your application.', href: `${DEP}#build-and-deploy` },
    table: { name: 'Apps and services', key: 'name', columns: ['name', 'kind', 'instances'], rows: [],
      info: { what: 'What runs in the space after the deployment: the app with its number of instances, the HDI container and the XSUAA instance.', like: 'A list of the furniture set up in the house.' } } },
];

const ROWS = [
  { name: 'bookshop-srv', kind: 'app', instances: '1' },
  { name: 'bookshop-db', kind: 'HDI container', instances: '' },
  { name: 'bookshop-auth', kind: 'xsuaa', instances: '' },
];

const FILES = { title: 'Project files', lines: ['package.json', 'mta.yaml', 'xs-security.json'] };
const MTAR = { title: 'Archive', lines: ['gen/mta.tar'] };

const empty = (x = {}) => ({ cf: { rows: [], empty: 'Nothing deployed yet', ...x } });
const full = (x = {}, rows = ROWS) => ({ cf: { rows, ...x } });

const extFor = (n) => `_schema-version: 3.3.0
ID: bookshop-eu10-prod
extends: bookshop

modules:
  - name: bookshop-srv
    parameters:
      instances: ${n}`;

/* ---------- the simulation ---------- */

const PROJECT = [['cdsrc', '.cdsrc.json'], ['npmrc', '.npmrc'], ['env', '.env'], ['defenv', 'default-env.json']];

function simulate(v) {
  if (!['add', 'build', 'up', 'overlay'].includes(v.command)) throw new LabError('Pick one of the commands offered.');
  const present = PROJECT.filter(([k]) => v[k]).map(([, f]) => f);
  const copied = present.filter((f) => (f === '.cdsrc.json' && v.copyCdsrc) || (f === '.npmrc' && v.copyNpmrc));
  const kept = present.filter((f) => !copied.includes(f));
  const n = v.instances;
  if (v.command === 'overlay' && (n === '' || !Number.isInteger(n) || n < 1 || n > 10)) throw new LabError('Give instances as a whole number from 1 to 10. Larger values depend on your space\'s quota, which isn\'t modelled.');
  if ((v.command === 'up' || v.command === 'overlay') && !v.login) throw new LabError('capire\'s first step before cds up is: make sure you are logged in to Cloud Foundry and target the space (cf login, cf target). What cds up does without it isn\'t described, so switch "Logged in" on.');
  const S = [];
  const opts = (!v.copyCdsrc || !v.copyNpmrc) ? `{ "for": "nodejs", "options": { ${[!v.copyCdsrc && '"contentCdsrcJson": false', !v.copyNpmrc && '"contentNpmrc": false'].filter(Boolean).join(', ')} } }` : '';
  const res = { ext: extFor(v.command === 'overlay' ? n : 2), opts };
  const out = (outcome, summary) => ({ steps: S, outcome, summary, ...res });
  const genSrv = { title: 'gen/srv', meta: 'self-contained', pill: 'gen/srv', lines: ['gen/srv/', '  sources from srv/', ...copied.map((f) => `  ${f}`), 'not copied:', '  node_modules', ...kept.map((f) => `  ${f}`)] };
  genSrv.em = genSrv.lines.map((l, i) => i).filter((i) => i >= 2 + copied.length);
  const GEN = { title: 'gen/', lines: ['gen/srv/', 'gen/db/'] };
  const envs = kept.filter((f) => f.includes('env')), off = kept.filter((f) => !f.includes('env'));
  const and = (a) => a.map((f) => `<code>${f}</code>`).join(' and ');
  const genCap = `For Node.js, relevant source files are copied into <code>gen</code>, which makes it self-contained. ${copied.length ? `Project files like ${and(copied)} are copied too, and are used in production.` : 'No project files are copied this time.'} <code>node_modules</code> is not copied.${envs.length ? ` For security reasons, ${and(envs)} ${envs.length > 1 ? 'aren\'t' : 'isn\'t'} copied either.` : ''}${off.length ? ` With ${off.length > 1 ? 'their copy options' : 'its copy option'} switched off, ${and(off)} ${off.length > 1 ? 'stay' : 'stays'} behind.` : ''}`;
  const genSimple = `A clean copy of the app is made. ${copied.length ? `It takes ${copied.join(' and ')} along.` : 'No extra settings files go along.'}${kept.some((f) => f.includes('env')) ? ' Secret files like .env stay behind.' : ''}`;

  if (v.command === 'add') {
    S.push({ at: 'src', token: { title: 'cds add', meta: 'once', pill: 'cds add', lines: ['cds add hana', 'cds add xsuaa', 'cds add mta'] }, tables: empty(), dim: ['build', 'mbt'], file: 'term', code: [1, 2, 3],
      cap: 'You developed with SQLite and mocked authentication. The <code>cds add &lt;facets&gt;</code> command configures the production-grade services and adds their dependencies to your <code>package.json</code>.',
      simple: 'You get the project ready for the cloud, once.' });
    S.push({ at: 'add', token: { title: 'cds add hana', meta: 'database', pill: 'hana', lines: [['package.json', '@cap-js/hana'], 'deployment resources updated'], em: [0] }, tables: empty(), dim: ['build', 'mbt'], notes: { add: 'hana' }, file: 'term', code: [1],
      cap: '<code>cds add hana</code> does the equivalent of <code>npm add @cap-js/hana</code>, and in addition cares for updating <code>mta.yaml</code> and other deployment resources.',
      simple: 'Step one: use SAP HANA as the database in the cloud.' });
    S.push({ at: 'add', token: { title: 'cds add xsuaa', meta: 'authentication', pill: 'xsuaa', lines: [['writes', 'xs-security.json'], ['resource', 'bookshop-auth'], ['service', 'xsuaa, application']], em: [0] }, tables: empty(), dim: ['build', 'mbt'], notes: { add: 'xsuaa' }, file: 'mta', code: ['- name: bookshop-auth', 'service: xsuaa', 'service-plan: application'],
      cap: '<code>cds add xsuaa</code> configures XSUAA-based authentication and generates <code>xs-security.json</code>, with roles and scopes derived from the authorization annotations in your model.',
      simple: 'Step two: real logins instead of the test users.' });
    S.push({ at: 'add', token: { title: 'cds add mta', meta: 'descriptor', pill: 'mta', lines: [['writes', 'mta.yaml'], 'modules and services'] }, tables: empty(), dim: ['build', 'mbt'], notes: { add: 'mta' }, file: 'mta', code: ['modules:', 'resources:'],
      cap: '<code>cds add mta</code> adds the <code>mta.yaml</code> deployment descriptor, which configures the modules and services for the Cloud MTA Build Tool.',
      simple: 'Step three: a packing list of everything that goes to the cloud.' });
    S.push({ at: 'src:back', route: 'direct', ghosts: { add: FILES }, token: { title: 'done', meta: 'once', pill: 'ready', lines: ['required only once', "in a project's lifetime"] }, tables: empty(), dim: ['build', 'mbt'], file: 'term', code: [1, 2, 3],
      cap: 'These steps are required only once in a project\'s lifetime. With that done, you can repeatedly deploy the application.', simple: 'Done. You never need to do this again for this project.' });
    return out('Done: project prepared');
  }

  const ghosts = { add: FILES };
  if (v.command === 'build') {
    S.push({ at: 'src', ghosts, token: { title: 'cds build', meta: 'production', pill: 'cds build', lines: ['cds build --production'] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: '<code>cds build</code> runs as part of <code>mbt build</code> in <code>cds up</code>, but you can also run it standalone to inspect what is generated for production.',
      simple: 'You build the project on its own, just to look at the result.' });
    S.push({ at: 'build', ghosts, token: { title: 'build tasks', meta: 'from your config', pill: 'tasks', lines: [['hana', 'HDI artifacts'], ['nodejs', 'Node.js app']], em: [0, 1] }, tables: empty(), dim: ['mbt'], file: opts ? 'opts' : 'term', code: opts ? ['"for": "nodejs"'] : [5],
      cap: 'Build tasks are derived from the CDS configuration and project context. They compile your CDS sources from <code>db/</code>, <code>srv/</code> and <code>app/</code> and create the required artifacts.',
      simple: 'CAP works out what to build: the database part and the app part.' });
    S.push({ at: 'build', ghosts, token: { title: 'gen/db', meta: 'for HDI', pill: 'gen/db', lines: ['gen/db/src/gen/', '  sap.capire.bookshop', '  .Books.hdbtable', '  .Books_texts.hdbtable', '  …'] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: 'For SAP HANA, it generates the deployment artifacts expected by HDI: <code>.hdbtable</code> files for entities, <code>.hdbview</code> files for views, <code>.hdbtabledata</code> files for CSV content, and more.',
      simple: 'For the database, it writes one file per table and view.' });
    S.push({ at: 'build', ghosts, token: genSrv, tables: empty(), dim: ['mbt'], file: opts ? 'opts' : 'term', code: opts ? ['"options"'] : [5], cap: genCap, simple: genSimple });
    S.push({ at: 'src:back', route: 'direct', ghosts: { ...ghosts, build: GEN }, token: { title: 'log', meta: 'cds build', pill: 'done', lines: ['[cds] - done >', 'wrote output to:', '  gen/db/src/gen/…'] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: 'The log lists every file written. Nothing has left your machine yet: that is <code>cds up</code>\'s job.', simple: 'Everything is ready in the gen folder, still on your computer.' });
    return out(`Done: copied ${copied.length ? copied.join(', ') : 'no project files'}`);
  }

  if (v.command === 'up') {
    S.push({ at: 'src', ghosts, token: { title: 'cds up', meta: 'build and deploy', pill: 'cds up', lines: ['cds up', ['after', 'cf login'], ...(v.lock ? [['and', 'npm install …']] : [])], em: [0] }, tables: empty(), file: 'term', code: [7, 8, 9],
      cap: `Logged in to Cloud Foundry${v.lock ? ' and with your dependencies frozen in <code>package-lock.json</code>' : ''}, you build and deploy with <code>cds up</code>. It first installs app dependencies.`,
      simple: 'You build and send the app to the cloud with one command.' });
    if (!v.lock) {
      S.push({ at: 'src', ghosts, token: { title: 'npm i', meta: 'no lock file yet', pill: 'lock file', lines: ['npm i --package-lock-only', ['writes', 'package-lock.json']], em: [1] }, tables: empty(), file: 'up', code: ['npm i --package-lock-only'],
        cap: 'There is no <code>package-lock.json</code> yet, so <code>cds up</code> runs <code>npm i --package-lock-only</code>: on first execution, it creates a <code>package-lock.json</code> file for all application modules.',
        simple: 'First it writes down the exact versions of every library, so the cloud gets the same ones.' });
    }
    S.push({ at: 'build', ghosts, dim: ['add'], notes: { add: 'Done once before' }, token: genSrv, tables: empty(), file: 'up', code: ['mbt build'],
      cap: `<code>cds up</code> runs <code>mbt build</code>, and <code>cds build</code> already runs as part of it, producing <code>gen/db</code> and <code>gen/srv</code>. ${genCap}`, simple: genSimple });
    S.push({ at: 'mbt', ghosts: { ...ghosts, build: GEN }, dim: ['add'], notes: { add: 'Done once before' }, token: { title: 'mbt build', meta: 'assembly', pill: 'mta.tar', lines: ['mbt build -t gen', '  --mtar mta.tar', ['writes', 'gen/mta.tar']], em: [2] }, tables: empty(), file: 'up', code: ['mbt build'],
      cap: 'The Cloud MTA Build Tool assembles the modules and services from <code>mta.yaml</code> into one archive, <code>gen/mta.tar</code>.', simple: 'Everything is packed into one box.' });
    S.push({ at: 'cf', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'cf deploy', meta: 'MTA archive', pill: 'cf deploy', lines: ['cf deploy gen/mta.tar -f'] }, tables: empty({ empty: 'Deploying…' }), file: 'up', code: ['cf deploy'],
      cap: '<code>cf deploy</code> sends the archive to the space you targeted with <code>cf target</code>. This process can take some minutes.', simple: 'The box is sent to your space in the cloud. This takes a few minutes.' });
    S.push({ at: 'cf', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'deployed', meta: 'from mta.yaml', pill: '3 created', lines: ['app and service', 'instances created'] }, tables: full({ fresh: ROWS.map((r) => r.name) }), file: 'mta', code: ['- name: bookshop-srv', '- name: bookshop-auth'],
      cap: 'The modules and resources of <code>mta.yaml</code> appear in your space: the <code>bookshop-srv</code> app, its SAP HANA HDI container and the <code>bookshop-auth</code> XSUAA instance.',
      simple: 'The app, its database and its login service now exist in the cloud.' });
    S.push({ at: 'cf:back', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'log', meta: 'cf deploy', pill: 'started', lines: ['Application "bookshop"', 'started and available at', '"[org]-[space]-bookshop', '  .<landscape-domain>.com"'] }, tables: full({ hi: ['bookshop-srv'] }), file: 'up', code: ['cf deploy'],
      cap: 'The deployment finally logs the URL of the App Router, the entry point of your application.', simple: 'The cloud says the app has started and gives its web address.' });
    S.push({ at: 'src:back', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'deployed', meta: 'cds up', pill: 'done', lines: ['see the apps in the', 'SAP BTP cockpit', ...(v.lock ? [] : ['+ package-lock.json'])] }, tables: full(), file: 'term', code: [9],
      cap: 'Visit the Applications section of your SAP BTP cockpit to see the deployed apps. For a multitenant app, subscribe a tenant first.', simple: 'Done: you can see your app in the SAP BTP cockpit.' });
    return out(v.lock ? 'Done: app started' : 'Done: app started, package-lock.json created');
  }

  // overlay
  const g2 = { add: FILES, build: GEN, mbt: MTAR };
  const rowsN = ROWS.map((r) => (r.name === 'bookshop-srv' ? { ...r, instances: String(n) } : r));
  S.push({ at: 'src', ghosts: g2, token: { title: 'cds up', meta: '--overlay', pill: 'cds up', lines: ['cds up --overlay', '  .deploy/eu10-prod.mtaext'] }, tables: full(), file: 'term', code: [10],
    cap: 'The app runs with the settings of the base <code>mta.yaml</code>, drawn here as one instance. To keep landscape-specific settings outside the base <code>mta.yaml</code>, you pass an MTA extension descriptor to <code>cds up</code> with <code>--overlay</code>.',
    simple: 'The app runs once in the cloud. Now you send it again, with extra settings for this landscape.' });
  S.push({ at: 'mbt', route: 'direct', ghosts: g2, dim: ['add', 'build'], token: { title: 'eu10-prod.mtaext', meta: 'extends bookshop', pill: 'mtaext', lines: [['extends', 'bookshop'], ['bookshop-srv', ''], ['  instances', String(n)]], em: [2] }, tables: full(), file: 'ext', code: ['extends: bookshop', `instances: ${n}`],
    cap: 'The extension descriptor keeps landscape-specific settings, such as scaling parameters, outside your base <code>mta.yaml</code>.',
    simple: `An extra settings file says: run ${n} cop${n === 1 ? 'y' : 'ies'} of the app here.` });
  S.push({ at: 'cf', ghosts: g2, dim: ['add', 'build'], token: { title: 'cf deploy', meta: 'with overlay', pill: 'cf deploy', lines: ['bookshop-srv', ['instances', String(n)]] }, tables: full(n === 1 ? { hi: ['bookshop-srv'] } : { hi: ['bookshop-srv'], old: { 'bookshop-srv': { instances: '1' } } }, rowsN), file: 'ext', code: [`instances: ${n}`],
    cap: n === 1 ? 'Deployed with the overlay, <code>bookshop-srv</code> keeps one instance, as the descriptor asks. The base <code>mta.yaml</code> is unchanged.' : `Deployed with the overlay, <code>bookshop-srv</code> now runs ${n} instances. The base <code>mta.yaml</code> is unchanged.`,
    simple: `The cloud now runs ${n} cop${n === 1 ? 'y' : 'ies'} of the app.` });
  S.push({ at: 'src:back', ghosts: g2, dim: ['add', 'build'], token: { title: 'log', meta: 'cf deploy', pill: 'done', lines: [`bookshop-srv: ${n} instance${n === 1 ? '' : 's'}`] }, tables: full({}, rowsN), file: 'ext', code: [`instances: ${n}`],
    cap: 'Keep one extension descriptor per landscape and pass the right one with <code>--overlay</code>.', simple: 'Keep one such settings file for each place you deploy to.' });
  return out(`Done: bookshop-srv runs ${n} instance${n === 1 ? '' : 's'}`);
}

const DEFAULTS = { command: 'up', cdsrc: true, npmrc: true, env: true, defenv: false, copyCdsrc: true, copyNpmrc: true, login: true, lock: true, instances: 2 };
const PRESETS = [
  { label: 'cds up', values: {}, expect: 'Done: app started', note: 'Build, assemble with mbt and deploy with cf deploy.' },
  { label: 'cds up, no lock file', values: { lock: false }, expect: 'Done: app started, package-lock.json created', note: 'On first execution, cds up creates a package-lock.json for all application modules.' },
  { label: 'Build: what is copied', values: { command: 'build' }, expect: 'Done: copied .cdsrc.json, .npmrc', note: 'Project files like .cdsrc.json and .npmrc are copied into gen/srv; .env never is.' },
  { label: 'Build: secrets only', values: { command: 'build', cdsrc: false, npmrc: false, defenv: true }, expect: 'Done: copied no project files', note: 'For security reasons default-env.json and .env are not copied into the deployment folder.' },
  { label: 'contentNpmrc: false', values: { command: 'build', copyNpmrc: false }, expect: 'Done: copied .cdsrc.json', note: 'The build task option switches copying .npmrc off.' },
  { label: 'Overlay: 3 instances', values: { command: 'overlay', instances: 3 }, expect: 'Done: bookshop-srv runs 3 instances', note: 'The extension descriptor scales the app without changing mta.yaml.' },
  { label: 'Prepare once', values: { command: 'add' }, expect: 'Done: project prepared', note: 'cds add hana, xsuaa and mta are needed only once in a project\'s lifetime.' },
];
const BUTTONS = { prepare: { command: 'add' }, build: { command: 'build' }, up: {}, overlay: { command: 'overlay' } };

// a wide table scrolls sideways: keep the lit cells in view
function keepLitInView(flow, host) {
  const set = flow.set.bind(flow);
  flow.set = (st) => {
    set(st);
    const wrap = host.querySelector('.fl-scroll');
    if (!wrap || wrap.scrollWidth <= wrap.clientWidth + 2) return;
    const lit = [...wrap.querySelectorAll('td.is-hi')];
    if (!lit.length) { wrap.scrollLeft = 0; return; }
    const b = wrap.getBoundingClientRect();
    const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
    const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
    if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
    else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
  };
}


function unmuteUrls(panel) {
  panel.querySelectorAll('.tk-c').forEach((c) => {
    if (/^\/\/(localhost|[\w-]+\.)/.test(c.textContent)) c.replaceWith(document.createTextNode(c.textContent));
  });
}

export function mountDeployment(stage) {
  const host = stage.querySelector('#dp-flow');
  const choices = stage.querySelector('#dp-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'From your terminal through cds build and mbt build into your Cloud Foundry space' });
  host.querySelector('.fl-app .fl-icon').innerHTML = TERMINAL_ICON;
  host.querySelector('.fl-db .fl-icon').innerHTML = CLOUD_ICON;
  host.querySelector('.fl-db').classList.add('dp-space');
  // a table wider than the card scrolls sideways
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'Table Apps and services, scrolls sideways');
    t.before(w);
    w.appendChild(t);
  });
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.up;
  const panel = stage.querySelector('#dp-code');
  const code = codePanel(panel, [
    { id: 'term', label: 'terminal', lang: 'text', code: TERMINAL },
    { id: 'up', label: 'what cds up runs', lang: 'text', code: UP },
    { id: 'mta', label: 'mta.yaml', lang: 'text', code: MTA },
    { id: 'ext', label: 'eu10-prod.mtaext', lang: 'text', code: EXT },
    { id: 'opts', label: 'build options', lang: 'js', code: '// package.json: no build task options set' },
  ], { label: 'Commands and deployment descriptors' });
  unmuteUrls(panel);
  keepLitInView(flow, host);
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'From project to Cloud Foundry' });
  const load = (r) => {
    code.setCode('ext', r.ext);
    code.setCode('opts', r.opts ? `{\n  "build": {\n    "tasks": [\n      ${r.opts}\n    ]\n  }\n}` : '// package.json: no build task options set');
    unmuteUrls(panel);
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Pick the command, the project files and the options',
    intro: 'Pick a command, say which files are in your project and how <code>cds build</code> treats them, and set the instances for the overlay. Watch what ends up in <code>gen/</code> and in your space.',
    fields: [
      { id: 'command', label: 'Command', type: 'select', options: [['add', 'cds add hana, xsuaa, mta'], ['build', 'cds build --production'], ['up', 'cds up'], ['overlay', 'cds up --overlay …mtaext']] },
      { id: 'instances', label: 'Overlay: <code>instances</code>', type: 'number', hint: 'For cds up --overlay' },
      { id: 'cdsrc', label: 'Project has <code>.cdsrc.json</code>', type: 'toggle' },
      { id: 'npmrc', label: 'Project has <code>.npmrc</code>', type: 'toggle' },
      { id: 'env', label: 'Project has <code>.env</code>', type: 'toggle' },
      { id: 'defenv', label: 'Project has <code>default-env.json</code>', type: 'toggle' },
      { id: 'copyCdsrc', label: 'Build option <code>contentCdsrcJson</code>', type: 'toggle' },
      { id: 'copyNpmrc', label: 'Build option <code>contentNpmrc</code>', type: 'toggle' },
      { id: 'login', label: 'Logged in with <code>cf login</code>', type: 'toggle' },
      { id: 'lock', label: '<code>package-lock.json</code> exists', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="up"]').click(); },
    challenges: [
      { id: 'dep-no-npmrc', title: 'Keep .npmrc out of gen/srv',
        task: 'Your project has a <code>.npmrc</code> that must not be used in production. Build so that <code>gen/srv</code> gets <code>.cdsrc.json</code> but not <code>.npmrc</code>, without deleting <code>.npmrc</code> from the project.',
        start: { command: 'build' }, outcome: 'Done: copied .cdsrc.json',
        check: (v) => (v.npmrc ? true : 'Keep .npmrc in the project; switch copying it off instead.'),
        hint: '<code>cds build</code> has build task options that switch the copy behavior of specific files on or off.',
        solution: { copyNpmrc: false },
        done: 'Project files like <code>.cdsrc.json</code> or <code>.npmrc</code> are copied into <code>gen/srv</code>, and the build task option <code>contentNpmrc: false</code> switches that off for <code>.npmrc</code>.' },
      { id: 'dep-login', title: 'Get cds up to run',
        task: 'This <code>cds up</code> can\'t run. Fix what\'s missing, so that the app starts.',
        start: { login: false }, outcome: 'Done: app started',
        hint: 'What does capire do before <code>cds up</code>?',
        solution: { login: true },
        done: 'Make sure you are logged in to Cloud Foundry and target the space you want to deploy to (<code>cf login</code>, <code>cf target</code>), then <code>cds up</code> builds and deploys.' },
      { id: 'dep-scale', title: 'Four instances for eu10-prod',
        task: 'Run <code>bookshop-srv</code> with 4 instances in the eu10-prod landscape, without changing the base <code>mta.yaml</code>.',
        start: {}, outcome: 'Done: bookshop-srv runs 4 instances',
        hint: '<code>cds up</code> takes an MTA extension descriptor.',
        solution: { command: 'overlay', instances: 4 },
        done: 'An MTA extension descriptor passed to <code>cds up</code> with <code>--overlay</code> keeps landscape-specific deployment settings, such as scaling parameters, outside your base <code>mta.yaml</code>.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'How often do you run <code>cds add hana</code>, <code>cds add xsuaa</code> and <code>cds add mta</code>?', options: ['Before every deployment', 'Once in a project\'s lifetime'], answer: 1,
      why: 'capire: these steps are required only once in a project\'s lifetime. After that, you can repeatedly deploy the application.' },
    { q: 'Your project has a <code>.env</code> file. Does <code>cds build</code> copy it into <code>gen/srv</code>?', options: ['Yes', 'No'], answer: 1,
      why: 'For security reasons the files <code>default-env.json</code> and <code>.env</code> are not copied into the deployment folder; neither is <code>node_modules</code>.' },
    { q: 'What does <code>cds up</code> run to assemble and deploy the app?', options: ['mbt build, then cf deploy', 'cf push only', 'cds deploy --to hana only'], answer: 0,
      why: 'cds up essentially automates <code>mbt build -t gen --mtar mta.tar</code> and <code>cf deploy gen/mta.tar -f</code>, after installing dependencies.' },
    { q: 'Where do you put landscape-specific settings such as the number of instances?', options: ['In mta.yaml, edited per landscape', 'In an MTA extension descriptor passed with --overlay'], answer: 1,
      why: 'Passing an MTA extension descriptor to <code>cds up</code> with <code>--overlay</code> keeps landscape-specific settings outside your base <code>mta.yaml</code>.' },
  ], { href: DEP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
