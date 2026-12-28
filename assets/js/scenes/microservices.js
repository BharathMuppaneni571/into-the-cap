// Scene: microservices with CAP. A review posted to the reviews module emits a 'reviewed'
// event; the bookstore module updates the book's average rating. The lab moves the reviews
// module between apps (a late cut) and between a shared and an own database, and shows how
// the same modules end up as a monolith, apps sharing a database, or true microservices.
// Model: capire guides/deploy/microservices (monorepo, shared database, all-in-one deployment,
// late-cut microservices, best practices, appendix).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MS = 'https://cap.cloud.sap/docs/guides/deploy/microservices';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', rating: 4.0 },
  { ID: 251, title: 'The Raven', rating: 4.5 },
  { ID: 271, title: 'Catweazle', rating: 3.5 },
];

const SCHEMA = `using from '@capire/bookstore';
using from '@capire/reviews';
using from '@capire/orders';`;

function layoutFor(o) {
  const one = o.place === 'together';
  const L = ['<PROJECT-ROOT>/   (npm workspaces)'];
  if (one) L.push('├─ bookstore/   ─┐', '├─ reviews/     ─┴─ one app: bookstore + reviews');
  else L.push('├─ bookstore/   ── app: bookstore', '├─ reviews/     ── app: reviews');
  L.push('├─ orders/      ── app: orders');
  if (o.db === 'shared') L.push('└─ shared-db/   ── one database for all models');
  else L.push('└─ (no shared-db) each app deploys its own database');
  L.push('', o.mta === 'one' ? 'deployment: one mta.yaml for everything' : 'deployment: one mta.yaml per app');
  if (!one) L.push('messaging: cds add enterprise-messaging');
  return L.join('\n');
}
const MSG = `cds add enterprise-messaging

// event-mesh.json: relax the publish filters
"topicRules": {
  "publishFilter": [
    "*"
  ],
  "subscribeFilter": [
    "*"
  ]
}`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Reader', sub: 'Reviews UI', outCaption: 'Posts a review', inCaption: 'Gets the answer', grow: 1, min: 190,
    info: { what: 'A reader posting a review of a book through the app\'s UI.', like: 'A customer dropping a review card into a box.' } },
  { id: 'rev', kind: 'service', title: 'reviews', sub: 'module @capire/reviews', grow: 2.1,
    info: { what: 'The reviews module with its ReviewsService. Whether it runs in its own app or inside the bookstore app is a deployment decision, not a code change.',
      like: 'The team that reads review cards.',
      capire: 'Generally, the semantic separation and structure can be enforced using modules. The deployment configuration is then an independent step on top.', href: `${MS}#a-late-cut` },
    stations: [
      { id: 'create', title: 'ReviewsService', code: "CREATE Reviews", does: 'Stores the review',
        info: { what: 'The reviews module serves the new review and stores it in its Reviews entity.', like: 'Filing the review card.' } },
      { id: 'emit', title: 'emit', code: "'reviewed'", does: 'Tells others a book was reviewed',
        info: { what: 'Instead of calling the bookstore, the reviews module emits an event. That keeps both modules loosely coupled.',
          like: 'Pinning a note on the board: book 201 got a new review.',
          capire: 'Prefer staying loosely coupled → for example, ReviewsService → reviewed events → UPDATE average ratings', href: `${MS}#best-practices` } },
    ] },
  { id: 'shop', kind: 'service', title: 'bookstore', sub: 'module @capire/bookstore', grow: 1.2,
    info: { what: 'The bookstore module, which owns Books and keeps their average ratings up to date.', like: 'The shop team that updates the stars on the shelf labels.' },
    stations: [
      { id: 'on', title: "on 'reviewed'", code: 'UPDATE Books', does: 'Updates the average rating',
        info: { what: 'A handler for the <code>reviewed</code> event updates the book\'s rating.', like: 'Reading the note and updating the shelf label.' } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'shared or own', grow: 1.3, min: 250, inCaption: 'Update in', outCaption: 'Done',
    info: { what: 'Where Books lives: a shared database collecting the models of all modules, or the bookstore\'s own database.',
      like: 'One storeroom for all teams, or one per team.',
      capire: 'You can deploy your model to a single database and then share it across applications.', href: `${MS}#using-a-shared-database` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'rating'], rows: BOOKS,
      info: { what: 'Books with their average rating.', like: 'The shelf labels with stars.' } } },
];

