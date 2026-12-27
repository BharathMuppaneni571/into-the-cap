// Scene: a request from the user's browser travels through the generic service provider, which cleanses the
// payload and fills in the elements that the aspects cuid and managed from @sap/cds/common bring along, and the
// row lands in the entity's table. Element declarations are copied from capire (cds/common, guides/domain
// Managed Data) and the shipped @sap/cds/common; rules: "payloads are cleansed", "key elements of type UUID are
// filled in automatically", "@cds.on.insert/update are handled in generic service providers".

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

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

const SQLT = { ID: 'NVARCHAR(36)', title: 'NVARCHAR(111)', createdAt: 'TIMESTAMP', createdBy: 'NVARCHAR(255)', modifiedAt: 'TIMESTAMP', modifiedBy: 'NVARCHAR(255)', validFrom: 'TIMESTAMP', validTo: 'TIMESTAMP' };
const UUID_OLD = 'a5d0f1b2…', UUID_NEW = '3f1c6e9a…';
const T_OLD = '08:15Z', T_NOW = '09:41Z';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function columns(c) {
  return [
    ...(c.cuid ? ['ID'] : []), 'title',
    ...(c.managed ? ['createdAt', 'createdBy', 'modifiedAt', 'modifiedBy'] : []),
    ...(c.temporal ? ['validFrom', 'validTo'] : []),
  ];
}

// a row with only the columns this configuration has; temporal columns stay null
function row(c, v) {
  const r = {};
  columns(c).forEach((k) => { r[k] = v[k] ?? (k.startsWith('valid') ? 'null' : ''); });
  return r;
}

