// Scene: bootstrapping with cds.serve as an actor flow. Your server.js calls cds.serve;
// it takes the service definitions .from the model, resolves an implementation .with each,
// works out the mount point .at a path, and adds each provider as a router .in the express
// app (shown as a table of routes). On the way back the providers are cached in cds.services
// and returned. Calls, defaults and "served at" results are capire's (node.js/cds-serve).
// One simulate(cfg) drives both the scenario buttons and the lab.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-serve';
const filesFor = (c) => `srv/cat-service.cds    #> CDS model with service definition
${c.catJs ? 'srv/cat-service.js     #> service implementation used by default\n' : ''}srv/admin-service.cds  #> no .js file next to it`;

const APP_ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="3"/><path d="M4 11h24"/><path d="M9 16h14M9 21h9"/></svg>';

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'server.js', outCaption: 'Calls cds.serve', inCaption: 'Gets the providers', grow: 1.1, min: 210,
    info: { what: 'Your own <code>server.js</code>. It calls <code>cds.serve</code> to turn the services in your model into running providers and to mount them into an express app.',
      like: 'The manager who opens the shop in the morning: unlock, set up each counter, open the doors.',
      capire: 'Most commonly, you\'d use <code>cds.serve</code> in a custom file to add all the services to your express.js app as follows:',
      code: "const app = require('express')()\ncds.serve('all').in(app)\napp.listen()", href: `${CAPIRE}#cds-serve` } },
  { id: 'serve', kind: 'service', title: 'cds.serve', sub: '@sap/cds', grow: 2.7,
    info: { what: 'The function that builds service providers. Its fluent options <code>.from</code>, <code>.with</code>, <code>.at</code> and <code>.in</code> each have a default, so you rarely need them.',
      like: 'A shopfitter who reads the floor plan, puts staff at each counter, hangs the signs and opens the doors.',
      capire: 'Use <code>cds.serve()</code> to construct service providers from the service definitions in corresponding CDS models.', href: `${CAPIRE}#cds-serve` },
    stations: [
      { id: 'from', title: '.from', code: "model, './srv'", does: 'Loads the service definitions',
        info: { what: 'Where the service definitions come from: a model file, a folder, or an already parsed CSN.',
          like: 'The floor plan that says which counters the shop has.',
          capire: '<strong>If omitted</strong>, <code>\'./srv\'</code> is used as default.', href: `${CAPIRE}#from` } },
      { id: 'with', title: '.with', code: 'implementation', does: 'Picks the code for each service',
        info: { what: 'Which code implements each service: a function you pass, the <code>@impl</code> annotation, or a .js file next to the .cds file. Without any, the service gets only generic handlers.',
          like: 'Who works at each counter: your own trained staff, or the standard crew that knows the basics.',
          capire: '<strong>If omitted</strong>, an implementation is resolved from annotation <code>@impl</code>, if present, or from a <code>.js</code> file with the same basename as the CDS model, for example:',
          code: 'srv/cat-service.cds  #> CDS model with service definition\nsrv/cat-service.js   #> service implementation used by default', href: `${CAPIRE}#with` } },
      { id: 'at', title: '.at', code: 'mount path', does: 'Works out each service\'s path',
        info: { what: 'The URL path each service is served at. It follows from <code>.at</code>, or from <code>@path</code>, <code>@protocol</code> and the service name.',
          like: 'The sign over each counter that tells customers where to go.',
          capire: '<strong>If omitted</strong>, the mount point is determined from annotation <code>@path</code>, if present, or from the service\'s lowercase name, excluding trailing <em>Service</em>.',
          code: "service MyService @(path:'/cat'){...}  //> served at: /cat\nservice CatalogService {...}           //> served at: /catalog", href: `${CAPIRE}#at` } },
      { id: 'cache', title: 'cds.services', code: 'cache', lane: 'out', does: 'Keeps each provider for cds.connect',
        info: { what: 'Every provider that was built is kept in <code>cds.services</code>, so <code>cds.connect.to</code> finds it later by name.',
          like: 'The staff list on the office wall, so anyone can look up who runs which counter.',
          capire: 'The constructed service providers are cached in <code>cds.services</code>, which (a) makes them accessible to <code>cds.connect</code>, as well as (b) allows us to extend already constructed services through subsequent invocation of <code>cds.serve</code>.', href: `${CAPIRE}#cds-serve` } },
    ] },
  { id: 'app', kind: 'db', title: 'express app', sub: 'cds.app', grow: 1.6, min: 300, inCaption: 'Routers in', outCaption: 'Done',
    info: { what: 'The express.js web server. Each provider is added to it as a router, so requests to its path reach the service.',
      like: 'The shop\'s front door and hallway, with a door to each counter.',
      capire: 'Adds all service providers as routers to the given express app.', code: "const app = require('express')()\ncds.serve('all').in(app)\napp.listen()", href: `${CAPIRE}#in` },
    table: { name: 'routers', key: 'path', columns: ['path', 'service'], rows: [],
      info: { what: 'A picture of what is mounted: one row per path, and the service that answers there. It isn\'t a real data structure.',
        like: 'The building directory in the lobby: which door leads where.' } } },
];

