// Scene: named aspects applied to an entity, as includes (shortcut syntax) or as a sequence of extend directives.
// Both produce the same effective entity. From capire guides/domain (Aspects) and cds/cdl (Aspects, Named Aspects,
// Shortcut Syntax); aspect definitions from cds/common.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ASPECTS = {
  cuid: { src: '@sap/cds/common', els: [{ n: 'ID', t: 'UUID', key: true, full: 'key ID : UUID;' }] },
  managed: {
    src: '@sap/cds/common',
    els: [
      { n: 'createdAt', t: 'Timestamp', full: 'createdAt  : Timestamp @cds.on.insert : $now;' },
      { n: 'createdBy', t: 'User', full: 'createdBy  : User      @cds.on.insert : $user;' },
      { n: 'modifiedAt', t: 'Timestamp', full: 'modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;' },
      { n: 'modifiedBy', t: 'User', full: 'modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;' },
    ],
  },
  NamedAspect: { src: 'db/schema.cds', els: [{ n: 'someAdditionalField', t: 'String', full: 'someAdditionalField : String;' }] },
};
const ORDER = ['cuid', 'managed', 'NamedAspect'];
const OWN = [{ n: 'title', t: 'String', full: 'title : String;' }];

const COMMON = `aspect cuid {
  key ID : UUID; //> automatically filled in
}

aspect managed {
  createdAt  : Timestamp @cds.on.insert : $now;
  createdBy  : User      @cds.on.insert : $user;
  modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;
  modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;
}`;

