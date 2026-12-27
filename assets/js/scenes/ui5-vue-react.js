// Scene: a CAP project with a UI. cds add vue / cds add react puts a Vite app in app/<folder>,
// cds watch serves it, and the UI fetches data from CatalogService. A UI5 tooling project is
// served through the UI5 Dev Server plugin instead. Follows capire, guides/uis/vue-react,
// plugins/#ui5-dev-server, node.js/cds-server, get-started (tiny-sample) and get-started/get-help.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const VR = 'https://cap.cloud.sap/docs/guides/uis/vue-react';
const UI5 = 'https://cap.cloud.sap/docs/plugins/#ui5-dev-server';
const SRV = 'https://cap.cloud.sap/docs/node.js/cds-server';

const MODEL = `service CatalogService {
  entity Books {
    key ID:Integer; title:String; author:String;
  }
}`;
const SERVER = `if (o.static)    app.use (express.static (o.static))  //> defaults to ./app
if (o.favicon)   app.use ('/favicon.ico', o.favicon)  //> if none in ./app
if (o.index)     app.get ('/',o.index)                //> if none in ./app and not in prod`;

function terminal(v) {
  const L = ['cds init bookshop --add nodejs,tiny-sample && code bookshop', ''];
  if (v.fw === 'vue' || v.fw === 'react') L.push(`cds add ${v.fw}${v.into ? ` --into ${v.into}` : ''}${v.ts ? ' --ts' : ''}`);
  else if (v.fw === 'ui5') L.push('# a UI5 tooling project in app/, with the', '# cds-plugin-ui5 plugin (UI5 Dev Server)');
  else L.push('# no UI added');
  L.push('', 'cds watch');
  return L.join('\n');
}
const FW = { vue: 'Vue.js', react: 'React', ui5: 'UI5', none: 'no UI' };

const ACTORS = [
  { id: 'br', kind: 'browser', title: 'Browser', sub: 'port 4004', outCaption: 'Requests', inCaption: 'Gets', grow: 1, min: 200,
    info: { what: 'Your browser, opening the app served by <code>cds watch</code>, and the UI in it fetching data from the service.',
      like: 'A customer walking into the shop and asking for things.',
      capire: 'Besides Fiori UIs, CAP services can be consumed from any UI frontends using standard AJAX requests.', href: 'https://cap.cloud.sap/docs/get-started/bookshop#vue-js-uis' } },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'cds watch', grow: 2.7,
    info: { what: 'The server <code>cds watch</code> starts. It serves the static files of your <code>app</code> folder, the generic index page in development, plugin middlewares such as the UI5 Dev Server, and your services.',
      like: 'A shop with a shop window, a counter for special orders, and a stockroom.',
      capire: 'The built-in <code>server.js</code> constructs an express.js app, and bootstraps all CAP services using <code>cds.connect</code> and <code>cds.serve</code>.', href: `${SRV}#built-in-server-js` },
    stations: [
      { id: 'static', title: 'app/', code: 'static, index.html', does: 'Serves files and the welcome page',
        info: { what: 'Static resources come from <code>./app</code> by default. At <code>/</code>, a custom <code>index.html</code> in <code>app/</code> wins; otherwise CAP serves a generic welcome page, but not in production.',
          like: 'The shop window: your own display if you set one up, otherwise a standard one.',
          capire: 'Unless replaced by a custom <code>index.html</code> in the <code>app/</code> folder, CAP serves a generic welcome page at the root of the server.', code: SERVER, href: 'https://cap.cloud.sap/docs/get-started/bookshop#generic-index-html' } },
      { id: 'ui5', title: 'UI5 Dev Server', code: 'cds-plugin-ui5', does: 'Serves UI5 tooling projects',
        info: { what: 'A CDS server plugin that integrates UI5 tooling-based projects (UI5 freestyle or Fiori elements) via the UI5 tooling express middlewares, transpiling TypeScript to JavaScript on the fly.',
          like: 'A tailor at the counter who alters the clothes as you ask for them.',
          capire: 'It allows you to serve dynamic UI5 resources, including TypeScript implementations for UI5 controls, which get transpiled to JavaScript by the plugin automatically.', href: UI5 } },
      { id: 'cat', title: 'CatalogService', code: '/odata/v4/catalog', does: 'Serves Books over OData',
        info: { what: 'The tiny sample\'s service, served at <code>/odata/v4/catalog</code>. The UI calls it like any other client.',
          like: 'The stockroom behind the counter.',
          capire: 'Your first CAP service is up and running, with automatically bootstrapped in-memory database, and a full-fledged OData service.', code: MODEL, href: 'https://cap.cloud.sap/docs/get-started/' } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite, in memory', grow: 1.3, min: 250, inCaption: 'Query', outCaption: 'Rows',
    info: { what: 'The in-memory SQLite database <code>cds watch</code> bootstraps. The tiny sample brings no data, so <code>Books</code> is empty.',
      like: 'An empty shelf, waiting for books.',
      capire: '[cds] - connect to db &gt; sqlite { url: \':memory:\' }', href: 'https://cap.cloud.sap/docs/get-started/' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'author'], rows: [],
      info: { what: 'The <code>Books</code> entity of <code>CatalogService</code>, with no rows yet.', like: 'An empty shelf.' } } },
];

