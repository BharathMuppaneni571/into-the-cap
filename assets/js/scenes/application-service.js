// Scene: cds.ApplicationService.prototype.init() registers the generic handlers, one handle_ method after another.
// Code samples and method descriptions follow capire, node.js/app-services.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const APP = `class cds.ApplicationService extends cds.Service {
  init() {
    const generics = //... all static method with prefix 'handle_'
    for (let each of generics) this[each].call(this)
    return super.init()
  }
  static handle_authorization() {...}
  static handle_etags() {...}
  static handle_validations() {...}
  static handle_temporal_data() {...}
  static handle_localized_data() {...}
  static handle_managed_data() {...}
  static handle_paging() {...}
  static handle_fiori() {...}
  static handle_crud() {...}
}`;

const ADMIN = `// srv/admin-service.js
const cds = require('@sap/cds')
module.exports = class AdminService extends cds.ApplicationService {
  init() {
    // register your handlers ...
    return super.init()
  }
}`;

const YOURS = `class YourService extends cds.ApplicationService {
  static handle_validations() {
    // Note: this is an instance of YourService here:
    this.on('CREATE','*', req => {...})
    return super.handle_validations()
  }
}`;

const LOG = `const cds = require('@sap/cds')
cds.ApplicationService.handle_log_events = cds.service.impl (function(){
  this.on('*', req => console.log(req.event))
})`;

const GENERICS = [
  ['handle_authorization', 'initial authorization checks'],
  ['handle_etags', 'concurrency control using ETags'],
  ['handle_validations', 'input validation based on @assert annotations, and other'],
  ['handle_temporal_data', 'temporal data'],
  ['handle_localized_data', 'localized data'],
  ['handle_managed_data', 'managed data'],
  ['handle_paging', 'paging and implicit sorting'],
  ['handle_fiori', 'Fiori drafts and other Fiori specifics'],
  ['handle_crud', 'all CRUD operations including deep CRUD'],
];

export function mountAppService(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const boxes = [...stage.querySelectorAll('input[name="as-opt"]')];
  const opts = { override: false, log: false };
  let steps, player;

  const code = codePanel(stage.querySelector('#as-code'), [
    { id: 'app', label: 'cds.ApplicationService', lang: 'js', code: APP, caption: 'As capire sketches it. The bodies are left out there too.' },
    { id: 'svc', label: 'srv/admin-service.js', lang: 'js', code: ADMIN },
    { id: 'log', label: 'handle_log_events', lang: 'js', code: LOG },
  ], { label: 'Application service code' });
  const tabs = stage.querySelectorAll('#as-code [role="tab"]');

  const list = () => [...GENERICS, ...(opts.log ? [['handle_log_events', 'your own generic handlers, for all instances']] : [])];
  const svcName = () => (opts.override ? 'YourService' : 'AdminService');

  function buildSteps() {
    const g = list();
    const S = [];
    let reg = [];
    const push = (patch, cap) => S.push({ hot: [], cur: null, reg: [...reg], collected: true, done: false, ...patch, cap });
    if (opts.override) {
      push({ hot: ['cls-svc'], collected: false, code: ['svc', [1]] },
        '<code>YourService</code> doesn\'t override <code>init()</code>, so the inherited <code>cds.ApplicationService.prototype.init()</code> runs when the service is set up.');
    } else {
      push({ hot: ['cls-svc'], collected: false, code: ['svc', ['init() {', '// register your handlers']] },
        '<code>AdminService</code> derives from <code>cds.ApplicationService</code>. Its <code>init()</code> registers your handlers first.');
      push({ hot: ['cls-app'], collected: false, code: ['svc', ['return super.init()']], fly: ['cls-svc', 'cls-app'] },
        '<code>return super.init()</code> hands over to <code>cds.ApplicationService</code>.');
    }
    push({ hot: ['methods'], code: ['app', [3]] },
      'Generic handlers are registered via respective class methods: <code>init()</code> collects all static methods with prefix <code>handle_</code>.');
    g.forEach(([m, what], i) => {
      const line = i < GENERICS.length ? 7 + i : null;
      if (m === 'handle_validations' && opts.override) {
        push({ hot: ['m-' + m], cur: m, code: ['svc', ['static handle_validations']], fly: ['m-' + m, 'cls-svc'] },
          '<code>YourService</code> overrides <code>handle_validations()</code>. Here, <code>this</code> is an instance of <code>YourService</code>.');
        reg.push({ id: 'own', label: "on ('CREATE', '*')", from: 'YourService' });
        push({ hot: ['m-' + m, 'h-own'], cur: m, code: ['svc', ["this.on('CREATE','*'"]] },
          'The override adds its own handler for <code>CREATE</code> on all entities.');
        reg.push({ id: m, label: what, from: m });
        push({ hot: ['m-' + m, 'h-' + m], cur: m, code: ['svc', ['return super.handle_validations()']] },
          'Then <code>super.handle_validations()</code> still adds the generic input validation.');
        return;
      }
      reg.push({ id: m, label: what, from: m });
      push({ hot: ['m-' + m, 'h-' + m], cur: m, code: line ? ['app', [4, line]] : ['log', ["this.on('*'"]], fly: ['m-' + m, 'h-' + m] },
        m === 'handle_log_events'
          ? 'Your own class method <code>handle_log_events</code> has the <code>handle_</code> prefix, so it runs for all instances of <code>cds.ApplicationService</code> and subclasses thereof.'
          : `<code>${m}()</code> adds request handlers for ${what.replace('@assert', '<code>@assert</code>')}.`);
    });
    push({ hot: ['cls-base'], done: true, code: ['app', [5]], out: true },
      '<code>return super.init()</code>: on to <code>cds.Service</code>. The service is ready, with all generic handlers in place.');
    return S;
  }

  function layout() {
    visual.querySelector('.as-body').innerHTML = `
      <div class="as-grid">
        <div class="as-col as-classes">
          <div class="as-h">Classes</div>
          <div class="as-cls" data-k="cls-svc"><code>${svcName()}</code><span>your service</span></div>
          <div class="as-ext" aria-hidden="true">extends</div>
          <div class="as-cls" data-k="cls-app"><code>cds.ApplicationService</code><span>adds generic handlers</span></div>
          <div class="as-ext" aria-hidden="true">extends</div>
          <div class="as-cls" data-k="cls-base"><code>cds.Service</code></div>
        </div>
        <div class="as-col as-methods" data-k="methods">
          <div class="as-h">Static <code>handle_</code> methods</div>
          <ol>${list().map(([m]) => `<li data-k="m-${m}"${m === 'handle_log_events' ? ' class="is-own"' : ''}><code>${m}</code>${m === 'handle_validations' && opts.override ? '<em>overridden</em>' : ''}</li>`).join('')}</ol>
        </div>
        <div class="as-col as-reg">
          <div class="as-h">Handlers on <code>${svcName()}</code></div>
          <ul class="as-handlers"></ul>
          <p class="as-ready"></p>
        </div>
      </div>`;
  }

  const q = (s) => visual.querySelector(s);
  const K = (k) => q(`[data-k="${k}"]`);

  function draw(i) {
    const st = steps[i];
    q('.as-methods').classList.toggle('is-pending', !st.collected);
    q('.as-handlers').innerHTML = st.reg.length
      ? st.reg.map((h) => `<li data-k="h-${h.id}"${h.id === 'own' ? ' class="is-own"' : ''}><span>${h.label.replace('@assert', '<code>@assert</code>')}</span><em>${h.from}</em></li>`).join('')
      : '<li class="as-none">None yet</li>';
    const done = new Set(st.reg.map((h) => h.from));
    visual.querySelectorAll('.as-methods li').forEach((li) => li.classList.toggle('is-done', done.has(li.dataset.k.slice(2)) && st.cur !== li.dataset.k.slice(2)));
    q('.as-ready').innerHTML = st.out ? '<span class="outcome ok">Ready</span>' : '';
    visual.querySelectorAll('[data-k]').forEach((e) => e.classList.toggle('is-active', st.hot.includes(e.dataset.k)));
    code.show(st.code[0], st.code[1]);
    const li = q('.as-handlers li.is-active');
    if (li) li.scrollIntoView?.({ block: 'nearest' });
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    if (animate && direction === 1 && st.fly) {
      code.show(st.code[0], st.code[1]);
      if (steps[i - 1]) draw(i - 1);
      code.show(st.code[0], st.code[1]);
      let to = K(st.fly[1]);
      if (!to && st.fly[1].startsWith('h-')) to = q('.as-handlers');
      await travel(layer, K(st.fly[0]), to, st.fly[0].startsWith('m-') ? st.fly[0].slice(2) : 'super.init()', { duration: 620 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) {
      const fresh = st.hot.find((k) => k.startsWith('h-'));
      if (fresh) appear(K(fresh), { from: 'translateX(-8px)' });
      if (st.out) appear(q('.as-ready .outcome'), { from: 'scale(.94)' });
    }
  }

  function update() {
    Object.assign(opts, Object.fromEntries(boxes.map((b) => [b.value, b.checked])));
    code.setCode('svc', opts.override ? YOURS : ADMIN);
    tabs[1].textContent = opts.override ? 'class YourService' : 'srv/admin-service.js';
    tabs[2].hidden = !opts.log;
    layout();
    steps = buildSteps();
    if (player) player.setSteps(steps.map((s) => ({ caption: s.cap })));
  }

  update();
  player = new Player(stage, { steps: steps.map((s) => ({ caption: s.cap })), render, name: 'Generic handlers', hold: 1300 });
  boxes.forEach((b) => b.addEventListener('change', update));
}
