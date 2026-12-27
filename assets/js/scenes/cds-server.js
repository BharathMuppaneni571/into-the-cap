// Scene: the built-in server.js bootstrapping the bookshop. It creates the express app
// (bootstrap), loads the models (loaded), connects the database (connect), serves all
// services (serving, served) and starts listening (listening). Code, events, defaults and
// log lines follow capire, node.js/cds-server (with get-started/bookshop for the log).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-server';

// capire's "Built-in server.js", verbatim
const BUILTIN = `const cds = require('@sap/cds')
module.exports = async function cds_server(options) {

  // prepare express app
  const o = { ...options, __proto__:defaults }
  const app = cds.app = o.app || require('express')()
  cds.emit ('bootstrap', app)

  // mount static resources and middlewares
  if (o.cors)      app.use (o.cors)                     //> if not in prod
  if (o.health)    app.get ('/health', o.health)
  if (o.static)    app.use (express.static (o.static))  //> defaults to ./app
  if (o.favicon)   app.use ('/favicon.ico', o.favicon)  //> if none in ./app
  if (o.index)     app.get ('/',o.index)                //> if none in ./app and not in prod

  // load and prepare models
  const csn = await cds.load('*') .then (cds.minify)
  cds.model = cds.compile.for.nodejs (csn)
  cds.emit ('loaded', cds.model)

  // connect to essential framework services
  if (cds.requires.db) cds.db = await cds.connect.to ('db') .then (_init)
  if (cds.requires.messaging)   await cds.connect.to ('messaging')

  // serve all services declared in models
  await cds.serve ('all') .in (app)
  await cds.emit ('served', cds.services)

  // start http server
  const port = o.port || process.env.PORT || 4004
  return app.server = app.listen (port)
}`;