function simulate(v) {
  if (!FW[v.fw]) throw new LabError('Pick a UI.');
  const into = String(v.into ?? '').trim();
  if (into && !/^[\w-]+$/.test(into)) throw new LabError('Give --into a plain folder name, like catalog. It becomes app/<name>.');
  const vv = { ...v, into };
  const folder = v.fw === 'vue' || v.fw === 'react' ? (into ? `app/${into}` : 'app/') : (v.fw === 'ui5' ? 'app/' : '');
  const setup = v.fw === 'none' ? 'no UI' : `${FW[v.fw]} in ${folder}${v.ts && v.fw !== 'ui5' ? ', TypeScript' : ''}`;
  const S = [];
  const t = (x = {}) => ({ db: { rows: [], empty: 'No rows', ...x } });
  const g = folder ? { br: { title: 'project', lines: [setup, ...(vv.indexHtml ? ['app/index.html'] : [])] } } : {};
  const reqs = { '/': 'GET /', service: 'GET /odata/v4/catalog/Books', ui5res: 'GET a UI5 control (.js)' };
  if (!reqs[v.req]) throw new LabError('Pick a request.');
  if (v.req === 'ui5res' && v.fw !== 'ui5') throw new LabError('A UI5 control in TypeScript is served by the UI5 Dev Server plugin, for UI5 tooling-based projects. Pick UI5 as the UI.');
  if (v.fw === 'ui5' && (into || v.ts)) throw new LabError('--into and --ts are options of cds add vue and cds add react. capire doesn\'t describe a cds add command for UI5 projects.');
  S.push({ at: 'br', ghosts: g, token: { title: 'request', meta: v.production ? 'production' : 'cds watch', pill: v.req === 'service' ? 'GET Books' : (v.req === '/' ? 'GET /' : 'GET .js'), lines: [reqs[v.req]] }, tables: t(), file: 'term', code: ['cds watch'],
    cap: v.req === '/' ? 'You open <code>http://localhost:4004</code> to see your running applications.' : (v.req === 'service' ? 'The UI asks <code>CatalogService</code> for books, with a standard AJAX request.' : 'The browser loads a UI5 control that you wrote in TypeScript.'),
    simple: v.req === '/' ? 'You open the app\'s address in the browser.' : (v.req === 'service' ? 'The page asks the server for the list of books.' : 'The page asks for a piece of UI5 code.') });

  if (v.req === '/') {
    let out, cap, simple, ok = true;
    if (vv.indexHtml) {
      out = '200: your app/index.html'; cap = 'There is a custom <code>index.html</code> in the <code>app/</code> folder, so it replaces the generic welcome page.'; simple = 'Your own front page is shown.';
    } else if (v.production && !v.index) {
      out = '404 Cannot GET /'; ok = false; cap = 'For security reasons, the index page is not served in production, so <code>/</code> answers <code>404 Cannot GET /</code>.'; simple = 'In production, there is no welcome page.';
    } else {
      out = '200: generic index.html'; cap = v.production ? 'With <code>cds.server.index: true</code>, the generic index page is served even in production. Do this only in production-like test environments, for example for deployed PoCs, never in real production.' : 'There\'s no <code>index.html</code> in <code>app/</code>, so CAP serves its generic welcome page. Explore the listed endpoints and links.';
      simple = 'CAP shows its own welcome page with links.';
    }
    S.push({ at: 'static', ghosts: g, dim: ['ui5', 'cat'], notes: { static: ok ? 'Answers' : 'Not in production' }, token: { title: ok ? 'index.html' : 'response', meta: vv.indexHtml ? 'app/index.html' : 'generic', pill: ok ? 'index' : '404', lines: [out.replace(/^\d+: /, '')], em: [0] }, tables: t(), file: 'server', code: vv.indexHtml ? [1] : [3],
      cap, simple });
    S.push({ at: 'br:back', route: 'direct', ghosts: g, dim: ['ui5', 'cat'], token: { title: 'page', meta: ok ? '200' : '404', pill: ok ? '200' : '404', lines: [out] }, tables: t(), file: 'server', code: [],
      cap: ok ? (vv.indexHtml ? 'The browser shows your page.' : 'The browser shows the generic page.') : 'This also means you cannot use the <code>/</code> path as a health status indicator.',
      simple: ok ? 'The page appears.' : 'The browser says "not found".' });
    return { steps: S, outcome: `${out} | ${setup}`, term: terminal(vv) };
  }
  if (v.req === 'ui5res') {
    S.push({ at: 'ui5', ghosts: g, dim: ['static', 'cat'], notes: { ui5: 'Transpiles' }, token: { title: 'UI5 tooling', meta: 'middleware', pill: 'TS to JS', lines: ['MyControl.ts', 'transpiled to', 'JavaScript'], em: [2] }, tables: t(), file: 'term', code: [3, 4],
      cap: 'The UI5 Dev Server serves dynamic UI5 resources, including TypeScript implementations for UI5 controls, which get transpiled to JavaScript by the plugin automatically.',
      simple: 'The plugin turns your TypeScript into JavaScript as it is asked for.' });
    S.push({ at: 'br:back', route: 'direct', ghosts: g, dim: ['static', 'cat'], token: { title: 'response', meta: '200', pill: '200', lines: ['MyControl.js'] }, tables: t(), file: 'term', code: [],
      cap: 'The browser gets JavaScript; you never ran a separate build.', simple: 'The browser gets code it can run.' });
    return { steps: S, outcome: `200: TypeScript served as JavaScript | ${setup}`, term: terminal(vv) };
  }
  // service call
  S.push({ at: 'cat', ghosts: g, dim: ['static', 'ui5'], token: { title: 'req', meta: 'OData', pill: 'READ Books', lines: [['event', "'READ'"], ['target', 'Books']] }, tables: t(), file: 'model', code: [2, 3],
    cap: '<code>CatalogService</code> is served at <code>/odata/v4/catalog</code> and handles the request generically.', simple: 'The service takes the order.' });
  S.push({ at: 'db', ghosts: g, dim: ['static', 'ui5'], token: { title: 'SQL', meta: 'sqlite', pill: 'SELECT', lines: ['SELECT ID, title, author', 'FROM Books'] }, tables: t({ empty: 'No rows: the tiny sample has no data' }), file: 'model', code: [3],
    cap: 'The query goes to the in-memory SQLite database. The tiny sample has no data, so the table is empty.', simple: 'The shelf is checked. It\'s empty.' });
  S.push({ at: 'db:back', ghosts: g, dim: ['static', 'ui5'], token: { title: 'rows', meta: '0', pill: '[]', lines: ['[]'] }, tables: t({ empty: 'No rows: the tiny sample has no data' }), file: 'model', code: [],
    cap: 'No rows come back.', simple: 'Nothing comes back.' });
  S.push({ at: 'br:back', ghosts: g, dim: ['static', 'ui5'], token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['{ value: [] }'] }, tables: t({ empty: 'No rows: the tiny sample has no data' }), file: 'model', code: [],
    cap: `The ${v.fw === 'none' ? 'client' : `${FW[v.fw]} app`} gets an empty list in JSON. Add initial data to see books.`, simple: 'The page gets an empty list.' });
  return { steps: S, outcome: `200: Books from CatalogService | ${setup}`, term: terminal(vv) };
}

