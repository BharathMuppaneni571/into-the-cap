// Scene: a service exposes a projection on a domain entity, optionally excluding elements, read-only, at a custom path.
// Model lines from capire: get-started/bookshop, guides/services/providing-services; path rules from node.js/cds-serve.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const SCHEMA = `using { Currency, managed, sap } from '@sap/cds/common';
namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title : localized String;
  descr : localized String;
  author : Association to Authors;
  genre : Association to Genres;
  stock : Integer;
  price : Decimal;
  currency : Currency;
}`;

const ELEMENTS = [
  ['createdAt', 'managed'], ['createdBy', 'managed'], ['modifiedAt', 'managed'], ['modifiedBy', 'managed'],
  ['ID', ''], ['title', ''], ['descr', ''], ['author', ''], ['genre', ''], ['stock', ''], ['price', ''], ['currency', ''],
];
const EXCLUDED = ['createdBy', 'modifiedBy'];

export function mountProvidingServices(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const boxes = [...stage.querySelectorAll('input[name="ps-opt"]')];
  let o, steps, code, player;

  const read = () => Object.fromEntries(boxes.map((b) => [b.value, b.checked]));

  function service() {
    const path = o.path ? " @(path:'/browse')" : '';
    const ro = o.readonly ? '@readonly ' : '';
    const ex = o.excluding ? '\n    excluding { createdBy, modifiedBy };' : ';';
    return `using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService${path} {\n  ${ro}entity Books as projection on my.Books${ex}\n}`;
  }
  const served = () => (o.path ? '/browse' : '/odata/v4/catalog');

  function build() {
    visual.querySelector('.ps-body').innerHTML = `
      <div class="ps-grid">
        <div class="card ps-domain">
          <div class="card-title"><code>sap.capire.bookshop.Books</code><span>domain entity</span></div>
          ${ELEMENTS.map(([n, from]) => `<span class="chip" data-d="${n}">${n}${from ? `<span class="ps-from">from ${from}</span>` : ''}</span>`).join('')}
        </div>
        <div class="ps-service">
          <div class="ps-svc-head">
            <code>service CatalogService</code>
            <span class="ps-path" aria-live="polite"></span>
          </div>
          <div class="card ps-entity">
            <div class="card-title"><code>Books</code><span class="ps-ro"></span></div>
            ${ELEMENTS.map(([n]) => `<span class="chip is-pending" data-s="${n}">${n}</span>`).join('')}
          </div>
          <p class="ps-count"></p>
        </div>
      </div>`;
  }

  function buildSteps() {
    const S = [];
    S.push({ caption: 'The domain model: <code>Books</code> includes <code>managed</code>, so it has 12 elements in effect.', file: 'schema', lines: ['entity Books : managed'], st: { svc: false } });
    S.push({
      caption: o.path
        ? '<code>service CatalogService @(path:\'/browse\')</code>: a leading slash makes the path absolute, so it\'s served at <code>/browse</code>.'
        : '<code>service CatalogService</code> is served at a path from its lowercase name, excluding trailing <code>Service</code>, under OData V4\'s default <code>/odata/v4</code>.',
      file: 'srv', lines: ['service CatalogService'], st: { svc: true, path: true },
    });
    S.push({ caption: 'Services usually expose views, aka projections, on underlying domain model entities: <code>Books as projection on my.Books</code>.', file: 'srv', lines: ['as projection on my.Books'], st: { svc: true, path: true, proj: true }, anim: 'project' });
    if (o.excluding) S.push({ caption: '<code>excluding { createdBy, modifiedBy }</code> hides maintainer information from end users.', file: 'srv', lines: ['excluding'], st: { svc: true, path: true, proj: true, ex: true } });
    if (o.readonly) S.push({ caption: '<code>@readonly</code> marks <code>Books</code> as read-only for end users.', file: 'srv', lines: ['@readonly'], st: { svc: true, path: true, proj: true, ex: o.excluding, ro: true } });
    const n = ELEMENTS.length - (o.excluding ? EXCLUDED.length : 0);
    S.push({ caption: `<code>Books</code> is exposed with ${n} elements by <code>CatalogService</code> at <code>${served()}</code>.`, file: 'srv', lines: [], st: { svc: true, path: true, proj: true, ex: o.excluding, ro: o.readonly, done: true } });
    return S;
  }

  function draw(i) {
    const st = steps[i].st;
    visual.querySelector('.ps-service').classList.toggle('is-shown', !!st.svc);
    visual.querySelector('.ps-path').textContent = st.path ? `served at ${served()}` : '';
    visual.querySelector('.ps-path').classList.toggle('is-active', i === 1);
    ELEMENTS.forEach(([n]) => {
      const s = visual.querySelector(`[data-s="${n}"]`);
      const gone = st.ex && EXCLUDED.includes(n);
      s.classList.toggle('is-pending', !st.proj);
      s.classList.toggle('is-excluded', !!gone);
      s.classList.toggle('is-active', i === steps.findIndex((x) => x.lines[0] === 'excluding') && EXCLUDED.includes(n));
      visual.querySelector(`[data-d="${n}"]`).classList.toggle('is-active', steps[i].anim === 'project');
    });
    const ro = visual.querySelector('.ps-ro');
    ro.textContent = st.ro ? '@readonly' : '';
    ro.classList.toggle('is-active', !!st.ro && !st.done);
    const n = ELEMENTS.length - (st.ex ? EXCLUDED.length : 0);
    visual.querySelector('.ps-count').textContent = st.proj ? `${n} elements exposed` : '';
    code.show(steps[i].file, steps[i].lines);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && step.anim === 'project') {
      draw(i - 1);
      code.show(step.file, step.lines);
      await Promise.all(ELEMENTS.map(([n], k) => travel(layer, visual.querySelector(`[data-d="${n}"]`), visual.querySelector(`[data-s="${n}"]`), n, { delay: k * 50, duration: 620 })));
      if (!isCurrent()) return;
    }
    const wasShown = visual.querySelector('.ps-service').classList.contains('is-shown');
    draw(i);
    if (animate && step.st.svc && !wasShown) appear(visual.querySelector('.ps-service'));
  }

  function setup() {
    o = read();
    build();
    steps = buildSteps();
    const f = [
      { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: service() },
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: SCHEMA, caption: 'Books from capire\'s bookshop sample.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#ps-code'), f, { label: 'Service and domain model' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Service projection' });
    else player.setSteps(steps);
  }

  boxes.forEach((b) => b.addEventListener('change', setup));
  setup();
}