const CAT_PATH = 'catalog'; // lowercase name, excluding trailing Service
const BASE = { odata: '/odata/v4', rest: '/rest' };
const PROTO_ANN = { odata: "@protocol: 'odata'", rest: "@protocol: 'rest'", graphql: "@protocol: 'graphql'", multi: "@protocol: ['odata', 'rest', 'graphql']", none: "@protocol: 'none'" };
const PROTO_NAME = { odata: 'OData V4', rest: 'REST', graphql: 'GraphQL' };

const annFor = (c) => [...(c.path ? [`@path: '${c.path}'`] : []), ...(c.protocol ? [PROTO_ANN[c.protocol]] : [])];
const cdsFor = (c) => ['// srv/cat-service.cds', ...annFor(c), 'service CatalogService {...}', '', '// srv/admin-service.cds', 'service AdminService {...}'].join('\n');
const callFor = (c) => `cds.serve('${c.service}')${c.at ? `.at('${c.at}')` : ''}${c.withFn ? '.with(srv => {...})' : ''}${c.inApp ? '.in(app)' : ''}`;
function serverFor(c) {
  const err = c.service === 'all' && (c.at || c.withFn);
  const call = callFor(c) + (err ? ' //> error' : '');
  return c.inApp ? `const app = require('express')()\n${call}\napp.listen()` : call;
}

// works out where CatalogService is served, following capire's @path / @protocol rules
function catalogPaths(c) {
  if (c.protocol === 'none') return [];
  const protos = c.protocol === 'multi' ? ['odata', 'rest', 'graphql'] : [c.protocol || 'odata'];
  const abs = c.path.startsWith('/');
  if (abs && protos.length > 1) throw new LabError('capire: using an absolute path will disallow serving the service at multiple protocols. It doesn\'t say what happens then, so pick one protocol, or a relative path.');
  if (c.path && protos.includes('graphql')) throw new LabError('capire\'s @path examples are for OData. A @path together with GraphQL isn\'t shown there, so it isn\'t modelled: clear @path or pick another protocol.');
  return protos.map((p) => ({ proto: p, path: p === 'graphql' ? '/graphql' : abs ? c.path : `${BASE[p]}/${c.path || CAT_PATH}` }));
}

function check(c) {
  if (!['all', 'CatalogService', 'AdminService'].includes(c.service)) throw new LabError('Serve all, CatalogService or AdminService.');
  if (c.path && !/^\/?[A-Za-z][\w/-]*$/.test(c.path)) throw new LabError('Use a simple path like browse or /browse for @path.');
  if (c.at && !/^\/[A-Za-z][\w/-]*$/.test(c.at)) throw new LabError('Give .at an absolute path like /cat, as in capire. Leave it empty to not call .at.');
  if (c.at && c.service === 'CatalogService' && c.protocol) throw new LabError('capire doesn\'t say how .at combines with a @protocol annotation. Clear one of them.');
}