const DEFAULTS = { fw: 'vue', into: 'catalog', ts: false, req: '/', indexHtml: false, production: false, index: false };
const SCEN = {
  index: { ...DEFAULTS },
  data: { ...DEFAULTS, req: 'service' },
  single: { ...DEFAULTS, fw: 'react', into: '', indexHtml: true },
  ui5: { ...DEFAULTS, fw: 'ui5', into: '', req: 'ui5res' },
  prod: { ...DEFAULTS, production: true },
};
const PRESETS = [
  { label: 'Vue in app/catalog, open /', values: {}, expect: '200: generic index.html | Vue.js in app/catalog', note: 'No app/index.html: generic welcome page.' },
  { label: 'React in app/catalog, TypeScript', values: { fw: 'react', ts: true }, expect: '200: generic index.html | React in app/catalog, TypeScript', note: 'cds add react --into catalog --ts' },
  { label: 'Vue fetches Books', values: { req: 'service' }, expect: '200: Books from CatalogService | Vue.js in app/catalog', note: 'An AJAX request to /odata/v4/catalog.' },
  { label: 'Single UI in app/', values: { fw: 'react', into: '', indexHtml: true }, expect: '200: your app/index.html | React in app/', note: 'A custom index.html replaces the welcome page.' },
  { label: 'UI5 TypeScript control', values: { fw: 'ui5', into: '', req: 'ui5res' }, expect: '200: TypeScript served as JavaScript | UI5 in app/', note: 'UI5 Dev Server transpiles it.' },
  { label: 'Production, open /', values: { production: true }, expect: '404 Cannot GET / | Vue.js in app/catalog', note: 'No generic index page in production.' },
];