const HANDLERS = {
  bootstrap: ["cds.on('bootstrap', app => {", '  // add your own middleware before any by cds are added', "  app.use(express.static(__dirname+'/srv/public'))", '})'],
  loaded: ["cds.on('loaded', model => { /* ... */ })"],
  connect: ["cds.on('connect', service => { /* ... */ })"],
  serving: ["cds.on('serving', service => { /* ... */ })"],
  served: ["cds.on('served', async (services) => {", '  const { CatalogService, db } = services', '})'],
  listening: ["cds.on('listening', ({ server, url }) => { /* ... */ })"],
};
const EVENTS = Object.keys(HANDLERS);
function customFor(o) {
  const on = EVENTS.filter((e) => o[`h_${e}`]);
  if (!on.length) return '// no ./server.js: cds serve uses the built-in one as is';
  const L = ["const cds = require('@sap/cds')", ...(o.h_bootstrap ? ["const express = require('express')"] : []), '// react on bootstrapping events...'];
  on.forEach((e) => L.push(...HANDLERS[e]));
  return L.join('\n');
}

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'cds watch', outCaption: 'Starts the server', inCaption: 'Server log', grow: 1.1, min: 200,
    info: { what: 'A CAP Node.js server process is usually started with <code>cds serve</code>, or its convenience variants <code>cds run</code> and <code>cds watch</code>. For deployment, without <code>@sap/cds-dk</code>, use the <code>cds-serve</code> binary of <code>@sap/cds</code>.',
      like: 'Turning the key in the shop door each morning.',
      capire: 'A Node.js CAP server process is usually started with the <code>cds serve</code> CLI command, with <code>cds run</code> and <code>cds watch</code> as convenience variants.',
      code: '{\n  "scripts": {\n    "start": "cds-serve"\n  }\n}', href: `${CAPIRE}#cli-command-cds-serve` } },
  { id: 'srv', kind: 'service', title: 'server.js', sub: 'built-in, plus your hooks', grow: 2.75,
    info: { what: 'The built-in <code>server.js</code> builds an express app and bootstraps all services with <code>cds.connect</code> and <code>cds.serve</code>. On the way it emits lifecycle events on the <code>cds</code> facade, which your own <code>./server.js</code> can listen to.',
      like: 'The morning opening routine: lights, stock, staff, doors. You can add your own steps between them.',
      capire: 'CAP Node.js servers are bootstrapped through a built-in <code>server.js</code> module, which can be accessed through <code>cds.server</code>. You can plug-in custom logic to the default bootstrapping choreography using a custom <code>server.js</code> in your project.', href: CAPIRE },
    stations: [
      { id: 'boot', title: 'bootstrap', code: 'express app', does: 'Creates the app and mounts middlewares',
        info: { what: 'The express app is created and <code>bootstrap</code> is emitted before any middleware or service is added. Then the built-in middlewares are mounted: CORS, <code>/health</code>, static files and the index page.',
          like: 'Unlocking the door and switching on the lights, before the counters open.',
          capire: 'A one-time event, emitted immediately after the express.js app has been created and before any middleware or CDS services are added to it.',
          code: "cds.on('bootstrap', app => {\n  // add your own middleware before any by cds are added\n  // for example, serve static resources incl. index.html\n  app.use(express.static(__dirname+'/srv/public'))\n})", href: `${CAPIRE}#bootstrap` } },
      { id: 'load', title: 'loaded', code: "cds.load('*')", does: 'Loads and compiles the models',
        info: { what: 'All models are loaded, minified and compiled for Node.js into <code>cds.model</code>. Then <code>loaded</code> is emitted.',
          like: 'Reading the floor plan of all counters.',
          capire: 'Emitted whenever a CDS model got loaded using <code>cds.load()</code>', href: `${CAPIRE}#loaded` } },
      { id: 'conn', title: 'connect', code: 'cds.db', does: 'Connects the database',
        info: { what: 'If a database is required, it is connected as <code>cds.db</code>, and messaging if required. Each service constructed through <code>cds.connect</code> emits <code>connect</code>.',
          like: 'Opening the storeroom.',
          capire: 'Emitted for each service constructed through <code>cds.connect</code>.', href: `${CAPIRE}#connect` } },
      { id: 'listen', title: 'listening', code: 'app.listen (port)', lane: 'out', does: 'Starts the HTTP server',
        info: { what: 'Once all services are served, <code>served</code> is emitted, and the server listens on <code>o.port</code>, <code>process.env.PORT</code> or 4004. Then <code>listening</code> is emitted.',
          like: 'Opening the doors to customers.',
          capire: 'A one-time event, emitted when the server has been started and is listening to incoming requests.',
          code: "cds.on('listening', ({ server, url }) => { /* ... */ })", href: `${CAPIRE}#listening` } },
    ] },
  { id: 'app', kind: 'db', title: 'express app', sub: 'cds.app', grow: 1.35, min: 250, inCaption: 'Services in', outCaption: 'Ready',
    info: { what: 'The express.js app constructed by the server implementation, available as <code>cds.app</code>. Middlewares and services are mounted on it in order.',
      like: 'The shop floor, with each door and counter in the order they were set up.',
      capire: 'The express.js <code>app</code> constructed by the server implementation.', href: `${CAPIRE}#cds-app` },
    table: { name: 'mounted, in order', key: 'path', columns: ['path', 'what'], rows: [],
      info: { what: 'What is mounted on the app, in the order it was added. A request is matched against them from top to bottom. This list is a picture, not a real data structure.', like: 'The order of doors a visitor passes.' } } },
];

