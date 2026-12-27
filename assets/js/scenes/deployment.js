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

const ACTORS = [
  { id: 'src', kind: 'app', title: 'Your terminal', sub: 'bookshop project', outCaption: 'Runs a command', inCaption: 'Log output', grow: 0.9, min: 190 },
  { id: 'tools', kind: 'service', title: 'CAP and MTA tools', sub: '@sap/cds-dk, mbt', grow: 2.9, stations: [
    { id: 'add', title: 'cds add', code: 'once per project' },
    { id: 'build', title: 'cds build', code: 'writes gen/' },
    { id: 'mbt', title: 'mbt build', code: 'writes the .mtar' },
  ] },
  { id: 'cf', kind: 'db', title: 'Cloud Foundry space', sub: 'SAP BTP, cf target', grow: 1.6, min: 280, inCaption: 'cf deploy', outCaption: 'Deploy log',
    table: { name: 'Apps and services', key: 'name', columns: ['name', 'kind', 'instances'], rows: [] } },
];

const ROWS = [
  { name: 'bookshop-srv', kind: 'app', instances: '1' },
  { name: 'bookshop-db', kind: 'HDI container', instances: '' },
  { name: 'bookshop-auth', kind: 'xsuaa', instances: '' },
];

const TWO = ROWS.map((r) => (r.name === 'bookshop-srv' ? { ...r, instances: '2' } : r));

const FILES = { title: 'Project files', lines: ['package.json', 'mta.yaml', 'xs-security.json'] };
const GEN = { title: 'gen/', lines: ['gen/srv/', 'gen/db/'] };
const MTAR = { title: 'Archive', lines: ['gen/mta.tar'] };

const empty = (x = {}) => ({ cf: { rows: [], empty: 'Nothing deployed yet', ...x } });
const full = (x = {}) => ({ cf: { rows: ROWS, ...x } });