function simulate(c) {
  check(c);
  const single = c.service !== 'all';
  const T = (rows, x = {}) => ({ app: { rows, empty: 'No routers yet', ...x } });
  const callLines = [`cds.serve('${c.service}')`, ...(c.at ? [`  .at('${c.at}')`] : []), ...(c.withFn ? ['  .with(srv => {...})'] : []), ...(c.inApp ? ['  .in(app)'] : [])];
  const tok = { title: 'cds.serve', meta: single ? 'one service' : "'all'", pill: `serve('${c.service}')`, lines: callLines };
  const g = { code: { ...tok, title: 'Called' } };
  const svcs = single ? [c.service] : ['CatalogService', 'AdminService'];
  const head = `cds.serve('${c.service}')`;
  const S = [];
  S.push({ at: 'code', token: tok, tables: T([]), file: 'server', code: [head],
    cap: single ? `Your code serves a single service, <code>${c.service}</code>${c.at ? ', and gives it a mount point with <code>.at</code>' : ''}.`
      : (c.at || c.withFn) ? `Your code tries to serve all services${c.at ? ' at one mount point' : ''}${c.withFn ? `${c.at ? ' and' : ''} with one implementation function` : ''}.`
        : 'Most commonly, you\'d use <code>cds.serve</code> in a custom file to add all the services to your express.js app.',
    simple: single ? `Your code asks to open just one counter: ${c.service}.` : 'Your code asks to open every service in the model.' });
  S.push({ at: 'from', token: { title: 'definitions', meta: "'./srv'", pill: './srv', lines: svcs.map((s) => `service ${s}`) }, ghosts: g, notes: { from: "'./srv' by default" }, tables: T([]), file: 'cds', code: svcs.map((s) => `service ${s}`),
    cap: `It reads the service definitions from the model. Without <code>.from</code>, <code>'./srv'</code> is used as default.${single ? ` Only <code>${c.service}</code> is wanted.` : ' Two services are found.'}`,
    simple: single ? `It looks in the srv folder and finds ${c.service}.` : 'It looks in the srv folder and finds two services.' });

  // .with and .at are only possible when constructing single services
  if (!single && c.at) {
    S.push({ at: 'at', token: { title: '.at', meta: "'all'", pill: '.at', lines: ['one path for', 'all services?'] }, ghosts: g, active: ['at'], notes: { at: 'Single services only' }, dim: ['with'], tables: T([]), file: 'server', code: [head],
      cap: '<code>.at (path)</code> is only possible when constructing single services.', simple: 'One sign for several counters isn\'t allowed: .at only works for one service.' });
    S.push({ at: 'code:back', route: 'direct', token: { title: 'error', meta: '//> error', pill: 'error', lines: callLines }, ghosts: g, dim: ['with', 'cache'], notes: { at: 'Refused' }, tables: T([]), file: 'server', code: [head],
      cap: `So <code>cds.serve('all').at('${c.at}')</code> ends in an error, and nothing is mounted.`, simple: 'So it stops with an error, and nothing opens.' });
    return { steps: S, outcome: 'Error: .at only for single services', code: c };
  }
  if (!single && c.withFn) {
    S.push({ at: 'with', token: { title: '.with', meta: "'all'", pill: '.with', lines: ['one function for', 'all services?'] }, ghosts: g, notes: { with: 'Single services only' }, tables: T([]), file: 'server', code: [head],
      cap: 'Like <code>.at</code>, <code>.with</code> is only possible when constructing single services: <code>cds.serve(\'all\') .with (srv=>{...})</code> is an error.', simple: 'One set of staff for every counter isn\'t allowed: .with only works for one service.' });
    S.push({ at: 'code:back', route: 'direct', token: { title: 'error', meta: '//> error', pill: 'error', lines: callLines }, ghosts: g, dim: ['at', 'cache'], notes: { with: 'Refused' }, tables: T([]), file: 'server', code: [head],
      cap: 'The call ends in an error, and nothing is mounted.', simple: 'So it stops with an error, and nothing opens.' });
    return { steps: S, outcome: 'Error: .with only for single services', code: c };
  }

  const implOf = (s) => (s === 'CatalogService' ? (c.withFn ? 'the .with function' : c.catJs ? 'srv/cat-service.js' : 'cds.ApplicationService') : 'cds.ApplicationService');
  const implLines = svcs.flatMap((s) => [[s, ''], `  ${implOf(s)}`]);
  const generic = svcs.filter((s) => implOf(s) === 'cds.ApplicationService');
  S.push({ at: 'with', token: { title: 'implementations', meta: '.with', pill: 'impl', lines: implLines, em: implLines.map((_, i) => (i % 2 ? i : -1)).filter((i) => i > 0) }, ghosts: g, notes: { with: c.withFn ? 'From .with' : 'Sibling .js, or generic' }, tables: T([]),
    file: c.withFn ? 'server' : 'files', code: c.withFn ? ['.with('] : svcs.includes('CatalogService') && c.catJs ? ['srv/cat-service.js'] : ['srv/admin-service.cds'],
    cap: (c.withFn ? '<code>.with</code> passes a function that adds event handlers to the service provider.' : 'Without <code>.with</code>, an implementation is resolved from <code>@impl</code>, if present, or from a .js file with the same basename as the CDS model.')
      + (generic.length ? ` ${generic.map((s) => `<code>${s}</code>`).join(' and ')} ${generic.length > 1 ? 'have' : 'has'} none, so ${generic.length > 1 ? 'each is' : 'it is'} served by an instance of <code>cds.ApplicationService</code>, which adds generic handlers.` : ''),
    simple: c.withFn ? 'It uses the function you gave as the service\'s own code.' : generic.length === svcs.length ? 'No service has its own code file, so each gets the standard built-in handlers.' : 'It finds the code file next to the model; a service without one gets the standard built-in handlers.' });

  const rows = [];
  let atCap, atSimple, atCode, atFile = 'cds';
  if (svcs.includes('CatalogService')) {
    if (single && c.at) { rows.push({ path: c.at, service: 'CatalogService' }); atCap = `<code>.at('${c.at}')</code> gives the mount point directly${c.path ? ', ahead of <code>@path</code>' : ''}.`; atSimple = `The sign says exactly what .at says: ${c.at}.`; atCode = [`.at('${c.at}')`]; atFile = 'server'; }
    else {
      const cp = catalogPaths(c);
      cp.forEach((x) => rows.push({ path: x.path, service: 'CatalogService' }));
      const ann = annFor(c);
      atCode = ann.length ? ann : ['service CatalogService'];
      if (c.protocol === 'none') { atCap = '<code>@protocol: \'none\'</code> treats <code>CatalogService</code> as internal: it gets no mount point.'; atSimple = 'CatalogService is marked internal, so it gets no door to the street.'; }
      else if (c.protocol === 'multi') { atCap = `Three protocols, three mount points for one service: ${cp.map((x) => `<code>${x.path}</code>`).join(', ')}. GraphQL needs the package <code>@cap-js/graphql</code>.`; atSimple = 'One service, three doors: one for each protocol.'; }
      else {
        const p = cp[0];
        const where = c.path.startsWith('/') ? `<code>@path: '${c.path}'</code> is absolute: <code>CatalogService</code> is served at <code>${p.path}</code>.`
          : c.path ? `<code>@path: '${c.path}'</code> is used as the mount point, under the protocol's path: <code>${p.path}</code>.`
            : p.proto === 'graphql' ? 'GraphQL is served at <code>/graphql</code>, through the package <code>@cap-js/graphql</code>.'
              : `No <code>@path</code>: the mount point is the service's lowercase name, excluding trailing <code>Service</code>.${c.protocol ? '' : ' Without <code>@protocol</code>, the default protocol is OData V4, at <code>/odata/v4</code>.'}`;
        atCap = `${where}${c.protocol && p.proto !== 'graphql' ? ` ${PROTO_NAME[p.proto]} is served at <code>${BASE[p.proto]}</code>.` : ''}`;
        atSimple = `The sign for CatalogService says ${p.path}.`;
      }
    }
  }
  if (svcs.includes('AdminService')) {
    if (single && c.at) { rows.push({ path: c.at, service: 'AdminService' }); atCap = `<code>.at('${c.at}')</code> gives the mount point directly.`; atSimple = `The sign says exactly what .at says: ${c.at}.`; atCode = [`.at('${c.at}')`]; atFile = 'server'; }
    else {
      rows.push({ path: '/odata/v4/admin', service: 'AdminService' });
      if (!svcs.includes('CatalogService')) { atCap = 'No annotations on <code>AdminService</code>: OData V4 by default, at its lowercase name without <code>Service</code>: <code>/odata/v4/admin</code>.'; atSimple = 'The sign for AdminService says /odata/v4/admin.'; atCode = ['service AdminService']; }
      else atCap += ' <code>AdminService</code> keeps its default, <code>/odata/v4/admin</code>.';
    }
  }
  S.push({ at: 'at', token: { title: 'mount points', meta: '.at', pill: rows[0]?.path ?? 'none', lines: rows.length ? rows.map((r) => r.path) : ['no mount point'] }, ghosts: g, notes: { at: single && c.at ? `'${c.at}' from .at` : 'From name, @path, @protocol' }, tables: T([]), file: atFile, code: atCode,
    cap: atCap, simple: atSimple });
  const into = c.inApp ? 'app' : 'cds.app';
  S.push({ at: 'app', token: { title: 'routers', meta: `${rows.length} added`, pill: `${rows.length} router${rows.length === 1 ? '' : 's'}`, lines: [`${rows.length} router${rows.length === 1 ? '' : 's'}`, `added to ${into}`] }, ghosts: g, active: ['at'], tables: T(rows, { fresh: rows.map((r) => r.path) }), file: 'server', code: [head],
    cap: c.inApp ? '<code>.in(app)</code> adds all service providers as routers to the given express app.' : 'Without <code>.in</code>: capire\'s declaration comments the default as <code>cds.app</code>, though its defaults table lists none. The picture adds the routers to <code>cds.app</code>.',
    simple: rows.length ? `Each door is fitted to the web server: ${rows.length} in all.` : 'There is no door to fit, so nothing is added to the web server.' });
  S.push({ at: 'cache', token: { title: 'cds.services', meta: `${svcs.length} cached`, pill: 'cds.services', lines: svcs.map((s) => `${s}: provider`) }, ghosts: g, notes: { cache: 'Cached for cds.connect' }, tables: T(rows), file: 'server', code: [head],
    cap: 'The constructed service providers are cached in <code>cds.services</code>, which makes them accessible to <code>cds.connect</code> and allows extending them through subsequent invocations of <code>cds.serve</code>.',
    simple: 'Each service is written on the staff list, so other code can find it by name later.' });
  S.push({ at: 'code:back', token: { title: 'returned', meta: 'providers', pill: 'providers', lines: single ? [c.service, '  provider'] : ['{ CatalogService,', '  AdminService }'] }, ghosts: g, tables: T(rows), file: 'server', code: c.inApp ? ['app.listen()'] : [head],
    cap: single ? `The call returns the constructed provider.${rows.length ? ` Requests to <code>${rows[0].path}</code> now reach <code>${c.service}</code>.` : ''}`
      : `The call returns the constructed providers, so you could pick them up by name.${c.inApp ? ' <code>app.listen()</code> starts serving the routes in the table.' : ''}`,
    simple: 'Your code gets the services back, and the doors are open.' });
  return { steps: S, outcome: rows.length ? `OK: ${rows.map((r) => r.path).join(', ')}` : 'OK: nothing mounted', code: c };
}