function simulate(o) {
  const prod = o.profile === 'production';
  const port = String(o.port ?? '').trim();
  if (port && !/^\d{2,5}$/.test(port)) throw new LabError('Give PORT as a number, like 8080, or leave it empty.');
  const portUsed = port || '4004';
  const idx = !prod || o.index;
  const cmd = `${port ? `PORT=${port} ` : ''}${prod ? 'NODE_ENV=production cds-serve' : 'cds watch'}`;
  const ran = [];
  const steps = [];
  const rows = [];
  const tbl = (x = {}) => ({ app: { rows: rows.map((r) => ({ ...r })), empty: 'Nothing mounted yet', ...x } });
  const tok = { title: 'command', meta: prod ? 'production' : 'development', pill: 'start', lines: [cmd] };
  const g = { term: { ...tok, title: 'Started' } };
  steps.push({ at: 'term', token: tok, tables: tbl(), code: [], file: 'builtin',
    cap: `<code>${cmd}</code> starts the server. ${EVENTS.some((e) => o[`h_${e}`]) ? 'A project-local <code>./server.js</code> is loaded first, so its <code>cds.on()</code> handlers are registered before bootstrapping.' : 'There is no custom <code>./server.js</code>, so the built-in one runs as is.'}`,
    simple: 'You start the server from the terminal.' });
  // bootstrap
  const fresh1 = [];
  if (o.h_bootstrap) { rows.push({ path: '(all)', what: 'static srv/public, yours' }); fresh1.push('(all)'); ran.push('bootstrap'); }
  if (!prod) { rows.push({ path: '(cors)', what: 'CORS middleware' }); fresh1.push('(cors)'); }
  rows.push({ path: '/health', what: 'health check' }); fresh1.push('/health');
  rows.push({ path: '(static)', what: 'static files, ./app' }); fresh1.push('(static)');
  if (idx) { rows.push({ path: '/', what: 'generic index page' }); fresh1.push('/'); }
  steps.push({ at: 'boot', token: { title: 'app', meta: 'cds.app', pill: 'bootstrap', lines: [o.h_bootstrap ? 'your bootstrap handler:' : 'no bootstrap handler', ...(o.h_bootstrap ? ['  app.use(static srv/public)'] : []), `then cds mounts ${fresh1.length - (o.h_bootstrap ? 1 : 0)} middlewares`], em: o.h_bootstrap ? [1] : [] }, ghosts: g, notes: { boot: o.h_bootstrap ? 'Your handler ran' : 'Event emitted' }, tables: tbl({ fresh: fresh1 }), code: ["cds.emit ('bootstrap', app)"], file: 'builtin',
    cap: `The express app is created and <code>bootstrap</code> is emitted${o.h_bootstrap ? ': your handler adds its middleware first, before any by cds' : ''}. Then cds mounts ${prod ? '<code>/health</code> and static files: no CORS by default in production' : 'CORS, <code>/health</code> and static files'}${idx ? ', and the generic index page' : ', and no index page, as it isn\'t served in production'}.`,
    simple: o.h_bootstrap ? 'The shop opens. Your own door is put in first, then the standard ones.' : 'The shop opens and the standard doors are put in.' });
  // loaded
  if (o.h_loaded) ran.push('loaded');
  steps.push({ at: 'load', token: { title: 'cds.model', meta: 'compiled', pill: 'loaded', lines: ['[cds] - model loaded from 5 file(s):', '  srv/cat-service.cds', '  srv/admin-service.cds', '  db/schema.cds …'] }, ghosts: g, notes: { load: o.h_loaded ? 'Your handler ran' : 'Event emitted' }, tables: tbl(), code: ["cds.emit ('loaded', cds.model)"], file: 'builtin',
    cap: `The models are loaded with <code>cds.load('*')</code>, minified and compiled into <code>cds.model</code>, and <code>loaded</code> is emitted${o.h_loaded ? ', which runs your handler' : ''}.`, simple: 'CAP reads all the model files.' });
  // connect
  if (o.h_connect) ran.push('connect');
  steps.push({ at: 'conn', token: { title: 'cds.db', meta: 'connected', pill: 'connect', lines: ["[cds] - connect to db > sqlite { url: ':memory:' }"] }, ghosts: g, notes: { conn: o.h_connect ? 'Your handler ran' : 'Event emitted' }, tables: tbl(), code: ['cds.db = await cds.connect.to'], file: 'builtin',
    cap: `<code>cds.requires.db</code> is configured, so <code>cds.db</code> is connected and <code>connect</code> is emitted for it${o.h_connect ? ', running your handler' : ''}. Messaging isn't required here.`, simple: 'CAP connects to the database.' });
  // serve
  rows.push({ path: '/admin', what: 'AdminService' }, { path: '/browse', what: 'CatalogService' });
  if (o.h_serving) ran.push('serving AdminService', 'serving CatalogService');
  steps.push({ at: 'app', token: { title: 'cds.serve', meta: "'all'", pill: 'serve', lines: ['[cds] - serving AdminService {', "  at: [ '/admin' ] }", '[cds] - serving CatalogService {', "  at: [ '/browse' ] }"] }, ghosts: g, active: ['conn'], tables: tbl({ fresh: ['/admin', '/browse'] }), code: ["await cds.serve ('all') .in (app)"], file: 'builtin',
    cap: `<code>cds.serve('all').in(app)</code> constructs a provider for every service in the models and mounts it on the app. <code>serving</code> is emitted for each one${o.h_serving ? ', so your handler runs twice' : ''}.`, simple: 'Each service gets its own counter on the shop floor.' });
  if (o.h_served) ran.push('served');
  steps.push({ at: 'app:back', token: { title: 'cds.services', meta: 'served', pill: 'served', lines: ['AdminService, CatalogService, db'] }, ghosts: g, tables: tbl(), code: ["await cds.emit ('served', cds.services)"], file: 'builtin',
    cap: `All services are bootstrapped, so <code>served</code> is emitted with <code>cds.services</code>. It supports asynchronous handlers, and the server awaits them${o.h_served ? '; yours runs now' : ''}.`, simple: 'Everything is set up.' });
  if (o.h_listening) ran.push('listening');
  steps.push({ at: 'listen', token: { title: 'server', meta: `port ${portUsed}`, pill: 'listen', lines: [port ? `process.env.PORT = ${port}` : 'no o.port, no PORT: 4004', `app.listen (${portUsed})`], em: [1] }, ghosts: g, notes: { listen: o.h_listening ? 'Your handler ran' : `Port ${portUsed}` }, tables: tbl(), code: ['const port = o.port', 'return app.server = app.listen (port)'], file: 'builtin',
    cap: `The port is <code>o.port || process.env.PORT || 4004</code>: ${port ? `<code>PORT</code> is ${port}` : 'neither is set, so 4004'}. The server starts and <code>listening</code> is emitted${o.h_listening ? ', running your handler' : ''}.`, simple: `The doors open on port ${portUsed}.` });
  steps.push({ at: 'term:back', token: { title: 'log', meta: ran.length ? `${ran.length} handler calls` : 'ready', pill: 'ready', lines: [`[cds] - server listening on { url: 'http://localhost:${portUsed}' }`, ...(ran.length ? ['your handlers, in order:', ...ran.map((r, i) => `  ${i + 1}. ${r}`)] : [])], em: [0] }, ghosts: g, tables: tbl(), code: [], file: ran.length ? 'custom' : 'builtin',
    cap: ran.length ? `The server is up. Your handlers ran in the order of the lifecycle: ${ran.join(', ')}.` : 'The server is up and listening for requests.', simple: 'The server is ready for visitors.' });
  return { steps, outcome: `Port ${portUsed}, index page ${idx ? 'on' : 'off'}`, code: customFor(o), tone: 'ok', first: rows[0].path };
}

