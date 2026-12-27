// Scene: a request travels through the before, on and after phases of srv.handle().
// Handler code and the srv.handle pseudocode are taken from capire (node.js/core-services).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const IMPL = `const cds = require('@sap/cds')
class CatalogService extends cds.ApplicationService { init() {
  const { Books } = this.entities

  // Authorization check -> shadowing all other handlers registered below
  this.on ('*', function authorize (req,next) {
    if (!req.user.is('authenticated-user')) return req.reject('FORBIDDEN')
    else return next()
  })

  this.before ('UPDATE',Books, req => {
    const { stock } = req.data
    if (stock < 0) req.error \`\${{ stock }} must be >= \${0}\`
  })

  this.after ('READ', Books, books => {
    for (let b of books) if (b.stock > 111) b.discount = '11%'
  })

  return super.init()
}}
module.exports = CatalogService`;

const HANDLE = `// before phase
await Promise.all (matching .before handlers)
if (req.errors) throw req.reject()
// on phase
await (event.reply //> synchronous?
    ? Promise.seq (matching .on handlers) // for synchronous requests
    : Promise.all (matching .on handlers) // for asynchronous events
)
if (req.errors) throw req.reject()
// after phase
await Promise.all (matching .after handlers)
if (req.errors) throw req.reject()
return req.results

Promise.seq = handlers => async function next(){
  req.results = await handlers.shift()?.(req, next)
}()`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];

const SCENARIOS = {
  read: {
    request: 'GET /Books', user: 'alice', event: 'READ', data: null,
    steps: [
      { at: 'client', cap: '<code>GET /Books</code> arrives as a <code>cds.Request</code>: <code>req.event</code> is <code>\'READ\'</code>, <code>req.target</code> is <code>Books</code>.', impl: ['class CatalogService'], handle: [] },
      { at: 'before', cap: 'Before phase: all matching <code>.before</code> handlers run concurrently. The only one is for <code>UPDATE</code>, so nothing matches <code>READ</code>.', impl: [], handle: [1, 2], cards: [], miss: ['b-update'] },
      { at: 'before', cap: 'No errors were recorded in <code>req.errors</code>, so processing continues.', impl: [], handle: [3] },
      { at: 'on-auth', cap: 'On phase: for synchronous requests, matching <code>.on</code> handlers run in sequence, first come first served. <code>authorize</code> was registered first.', impl: ["this.on ('*'"], handle: [4, 5, 6], cards: ['o-auth'] },
      { at: 'on-auth', cap: '<code>alice</code> is an authenticated user, so <code>authorize</code> calls <code>next()</code>.', impl: ['else return next()'], handle: [15, 16], cards: ['o-auth'], next: true },
      { at: 'db', cap: '<code>next()</code> passes control down the interceptor stack to the generic handler, which reads <code>Books</code> from the database.', impl: [], handle: [16], cards: ['o-generic'], next: true },
      { at: 'on-generic', cap: 'The outcome is stored in <code>req.results</code>.', impl: [], handle: [16], cards: ['o-generic'], rows: true },
      { at: 'after', cap: 'After phase: all matching <code>.after</code> handlers run concurrently and receive the results.', impl: ["this.after ('READ'"], handle: [11], cards: ['a-read'], rows: true },
      { at: 'after', cap: 'Books with <code>stock &gt; 111</code> get <code>discount = \'11%\'</code>.', impl: ['b.discount'], handle: [11], cards: ['a-read'], rows: true, discount: true },
      { at: 'response', cap: '<code>return req.results</code>: the response goes back to the client.', impl: [], handle: [13], rows: true, discount: true, outcome: ['ok', 'Response with 3 books'] },
    ],
  },
  invalid: {
    request: 'PATCH /Books/201 { "stock": -1 }', user: 'alice', event: 'UPDATE', data: '{ stock: -1 }',
    steps: [
      { at: 'client', cap: '<code>PATCH /Books/201</code> arrives: <code>req.event</code> is <code>\'UPDATE\'</code> and <code>req.data</code> is <code>{ stock: -1 }</code>.', impl: ['class CatalogService'], handle: [] },
      { at: 'before', cap: 'Before phase: the <code>.before</code> handler for <code>UPDATE</code> on <code>Books</code> matches.', impl: ["this.before ('UPDATE'"], handle: [1, 2], cards: ['b-update'] },
      { at: 'before', cap: '<code>stock</code> is -1, so <code>req.error()</code> records an error. It doesn\'t throw.', impl: ['if (stock < 0)'], handle: [2], cards: ['b-update'], errors: 1 },
      { at: 'response', cap: '<code>req.errors</code> is set after the before phase: <code>req.reject()</code> throws, and the on and after phases are skipped.', impl: [], handle: [3], errors: 1, skip: true, outcome: ['err', 'Error response'] },
    ],
  },
  anonymous: {
    request: 'GET /Books', user: 'anonymous', event: 'READ', data: null,
    steps: [
      { at: 'client', cap: '<code>GET /Books</code> arrives from a user who isn\'t authenticated.', impl: ['class CatalogService'], handle: [] },
      { at: 'before', cap: 'Before phase: no <code>.before</code> handler matches <code>READ</code>.', impl: [], handle: [1, 2], miss: ['b-update'] },
      { at: 'on-auth', cap: 'On phase: <code>authorize</code> runs first.', impl: ["this.on ('*'"], handle: [4, 5, 6], cards: ['o-auth'] },
      { at: 'response', cap: '<code>req.user</code> isn\'t an <code>authenticated-user</code>: <code>authorize</code> returns <code>req.reject(\'FORBIDDEN\')</code> and never calls <code>next()</code>, so the handlers below are shadowed.', impl: ["return req.reject('FORBIDDEN')"], handle: [6], cards: ['o-auth'], shadow: true, outcome: ['err', 'FORBIDDEN error response'] },
    ],
  },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function mountEventHandlers(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const seg = stage.querySelector('#eh-scenario');
  const impl = codePanel(stage.querySelector('#eh-impl'), [{ id: 'impl', label: 'srv/cat-service.js', lang: 'js', code: IMPL }], { label: 'Service implementation' });
  const handle = codePanel(stage.querySelector('#eh-handle'), [{ id: 'handle', label: 'srv.handle(event), from capire', lang: 'js', code: HANDLE, caption: 'Pseudocode as capire shows it for srv.handle.' }], { label: 'srv.handle pseudocode' });
  let sc = SCENARIOS.read, player;

  visual.querySelector('.eh-body').innerHTML = `
    <div class="eh-flow">
      <div class="eh-col eh-client">
        <div class="eh-h">Client</div>
        <span class="chip eh-request"></span>
        <div class="slot" data-slot="client"></div>
      </div>
      <div class="eh-col eh-phase" data-phase="before">
        <div class="eh-h">before</div>
        <div class="eh-card" data-card="b-update"><code>before ('UPDATE', Books)</code><span>validates stock</span></div>
        <div class="slot" data-slot="before"></div>
      </div>
      <div class="eh-col eh-phase" data-phase="on">
        <div class="eh-h">on <span>interceptor stack</span></div>
        <div class="eh-card" data-card="o-auth"><code>on ('*') authorize</code><span>registered first</span><div class="slot" data-slot="on-auth"></div></div>
        <div class="eh-next" aria-hidden="true">next()</div>
        <div class="eh-card" data-card="o-generic"><code>generic handler</code><span>default, down the stack</span><div class="slot" data-slot="on-generic"></div></div>
        <div class="eh-db"><span>Database</span><div class="slot" data-slot="db"></div></div>
      </div>
      <div class="eh-col eh-phase" data-phase="after">
        <div class="eh-h">after</div>
        <div class="eh-card" data-card="a-read"><code>after ('READ', Books)</code><span>adds discount</span></div>
        <div class="slot" data-slot="after"></div>
      </div>
      <div class="eh-col eh-response">
        <div class="eh-h">Response</div>
        <div class="slot" data-slot="response"></div>
        <div class="eh-outcome"></div>
      </div>
    </div>
    <div class="eh-bottom">
      <div class="card eh-req">
        <div class="card-title"><code>req</code><span>cds.Request</span></div>
        <dl class="eh-props"></dl>
      </div>
      <div class="card eh-results">
        <div class="card-title"><code>req.results</code></div>
        <div class="eh-rows"></div>
      </div>
    </div>`;

  const q = (s) => visual.querySelector(s);
  const slot = (k) => q(`[data-slot="${k}"]`);

  function draw(i) {
    const st = sc.steps[i];
    q('.eh-request').textContent = sc.request;
    q('.eh-request').classList.toggle('is-active', st.at === 'client');
    visual.querySelectorAll('.slot').forEach((s) => { s.innerHTML = ''; });
    slot(st.at).innerHTML = '<span class="req-badge">req</span>';
    visual.querySelectorAll('.eh-card').forEach((c) => {
      c.classList.toggle('is-active', (st.cards || []).includes(c.dataset.card));
      c.classList.toggle('is-miss', (st.miss || []).includes(c.dataset.card));
      c.classList.toggle('is-shadowed', !!st.shadow && c.dataset.card === 'o-generic');
    });
    visual.querySelectorAll('.eh-phase').forEach((p) => {
      const ph = p.dataset.phase;
      const current = (st.at === 'before' && ph === 'before') || (st.at.startsWith('on') || st.at === 'db') && ph === 'on' || (st.at === 'after' && ph === 'after');
      p.classList.toggle('is-current', current);
      p.classList.toggle('is-skipped', !!st.skip && ph !== 'before' || !!st.shadow && ph === 'after');
    });
    q('.eh-next').classList.toggle('is-active', !!st.next);
    const out = q('.eh-outcome');
    out.innerHTML = st.outcome ? `<span class="outcome ${st.outcome[0]}">${st.outcome[1]}</span>` : '';
    // req inspector
    const props = [
      ['event', `'${sc.event}'`],
      ['target', 'Books'],
      ['data', sc.data || '{}'],
      ['user', sc.user === 'anonymous' ? 'anonymous user' : `'${sc.user}'`],
      ['errors', st.errors ? `${st.errors} error recorded` : 'none'],
      ['results', st.rows ? `${BOOKS.length} rows` : 'undefined'],
    ];
    q('.eh-props').innerHTML = props.map(([k, v]) => `<div class="${(k === 'errors' && st.errors) || (k === 'results' && st.rows && st.at === 'on-generic') ? 'is-active' : ''}"><dt>req.${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    q('.eh-rows').innerHTML = st.rows
      ? `<table><thead><tr><th>ID</th><th>title</th><th>stock</th><th>discount</th></tr></thead><tbody>${BOOKS.map((b) => {
          const d = st.discount && b.stock > 111;
          return `<tr><td>${b.ID}</td><td>${b.title}</td><td>${b.stock}</td><td class="${d && st.at === 'after' ? 'is-active' : ''}">${d ? "'11%'" : ''}</td></tr>`;
        }).join('')}</tbody></table>`
      : `<p class="eh-none">${st.skip || st.shadow ? 'No results: the request was rejected.' : 'Not yet set.'}</p>`;
    impl.show('impl', st.impl);
    handle.show('handle', st.handle);
  }

  async function render(i, { animate, direction, isCurrent }) {
    if (animate && direction === 1 && i > 0) {
      const from = sc.steps[i - 1].at, to = sc.steps[i].at;
      if (from !== to) {
        draw(i - 1);
        impl.show('impl', sc.steps[i].impl);
        handle.show('handle', sc.steps[i].handle);
        const a = from === 'client' ? q('.eh-request') : slot(from).querySelector('.req-badge') || slot(from);
        const flight = travel(layer, a, slot(to), 'req', { duration: 640 });
        slot(from).innerHTML = '';
        await flight;
        if (!isCurrent()) return;
      }
    }
    draw(i);
    if (animate) {
      if (sc.steps[i].rows && !(sc.steps[i - 1] || {}).rows) appear(q('.eh-rows table'));
      if (sc.steps[i].outcome) appear(q('.eh-outcome .outcome'), { from: 'scale(.94)' });
    }
  }

  const stepsOf = () => sc.steps.map((s) => ({ caption: s.cap }));
  player = new Player(stage, { steps: stepsOf(), render, name: 'Request phases' });

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    sc = SCENARIOS[b.dataset.sc];
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    player.setSteps(stepsOf());
  });
}
