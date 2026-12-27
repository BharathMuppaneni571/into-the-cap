// Scene: annotate a service with @protocol / @path (or the shortcuts) and watch where it gets served.
// Rules, default paths and examples are from capire, node.js/cds-serve (cds.protocols, @protocol, @path, .at).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const ADAPTERS = [
  { kind: 'odata', name: 'OData V4', base: '/odata/v4', note: 'out of the box' },
  { kind: 'rest', name: 'REST', base: '/rest', note: 'out of the box' },
  { kind: 'graphql', name: 'GraphQL', base: '/graphql', note: 'with @cap-js/graphql' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function mountProtocols(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const styleSeg = stage.querySelector('#pr-style');
  const nameSeg = stage.querySelector('#pr-name');
  const pathSeg = stage.querySelector('#pr-path');
  const boxes = [...stage.querySelectorAll('input[name="pr-kind"]')];
  const kindsField = stage.querySelector('#pr-kinds');
  let style = 'protocol', name = 'CatalogService', path = 'none', steps, code, player, els;

  const picked = () => (style === 'default' ? ['odata'] : boxes.filter((b) => b.checked).map((b) => b.value));
  const slug = () => name.replace(/Service$/, '').toLowerCase();

  function annotations() {
    const k = picked();
    const lines = [];
    if (style === 'protocol') {
      if (!k.length) lines.push("@protocol: 'none'");
      else if (k.length === 1) lines.push(`@protocol: '${k[0]}'`);
      else lines.push(`@protocol: [${k.map((x) => `'${x}'`).join(', ')}]`);
    }
    if (style === 'shortcut') k.forEach((x) => lines.push(`@${x}`));
    if (path === 'rel') lines.push("@path: 'browse'");
    if (path === 'abs') lines.push("@path: '/browse'");
    return lines;
  }

  function model() {
    return [...annotations(), `service ${name} {`, '  entity Books as projection on my.Books;', '}'].join('\n');
  }

  // Outcome per capire's rules
  function outcome() {
    const k = picked();
    if (style === 'protocol' && !k.length) return { internal: true, endpoints: [] };
    if (style === 'shortcut' && k.length > 1) return { shortcutMulti: true, endpoints: [] };
    const kinds = k.length ? k : ['odata'];
    const seg = path === 'rel' ? 'browse' : slug();
    if (path === 'abs' && kinds.length > 1) return { absMulti: true, endpoints: [], kinds };
    const endpoints = kinds.map((kind) => {
      const a = ADAPTERS.find((x) => x.kind === kind);
      const p = path === 'abs' ? '/browse' : kind === 'graphql' ? '/graphql' : `${a.base}/${seg}`;
      return { kind, p };
    });
    return { endpoints, kinds, seg };
  }

  function requestLine(e) {
    if (e.kind === 'graphql') return `POST ${e.p}   (GraphQL query in the body)`;
    return `GET ${e.p}/Books`;
  }

  // ---------- DOM
  function build() {
    visual.querySelector('.pr-body').innerHTML = `
      <div class="card pr-service">
        <div class="card-title"><code>srv/cat-service.cds</code><span>service definition</span></div>
        <div class="pr-annos"></div>
        <span class="chip pr-svc"></span>
      </div>
      <div class="pr-adapters">
        ${ADAPTERS.map((a) => `
          <div class="pr-adapter" data-kind="${a.kind}">
            <div class="pr-an"><strong>${a.name}</strong><span>${a.note}</span></div>
            <code class="pr-base">${a.base}</code>
          </div>`).join('')}
      </div>
      <div class="card pr-out">
        <div class="card-title"><code>Served at</code><span class="pr-count"></span></div>
        <ul class="pr-endpoints"></ul>
        <p class="pr-msg"></p>
      </div>`;
    els = {
      annos: visual.querySelector('.pr-annos'),
      svc: visual.querySelector('.pr-svc'),
      adapter: (k) => visual.querySelector(`.pr-adapter[data-kind="${k}"]`),
      out: visual.querySelector('.pr-out'),
      list: visual.querySelector('.pr-endpoints'),
      msg: visual.querySelector('.pr-msg'),
      count: visual.querySelector('.pr-count'),
      service: visual.querySelector('.pr-service'),
    };
  }

  // ---------- Steps. st: { lit: [kinds], seg: bool, served: bool, hiAnno: bool }
  function buildSteps() {
    const o = outcome();
    const k = picked();
    const S = [];
    const annos = annotations().filter((l) => !l.startsWith('@path'));
    let cap;
    if (style === 'default') cap = `<code>${name}</code> has no protocol annotation. The default protocol is OData V4.`;
    else if (style === 'protocol') cap = !k.length ? '<code>@protocol: \'none\'</code> will treat the service as internal.' : `<code>@protocol</code> configures at which protocol(s) a service is served: ${k.map((x) => `<code>${x}</code>`).join(', ')}.` + (k.includes('odata') ? ' <code>odata</code> is a shortcut for <code>odata-v4</code>.' : '');
    else cap = !k.length ? 'No shortcut annotation, so the default protocol applies: OData V4.' : k.length > 1 ? 'The shortcuts <code>@rest</code>, <code>@odata</code>, <code>@graphql</code> are only supported for services served at only one protocol.' : `The shortcut <code>@${k[0]}</code> serves <code>${name}</code> at one protocol.`;
    S.push({ caption: cap, file: 'cds', lines: annos.length ? annos : [`service ${name}`], st: { hiAnno: true } });

    if (o.internal || o.shortcutMulti) {
      S.push({
        caption: o.internal ? 'No protocol adapter serves it, so it has no endpoint. Other code in the app can still use it.' : 'Use <code>@protocol: [...]</code> to serve a service at more than one protocol. The stage stops here.',
        file: 'cds', lines: annos, st: { done: true },
      });
      return S;
    }

    S.push({
      caption: 'The framework provides adapters for OData V4 and REST out of the box. GraphQL can be served by using the open source package <code>@cap-js/graphql</code>.',
      file: 'cds', lines: annos.length ? annos : [`service ${name}`],
      st: { lit: o.kinds || ['odata'] }, anim: 'adapters',
    });

    const pathCap = path === 'abs'
      ? (o.absMulti ? '<code>@path: \'/browse\'</code> is absolute. Be aware that using an absolute path will disallow serving the service at multiple protocols.' : '<code>@path: \'/browse\'</code> starts with a slash, so it is used as is: <code>/browse</code>, without the protocol\'s prefix.')
      : path === 'rel' ? '<code>@path: \'browse\'</code> is relative, so it is appended to the protocol\'s default path.'
        : `Without <code>@path</code>, the path comes from the service's lowercase name, excluding trailing <em>Service</em>: <code>${slug()}</code>.`;
    S.push({ caption: pathCap, file: 'cds', lines: path === 'none' ? [`service ${name}`] : ['@path'], st: { lit: o.kinds, seg: true } });

    if (o.absMulti) {
      S.push({ caption: 'Pick one protocol, or a relative path, to get endpoints.', file: 'cds', lines: ['@path'], st: { lit: o.kinds, seg: true, done: true } });
      return S;
    }
    S.push({
      caption: `${name} is served at ${o.endpoints.map((e) => `<code>${e.p}</code>`).join(', ')}.` + (k.includes('graphql') ? ' GraphQL is listed at <code>/graphql</code> as capire shows it.' : ''),
      file: 'req', lines: o.endpoints.map((e) => requestLine(e)),
      st: { lit: o.kinds, seg: true, served: true }, anim: 'serve',
    });
    return S;
  }

  function draw(i) {
    const st = steps[i].st;
    const o = outcome();
    const annos = annotations();
    els.annos.innerHTML = annos.length
      ? annos.map((l) => `<span class="chip pr-anno${(st.hiAnno && !l.startsWith('@path')) || (st.seg && !st.served && l.startsWith('@path')) ? ' is-active' : ''}">${esc(l)}</span>`).join('')
      : '<span class="pr-none">no annotations</span>';
    els.svc.innerHTML = `service <span class="pr-name${st.seg && !st.served && path === 'none' ? ' is-active' : ''}">${esc(name)}</span> { ... }`;
    ADAPTERS.forEach((a) => {
      const el = els.adapter(a.kind);
      const on = (st.lit || []).includes(a.kind);
      el.classList.toggle('is-on', on);
      el.classList.toggle('is-active', on && i === steps.findIndex((s) => s.anim === 'adapters'));
    });
    const seg = o.seg;
    els.list.innerHTML = st.served
      ? o.endpoints.map((e) => `<li class="is-active"><code class="pr-p">${esc(e.p)}</code><span class="pr-r">${esc(requestLine(e))}</span></li>`).join('')
      : st.seg && !o.absMulti
        ? (o.endpoints || []).map((e) => `<li><code class="pr-p">${esc(e.p.replace(path === 'abs' ? '/browse' : seg, ''))}<mark>${path === 'abs' ? '/browse' : e.kind === 'graphql' ? '' : esc(seg)}</mark></code></li>`).join('')
        : '';
    els.count.textContent = st.served ? `${o.endpoints.length} endpoint${o.endpoints.length > 1 ? 's' : ''}` : '';
    els.msg.textContent = o.internal && st.done ? 'Internal: not served to any protocol.'
      : o.shortcutMulti && st.done ? 'Shortcuts with more than one protocol are not supported.'
        : o.absMulti && st.seg ? 'An absolute path disallows serving at multiple protocols.' : '';
    els.msg.classList.toggle('is-warn', !!els.msg.textContent);
    code.show(steps[i].file, steps[i].lines);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && step.anim && i > 0) {
      draw(i - 1);
      code.show(step.file, step.lines);
      const kinds = step.st.lit || [];
      if (step.anim === 'adapters') await Promise.all(kinds.map((k, n) => travel(layer, els.service, els.adapter(k), esc(k), { delay: n * 90 })));
      if (step.anim === 'serve') await Promise.all(kinds.map((k, n) => travel(layer, els.adapter(k), els.out, esc(outcome().endpoints[n]?.p || ''), { delay: n * 90 })));
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate && step.st.served) els.list.querySelectorAll('li').forEach((li, n) => appear(li, { delay: n * 60 }));
  }

  function setup() {
    build();
    steps = buildSteps();
    const o = outcome();
    const req = o.endpoints.length ? o.endpoints.map(requestLine).join('\n') : (o.internal ? '// internal: no endpoint' : '// no endpoint');
    const f = [
      { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: model(), caption: 'Annotations as in capire\'s @protocol and @path examples.' },
      { id: 'req', label: 'requests', lang: 'http', code: req, caption: 'Where a request for Books goes. capire lists the served paths; the request lines are illustrative.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#pr-code'), f, { label: 'Service and requests' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Protocols' });
    else player.setSteps(steps);
  }

  function segPress(segEl, attr, cb) {
    segEl.addEventListener('click', (e) => {
      const b = e.target.closest(`button[data-${attr}]`); if (!b) return;
      segEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      cb(b.dataset[attr]);
      syncKinds();
      setup();
    });
  }
  function syncKinds() {
    const off = style === 'default';
    kindsField.classList.toggle('is-off', off);
    boxes.forEach((b) => { b.disabled = off; });
    stage.querySelector('#pr-kinds-hint').textContent = off ? 'Default: OData V4. Choose @protocol or the shortcuts to pick protocols.' : '';
  }
  segPress(styleSeg, 'style', (v) => { style = v; });
  segPress(nameSeg, 'name', (v) => { name = v; });
  segPress(pathSeg, 'path', (v) => { path = v; });
  boxes.forEach((b) => b.addEventListener('change', setup));
  syncKinds();
  setup();
}