function files(c) {
  const picked = ['cuid', 'managed', 'temporal'].filter((a) => c[a]);
  const using = picked.length ? `using { ${picked.join(', ')} } from '@sap/cds/common';\n\n` : '';
  const schema = `${using}entity ${c.name}${picked.length ? ` : ${picked.join(', ')}` : ''} {\n  title : String(111);\n}`;
  const cols = columns(c).map((n) => `  ${n} ${SQLT[n]},`);
  if (!c.cuid) cols[cols.length - 1] = cols[cols.length - 1].replace(/,$/, '');
  const sql = [`CREATE TABLE ${c.name} (`, ...cols, ...(c.cuid ? ['  PRIMARY KEY(ID)'] : []), ');'].join('\n');
  const req = [
    `POST /${c.name}`, '{ "title": "Emma" }', '// current user ($user): alice', '',
    `POST /${c.name}`, '{ "title": "Emma", "createdBy": "mallory" }', '// current user ($user): alice', '',
    `PATCH /${c.name}/${UUID_OLD}`, '{ "title": "Sanditon" }', '// current user ($user): bob',
  ].join('\n');
  return [
    { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
    { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON_CDS, caption: 'Excerpt of the model shipped with @sap/cds 10.2.' },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
    { id: 'req', label: 'requests', lang: 'http', code: req, caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
  ];
}

function scenarios(c) {
  const N = c.name, n = esc(N);
  const cols = columns(c);
  const existing = row(c, { ID: UUID_OLD, title: 'Persuasion', createdAt: T_OLD, createdBy: 'carol', modifiedAt: T_OLD, modifiedBy: 'carol' });
  const key = c.cuid ? 'ID' : 'title';
  const base = [existing];
  const T = (extra = {}) => ({ db: { rows: base, ...extra } });
  const picked = ['cuid', 'managed', 'temporal'].filter((a) => c[a]);
  const intro = picked.length
    ? `Table <code>${n}</code> has a column for each element that ${picked.map((a) => `<code>${a}</code>`).join(', ')} added.`
    : `<code>${n}</code> includes no aspects, so the table only has <code>title</code>. Tick an aspect above.`;
  const json = (lines) => lines.map(([a, b]) => [a, String(b).replace(/'/g, '"')]);
  const S = {};

  // ---- POST, optionally with a managed field in the payload
  const create = (mallory) => {
    const body = mallory ? ['{ "title": "Emma",', '  "createdBy": "mallory" }'] : ['{ "title": "Emma" }'];
    const http = { title: 'HTTP request', meta: 'POST', pill: `POST /${N}`, lines: [`/${N}`, ...body, '$user: alice'] };
    const g = { user: { ...http, title: 'Sent' } };
    const data = [['title', "'Emma'"]];
    const reqLine = mallory ? '"createdBy": "mallory"' : '{ "title": "Emma" }';
    const steps = [];
    steps.push({ at: 'user', token: http, tables: T(), code: ['req', [reqLine]],
      cap: `${intro} Now <code>alice</code> sends <code>POST /${n}</code>.` });
    if (mallory) {
      steps.push({ at: 'clean', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, ['createdBy', "'mallory'"]], em: [1] }, ghosts: g, notes: { clean: 'Finds createdBy' }, tables: T(), code: ['common', ['createdBy  :']],
        cap: '<code>createdBy</code> is a managed field. Managed data fields are write-protected for external clients.' });
      steps.push({ at: 'clean', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, 'createdBy: ignored'], em: [1] }, ghosts: g, notes: { clean: 'Ignores createdBy' }, tables: T(), code: ['common', ['createdBy  :']],
        cap: 'Payloads are cleansed: the value <code>mallory</code> sent for <code>createdBy</code> is ignored.' });
    } else {
      steps.push({ at: 'clean', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: data }, ghosts: g, notes: { clean: c.managed ? 'Nothing to remove' : 'No managed fields' }, tables: T(), code: ['req', [reqLine]],
        cap: 'The generic service provider gets the payload as <code>req.data</code>. It holds no managed fields, so nothing is cleansed.' });
    }
    const lines = data.slice();
    if (c.cuid) {
      lines.unshift(['ID', UUID_NEW]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: lines.slice(), em: [0] }, ghosts: g, notes: { fill: 'New UUID' }, tables: T(), code: ['common', ['key ID : UUID']],
        cap: 'The service provider runtimes automatically fill in UUID-typed keys like <code>ID</code> with auto-generated UUIDs.' });
    }
    if (c.managed) {
      lines.push(['createdAt', T_NOW], ['modifiedAt', T_NOW]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: lines.slice(), em: [lines.length - 2, lines.length - 1] }, ghosts: g, notes: { fill: '$now' }, tables: T(), code: ['common', ['createdAt  :', 'modifiedAt :']],
        cap: '<code>@cds.on.insert : $now</code> fills <code>createdAt</code> and <code>modifiedAt</code> with the current server time, in UTC. <code>modifiedAt</code> is set on CREATE too.' });
      lines.push(['createdBy', "'alice'"], ['modifiedBy', "'alice'"]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: lines.slice(), em: [lines.length - 2, lines.length - 1] }, ghosts: g, notes: { fill: '$user' }, tables: T(), code: ['common', ['createdBy  :', 'modifiedBy :']],
        cap: `<code>@cds.on.insert : $user</code> fills <code>createdBy</code> and <code>modifiedBy</code> with the current user's ID: <code>alice</code>${mallory ? ', not mallory' : ''}.` });
    }
    if (!c.cuid && !c.managed) {
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines }, ghosts: g, notes: { fill: 'Nothing to fill' }, tables: T(), code: ['schema', ['entity ']],
        cap: 'Without <code>cuid</code> or <code>managed</code> there is nothing to fill in automatically.' });
    }
    const vals = Object.fromEntries(lines.map(([a, b]) => [a, String(b).replace(/'/g, '')]));
    const nr = row(c, vals);
    const rows = [...base, nr];
    const sqlCols = cols.filter((x) => !x.startsWith('valid'));
    const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: [`INSERT INTO ${N}`, `(${sqlCols.join(', ')})`, `VALUES (${sqlCols.map(() => '?').join(', ')})`] };
    steps.push({ at: 'db', token: sql, ghosts: g, active: ['fill'], tables: { db: { rows, fresh: [nr[key]] } }, show: c.temporal ? 'validTo' : null, code: ['sql', [`CREATE TABLE ${N}`]],
      cap: `The new row is stored in <code>${n}</code>.${c.temporal ? ' <code>validFrom</code> and <code>validTo</code> stay null: writing temporal data must be done in custom handlers.' : ''}` });
    steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: json(lines) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: ['req', [reqLine]],
      cap: c.managed ? `<code>alice</code> gets the created entry back, with the values the runtime filled in${mallory ? '. <code>createdBy</code> is <code>alice</code>' : ''}.` : '<code>alice</code> gets the created entry back.' });
    return steps;
  };
  S.create = create(false);
  if (c.managed) S.mallory = create(true);

  // ---- PATCH by bob
  if (c.cuid) {
    const http = { title: 'HTTP request', meta: 'PATCH', pill: 'PATCH', lines: [`/${N}/\u200b${UUID_OLD}`, '{ "title": "Sanditon" }', '$user: bob'] };
    const g = { user: { ...http, title: 'Sent' } };
    const steps = [];
    steps.push({ at: 'user', token: http, tables: T({ hi: [UUID_OLD] }), code: ['req', [`PATCH /${N}`]],
      cap: `${intro} <code>bob</code> changes the title of the existing entry with <code>PATCH</code>.` });
    steps.push({ at: 'clean', token: { title: 'req.data', meta: 'UPDATE', pill: 'req', lines: [['title', "'Sanditon'"]] }, ghosts: g, notes: { clean: 'Nothing to remove' }, tables: T(), code: ['req', ['{ "title": "Sanditon" }']],
      cap: 'The payload holds no managed fields, so nothing is cleansed. <code>ID</code> comes from the URL and is not generated again.' });
    const lines = [['ID', UUID_OLD], ['title', "'Sanditon'"]];
    if (c.managed) {
      lines.push(['modifiedAt', T_NOW], ['modifiedBy', "'bob'"]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'UPDATE', pill: 'req', lines: lines.slice(), em: [2, 3] }, ghosts: g, notes: { fill: '@cds.on.update' }, tables: T(), code: ['common', ['modifiedAt :', 'modifiedBy :']],
        cap: 'Only <code>modifiedAt</code> and <code>modifiedBy</code> carry <code>@cds.on.update</code>, so they get <code>$now</code> and <code>$user</code>: <code>bob</code>.' });
    } else {
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'UPDATE', pill: 'req', lines }, ghosts: g, notes: { fill: 'Nothing to fill' }, tables: T(), code: ['schema', ['entity ']],
        cap: 'Without <code>managed</code> nothing records who changed the entry, or when.' });
    }
    const changed = ['title', ...(c.managed ? ['modifiedAt', 'modifiedBy'] : [])];
    const upd = { ...existing, title: 'Sanditon', ...(c.managed ? { modifiedAt: T_NOW, modifiedBy: 'bob' } : {}) };
    const old = { title: 'Persuasion', ...(c.managed ? { modifiedAt: T_OLD, modifiedBy: 'carol' } : {}) };
    const sql = { title: 'SQL', meta: 'to the database', pill: 'UPDATE', lines: [`UPDATE ${N}`, `SET ${changed.map((x) => `${x} = ?`).join(',\n    ')}`, 'WHERE ID = ?'] };
    steps.push({ at: 'db', token: sql, ghosts: g, active: ['fill'], tables: { db: { rows: [upd], cells: { [UUID_OLD]: changed }, old: { [UUID_OLD]: old } } }, code: ['sql', [`CREATE TABLE ${N}`]],
      cap: c.managed ? '<code>title</code>, <code>modifiedAt</code> and <code>modifiedBy</code> change. <code>createdAt</code> and <code>createdBy</code> keep their values.' : 'Only <code>title</code> changes.' });
    steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: json(lines) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows: [upd] } }, code: ['req', [`PATCH /${N}`]],
      cap: c.managed ? 'The table now records that <code>bob</code> made the latest change, while <code>carol</code> stays the creator.' : '<code>bob</code> gets the updated entry back. Tick <code>managed</code> to record who changed it.' });
    S.update = steps;
  }
  return S;
}

