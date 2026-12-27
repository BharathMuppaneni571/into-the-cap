// Scene: aspects from @sap/cds/common land in an entity, become columns, then INSERT and UPDATE fill them.
// Element declarations are copied from capire (cds/common, guides/domain) and the shipped @sap/cds/common.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const ASPECTS = {
  cuid: [
    { n: 'ID', decl: 'key ID : UUID;', sql: 'NVARCHAR(36)', line: 'key ID : UUID' },
  ],
  managed: [
    { n: 'createdAt', decl: 'createdAt  : Timestamp @cds.on.insert : $now;', sql: 'TIMESTAMP', line: 'createdAt  :' },
    { n: 'createdBy', decl: 'createdBy  : User      @cds.on.insert : $user;', sql: 'NVARCHAR(255)', line: 'createdBy  :' },
    { n: 'modifiedAt', decl: 'modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;', sql: 'TIMESTAMP', line: 'modifiedAt :' },
    { n: 'modifiedBy', decl: 'modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;', sql: 'NVARCHAR(255)', line: 'modifiedBy :' },
  ],
  temporal: [
    { n: 'validFrom', decl: 'validFrom : Timestamp @cds.valid.from;', sql: 'TIMESTAMP', line: 'validFrom :' },
    { n: 'validTo', decl: 'validTo   : Timestamp @cds.valid.to;', sql: 'TIMESTAMP', line: 'validTo   :' },
  ],
};
const OWN = [{ n: 'title', decl: 'title : String(111);', sql: 'NVARCHAR(111)' }];

const COMMON_CDS = `aspect cuid {
  key ID : UUID; //> automatically filled in
}

aspect managed {
  createdAt  : Timestamp @cds.on.insert : $now;
  createdBy  : User      @cds.on.insert : $user;
  modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;
  modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;
}

aspect temporal {
  validFrom : Timestamp @cds.valid.from;
  validTo   : Timestamp @cds.valid.to;
}

type User : String(255);`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const chipHtml = (decl) => esc(decl).replace(/(@[\w.]+)/g, '<span class="an">$1</span>');