function simulate(o) {
  const one = o.place === 'together';
  if (one && o.db === 'own') throw new LabError('One app with a database per module isn\'t modelled here. capire\'s cuts are: one app, apps sharing a database, or apps with their own databases. Put reviews in its own app, or use the shared database.');
  if (one && o.mta === 'separate') throw new LabError('bookstore and reviews run in one app here, so they are one deployment unit. Pick one mta.yaml, or move reviews to its own app.');
  const stars = Number(o.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new LabError('Give the review 1 to 5 stars.');
  const files = { layout: layoutFor(o), schema: o.db === 'shared' ? SCHEMA : '// no shared-db project:\n// each app deploys its own models to its own database', msg: one ? '// one app: no message broker needed between\n// bookstore and reviews' : MSG };
  const kind = one ? 'Monolith' : o.db === 'shared' ? '2 apps, shared database' : o.mta === 'separate' ? 'True microservices' : '2 apps, own databases, one MTA';
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const steps = [];
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST /Reviews', lines: ['POST /reviews/Reviews', `{ subject: 201, rating: ${stars} }`, one ? 'app: bookstore + reviews' : 'app: reviews'], em: [2] };
  const g = { user: { ...req, title: 'Sent' } };
  steps.push({ at: 'user', token: req, tables: T(), file: 'layout', code: [one ? 'one app' : 'app: reviews'],
    cap: `A reader posts a ${stars}-star review of book 201. ${one ? 'bookstore and reviews run in one app: a modulith, deployed as a single monolithic application.' : 'reviews runs in its own app.'}`,
    simple: 'Someone writes a review of a book.' });
  steps.push({ at: 'create', token: { title: 'req', meta: 'ReviewsService', pill: 'CREATE', lines: [['event', "'CREATE'"], ['target', 'Reviews'], ['data', `{ subject: 201, rating: ${stars} }`]] }, ghosts: g, notes: { create: 'Stores the review' }, tables: T(), file: 'layout', code: [],
    cap: 'ReviewsService serves the request and stores the review in its own entity. Books is not touched here.', simple: 'The review is filed.' });
  steps.push({ at: 'emit', token: { title: 'event', meta: 'reviewed', pill: 'reviewed', lines: ["emit ('reviewed',", '  { subject: 201, … })', one ? 'in the same app' : o.db === 'shared' ? 'via the message broker' : 'via the message broker'], em: [2] }, ghosts: g, notes: { create: 'Stored', emit: one ? 'Event inside the app' : 'Event to the broker' }, tables: T(), file: 'msg', code: one ? [] : ['cds add enterprise-messaging'],
    cap: one ? 'ReviewsService emits a <code>reviewed</code> event. Both modules are in the same app, so the event never leaves it: every part of a monolith is accessible in memory.' : 'ReviewsService emits a <code>reviewed</code> event. The apps are separate, so the event travels through the messaging service, set up with <code>cds add enterprise-messaging</code>.',
    simple: one ? 'A note goes on the board in the same room.' : 'A note is sent across to the other building.' });
  const newRating = 4.5;
  steps.push({ at: 'on', token: { title: 'handler', meta: "on 'reviewed'", pill: 'UPDATE', lines: ['UPDATE Books', 'SET rating = <new average>', 'WHERE ID = 201'] }, ghosts: g, notes: { on: one ? 'Same app' : 'Other app' }, tables: T(), file: o.db === 'shared' ? 'schema' : 'layout', code: o.db === 'shared' ? ["using from '@capire/bookstore'"] : [],
    cap: `The bookstore module handles <code>reviewed</code> and updates the book's average rating. ${one ? '' : 'capire prefers this loose coupling over synchronous calls: if A depends on synchronous calls to B, then if B is down, A is down as well.'}`,
    simple: 'The shop team updates the stars on the label.' });
  steps.push({ at: 'db', token: { title: 'SQL', meta: o.db === 'shared' ? 'shared database' : 'bookstore database', pill: 'UPDATE', lines: ['UPDATE Books', 'SET rating = ?', 'WHERE ID = 201'] }, ghosts: g, active: ['on'], tables: { db: { rows: BOOKS.map((b) => (b.ID === 201 ? { ...b, rating: newRating } : b)), cells: { 201: ['rating'] }, old: { 201: { rating: 4.0 } } } }, file: o.db === 'shared' ? 'schema' : 'layout', code: o.db === 'shared' ? ["using from '@capire/bookstore'"] : ['own database'],
    cap: o.db === 'shared' ? `Books lives in the shared database that collects the models of bookstore, reviews and orders. ${one ? '' : 'Both apps see the same tables, which is fast, but any model change affects all apps directly.'}` : 'Books lives in the bookstore\'s own database. capire lists data consistency and collecting data across databases as the drawbacks of multiple databases.',
    simple: o.db === 'shared' ? 'The label in the shared storeroom changes.' : 'The label in the shop\'s own storeroom changes.' });
  const pro = one ? 'Simple deployment; every part is accessible in memory.' : o.db === 'shared' ? 'Independent scaling and fault tolerance; fast queries across modules.' : 'Each app independent, with its own database.';
  const con = one ? 'One deployment unit for everything.' : o.db === 'shared' ? 'Model changes affect all apps; redeployments need coordination.' : 'Data consistency and fragmentation; communication overhead.';
  steps.push({ at: 'user:back', token: { title: 'deployment', meta: kind, pill: kind, lines: ['201 Created', `${kind}`, `+ ${pro}`, `- ${con}`], em: [1] }, ghosts: g, tables: { db: { rows: BOOKS.map((b) => (b.ID === 201 ? { ...b, rating: newRating } : b)) } }, file: 'layout', code: [o.mta === 'one' ? 'one mta.yaml' : 'one mta.yaml per app'],
    cap: `The review is created. This cut is ${one ? 'a monolith (modulith)' : o.db === 'shared' ? 'multiple applications on a shared database' : o.mta === 'separate' ? 'true microservices: each with its own deployment unit, application and database' : 'multiple applications with their own databases, still deployed together'}, deployed with ${o.mta === 'one' ? 'one mta.yaml' : 'one mta.yaml per app'}. The code of both modules is the same in every cut.`,
    simple: 'The review is in, and the stars are updated. Only the packaging differs between the cuts.' });
  return { steps, outcome: kind, files, tone: 'ok' };
}

const DEF = { place: 'together', db: 'shared', mta: 'one', stars: 5 };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  monolith: run({}),
  shared: run({ place: 'apart' }),
  own: run({ place: 'apart', db: 'own', mta: 'separate' }),
};