export function mountAspects(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const synBtns = [...stage.querySelectorAll('#ap-syntax button')];
  const boxes = [...stage.querySelectorAll('input[name="ap-aspect"]')];
  let o, steps, code, player;
  const q = (sel) => visual.querySelector(sel);

  const read = () => ({
    syntax: synBtns.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.syntax,
    picked: ORDER.filter((a) => boxes.find((b) => b.value === a).checked),
  });
  const effective = () => [...o.picked.flatMap((a) => ASPECTS[a].els.map((e) => ({ ...e, from: a }))), ...OWN.map((e) => ({ ...e, from: null }))];

  function schema() {
    const common = o.picked.filter((a) => a !== 'NamedAspect');
    const lines = [];
    if (common.length) lines.push(`using { ${common.join(', ')} } from '@sap/cds/common';`, '');
    lines.push('aspect NamedAspect { someAdditionalField : String }', '');
    if (o.syntax === 'include') {
      lines.push(`entity Books${o.picked.length ? ' : ' + o.picked.join(', ') : ''} {`, '  title : String;', '}');
    } else {
      lines.push('entity Books {}');
      o.picked.forEach((a) => lines.push(`extend Books with ${a};`));
      lines.push('extend Books with {', '  title : String;', '}');
    }
    return lines.join('\n');
  }
  function effectiveCode() {
    return ['// the effective entity, as consumers see it', 'entity Books {', ...effective().map((e) => `  ${e.full}`), '}'].join('\n');
  }
  function files() {
    return [
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema() },
      { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON, caption: 'Excerpt of the model shipped with @sap/cds 10.2.' },
      { id: 'eff', label: 'effective', lang: 'cds', code: effectiveCode(), caption: 'Written out by hand to show the merged result; the compiler keeps it as a model, not as a file.' },
    ];
  }

  // ---------- DOM
  function build() {
    const eff = effective();
    const header = o.syntax === 'include'
      ? `<code class="ap-head">entity Books${o.picked.length ? ' : ' : ''}${o.picked.map((a) => `<span class="ap-tok" data-h="tok:${a}">${a}</span>`).join(', ')}</code>`
      : '<code class="ap-head">entity Books {}</code>';
    visual.querySelector('.ap-body').innerHTML = `
      <div class="ap-grid">
        <div class="ap-aspects">
          ${ORDER.map((a) => `
            <div class="card ap-aspect${o.picked.includes(a) ? '' : ' is-off'}">
              <div class="card-title"><code>aspect ${a}</code><span>${o.picked.includes(a) ? ASPECTS[a].src : 'not applied'}</span></div>
              ${ASPECTS[a].els.map((e) => `<span class="chip" data-h="asp:${e.n}">${e.key ? 'key ' : ''}${e.n} : ${e.t}</span>`).join('')}
            </div>`).join('')}
        </div>
        <div class="ap-right">
          <div class="ap-directives">
            <div class="ap-label">${o.syntax === 'include' ? 'Includes, inheritance-like syntax' : 'A sequence of extends'}</div>
            ${o.syntax === 'include' ? `<span class="chip ap-dir" data-h="dir:head">${header}</span>` : `
              <span class="chip ap-dir" data-h="dir:head">entity Books {}</span>
              ${o.picked.map((a) => `<span class="chip ap-dir" data-h="dir:${a}">extend Books with ${a};</span>`).join('')}
              <span class="chip ap-dir" data-h="dir:own">extend Books with { title : String; }</span>`}
          </div>
          <div class="card ap-entity">
            <div class="card-title"><code>Books</code><span class="ap-count"></span></div>
            ${eff.map((e) => `<div class="ap-erow" data-el="${e.n}"><span class="chip" data-h="el:${e.n}">${e.key ? 'key ' : ''}${e.n} : ${e.t}</span><span class="ap-from">${e.from ? `from ${e.from}` : 'own'}</span></div>`).join('')}
          </div>
        </div>
      </div>`;
  }

  // ---------- Steps
  function buildSteps() {
    const S = [];
    let cur = { landed: [], hi: [] };
    const add = (caption, file, lines, patch, anim) => { cur = { ...cur, hi: [], ...patch }; S.push({ caption, file, lines, st: cur, anim }); };
    const inc = o.syntax === 'include';

    add('<code>aspect NamedAspect</code> declares a definition that is only meant to be used in extensions, not as a type for elements. <code>cuid</code> and <code>managed</code> are aspects from <code>@sap/cds/common</code>.',
      'schema', ['aspect NamedAspect'], { hi: ['asp:someAdditionalField'] });
    add(inc
      ? `<code>entity Books : ${o.picked.join(', ') || '…'}</code> is syntactical sugar, equivalent to a sequence of <code>extend</code> directives. Switch the syntax above to compare.`
      : '<code>define entity Books {}</code> starts with no elements. Each <code>extend</code> adds to it, in order.',
    'schema', ['entity Books'], { hi: ['dir:head'] });
    o.picked.forEach((a) => {
      const els = ASPECTS[a].els;
      const names = els.map((e) => e.n);
      add(`${inc ? `Including <code>${a}</code>` : `<code>extend Books with ${a}</code>`} adds all the aspect's fields to the entity: ${names.map((n) => `<code>${n}</code>`).join(', ')}.`,
        a === 'NamedAspect' || !inc ? 'schema' : 'common', inc ? (a === 'NamedAspect' ? ['entity Books'] : [`aspect ${a}`]) : [`extend Books with ${a}`],
        { landed: [...cur.landed, ...names], hi: [inc ? `tok:${a}` : `dir:${a}`, ...names.map((n) => `el:${n}`), ...names.map((n) => `asp:${n}`)] },
        () => Promise.all(els.map((e, k) => travel(layer, q(`[data-h="asp:${e.n}"]`), q(`[data-h="el:${e.n}"]`), `${e.key ? 'key ' : ''}${e.n} : ${e.t}`, { delay: k * 90 }))));
    });
    add(inc ? 'Then the elements declared in the entity\'s own braces: <code>title</code>.' : '<code>extend Books with { title : String; }</code> adds the entity\'s own element last.',
      'schema', inc ? ['title : String'] : ['extend Books with {', 'title : String'],
      { landed: [...cur.landed, 'title'], hi: [inc ? 'dir:head' : 'dir:own', 'el:title'] },
      () => travel(layer, q(inc ? '[data-h="dir:head"]' : '[data-h="dir:own"]'), q('[data-h="el:title"]'), 'title : String'));
    const n = effective().length;
    add(`The separation into aspects is fully transparent to consumers: they see one <code>Books</code> with ${n} element${n === 1 ? '' : 's'}, the same for both syntaxes.`,
      'eff', [], { hi: ['entity'], done: true });
    return S;
  }

  // ---------- Draw
  function draw(st) {
    effective().forEach((e) => q(`.ap-erow[data-el="${e.n}"]`).classList.toggle('is-pending', !st.landed.includes(e.n)));
    q('.ap-count').textContent = `${st.landed.length} of ${effective().length} elements`;
    q('.ap-entity').classList.toggle('is-done', !!st.done);
    q('.ap-entity').classList.toggle('is-active', st.hi.includes('entity'));
    visual.querySelectorAll('[data-h]').forEach((el) => el.classList.toggle('is-active', st.hi.includes(el.dataset.h)));
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && i > 0 && step.anim) {
      draw({ ...steps[i - 1].st, hi: step.st.hi.filter((h) => !h.startsWith('el:')) });
      code.show(step.file, step.lines);
      await step.anim();
      if (!isCurrent()) return;
    }
    draw(step.st);
    code.show(step.file, step.lines);
    if (animate) {
      step.st.hi.filter((h) => h.startsWith('el:')).forEach((h) => pulse(q(`[data-h="${h}"]`)));
      if (step.st.done) appear(q('.ap-entity'), { from: 'scale(.985)', duration: 320 });
    }
  }

  function setup() {
    o = read();
    build();
    steps = buildSteps();
    const f = files();
    if (!code) code = codePanel(stage.querySelector('#ap-code'), f, { label: 'Model and effective entity' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Aspects' });
    else player.setSteps(steps);
  }

  synBtns.forEach((b) => b.addEventListener('click', () => {
    synBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const at = player ? player.index : 0;
    setup();
    // keep the learner's place when only the syntax changes
    if (at) player.go(Math.min(at, steps.length - 1));
  }));
  boxes.forEach((b) => b.addEventListener('change', setup));
  setup();
}
