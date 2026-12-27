// Scene: cds.serve('all').in(app) constructs service providers and mounts them at their paths.
// Code, defaults and path rules follow capire, node.js/cds-serve and node.js/app-services.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const SERVER = `const app = require('express')()
cds.serve('all').in(app)
app.listen()`;

const CAT_JS = `const cds = require('@sap/cds')
module.exports = class CatalogService extends cds.ApplicationService {
  init() {
    // register your handlers ...
    return super.init()
  }
}`;

// Annotation variants, each taken from capire's @path and @protocol examples
const ANNOS = {
  none: { lines: [], paths: ['/odata/v4/catalog'], note: 'No annotation: default protocol OData V4, path from the lowercase name without <code>Service</code>.' },
  path: { lines: ["@path: 'browse'"], paths: ['/odata/v4/browse'], note: "<code>@path: 'browse'</code> replaces the name part of the path." },
  abs: { lines: ["@path: '/browse'"], paths: ['/browse'], note: "An absolute <code>@path: '/browse'</code> is used as is. It disallows serving the service at multiple protocols." },
  multi: { lines: ["@protocol: ['odata', 'rest', 'graphql']"], paths: ['/odata/v4/catalog', '/rest/catalog', '/graphql'], note: 'Served at three protocols, each with its own path prefix.' },
  kind: { lines: ["@protocol: [{ kind: 'odata', path: 'some/path' }]"], paths: ['/odata/v4/some/path'], note: 'The protocol entry brings its own path.' },
};

const pathOf = (name) => '/odata/v4/' + name.replace(/Service$/, '').toLowerCase();
const fileOf = (name) => name.replace(/Service$/, '').toLowerCase() + '-service.cds';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function mountServe(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const input = stage.querySelector('#sv-name');
  const hint = stage.querySelector('#sv-hint');
  const opts = { anno: 'none', extra: 'ReviewsService' };
  let steps, player;

  const catCds = () => [...ANNOS[opts.anno].lines, 'service CatalogService {}'].join('\n');
  const code = codePanel(stage.querySelector('#sv-code'), [
    { id: 'server', label: 'server.js', lang: 'js', code: SERVER, caption: 'From capire, Common Usages and Defaults.' },
    { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: catCds() },
    { id: 'js', label: 'srv/cat-service.js', lang: 'js', code: CAT_JS },
  ], { label: 'Serving code' });

  function services() {
    const list = [
      { name: 'CatalogService', file: 'cat-service.cds', impl: 'srv/cat-service.js', paths: ANNOS[opts.anno].paths, key: 'cat' },
      { name: 'AdminService', file: 'admin-service.cds', impl: null, paths: [pathOf('AdminService')], key: 'admin' },
    ];
    if (opts.extra) list.push({ name: opts.extra, file: fileOf(opts.extra), impl: null, paths: [pathOf(opts.extra)], key: 'x' });
    return list;
  }

  function buildSteps() {
    const sv = services();
    const others = sv.slice(1);
    const names = (l) => l.map((s) => `<code>${esc(s.name)}</code>`).join(' and ');
    return [
      { hot: ['f-cat', 'f-admin', 'f-x'], built: [], cached: false, mounted: [], code: ['server', ["cds.serve('all')"]],
        cap: "<code>cds.serve('all')</code>: no model given with <code>.from</code>, so <code>'./srv'</code> is used as default, and all services found are served." },
      { hot: ['f-cat', 'f-catjs', 'p-cat'], built: ['cat'], cached: false, mounted: [], code: ['js', ['class CatalogService extends']], fly: ['f-catjs', 'p-cat'],
        cap: 'A provider for <code>CatalogService</code> is constructed. No <code>.with</code> given, so the implementation comes from the <code>.js</code> file with the same basename as the CDS model.' },
      { hot: others.map((s) => 'p-' + s.key), built: sv.map((s) => s.key), cached: false, mounted: [], code: ['server', ["cds.serve('all')"]], fly: ['f-admin', 'p-admin'],
        cap: `${names(others)} have no implementation file, so <code>cds.serve</code> creates instances of <code>cds.ApplicationService</code> for them.` },
      { hot: ['cache'], built: sv.map((s) => s.key), cached: true, mounted: [], code: ['server', ["cds.serve('all')"]],
        cap: 'The constructed providers are cached in <code>cds.services</code>. That makes them accessible to <code>cds.connect</code>, and lets later calls of <code>cds.serve</code> extend them.' },
      { hot: ['p-cat', 'r-cat'], built: sv.map((s) => s.key), cached: true, mounted: ['cat'], code: ['cds', ANNOS[opts.anno].lines.length ? [1] : ['service CatalogService']], fly: ['p-cat', 'r-cat'],
        cap: `<code>.in(app)</code> adds the providers as routers to the express app. ${ANNOS[opts.anno].note}` },
      { hot: others.map((s) => 'r-' + s.key), built: sv.map((s) => s.key), cached: true, mounted: sv.map((s) => s.key), code: ['server', ['.in(app)']], fly: ['p-admin', 'r-admin'],
        cap: `${names(others)}: no <code>@path</code>, so the mount point is the lowercase name, excluding trailing <code>Service</code>, behind the OData V4 prefix.` },
      { hot: ['app'], built: sv.map((s) => s.key), cached: true, mounted: sv.map((s) => s.key), code: ['server', ['app.listen()']], out: true,
        cap: '<code>app.listen()</code>: the app serves requests at these paths.' },
    ];
  }

  function layout() {
    const sv = services();
    visual.querySelector('.sv-body').innerHTML = `
      <div class="sv-flow">
        <div class="sv-col">
          <div class="sv-h"><code>./srv</code></div>
          <span class="chip" data-k="f-cat">cat-service.cds</span>
          <span class="chip sv-js" data-k="f-catjs">cat-service.js</span>
          <span class="chip" data-k="f-admin">admin-service.cds</span>
          ${opts.extra ? `<span class="chip" data-k="f-x">${esc(fileOf(opts.extra))}</span>` : ''}
        </div>
        <div class="sv-col sv-cache" data-k="cache">
          <div class="sv-h"><code>cds.services</code></div>
          ${sv.map((s) => `<div class="sv-prov" data-k="p-${s.key}" data-p="${s.key}"><code>${esc(s.name)}</code><span>${s.impl ? 'impl: ' + s.impl : 'cds.ApplicationService'}</span></div>`).join('')}
          <p class="sv-cache-note">Not cached yet</p>
        </div>
        <div class="sv-col sv-app" data-k="app">
          <div class="sv-h">express <code>app</code></div>
          ${sv.map((s) => `<div class="sv-routes" data-k="r-${s.key}" data-r="${s.key}">${s.paths.map((p) => `<span class="sv-route"><b>${esc(p)}</b><em>${esc(s.name)}</em></span>`).join('')}</div>`).join('')}
          <p class="sv-listen"></p>
        </div>
      </div>`;
  }

  const q = (s) => visual.querySelector(s);
  const K = (k) => q(`[data-k="${k}"]`);

  function draw(i) {
    const st = steps[i];
    visual.querySelectorAll('[data-p]').forEach((e) => e.classList.toggle('is-pending', !st.built.includes(e.dataset.p)));
    visual.querySelectorAll('[data-r]').forEach((e) => e.classList.toggle('is-pending', !st.mounted.includes(e.dataset.r)));
    q('.sv-cache').classList.toggle('is-cached', st.cached);
    q('.sv-cache-note').textContent = st.cached ? 'Cached: cds.services.CatalogService, …' : 'Not cached yet';
    q('.sv-listen').innerHTML = st.out ? '<span class="outcome ok">Listening</span>' : '';
    visual.querySelectorAll('[data-k]').forEach((e) => e.classList.toggle('is-active', st.hot.includes(e.dataset.k)));
    code.show(st.code[0], st.code[1]);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    if (animate && direction === 1 && st.fly) {
      code.show(st.code[0], st.code[1]);
      const [a, b] = st.fly;
      const label = b.startsWith('r-') ? (b === 'r-cat' ? ANNOS[opts.anno].paths[0] : pathOf('AdminService')) : 'provider';
      await travel(layer, K(a), K(b), esc(label), { duration: 640 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate && st.out) appear(q('.sv-listen .outcome'), { from: 'scale(.94)' });
  }

  function update() {
    stage.querySelectorAll('#sv-anno button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === opts.anno)));
    code.setCode('cds', catCds());
    layout();
    steps = buildSteps();
    if (player) player.setSteps(steps.map((s) => ({ caption: s.cap })));
  }

  update();
  player = new Player(stage, { steps: steps.map((s) => ({ caption: s.cap })), render, name: 'Serving' });

  stage.querySelector('#sv-anno').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    opts.anno = b.dataset.v;
    update();
  });

  input.addEventListener('input', () => {
    const v = input.value.trim();
    const reserved = ['CatalogService', 'AdminService'];
    let msg = '', ok = true;
    if (!v) { msg = 'No extra service.'; }
    else if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(v)) { ok = false; msg = 'Use a CDS identifier, for example ReviewsService.'; }
    else if (reserved.includes(v)) { ok = false; msg = `${v} is already in the model.`; }
    else msg = `Served at ${pathOf(v)}`;
    input.setAttribute('aria-invalid', String(!ok));
    hint.textContent = msg;
    if (!ok) return;
    opts.extra = v;
    update();
  });
}