export function mountCommonTypes(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const nameInput = stage.querySelector('#ct-entity');
  const hint = stage.querySelector('#ct-entity-hint');
  const boxes = [...stage.querySelectorAll('input[name="ct-aspect"]')];
  let cfg = readCfg();
  let code, player, steps, els;

  function readCfg() {
    const picked = Object.fromEntries(boxes.map((b) => [b.value, b.checked]));
    return { name: nameInput.value.trim() || 'Books', ...picked };
  }

  function elementsFor(c) {
    const list = [];
    ['cuid', 'managed', 'temporal'].forEach((a) => { if (c[a]) ASPECTS[a].forEach((e) => list.push({ ...e, from: a })); });
    OWN.forEach((e) => list.push({ ...e, from: null }));
    return list;
  }

  function files(c) {
    const picked = ['cuid', 'managed', 'temporal'].filter((a) => c[a]);
    const using = picked.length ? `using { ${picked.join(', ')} } from '@sap/cds/common';\n\n` : '';
    const incl = picked.length ? ` : ${picked.join(', ')}` : '';
    const schema = `${using}entity ${c.name}${incl} {\n  title : String(111);\n}`;
    const cols = elementsFor(c).map((e) => `  ${e.n} ${e.sql},`);
    const pk = c.cuid ? ['  PRIMARY KEY(ID)'] : [];
    if (!pk.length) cols[cols.length - 1] = cols[cols.length - 1].replace(/,$/, '');
    const sql = [`CREATE TABLE ${c.name} (`, ...cols, ...pk, ');'].join('\n');
    const post = c.managed
      ? `{ "title": "Wuthering Heights", "createdBy": "mallory" }`
      : `{ "title": "Wuthering Heights" }`;
    const req = [
      `POST /${c.name}`,
      post,
      `// current user ($user): alice`,
      ...(c.cuid ? ['', `PATCH /${c.name}/<ID>`, `{ "title": "Sturmhöhe" }`, `// current user ($user): bob`] : []),
    ].join('\n');
    return [
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
      { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON_CDS, caption: 'Excerpt of the model shipped with @sap/cds 10.2.' },
      { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
      { id: 'req', label: 'requests', lang: 'http', code: req, caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
    ];
  }

  // ---------- DOM
  function build(c) {
    const list = elementsFor(c);
    const cols = list.map((e) => e.n);
    const widths = cols.map((n) => (n === 'ID' ? '300px' : /At$|valid/.test(n) ? '210px' : n === 'title' ? '170px' : '130px'));
    visual.querySelector('.ct-body').innerHTML = `
      <div class="ct-aspects">
        ${['cuid', 'managed', 'temporal'].map((a) => `
          <div class="card ct-aspect${c[a] ? '' : ' is-off'}" data-aspect="${a}">
            <div class="card-title"><code>aspect ${a}</code><span>${c[a] ? 'included' : 'not included'}</span></div>
            ${ASPECTS[a].map((e) => `<span class="chip" data-chip="${e.n}">${chipHtml(e.decl)}</span>`).join('')}
          </div>`).join('')}
      </div>
      <div class="ct-mid">
        <div class="card ct-entity">
          <div class="card-title"><code>entity ${esc(c.name)}</code><span>effective elements</span></div>
          ${list.map((e) => `<div class="erow${e.from ? ' is-pending' : ''}" data-el="${e.n}"><span class="chip">${chipHtml(e.decl)}</span>${e.from ? `<span class="erow-from">from ${e.from}</span>` : ''}</div>`).join('')}
        </div>
        <div class="ct-flow">
          <div class="ghost-card ct-client">
            <div class="ct-label">Client</div>
            <span class="chip ct-req" data-req="post">POST /${esc(c.name)}</span>
            ${c.cuid ? `<span class="chip ct-req" data-req="patch">PATCH /${esc(c.name)}/&lt;ID&gt;</span>` : ''}
          </div>
          <div class="card ct-runtime">
            <div class="card-title"><code>Generic service provider</code><span class="ct-who"></span></div>
            <div class="ct-payload" aria-label="Request payload"></div>
            <ol class="ct-log"></ol>
          </div>
        </div>
      </div>
      <div class="db">
        <div class="db-label"><span>Table <code>${esc(c.name)}</code></span><span class="db-count"></span></div>
        <div class="db-scroll" tabindex="0" aria-label="Database table ${esc(c.name)}, scrollable">
          <div class="db-plane">
            <div class="db-grid" role="table" aria-label="Table ${esc(c.name)}" style="grid-template-columns:${widths.join(' ')}">
              <div class="db-tr db-thead" role="row">${cols.map((n) => `<div class="th" role="columnheader" data-col="${n}">${n}</div>`).join('')}</div>
              <div class="db-tr db-row" role="row">${cols.map((n) => `<div class="td" role="cell" data-col="${n}"><span class="v"></span><span class="old"></span></div>`).join('')}</div>
              <div class="db-empty">No rows</div>
            </div>
          </div>
        </div>
      </div>`;
    els = {
      chip: (n) => visual.querySelector(`.ct-aspect [data-chip="${n}"]`),
      erow: (n) => visual.querySelector(`.erow[data-el="${n}"]`),
      th: (n) => visual.querySelector(`.th[data-col="${n}"]`),
      td: (n) => visual.querySelector(`.td[data-col="${n}"]`),
      req: (k) => visual.querySelector(`.ct-req[data-req="${k}"]`),
      payload: visual.querySelector('.ct-payload'),
      log: visual.querySelector('.ct-log'),
      who: visual.querySelector('.ct-who'),
      db: visual.querySelector('.db'),
      scroll: visual.querySelector('.db-scroll'),
      row: visual.querySelector('.db-row'),
      count: visual.querySelector('.db-count'),
      runtime: visual.querySelector('.ct-runtime'),
    };
  }

  // ---------- Steps
  function buildSteps(c) {
    const list = elementsFor(c);
    const uuid = (crypto.randomUUID && crypto.randomUUID()) || '3f1c6e9a-2b7d-4c55-9e0a-8d1f4b6a2c71';
    const t0 = new Date(); t0.setMilliseconds(0);
    const t1 = new Date(t0.getTime() + 4 * 60 * 1000 + 12 * 1000);
    const iso0 = t0.toISOString(), iso1 = t1.toISOString();
    const N = esc(c.name);
    const S = [];
    const picked = ['cuid', 'managed', 'temporal'].filter((a) => c[a]);

    S.push({
      caption: picked.length
        ? `<code>${N}</code> includes ${picked.map((a) => `<code>${a}</code>`).join(', ')} from <code>@sap/cds/common</code>.`
        : `<code>${N}</code> includes no aspects. Pick one above to see what it adds.`,
      code: ['schema', ['entity ']],
      apply: (s) => { s.active.erows = ['title']; },
    });

    if (c.cuid) S.push({
      caption: 'Including <code>cuid</code> adds a canonical primary key: <code>key ID : UUID</code>.',
      code: ['common', ['key ID : UUID']],
      apply: (s) => { s.landed.add('ID'); s.active.chips = ['ID']; s.active.erows = ['ID']; },
      anim: () => travel(layer, els.chip('ID'), els.erow('ID').querySelector('.chip'), chipHtml('key ID : UUID;')),
    });
    if (c.managed) S.push({
      caption: '<code>managed</code> adds four elements. Their <code>@cds.on.insert</code> and <code>@cds.on.update</code> annotations tell the runtime what to fill in.',
      code: ['common', ASPECTS.managed.map((e) => e.line)],
      apply: (s) => { ASPECTS.managed.forEach((e) => s.landed.add(e.n)); s.active.chips = ASPECTS.managed.map((e) => e.n); s.active.erows = s.active.chips.slice(); },
      anim: () => Promise.all(ASPECTS.managed.map((e, i) => travel(layer, els.chip(e.n), els.erow(e.n).querySelector('.chip'), chipHtml(e.decl), { delay: i * 110 }))),
    });
    if (c.temporal) S.push({
      caption: '<code>temporal</code> adds <code>validFrom</code> and <code>validTo</code>, tagged with <code>@cds.valid.from</code> and <code>@cds.valid.to</code>.',
      code: ['common', ASPECTS.temporal.map((e) => e.line)],
      apply: (s) => { ASPECTS.temporal.forEach((e) => s.landed.add(e.n)); s.active.chips = ASPECTS.temporal.map((e) => e.n); s.active.erows = s.active.chips.slice(); },
      anim: () => Promise.all(ASPECTS.temporal.map((e, i) => travel(layer, els.chip(e.n), els.erow(e.n).querySelector('.chip'), chipHtml(e.decl), { delay: i * 110 }))),
    });

    S.push({
      caption: `Compiled to SQL, the declared entity becomes a table and each element a column${c.cuid ? ', with <code>ID</code> as primary key' : ''}.`,
      code: ['sql', list.map((e) => `  ${e.n} `).concat(c.cuid ? ['PRIMARY KEY'] : [])],
      apply: (s) => { s.columns = true; s.active.th = list.map((e) => e.n); },
      anim: () => Promise.all(list.map((e, i) => travel(layer, els.erow(e.n).querySelector('.chip'), els.th(e.n), `${e.n} ${e.sql}`, { delay: i * 70, duration: 680 }))),
    });

    S.push({
      caption: `A client creates an entry with <code>POST /${N}</code>. The payload reaches the generic service provider.`,
      code: ['req', [`POST /`, '{ "title"']],
      apply: (s) => {
        s.phase = 'insert'; s.who = 'alice'; s.row = 'pending';
        s.payload = c.managed ? [['title', 'Wuthering Heights'], ['createdBy', 'mallory']] : [['title', 'Wuthering Heights']];
        s.vals.title = 'Wuthering Heights'; s.active.req = 'post'; s.active.cells = ['title'];
      },
      anim: () => travel(layer, els.req('post'), els.payload, c.managed ? '{ "title": "Wuthering Heights", "createdBy": "mallory" }' : '{ "title": "Wuthering Heights" }'),
    });

    if (c.managed) S.push({
      caption: 'Managed fields are write-protected for external clients, so the payload is cleansed: <code>createdBy: "mallory"</code> is ignored.',
      code: ['common', ['createdBy  :']],
      apply: (s) => { s.struck = ['createdBy']; s.log.push('payload cleansed: createdBy ignored'); s.active.log = [s.log.length - 1]; s.active.erows = ['createdBy']; },
    });

    if (c.cuid) S.push({
      caption: 'The service provider fills the UUID key with an auto-generated UUID.',
      code: ['common', ['key ID : UUID']],
      apply: (s) => { s.vals.ID = uuid; s.log.push('ID: auto-generated UUID'); s.active.log = [s.log.length - 1]; s.active.cells = ['ID']; s.active.erows = ['ID']; },
      anim: () => travel(layer, els.runtime, els.td('ID'), esc(uuid)),
    });

    if (c.managed) {
      S.push({
        caption: '<code>@cds.on.insert : $now</code> fills <code>createdAt</code> and <code>modifiedAt</code> with the current server time, in UTC.',
        code: ['common', ['createdAt  :', 'modifiedAt :']],
        apply: (s) => { s.vals.createdAt = iso0; s.vals.modifiedAt = iso0; s.log.push('createdAt, modifiedAt: $now'); s.active.log = [s.log.length - 1]; s.active.cells = ['createdAt', 'modifiedAt']; s.active.erows = ['createdAt', 'modifiedAt']; },
        anim: () => Promise.all([travel(layer, els.runtime, els.td('createdAt'), iso0), travel(layer, els.runtime, els.td('modifiedAt'), iso0, { delay: 120 })]),
      });
      S.push({
        caption: '<code>@cds.on.insert : $user</code> fills <code>createdBy</code> and <code>modifiedBy</code> with the current user\'s ID: <code>alice</code>.',
        code: ['common', ['createdBy  :', 'modifiedBy :']],
        apply: (s) => { s.vals.createdBy = 'alice'; s.vals.modifiedBy = 'alice'; s.log.push('createdBy, modifiedBy: $user'); s.active.log = [s.log.length - 1]; s.active.cells = ['createdBy', 'modifiedBy']; s.active.erows = ['createdBy', 'modifiedBy']; },
        anim: () => Promise.all([travel(layer, els.runtime, els.td('createdBy'), 'alice'), travel(layer, els.runtime, els.td('modifiedBy'), 'alice', { delay: 120 })]),
      });
    }

    S.push({
      caption: `The row is written to table <code>${N}</code>.` + (c.temporal ? ' <code>validFrom</code> and <code>validTo</code> stay empty here: capire says writing temporal data must be done in custom handlers.' : ''),
      code: ['req', ['POST /']],
      apply: (s) => { s.row = 'stored'; s.active.row = true; if (c.temporal) { s.nulls = ['validFrom', 'validTo']; } },
    });

    if (c.cuid) {
      S.push({
        caption: `Now <code>bob</code> changes the title with <code>PATCH /${N}/&lt;ID&gt;</code>.`,
        code: ['req', ['PATCH /', '{ "title": "Sturm']],
        apply: (s) => {
          s.phase = 'update'; s.who = 'bob'; s.payload = [['title', 'Sturmhöhe']]; s.struck = []; s.log = [];
          s.old.title = s.vals.title; s.vals.title = 'Sturmhöhe'; s.active.req = 'patch'; s.active.cells = ['title'];
        },
        anim: () => travel(layer, els.req('patch'), els.payload, '{ "title": "Sturmhöhe" }'),
      });
      if (c.managed) S.push({
        caption: '<code>@cds.on.update</code> refreshes <code>modifiedAt</code> with <code>$now</code> and <code>modifiedBy</code> with <code>$user</code>. Only these two carry it.',
        code: ['common', ['modifiedAt :', 'modifiedBy :']],
        apply: (s) => {
          s.old.modifiedAt = s.vals.modifiedAt; s.old.modifiedBy = s.vals.modifiedBy;
          s.vals.modifiedAt = iso1; s.vals.modifiedBy = 'bob';
          s.log.push('modifiedAt: $now'); s.log.push('modifiedBy: $user'); s.active.log = [s.log.length - 2, s.log.length - 1];
          s.active.cells = ['modifiedAt', 'modifiedBy']; s.active.erows = ['modifiedAt', 'modifiedBy'];
        },
        anim: () => Promise.all([travel(layer, els.runtime, els.td('modifiedAt'), iso1), travel(layer, els.runtime, els.td('modifiedBy'), 'bob', { delay: 120 })]),
      });
      S.push({
        caption: c.managed
          ? 'Updated. <code>title</code>, <code>modifiedAt</code> and <code>modifiedBy</code> changed; <code>createdAt</code> and <code>createdBy</code> kept their values.'
          : 'Updated. Only <code>title</code> changed. Include <code>managed</code> to see who changed it and when.',
        code: ['req', ['PATCH /']],
        apply: (s) => { s.active.row = true; s.done = true; },
      });
    }
    return S;
  }

  function initial() {
    return { landed: new Set(['title']), columns: false, row: null, vals: {}, old: {}, payload: null, struck: [], log: [], nulls: [], who: '', phase: 'model',
      active: { chips: [], erows: [], cells: [], th: [], log: [], req: null, row: false } };
  }
  function replay(i) {
    const s = initial();
    for (let j = 0; j <= i; j++) {
      s.active = { chips: [], erows: [], cells: [], th: [], log: [], req: null, row: false };
      steps[j].apply(s);
    }
    return s;
  }

  // ---------- Draw
  function draw(s) {
    elementsFor(cfg).forEach((e) => {
      const row = els.erow(e.n);
      row.classList.toggle('is-pending', !s.landed.has(e.n));
      row.querySelector('.chip').classList.toggle('is-active', s.active.erows.includes(e.n));
      const chip = els.chip(e.n);
      if (chip) chip.classList.toggle('is-active', s.active.chips.includes(e.n));
      const th = els.th(e.n);
      th.classList.toggle('is-active', s.active.th.includes(e.n));
      const td = els.td(e.n);
      const v = s.vals[e.n];
      td.querySelector('.v').textContent = v ?? (s.nulls.includes(e.n) ? 'null' : '');
      td.classList.toggle('is-null', v == null && s.nulls.includes(e.n));
      td.querySelector('.old').textContent = s.old[e.n] && s.phase === 'update' ? s.old[e.n] : '';
      td.classList.toggle('is-active', s.active.cells.includes(e.n));
    });
    els.db.classList.toggle('has-columns', s.columns);
    els.row.classList.toggle('is-pending', s.row === 'pending');
    els.row.classList.toggle('is-stored', s.row === 'stored');
    els.row.classList.toggle('is-hidden', !s.row);
    els.count.textContent = s.columns ? (s.row === 'stored' ? '1 row' : '0 rows') : '';
    visual.querySelectorAll('.ct-req').forEach((r) => r.classList.toggle('is-active', r.dataset.req === s.active.req));
    els.who.textContent = s.who ? `$user: ${s.who}` : '';
    els.payload.innerHTML = s.payload
      ? `<span class="chip">{ ${s.payload.map(([k, v]) => `<span class="${s.struck.includes(k) ? 'struck' : ''}">"${k}": "${esc(v)}"</span>`).join(', ')} }</span>`
      : '<span class="ct-idle">Waiting for a request</span>';
    els.log.innerHTML = s.log.map((l, i) => `<li class="${s.active.log.includes(i) ? 'is-active' : ''}">${esc(l)}</li>`).join('');
  }

  function keepVisible(names) {
    const td = names.map((n) => els.td(n)).find(Boolean);
    if (!td) return;
    const sc = els.scroll, r = td.getBoundingClientRect(), b = sc.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) sc.scrollLeft += r.left - b.left - 24;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    const s = replay(i);
    if (animate && direction === 1 && i > 0) {
      const prev = replay(i - 1);
      prev.active = s.active;
      draw(prev);
      code.show(step.code[0], step.code[1]);
      keepVisible(s.active.cells);
      if (step.anim) await step.anim();
      if (!isCurrent()) return;
    }
    draw(s);
    code.show(step.code[0], step.code[1]);
    keepVisible(s.active.cells);
    if (animate) {
      if (s.columns && !replay(i - 1).columns) els.db.querySelectorAll('.th').forEach((th, k) => appear(th, { delay: k * 30 }));
      if (s.active.row) appear(els.row, { from: 'translateY(-26px) scale(1.02)', duration: 520 });
      s.active.cells.forEach((n) => pulse(els.td(n)));
    }
  }

  function setup() {
    cfg = readCfg();
    build(cfg);
    steps = buildSteps(cfg);
    const f = files(cfg);
    if (!code) code = codePanel(stage.querySelector('#ct-code'), f, { label: 'Model, SQL and requests' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Aspects to table' });
    else player.setSteps(steps);
  }

  let timer;
  nameInput.addEventListener('input', () => {
    const v = nameInput.value.trim();
    const ok = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(v);
    nameInput.setAttribute('aria-invalid', String(!ok));
    hint.textContent = !ok ? 'Use letters, digits and underscores, starting with a letter.'
      : /^[a-z]/.test(v) ? 'capire recommends capitalized entity names, such as Books.' : '';
    clearTimeout(timer);
    if (ok) timer = setTimeout(setup, 350);
  });
  boxes.forEach((b) => b.addEventListener('change', setup));
  setup();
}
