// Scene: a reuse type (Country, Currency, Language, Timezone) passes through the compiler: the type resolves to a
// managed association to a code list, the code list's key element code becomes a foreign key column, and the
// deployed tables show both columns. Based on capire cds/common: "type Country : Association to
// sap.common.Countries", "The code lists define a key element code, which results in a foreign key column
// country_code in your SQL table for Addresses", and "It's the same as for Country" for the others.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const TYPES = {
  Country: { el: 'country', list: 'Countries', key: 'String(3)', sql: 'NVARCHAR(3)', extra: [] },
  Currency: { el: 'currency', list: 'Currencies', key: 'String(3)', sql: 'NVARCHAR(3)', extra: [['symbol', 'String(5)', 'NVARCHAR(5)'], ['minorUnit', 'Int16', 'SMALLINT']] },
  Language: { el: 'language', list: 'Languages', key: 'Locale', sql: 'NVARCHAR(14)', extra: [] },
  Timezone: { el: 'timezone', list: 'Timezones', key: 'String(100)', sql: 'NVARCHAR(100)', extra: [] },
};
const brk = (s) => s.replace(/([_.])/g, '$1\u200b'); // let long names wrap at _ and .
const CT = 'https://cap.cloud.sap/docs/cds/common';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function files(T) {
  const t = TYPES[T];
  const schema = `using { ${T} } from '@sap/cds/common';\nentity Addresses {\n  street  : String;\n  town    : String;\n  ${t.el.padEnd(7)} : ${T}; //> using reuse type\n}`;
  const extra = t.extra.map(([n, ty]) => `    ${n.padEnd(9)} : ${ty};`).join('\n');
  const common = `type ${T} : Association to sap.common.${t.list};\n\ncontext sap.common {\n  entity ${t.list} : CodeList {\n    key code${t.extra.length ? '      ' : ''} : ${t.key};${extra ? '\n' + extra : ''}\n  }\n${T === 'Language' ? '  type Locale : String(14);\n' : ''}  aspect CodeList {\n    name  : localized String(255);\n    descr : localized String(1000);\n  }\n}`;
  const extraSql = t.extra.map(([n, , s]) => `  ${n} ${s},`).join('\n');
  const sql = `CREATE TABLE Addresses (\n  street NVARCHAR(5000),\n  town NVARCHAR(5000),\n  ${t.el}_code ${t.sql} -- foreign key\n);\n\n-- the basic code list table\nCREATE TABLE sap_common_${t.list} (\n  name NVARCHAR(255),\n  descr NVARCHAR(1000),\n  code ${t.sql},\n${extraSql ? extraSql + '\n' : ''}  PRIMARY KEY(code)\n);`;
  return [
    { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
    { id: 'common', label: '@sap/cds/common', lang: 'cds', code: common, caption: 'Excerpt of the model shipped with @sap/cds 10.2; @title annotations and other code lists omitted.' },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'As in capire\'s Addresses example, which shows String without a length as NVARCHAR(5000), the SAP HANA default.' },
  ];
}