// let a table wider than its card scroll sideways inside the card, while the table name stays put
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

export function mountCommonTypes(stage) {
  const host = stage.querySelector('#ct-flow');
  const nameInput = stage.querySelector('#ct-entity');
  const hint = stage.querySelector('#ct-entity-hint');
  const boxes = [...stage.querySelectorAll('input[name="ct-aspect"]')];
  const choices = stage.querySelector('#ct-choices');
  const note = stage.querySelector('#ct-choice-note');
  let cfg, S, steps, flow, code, player, sc = 'create';

  const readCfg = () => ({ name: nameInput.value.trim() || 'Books', ...Object.fromEntries(boxes.map((b) => [b.value, b.checked])) });

  function makeFlow(c) {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const cols = columns(c);
    flow = new Flow(host, {
      label: `A request travelling to table ${c.name}`,
      actors: [
        { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.75, min: 150 },
        { id: 'srv', kind: 'service', title: 'Service provider', sub: 'generic handlers', grow: 2, stations: [
          { id: 'clean', title: 'cleanse', code: 'managed fields' },
          { id: 'fill', title: 'fill in', code: '@cds.on.insert / update' },
        ] },
        { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: cols.length > 5 ? 3.2 : 2.2, min: 280, inCaption: 'SQL in', outCaption: 'Row stored',
          table: { name: c.name, key: c.cuid ? 'ID' : 'title', columns: cols, rows: [] } },
      ],
    });
    wrapTables(host);
    // a wide table scrolls sideways: keep the lit cells in view
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      const wrap = host.querySelector('.fl-scroll');
      if (wrap.scrollWidth <= wrap.clientWidth + 2) return;
      const b0 = wrap.getBoundingClientRect();
      if (st.show) {
        const th = [...wrap.querySelectorAll('th')].find((x) => x.textContent === st.show);
        if (th) { const r = th.getBoundingClientRect(); if (r.right > b0.right) wrap.scrollLeft += r.right - b0.right + 4; }
        return;
      }
      const lit = [...wrap.querySelectorAll('td.is-hi, tr.is-fresh td, tr.is-hi td')];
      if (!lit.length) return;
      const b = wrap.getBoundingClientRect();
      const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
      const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
      if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
      else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
    };
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap }));

  function syncChoices() {
    const avail = { create: true, mallory: !!cfg.managed, update: !!cfg.cuid };
    if (!avail[sc]) sc = 'create';
    choices.querySelectorAll('button').forEach((b) => {
      b.disabled = !avail[b.dataset.sc];
      b.setAttribute('aria-pressed', String(b.dataset.sc === sc));
    });
    const off = [];
    if (!cfg.managed) off.push('the createdBy request needs managed');
    if (!cfg.cuid) off.push('the PATCH needs the key from cuid');
    note.textContent = off.length ? `Not available: ${off.join(', and ')}.` : '';
  }

  function setup() {
    cfg = readCfg();
    syncChoices();
    makeFlow(cfg);
    S = scenarios(cfg);
    steps = S[sc];
    flow.reserve(Object.values(S).flat());
    const f = files(cfg);
    if (!code) code = codePanel(stage.querySelector('#ct-code'), f, { label: 'Model, SQL and requests' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Aspects to table' });
    else player.setSteps(caps());
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b || b.disabled) return;
    sc = b.dataset.sc;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  let timer;
  nameInput.addEventListener('input', () => {
    const v = nameInput.value.trim();
    const ok = /^[A-Za-z_][A-Za-z0-9_]{0,23}$/.test(v);
    nameInput.setAttribute('aria-invalid', String(!ok));
    hint.textContent = !ok ? 'Use up to 24 letters, digits and underscores, starting with a letter.'
      : /^[a-z]/.test(v) ? 'capire recommends capitalized entity names, such as Books.' : '';
    clearTimeout(timer);
    if (ok) timer = setTimeout(setup, 350);
  });
  boxes.forEach((b) => b.addEventListener('change', setup));
  setup();

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
  return { player, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