const DEF = { service: 'all', path: '', protocol: '', at: '', withFn: false, catJs: true, inApp: true };
const CASES = {
  plain: { ...DEF },
  rel: { ...DEF, path: 'browse' },
  abs: { ...DEF, path: '/browse' },
  multi: { ...DEF, protocol: 'multi' },
  single: { ...DEF, service: 'CatalogService', at: '/cat', inApp: false },
  error: { ...DEF, at: '/cat', inApp: false },
};

const PRESETS = [
  { label: 'All, defaults', values: {}, expect: 'OK: /odata/v4/catalog, /odata/v4/admin', note: 'Default protocol OData V4 at <code>/odata/v4</code>, then the lowercase name without <code>Service</code>.' },
  { label: "@path: 'browse'", values: { path: 'browse' }, expect: 'OK: /odata/v4/browse, /odata/v4/admin', note: 'A relative <code>@path</code> goes under the protocol\'s path.' },
  { label: "@path: '/browse'", values: { path: '/browse' }, expect: 'OK: /browse, /odata/v4/admin', note: 'An absolute <code>@path</code> is used as is.' },
  { label: "@protocol: 'rest'", values: { protocol: 'rest' }, expect: 'OK: /rest/catalog, /odata/v4/admin', note: 'REST is served at <code>/rest</code> by default.' },
  { label: "@protocol: 'none'", values: { protocol: 'none' }, expect: 'OK: /odata/v4/admin', note: '<code>@protocol: \'none\'</code> treats the service as internal, so only AdminService gets a route.' },
  { label: "One service .at('/cat')", values: { service: 'CatalogService', at: '/cat', inApp: false }, expect: 'OK: /cat', note: '<code>.at</code> sets the mount point of a single service directly.' },
  { label: "'all' with .at", values: { at: '/cat' }, expect: 'Error: .at only for single services', note: '<code>cds.serve(\'all\').at(\'/cat\') //&gt; error</code>, as in capire.' },
  { label: "'all' with .with", values: { withFn: true }, expect: 'Error: .with only for single services', note: '<code>cds.serve(\'all\') .with (srv=&gt;{...})  //&gt; error</code>, as in capire.' },
];