export function mountUi5VueReact(stage) {
  const choices = stage.querySelector('#ui-choices');
  const flow = new Flow(stage.querySelector('#ui-flow'), { actors: ACTORS, label: 'A browser request through the CAP server to the UI files or the service' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#ui-code'), [
    { id: 'term', label: 'terminal', lang: 'text', code: S.index.term },
    { id: 'model', label: 'srv/cat-service.cds', lang: 'cds', code: MODEL },
    { id: 'server', label: 'built-in server.js', lang: 'js', code: SERVER },
  ], { label: 'Setup, model and server' });
  let run = S.index;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Serving UIs' });
  const load = (r) => { run = r; code.setCode('term', r.term); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Switch the UI framework and see what is served',
    intro: 'Pick Vue.js, React or a UI5 project, the folder and TypeScript, then a request. The terminal tab shows the command, the flow what answers.',
    fields: [
      { id: 'fw', label: 'UI', type: 'select', options: [['vue', 'Vue.js: cds add vue'], ['react', 'React: cds add react'], ['ui5', 'UI5 project with cds-plugin-ui5'], ['none', 'No UI']] },
      { id: 'into', label: '<code>--into</code> folder', type: 'text', hint: 'Empty: the Vite app sits directly in app/' },
      { id: 'ts', label: '<code>--ts</code>: TypeScript app', type: 'toggle' },
      { id: 'req', label: 'Request', type: 'select', options: [['/', 'GET /'], ['service', 'GET /odata/v4/catalog/Books'], ['ui5res', 'GET a UI5 control written in TypeScript']] },
      { id: 'indexHtml', label: '<code>app/index.html</code> exists', type: 'toggle' },
      { id: 'production', label: '<code>NODE_ENV=production</code>', type: 'toggle' },
      { id: 'index', label: '<code>cds.server.index: true</code>', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="index"]').click(); },
    challenges: [
      { id: 'ui-react', title: 'A TypeScript React app in app/books',
        task: 'Set up a React app written in TypeScript in <code>app/books</code>, and open <code>/</code>.',
        start: {}, outcome: '200: generic index.html | React in app/books, TypeScript',
        hint: '<code>cds add react</code> has two options for this.', solution: { fw: 'react', into: 'books', ts: true },
        done: '<code>cds add react --into books --ts</code>: <code>--into</code> names the app folder in <code>app/</code>, and <code>--ts</code> generates a TypeScript app.' },
      { id: 'ui-poc', title: 'Welcome page for a PoC',
        task: 'Your deployed PoC runs with <code>NODE_ENV=production</code> and shows <code>404 Cannot GET /</code>. Show the generic index page anyway.',
        start: { production: true }, outcome: '200: generic index.html | Vue.js in app/catalog',
        check: (v) => (v.production && !v.indexHtml ? true : 'Keep production on, and no app/index.html.'),
        hint: 'There is a config option to activate it explicitly.', solution: { production: true, index: true },
        done: 'Set <code>cds.server.index: true</code> to activate the generic index page in production-like test environments, for example for deployed PoCs. You must not do this in real production environments.' },
      { id: 'ui-ui5', title: 'Serve a UI5 control written in TypeScript',
        task: 'The browser asks for a UI5 control you wrote in TypeScript. Make the server deliver it as JavaScript.',
        start: { req: 'ui5res', fw: 'none', into: '' }, outcome: '200: TypeScript served as JavaScript | UI5 in app/',
        hint: 'Which plugin integrates UI5 tooling-based projects?', solution: { req: 'ui5res', fw: 'ui5', into: '', ts: false },
        done: 'The UI5 Dev Server, <code>cds-plugin-ui5</code>, serves dynamic UI5 resources, including TypeScript implementations for UI5 controls, transpiled to JavaScript automatically.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>cds add vue --into catalog</code> create?', options: ['A Vue.js app in app/catalog', 'A Vue.js service in srv/'], answer: 0,
      why: '<code>--into</code> is the name of the app folder in <code>app/</code>: <code>catalog</code> becomes <code>app/catalog</code>.' },
    { q: 'You omit <code>--into</code>. Where does the Vite app go?', options: ['Directly in app/', 'In app/vue'], answer: 0,
      why: 'Omit <code>--into</code> for a single-UI scenario where the Vite app sits directly in <code>app/</code>.' },
    { q: 'Does <code>cds add</code> support Svelte?', options: ['Yes', 'Not for now'], answer: 1,
      why: 'Other popular UI libraries like Svelte could follow the same pattern but don\'t have <code>cds add</code> support for now.' },
    { q: 'What does the UI5 Dev Server do with a UI5 control written in TypeScript?', options: ['Rejects it', 'Transpiles it to JavaScript automatically'], answer: 1,
      why: 'It allows you to serve dynamic UI5 resources, including TypeScript implementations for UI5 controls, which get transpiled to JavaScript by the plugin automatically.' },
  ], { href: VR });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ui-flow'));
  }
  return { flow, player };
}