function steps(T) {
  const t = TYPES[T];
  const fk = `${t.el}_code`;
  const g0 = { title: 'Compiled', meta: 'db/schema.cds', lines: [`${t.el} : ${T}`] };
  const notYet = { db: { rows: [], empty: 'Not deployed yet' }, list: { empty: 'Not deployed yet' } };
  const created = { db: { rows: [], empty: 'Created, no rows yet' }, list: { empty: 'Created, no rows yet' } };
  const same = T === 'Country' ? '' : ' It\'s the same as for <code>Country</code>.';
  return [
    { at: 'app', token: { title: 'db/schema.cds', meta: 'CDL', pill: 'model', lines: ['entity Addresses {', '  street : String;', '  town   : String;', `  ${t.el} : ${T};`, '}'], em: [3] }, tables: notYet, code: ['schema', [`: ${T};`]],
      cap: `<code>Addresses</code> uses the reuse type <code>${T}</code> from <code>@sap/cds/common</code> for its element <code>${t.el}</code>.`, simple: `An address has a ${t.el} field. Instead of plain text, it uses a ready-made type called ${T}.` },
    { at: 'resolve', token: { title: t.el, meta: 'element', pill: T, lines: [`${t.el} : ${T}`, '= Association to', `  sap.common.${t.list}`], em: [1, 2] }, ghosts: { app: g0 }, notes: { resolve: 'A managed association' }, tables: notYet, code: ['common', [`type ${T}`]],
      cap: `The reuse type <code>${T}</code> is defined as a simple managed association to the code list <code>sap.common.${t.list}</code>.${same}`, simple: `${T} is really a link to a ready-made list of all ${t.list.toLowerCase()}.` },
    { at: 'fk', token: { title: t.el, meta: 'managed association', pill: fk, lines: [`target key: code : ${t.key}`, `adds ${fk}`], em: [1] }, ghosts: { app: g0 }, notes: { fk: `Adds ${fk}` }, tables: notYet, code: ['common', ['key code']],
      cap: `The code lists define a key element <code>code</code>, which results in a foreign key column <code>${fk}</code> in the SQL table for <code>Addresses</code>.`, simple: `Each entry in that list has a short code. The address keeps just that code, in a column called ${fk}.` },
    { at: 'db', token: { title: 'SQL DDL', meta: 'CREATE TABLE', pill: 'DDL', lines: ['CREATE TABLE Addresses (', '  street NVARCHAR(5000),', '  town NVARCHAR(5000),', `  ${fk} ${t.sql}`, ')'], em: [3] }, ghosts: { app: g0 }, active: ['fk'], tables: created, thHi: { db: [fk], list: ['code'] }, code: ['sql', [`${fk} `]],
      cap: `Deployed, <code>Addresses</code> has the foreign key column <code>${fk} ${t.sql}</code>, and the code list table <code>sap_common_${t.list}</code> has the primary key <code>code</code> it refers to.`, simple: `Two tables are made: Addresses with the ${fk} column, and the list itself, keyed by code.` },
    { at: 'app:back', token: { title: 'Result', meta: 'two tables', pill: fk, lines: [brk(`Addresses.${fk}`), 'refers to the key code of', brk(`sap_common_${t.list}`)], em: [0] }, ghosts: { app: g0, db: { title: 'Deployed', meta: 'SQL DDL', lines: ['CREATE TABLE Addresses', brk(`CREATE TABLE sap_common_${t.list}`)] } }, tables: created, thHi: { db: [fk], list: ['code'] }, code: ['sql', [`${fk} `, '  code ']],
      cap: `One element in your model, one foreign key column in the database. An address stores the ${t.el} as its <code>code</code>${T === 'Country' ? ', for example <code>\'GB\'</code>' : ''}.`, simple: `One field in your model becomes one code column in the database${T === 'Country' ? ', like GB for the United Kingdom' : ''}.` },
  ];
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

export function mountReuseTypes(stage) {
  const host = stage.querySelector('#rt-flow');
  const seg = stage.querySelector('#rt-type');
  let T = 'Country', flow, code, player, list;

  function makeFlow() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const t = TYPES[T];
    host.previousElementSibling?.classList.contains('fl-hint') && host.previousElementSibling.remove(); // the rebuilt flow adds its own tip
    flow = new Flow(host, {
      label: `The reuse type ${T} compiled to tables`,
      actors: [
        { id: 'app', kind: 'app', title: 'Your model', sub: 'db/schema.cds', outCaption: 'Model in', inCaption: 'Compiled result', grow: 1.2, min: 200,
          info: { what: `Your model: an <code>Addresses</code> entity whose element <code>${t.el}</code> uses the reuse type <code>${T}</code>.`, like: 'Writing "country: pick from the list" on a form, instead of a blank line.', href: `${CT}#code-types` } },
        { id: 'cmp', kind: 'service', title: 'cds compiler', sub: 'cds compile, cds deploy', grow: 2,
          info: { what: 'The CDS compiler turns the model into tables when it is deployed.', like: 'A builder who reads the plan and builds the shelves.', href: `${CT}#code-types` },
          stations: [
            { id: 'resolve', title: 'resolve type', code: `${T}`, does: 'Finds the association to the code list', info: { what: `<code>${T}</code> is looked up in <code>@sap/cds/common</code>: it is an association to the code list <code>sap.common.${t.list}</code>.`, like: 'Looking up a word in the dictionary and finding "see list of countries".',
              capire: 'The reuse type <code>Country</code> is defined in <em>@sap/cds/common</em> as a simple managed Association to the code list for countries as follows:', code: `type ${T} : Association to sap.common.${t.list};`, href: `${CT}#code-types` } },
            { id: 'fk', title: 'foreign key', code: 'managed association', does: 'Adds a column for the code', info: { what: `A managed association stores the target's key. The code list's key is <code>code</code>, so <code>Addresses</code> gets the column <code>${t.el}_code</code>.`, like: 'Writing only the short code, like GB, instead of the whole country name.',
              capire: 'The code lists define a key element <code>code</code>, which results in a foreign key column <code>country_code</code> in your SQL table for Addresses.', href: `${CT}#code-types` } },
          ] },
        { id: 'db', kind: 'db', title: 'Database', sub: 'deployed tables', grow: 1.9, min: 270, inCaption: 'DDL in', outCaption: 'Tables out',
          info: { what: `The deployed tables: <code>Addresses</code> and the code list table <code>sap_common_${t.list}</code> it refers to.`, like: 'Two shelves: one for addresses, one for the list of codes.', href: `${CT}#code-lists` },
          table: { name: 'Addresses', key: 'street', columns: ['street', 'town', `${t.el}_code`], rows: [],
            info: { what: `The Addresses table. Its <code>${t.el}_code</code> column holds the code of a row in <code>sap_common_${t.list}</code>.`, like: 'An address card with a box for a short code.',
              capire: 'You rarely have to refer to the code lists in consuming models, but always only do so transitively by using the corresponding reuse types as shown previously.', href: `${CT}#code-lists` } } },
      ],
    });
    // a second table in the same database: the code list the foreign key refers to
    const listCols = ['code', 'name', 'descr', ...t.extra.map((e) => e[0])];
    const dbEl = host.querySelector('.fl-db');
    list = document.createElement('div');
    list.className = 'fl-table ct-codelist';
    list.innerHTML = `<div class="fl-table-name"><code>sap_common_${t.list}</code><span class="fl-table-count">0 rows</span></div>
      <table><thead><tr>${listCols.map((c) => `<th scope="col" data-col="${c}">${c}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
    dbEl.appendChild(list);
    wrapTables(host);
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      list.querySelector('tbody').innerHTML = `<tr class="fl-empty"><td colspan="${listCols.length}">${esc(st.tables?.list?.empty ?? 'No rows yet')}</td></tr>`;
      host.querySelectorAll('.fl-table th').forEach((th) => th.classList.remove('is-hi'));
      (st.thHi?.db || []).forEach((c) => [...host.querySelector('[data-table="db"]').querySelectorAll('th')].find((th) => th.textContent === c)?.classList.add('is-hi'));
      (st.thHi?.list || []).forEach((c) => list.querySelector(`th[data-col="${c}"]`)?.classList.add('is-hi'));
    };
  }

  let S;
  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(play) {
    makeFlow();
    S = steps(T);
    flow.reserve(S);
    const f = files(T);
    if (!code) code = codePanel(stage.querySelector('#rt-code'), f, { label: 'Model and SQL' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'Reuse type to tables' });
    else player.setSteps(caps);
    if (play && !reducedMotion()) player.play();
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-type]');
    if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    T = b.dataset.type;
    setup(true);
  });
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