const LAB_DEFAULTS = { profile: 'development', port: '', index: false, h_bootstrap: false, h_loaded: false, h_connect: false, h_serving: false, h_served: false, h_listening: false };
const PRESETS = [
  { label: 'cds watch', values: {}, expect: 'Port 4004, index page on', note: 'Defaults: port 4004, index page in development.' },
  { label: 'Production', values: { profile: 'production' }, expect: 'Port 4004, index page off', note: 'No generic index page and no CORS by default in production.' },
  { label: 'Production with cds.server.index', values: { profile: 'production', index: true }, expect: 'Port 4004, index page on', note: 'cds.server.index: true serves it anyway. Not for real production.' },
  { label: 'PORT=8080', values: { port: '8080' }, expect: 'Port 8080, index page on', note: 'process.env.PORT comes before the 4004 default.' },
  { label: 'All lifecycle hooks', values: { h_bootstrap: true, h_loaded: true, h_connect: true, h_serving: true, h_served: true, h_listening: true }, expect: 'Port 4004, index page on', note: 'See the order in the final log card.' },
];
const SCEN = {
  watch: { ...LAB_DEFAULTS },
  hooks: { ...LAB_DEFAULTS, h_bootstrap: true, h_served: true, h_listening: true },
  prod: { ...LAB_DEFAULTS, profile: 'production', port: '8080' },
};