export function mountServe(stage) {
  const choices = stage.querySelector('#sv-choices');
  const host = stage.querySelector('#sv-flow');
  const flow = new Flow(host, { actors: ACTORS, label: 'cds.serve constructing and mounting service providers' });
  host.querySelector('[data-actor="app"] .fl-icon').innerHTML = APP_ICON;
  let k = 'plain';
  const code = codePanel(stage.querySelector('#sv-code'), [
    { id: 'server', label: 'server.js', lang: 'js', code: serverFor(CASES[k]) },
    { id: 'cds', label: 'srv/*.cds', lang: 'cds', code: cdsFor(CASES[k]) },
    { id: 'files', label: 'srv/', lang: 'text', code: filesFor(CASES[k]) },
  ], { label: 'Server, models and files' });
  const S = Object.fromEntries(Object.entries(CASES).map(([x, c]) => [x, simulate(c).steps]));
  let steps = S[k];
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Serving services' });
  const setFiles = (c) => { code.setCode('server', serverFor(c)); code.setCode('cds', cdsFor(c)); code.setCode('files', filesFor(c)); };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    steps = S[k];
    setFiles(CASES[k]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the call, the annotations and the files',
    intro: 'Pick what to serve, set the fluent options and the annotations on <code>CatalogService</code>, then run it. The routers table shows where each service ends up.',
    fields: [
      { id: 'service', label: 'cds.serve(…)', type: 'select', options: [['all', "'all'"], ['CatalogService', "'CatalogService'"], ['AdminService', "'AdminService'"]] },
      { id: 'at', label: '.at(path)', type: 'text', hint: 'Empty: not called. For one service, like /cat' },
      { id: 'path', label: '@path on CatalogService', type: 'text', hint: 'Empty, browse, or /browse' },
      { id: 'protocol', label: '@protocol on CatalogService', type: 'select', options: [['', 'none set'], ['odata', "'odata'"], ['rest', "'rest'"], ['graphql', "'graphql'"], ['multi', "['odata', 'rest', 'graphql']"], ['none', "'none' (internal)"]] },
      { id: 'withFn', label: 'Call <code>.with(srv =&gt; {...})</code>', type: 'toggle' },
      { id: 'catJs', label: '<code>srv/cat-service.js</code> exists', type: 'toggle' },
      { id: 'inApp', label: 'Call <code>.in(app)</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'sv-browse', title: 'Move CatalogService to /browse',
        task: 'Keep <code>cds.serve(\'all\')</code> without <code>.at</code>, and get <code>CatalogService</code> served at <code>/browse</code>.',
        start: {}, outcome: 'OK: /browse, /odata/v4/admin',
        check: (v) => (v.service !== 'all' ? 'Keep cds.serve(\'all\').' : String(v.at).trim() ? 'Don\'t call .at.' : true),
        hint: '<code>.at</code> is out. Which annotation sets the path, and what does a leading slash do?', solution: { path: '/browse' },
        done: 'Without <code>.at</code>, the mount point comes from <code>@path</code>. <code>@path: \'/browse\'</code> is absolute, so it is used as is.' },
      { id: 'sv-admin', title: 'Mount AdminService at /admin',
        task: '<code>cds.serve(\'all\').at(\'/admin\')</code> fails. Get <code>AdminService</code> mounted at <code>/admin</code> with <code>.at</code>.',
        start: { at: '/admin', inApp: false }, outcome: 'OK: /admin',
        check: (v) => (String(v.at).trim() === '/admin' ? true : 'Use .at(\'/admin\').'),
        hint: '<code>.at</code> is only possible when constructing single services.', solution: { service: 'AdminService', at: '/admin', inApp: false },
        done: '<code>cds.serve(\'AdminService\').at(\'/admin\')</code> constructs a single service, so <code>.at</code> may set its mount point.' },
      { id: 'sv-three', title: 'One service, three protocols',
        task: 'Serve <code>CatalogService</code> at <code>/odata/v4/catalog</code>, <code>/rest/catalog</code> and <code>/graphql</code> at once.',
        start: {}, outcome: 'OK: /odata/v4/catalog, /rest/catalog, /graphql, /odata/v4/admin',
        hint: 'One annotation takes a list of protocols.', solution: { protocol: 'multi' },
        done: '<code>@protocol: [\'odata\', \'rest\', \'graphql\']</code> serves the one service at three paths. GraphQL needs the open source package <code>@cap-js/graphql</code>.' },
    ],
    run: (v) => simulate({ ...v, path: String(v.path).trim(), at: String(v.at).trim() }),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setFiles(r.code);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="plain"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: '<code>service CatalogService {...}</code> has no annotations. Where is it served?', options: ['<code>/CatalogService</code>', '<code>/odata/v4/catalog</code>', '<code>/catalog/service</code>'], answer: 1,
      why: 'The default protocol is OData V4, served at <code>/odata/v4</code>, and the mount point is the service\'s lowercase name, excluding trailing <em>Service</em>.' },
    { q: 'What does <code>cds.serve(\'all\').at(\'/cat\')</code> do?', options: ['Serves every service under /cat', 'Ends in an error'], answer: 1,
      why: '<code>.at</code> is only possible when constructing single services. capire marks this exact line with <code>//&gt; error</code>.' },
    { q: 'What is the difference between <code>@path: \'browse\'</code> and <code>@path: \'/browse\'</code>?', options: ['None', 'The first goes under the protocol path, the second is used as is'], answer: 1,
      why: '<code>@path: \'browse\'</code> serves at <code>/odata/v4/browse</code>, <code>@path: \'/browse\'</code> at <code>/browse</code>. An absolute path disallows serving at multiple protocols.' },
    { q: 'AdminService has no .js file and no <code>@impl</code>. What implements it?', options: ['Nothing: it isn\'t served', 'An instance of cds.ApplicationService'], answer: 1,
      why: 'Without a custom implementation, <code>cds.serve</code> creates instances of <code>cds.ApplicationService</code>, which add the generic handlers.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