function steps(k) {
  const S = [];
  if (k === 'prepare') {
    S.push({ at: 'src', token: { title: 'cds add', meta: 'once', pill: 'cds add', lines: ['cds add hana', 'cds add xsuaa', 'cds add mta'] }, tables: empty(), dim: ['build', 'mbt'], file: 'term', code: [1, 2, 3],
      cap: 'You developed with SQLite and mocked authentication. The <code>cds add &lt;facets&gt;</code> command configures the production-grade services and adds their dependencies to your <code>package.json</code>.' });
    S.push({ at: 'add', token: { title: 'cds add hana', meta: 'database', pill: 'hana', lines: [['package.json', '@cap-js/hana'], 'deployment resources updated'], em: [0] }, tables: empty(), dim: ['build', 'mbt'], notes: { add: 'hana' }, file: 'term', code: [1],
      cap: '<code>cds add hana</code> does the equivalent of <code>npm add @cap-js/hana</code>, and in addition cares for updating <code>mta.yaml</code> and other deployment resources.' });
    S.push({ at: 'add', token: { title: 'cds add xsuaa', meta: 'authentication', pill: 'xsuaa', lines: [['writes', 'xs-security.json'], ['resource', 'bookshop-auth'], ['service', 'xsuaa, application']], em: [0] }, tables: empty(), dim: ['build', 'mbt'], notes: { add: 'xsuaa' }, file: 'mta', code: ['- name: bookshop-auth', 'service: xsuaa', 'service-plan: application'],
      cap: '<code>cds add xsuaa</code> configures XSUAA-based authentication and generates <code>xs-security.json</code>, with roles and scopes derived from the authorization annotations in your model. It adds the service instance <code>bookshop-auth</code> and binds the app to it.' });
    S.push({ at: 'add', token: { title: 'cds add mta', meta: 'descriptor', pill: 'mta', lines: [['writes', 'mta.yaml'], 'modules and services'] }, tables: empty(), dim: ['build', 'mbt'], notes: { add: 'mta' }, file: 'mta', code: ['modules:', 'resources:'],
      cap: '<code>cds add mta</code> adds the <code>mta.yaml</code> deployment descriptor, which configures the modules and services for the Cloud MTA Build Tool.' });
    S.push({ at: 'src:back', route: 'direct', ghosts: { add: FILES }, token: { title: 'done', meta: 'once', pill: 'ready', lines: ['required only once', "in a project's lifetime"] }, tables: empty(), dim: ['build', 'mbt'], file: 'term', code: [1, 2, 3],
      cap: 'These steps are required only once in a project\'s lifetime. With that done, you can repeatedly deploy the application.' });
    return S;
  }
  if (k === 'build') {
    const ghosts = { add: FILES };
    S.push({ at: 'src', ghosts, token: { title: 'cds build', meta: 'production', pill: 'cds build', lines: ['cds build --production'] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: '<code>cds build</code> runs as part of <code>mbt build</code> in <code>cds up</code>, but you can also run it standalone to inspect what is generated for production.' });
    S.push({ at: 'build', ghosts, token: { title: 'build tasks', meta: 'from your config', pill: 'tasks', lines: [['hana', 'HDI artifacts'], ['nodejs', 'Node.js app']], em: [0, 1] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: 'Build tasks are derived from the CDS configuration and project context. They compile your CDS sources from <code>db/</code>, <code>srv/</code> and <code>app/</code> and create the required artifacts.' });
    S.push({ at: 'build', ghosts, token: { title: 'gen/db', meta: 'for HDI', pill: 'gen/db', lines: ['gen/db/src/gen/', '  sap.capire.bookshop', '  .Books.hdbtable', '  .Books_texts.hdbtable', '  …'] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: 'For SAP HANA, it generates the deployment artifacts expected by HDI: <code>.hdbtable</code> files for entities, <code>.hdbview</code> files for views, <code>.hdbtabledata</code> files for CSV content, and more.' });
    S.push({ at: 'build', ghosts, token: { title: 'gen/srv', meta: 'self-contained', pill: 'gen/srv', lines: ['gen/srv/', '  sources from srv/', '  .cdsrc.json, .npmrc', 'not: node_modules,', '  .env, default-env.json'], em: [3, 4] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: 'For Node.js, relevant source files are copied into <code>gen</code>, which makes it self-contained and ready for deployment. <code>node_modules</code> is not copied, and for security reasons neither are <code>default-env.json</code> and <code>.env</code>.' });
    S.push({ at: 'src:back', route: 'direct', ghosts: { ...ghosts, build: GEN }, token: { title: 'log', meta: 'cds build', pill: 'done', lines: ['[cds] - done >', 'wrote output to:', '  gen/db/src/gen/…'] }, tables: empty(), dim: ['mbt'], file: 'term', code: [5],
      cap: 'The log lists every file written. Nothing has left your machine yet: that is <code>cds up</code>\'s job.' });
    return S;
  }
  if (k === 'up') {
    const ghosts = { add: FILES };
    S.push({ at: 'src', ghosts, token: { title: 'cds up', meta: 'build and deploy', pill: 'cds up', lines: ['cds up', ['after', 'cf login'], ['and', 'npm install …']], em: [0] }, tables: empty(), file: 'term', code: [7, 8, 9],
      cap: 'Logged in to Cloud Foundry and with your dependencies frozen in <code>package-lock.json</code>, you build and deploy with <code>cds up</code>. It first installs app dependencies.' });
    S.push({ at: 'build', ghosts, dim: ['add'], notes: { add: 'Done once before' }, token: { title: 'cds build', meta: 'inside mbt build', pill: 'cds build', lines: ['gen/srv/', 'gen/db/src/gen/…'] }, tables: empty(), file: 'up', code: ['mbt build'],
      cap: '<code>cds up</code> runs <code>mbt build</code>, and <code>cds build</code> already runs as part of it, producing <code>gen/srv</code> and <code>gen/db</code>.' });
    S.push({ at: 'mbt', ghosts: { ...ghosts, build: GEN }, dim: ['add'], notes: { add: 'Done once before' }, token: { title: 'mbt build', meta: 'assembly', pill: 'mta.tar', lines: ['mbt build -t gen', '  --mtar mta.tar', ['writes', 'gen/mta.tar']], em: [2] }, tables: empty(), file: 'up', code: ['mbt build'],
      cap: 'The Cloud MTA Build Tool assembles the modules and services from <code>mta.yaml</code> into one archive, <code>gen/mta.tar</code>.' });
    S.push({ at: 'cf', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'cf deploy', meta: 'MTA archive', pill: 'cf deploy', lines: ['cf deploy gen/mta.tar -f'] }, tables: empty({ empty: 'Deploying…' }), file: 'up', code: ['cf deploy'],
      cap: '<code>cf deploy</code> sends the archive to the space you targeted with <code>cf target</code>. This process can take some minutes.' });
    S.push({ at: 'cf', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'deployed', meta: 'from mta.yaml', pill: '3 created', lines: ['app and service', 'instances created'] }, tables: full({ fresh: ROWS.map((r) => r.name) }), file: 'mta', code: ['- name: bookshop-srv', '- name: bookshop-auth'],
      cap: 'The modules and resources of <code>mta.yaml</code> appear in your space: the <code>bookshop-srv</code> app, its SAP HANA HDI container and the <code>bookshop-auth</code> XSUAA instance.' });
    S.push({ at: 'cf:back', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'log', meta: 'cf deploy', pill: 'started', lines: ['Application "bookshop"', 'started and available at', '"[org]-[space]-bookshop', '  .<landscape-domain>.com"'] }, tables: full({ hi: ['bookshop-srv'] }), file: 'up', code: ['cf deploy'],
      cap: 'The deployment finally logs the URL of the App Router, the entry point of your application.' });
    S.push({ at: 'src:back', ghosts: { ...ghosts, build: GEN, mbt: MTAR }, dim: ['add'], token: { title: 'deployed', meta: 'cds up', pill: 'done', lines: ['see the apps in the', 'SAP BTP cockpit'] }, tables: full(), file: 'term', code: [9],
      cap: 'Visit the Applications section of your SAP BTP cockpit to see the deployed apps. For a multitenant app, subscribe a tenant first.' });
    return S;
  }
  // overlay
  const ghosts = { add: FILES, build: GEN, mbt: MTAR };
  S.push({ at: 'src', ghosts, token: { title: 'cds up', meta: '--overlay', pill: 'cds up', lines: ['cds up --overlay', '  .deploy/eu10-prod.mtaext'] }, tables: full(), file: 'term', code: [10],
    cap: 'The app is deployed with one instance. For a production landscape, you pass an MTA extension descriptor to <code>cds up</code> with <code>--overlay</code>.' });
  S.push({ at: 'mbt', route: 'direct', ghosts, dim: ['add', 'build'], token: { title: 'eu10-prod.mtaext', meta: 'extends bookshop', pill: 'mtaext', lines: [['extends', 'bookshop'], ['bookshop-srv', ''], ['  instances', '2']], em: [2] }, tables: full(), file: 'ext', code: ['extends: bookshop', 'instances: 2'],
    cap: 'The extension descriptor keeps landscape-specific settings, such as scaling parameters, outside your base <code>mta.yaml</code>.' });
  S.push({ at: 'cf', ghosts, dim: ['add', 'build'], token: { title: 'cf deploy', meta: 'with overlay', pill: 'cf deploy', lines: ['bookshop-srv', ['instances', '2']] }, tables: { cf: { rows: TWO, hi: ['bookshop-srv'], old: { 'bookshop-srv': { instances: '1' } } } }, file: 'ext', code: ['instances: 2'],
    cap: 'Deployed with the overlay, <code>bookshop-srv</code> now runs two instances. The base <code>mta.yaml</code> is unchanged.' });
  S.push({ at: 'src:back', ghosts, dim: ['add', 'build'], token: { title: 'log', meta: 'cf deploy', pill: 'done', lines: ['bookshop-srv: 2 instances'] }, tables: { cf: { rows: TWO } }, file: 'ext', code: ['instances: 2'],
    cap: 'Keep one extension descriptor per landscape and pass the right one with <code>--overlay</code>.' });
  return S;
}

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

const CASES = ['prepare', 'build', 'up', 'overlay'];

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
  const S = Object.fromEntries(CASES.map((c) => [c, steps(c)]));
  let k = 'up';
  const code = codePanel(stage.querySelector('#dp-code'), [
    { id: 'term', label: 'terminal', lang: 'text', code: TERMINAL },
    { id: 'up', label: 'what cds up runs', lang: 'text', code: UP },
    { id: 'mta', label: 'mta.yaml', lang: 'text', code: MTA },
    { id: 'ext', label: 'eu10-prod.mtaext', lang: 'text', code: EXT },
  ], { label: 'Commands and deployment descriptors' });
  unmuteUrls(stage.querySelector('#dp-code'));
  keepLitInView(flow, host);
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'From project to Cloud Foundry' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