export function mountCdsServer(stage) {
  const choices = stage.querySelector('#bs-choices');
  const flow = new Flow(stage.querySelector('#bs-flow'), { actors: ACTORS, label: 'The built-in server.js bootstrapping the bookshop' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#bs-code'), [
    { id: 'builtin', label: 'built-in server.js', lang: 'js', code: BUILTIN },
    { id: 'custom', label: './server.js', lang: 'js', code: S.watch.code },
  ], { label: 'Built-in and custom server.js' });
  let run = S.watch;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'builtin', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Bootstrap flow' });
  const load = (r) => { run = r; code.setCode('custom', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the profile, the port and your lifecycle hooks',
    intro: 'Pick the profile and port, switch on <code>cds.server.index</code>, and register handlers for lifecycle events in your own <code>./server.js</code>. The final card lists when each of yours ran.',
    fields: [
      { id: 'profile', label: 'Profile', type: 'select', options: [['development', 'development (cds watch)'], ['production', 'production (NODE_ENV=production)']] },
      { id: 'port', label: 'PORT environment variable', type: 'text', hint: 'Empty: none' },
      { id: 'index', label: '<code>cds.server.index: true</code>', type: 'toggle' },
      { id: 'h_bootstrap', label: "<code>cds.on('bootstrap')</code> adds a static middleware", type: 'toggle' },
      { id: 'h_loaded', label: "<code>cds.on('loaded')</code>", type: 'toggle' },
      { id: 'h_connect', label: "<code>cds.on('connect')</code>", type: 'toggle' },
      { id: 'h_serving', label: "<code>cds.on('serving')</code>", type: 'toggle' },
      { id: 'h_served', label: "<code>cds.on('served')</code>", type: 'toggle' },
      { id: 'h_listening', label: "<code>cds.on('listening')</code>", type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'bs-first', title: 'Your middleware first',
        task: 'Get your own static middleware mounted before any middleware added by cds.',
        start: {}, outcome: 'Port 4004, index page on',
        check: (v, r) => (r.first === '(all)' ? true : 'Something else is still mounted first.'),
        hint: 'Which event fires right after the app is created, before anything is added?', solution: { h_bootstrap: true },
        done: '<code>bootstrap</code> is emitted immediately after the express app is created and before any middleware or CDS services are added to it.' },
      { id: 'bs-index', title: 'Index page for a deployed PoC',
        task: 'Run with the production profile and still get the generic index page.',
        start: { profile: 'production' }, outcome: 'Port 4004, index page on',
        check: (v) => (v.profile === 'production' ? true : 'Keep the production profile.'),
        hint: 'One cds.server setting activates it explicitly.', solution: { profile: 'production', index: true },
        done: '<code>cds.server.index: true</code> activates it in production-like test environments. capire: you must not do this in real production environments.' },
      { id: 'bs-port', title: 'Listen on 8080',
        task: 'Make the server listen on port 8080 without writing a custom <code>server.js</code>.',
        start: {}, outcome: 'Port 8080, index page on',
        check: (v) => (!EVENTS.some((e) => v[`h_${e}`]) ? true : 'Do it without any server.js handlers.'),
        hint: 'Look at the line that computes the port in the built-in server.js.', solution: { port: '8080' },
        done: 'The built-in server.js uses <code>o.port || process.env.PORT || 4004</code>.' },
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
    { q: 'Which event lets you add middleware before any added by cds?', options: ['bootstrap', 'served', 'listening'], answer: 0,
      why: '<code>bootstrap</code> is emitted immediately after the express app has been created and before any middleware or CDS services are added to it.' },
    { q: 'Which lifecycle events support asynchronous handlers?', options: ['All of them', 'served and shutdown'], answer: 1,
      why: 'cds uses Node\'s EventEmitter: handlers run synchronously in registration order, with <code>served</code> and <code>shutdown</code> as the only exceptions.' },
    { q: 'Where does <code>cds serve</code> look for a custom server.js?', options: ['./server.js or ./srv/server.js', 'node_modules/@sap/cds'], answer: 0,
      why: 'The CLI command <code>cds serve</code> optionally bootstraps from project-local <code>./server.js</code> or <code>./srv/server.js</code>.' },
    { q: 'A request body is larger than the limit. What is the response?', options: ['413 - Payload too large', '400 - Bad request'], answer: 0,
      why: 'If the payload exceeds the configured value, the request is rejected with <em>413 - Payload too large</em>. The default limit is 100kb, from the express body parsers.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#bs-flow'));
  }
  return { flow, player };
}