export function mountMicroservices(stage) {
  return mountScene(stage, 'ms', {
    actors: ACTORS,
    label: 'A review across modules and apps',
    files: [{ id: 'layout', label: 'layout', lang: 'text', code: layoutFor(DEF) }, { id: 'schema', label: 'shared-db/db/schema.cds', lang: 'cds', code: SCHEMA }, { id: 'msg', label: 'messaging', lang: 'js', code: '// one app: no message broker needed between\n// bookstore and reviews' }],
    codeLabel: 'Deployment layout, shared database and messaging',
    scenarios: SCEN,
    lab: {
      summary: 'Make a late cut: move reviews, split the database',
      intro: 'Decide where the reviews module runs, which database Books lives in and how you deploy, then post a review. The modules\' code stays the same; only the layout changes.',
      fields: [
        { id: 'place', label: 'reviews runs', type: 'select', options: [['together', 'in the bookstore app'], ['apart', 'in its own app']] },
        { id: 'db', label: 'Database', type: 'select', options: [['shared', 'shared database (shared-db)'], ['own', 'each app its own']] },
        { id: 'mta', label: 'Deployment units', type: 'select', options: [['one', 'one mta.yaml for all'], ['separate', 'one mta.yaml per app']] },
        { id: 'stars', label: 'Stars in the review', type: 'number' },
      ],
      defaults: DEF,
      presets: [
        { label: 'Monolith', values: {}, expect: 'Monolith', note: 'Modules deployed as one app.' },
        { label: 'Late cut: reviews apart', values: { place: 'apart' }, expect: '2 apps, shared database', note: 'Same modules, now two apps on one database.' },
        { label: 'Separate MTAs', values: { place: 'apart', mta: 'separate' }, expect: '2 apps, shared database', note: 'Faster individual deploys, more coordination.' },
        { label: 'True microservices', values: { place: 'apart', db: 'own', mta: 'separate' }, expect: 'True microservices', note: 'Own deployment unit, app and database each.' },
        { label: 'Own databases, one MTA', values: { place: 'apart', db: 'own' }, expect: '2 apps, own databases, one MTA', note: 'With multiple apps, you can still deploy them together as one unit.' },
      ],
      challenges: [
        { id: 'ms-cut', title: 'Cut reviews out, keep the data together',
          task: 'Run reviews in its own app, but keep one database for all models.',
          start: {}, outcome: '2 apps, shared database',
          check: (v) => (v.place === 'apart' && v.db === 'shared' ? true : 'reviews in its own app, with the shared database.'),
          hint: 'A late cut is a deployment change only.', solution: { place: 'apart' },
          done: 'The same application can be deployed as a monolith, as microservices with a shared database, as true microservices, or a combination of these, just via configuration change.' },
        { id: 'ms-true', title: 'Go fully independent',
          task: 'Make bookstore and reviews true microservices.',
          start: { place: 'apart' }, outcome: 'True microservices',
          check: () => true,
          hint: 'True microservices each consist of their own deployment unit with their own application and their own database.', solution: { place: 'apart', db: 'own', mta: 'separate' },
          done: 'It works well if they are actually independent; if they aren\'t cut well, the communication overhead leads to high performance losses.' },
        { id: 'ms-units', title: 'Deploy the apps independently',
          task: 'reviews runs in its own app on the shared database. Make bookstore and reviews deployable independently, keeping the shared database.',
          start: { place: 'apart' }, outcome: '2 apps, shared database',
          check: (v) => (v.mta === 'separate' && v.db === 'shared' ? true : 'Use one mta.yaml per app, and keep the shared database.'),
          hint: 'Deployments can be split horizontally, each app via its own deployment unit.', solution: { place: 'apart', mta: 'separate' },
          done: 'Multiple deployment units bring faster individual deploy times and independent deployments. With a shared database, first deploy the <code>shared-db</code> project before deploying the others.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'What does capire recommend as the default approach to cutting microservices?', options: ['Cut early, one repo per service', 'Prefer a late cut', 'Never cut'], answer: 1,
        why: 'Prefer a late cut and stay flexible in where to cut: develop a modular application first, then split it once the boundaries are clear.' },
      { q: 'Which is a drawback of a shared database?', options: ['Slower $expand across services', 'Model changes affect all applications directly'], answer: 1,
        why: 'Accessing data directly means any changes in the data model affect all applications directly. Query performance, on the other hand, is a benefit.' },
      { q: 'Apps A and B are separate, but A calls B synchronously. Does A gain fault tolerance from the split?', options: ['Yes', 'No'], answer: 1,
        why: 'If A depends on synchronous calls to B, then if B is down, A is down as well. Prefer loosely coupled events.' },
    ],
    quizHref: MS,
  });
}

/* ----- mount: flow, player, code panel, scenario buttons, lab, quiz ----- */
function mountScene(stage, p, cfg) {
  const choices = stage.querySelector(`#${p}-choices`);
  const flow = new Flow(stage.querySelector(`#${p}-flow`), { actors: cfg.actors, label: cfg.label });
  const code = codePanel(stage.querySelector(`#${p}-code`), cfg.files, { label: cfg.codeLabel ?? 'Code' });
  const S = cfg.scenarios;
  const first = Object.keys(S)[0];
  let steps = S[first];
  flow.reserve(Object.values(S).flat());
  cfg.afterFlow?.(flow);

  const shownCode = Object.fromEntries(cfg.files.map((f) => [f.id, f.code]));
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.files) Object.entries(st.files).forEach(([id, c]) => { if (shownCode[id] !== c) { code.setCode(id, c); shownCode[id] = c; } });
    code.show(st.file || cfg.files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: cfg.hold ?? 2800, name: cfg.label });
  const pick = (k) => {
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sc === k)));
    steps = S[k];
    flow.state = null;
    player.setSteps(caps());
  };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    pick(b.dataset.sc);
    if (!reducedMotion()) player.play();
  });
  if (cfg.lab) {
    mountLab(stage, {
      ...cfg.lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        if (r.files) r.steps.forEach((st) => { st.files = r.files; });
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { cfg.files.forEach((f) => { code.setCode(f.id, f.code); shownCode[f.id] = f.code; }); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (cfg.quiz) mountQuiz(document.querySelector('article.doc'), cfg.quiz, { href: cfg.quizHref });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${p}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
