// Scene: a reuse type (Country, Currency, Language, Timezone) becomes a managed association and a foreign key column.
// Based on capire cds/common: "The code lists define a key element code, which results in a foreign key column country_code".

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const TYPES = {
  Country: { el: 'country', list: 'Countries', key: 'String(3)', sql: 'NVARCHAR(3)', extra: [] },
  Currency: { el: 'currency', list: 'Currencies', key: 'String(3)', sql: 'NVARCHAR(3)', extra: [['symbol', 'String(5)', 'NVARCHAR(5)'], ['minorUnit', 'Int16', 'SMALLINT']] },
  Language: { el: 'language', list: 'Languages', key: 'Locale', sql: 'NVARCHAR(14)', extra: [] },
  Timezone: { el: 'timezone', list: 'Timezones', key: 'String(100)', sql: 'NVARCHAR(100)', extra: [] },
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function mountReuseTypes(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const seg = stage.querySelector('#rt-type');
  let T = 'Country', code, player, steps, els;

  function files() {
    const t = TYPES[T];
    const schema = `using { ${T} } from '@sap/cds/common';\nentity Addresses {\n  street  : String;\n  town    : String;\n  ${t.el.padEnd(7)} : ${T}; //> using reuse type\n}`;
    const extra = t.extra.map(([n, ty]) => `        ${n.padEnd(9)} : ${ty};`).join('\n');
    const common = `type ${T} : Association to sap.common.${t.list};\n\ncontext sap.common {\n  entity ${t.list} : CodeList {\n    key code${t.extra.length ? '      ' : ''} : ${t.key};${extra ? '\n' + extra : ''}\n  }\n${T === 'Language' ? '  type Locale : String(14);\n' : ''}  aspect CodeList {\n    name  : localized String(255);\n    descr : localized String(1000);\n  }\n}`;
    const extraSql = t.extra.map(([n, , s]) => `  ${n} ${s},`).join('\n');
    const sql = `CREATE TABLE Addresses (\n  street NVARCHAR(5000),\n  town NVARCHAR(5000),\n  ${t.el}_code ${t.sql} -- foreign key\n);\n\n-- the basic code list table\nCREATE TABLE sap_common_${t.list} (\n  name NVARCHAR(255),\n  descr NVARCHAR(1000),\n  code ${t.sql},\n${extraSql ? extraSql + '\n' : ''}  PRIMARY KEY(code)\n);`;
    return [
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
      { id: 'common', label: '@sap/cds/common', lang: 'cds', code: common, caption: 'Excerpt of the model shipped with @sap/cds 10.2; @title annotations and other code lists omitted.' },
      { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'As in capire\'s Addresses example, which shows String without a length as NVARCHAR(5000), the SAP HANA default.' },
    ];
  }

  function build() {
    const t = TYPES[T];
    const listCols = ['name', 'descr', 'code', ...t.extra.map((e) => e[0])];
    visual.querySelector('.rt-body').innerHTML = `
      <div class="rt-row">
        <div class="card rt-entity">
          <div class="card-title"><code>entity Addresses</code></div>
          <span class="chip">street  : String;</span>
          <span class="chip">town    : String;</span>
          <span class="chip" data-r="el">${t.el} : ${T};</span>
        </div>
        <div class="rt-type">
          <span class="chip" data-r="type">type ${T} : Association to sap.common.${t.list};</span>
        </div>
        <div class="card rt-list">
          <div class="card-title"><code>sap.common.${t.list}</code><span>: CodeList</span></div>
          <span class="chip">name  : localized String(255);</span>
          <span class="chip">descr : localized String(1000);</span>
          <span class="chip" data-r="key">key code : ${t.key};</span>
          ${t.extra.map(([n, ty]) => `<span class="chip">${n} : ${ty};</span>`).join('')}
        </div>
      </div>
      <div class="rt-tables">
        ${table('Addresses', [['street', 'NVARCHAR(5000)'], ['town', 'NVARCHAR(5000)'], [`${t.el}_code`, t.sql]], `${t.el}_code`)}
        ${table(`sap_common_${t.list}`, listCols.map((n) => [n, n === 'code' ? t.sql : n === 'name' ? 'NVARCHAR(255)' : n === 'descr' ? 'NVARCHAR(1000)' : (t.extra.find((e) => e[0] === n) || [])[2]]), 'code')}
      </div>`;
    els = {
      el: visual.querySelector('[data-r="el"]'),
      type: visual.querySelector('[data-r="type"]'),
      key: visual.querySelector('[data-r="key"]'),
      fk: visual.querySelector(`.rt-table[data-t="Addresses"] [data-c="${t.el}_code"]`),
      pk: visual.querySelector(`.rt-table[data-t="sap_common_${t.list}"] [data-c="code"]`),
      tables: visual.querySelector('.rt-tables'),
      list: visual.querySelector('.rt-list'),
    };
  }

  function table(name, cols, mark) {
    return `<div class="rt-table" data-t="${name}">
      <div class="db-label"><span>Table <code>${name}</code></span></div>
      <ul>${cols.map(([c, ty]) => `<li data-c="${c}"${c === mark ? ' class="mark"' : ''}><span>${c}</span><span>${ty || ''}</span></li>`).join('')}</ul>
    </div>`;
  }

  function buildSteps() {
    const t = TYPES[T];
    return [
      { caption: `<code>Addresses</code> uses the reuse type <code>${T}</code> for its element <code>${t.el}</code>.`, code: ['schema', [`: ${T};`]], on: ['el'] },
      { caption: `<code>${T}</code> is defined as a simple managed association to the code list <code>sap.common.${t.list}</code>.`, code: ['common', [`type ${T}`]], on: ['type'], anim: () => travel(layer, els.el, els.type, `${t.el} : ${T};`) },
      { caption: `The code list defines a key element <code>code</code> of type <code>${t.key}</code>.`, code: ['common', ['key code']], on: ['key'], anim: () => travel(layer, els.type, els.key, `sap.common.${t.list}`) },
      { caption: `That key results in a foreign key column <code>${t.el}_code</code> in the SQL table for <code>Addresses</code>.`, code: ['sql', [`${t.el}_code`]], on: ['fk'], tables: true, anim: () => travel(layer, els.key, els.fk, `${t.el}_code ${t.sql}`) },
      { caption: `<code>${t.el}_code</code> holds a <code>code</code> of <code>sap_common_${t.list}</code>, the code list's primary key.`, code: ['sql', ['code ' + t.sql, 'PRIMARY KEY(code)']], on: ['fk', 'pk'], tables: true },
    ];
  }

  function draw(i) {
    const st = steps[i];
    ['el', 'type', 'key', 'fk', 'pk'].forEach((k) => els[k]?.classList.toggle('is-active', st.on.includes(k)));
    els.tables.classList.toggle('is-shown', !!st.tables);
    els.type.parentElement.classList.toggle('is-shown', i >= 1);
    els.list.classList.toggle('is-shown', i >= 1);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    if (animate && direction === 1 && st.anim) {
      draw(i - 1);
      if (i >= 1) { els.type.parentElement.classList.add('is-shown'); els.list.classList.add('is-shown'); }
      if (st.tables) els.tables.classList.add('is-shown');
      code.show(st.code[0], st.code[1]);
      await st.anim();
      if (!isCurrent()) return;
    }
    const wasTables = els.tables.classList.contains('is-shown');
    draw(i);
    code.show(st.code[0], st.code[1]);
    if (animate && st.tables && !wasTables) appear(els.tables);
  }

  function setup() {
    build();
    steps = buildSteps();
    const f = files();
    if (!code) code = codePanel(stage.querySelector('#rt-code'), f, { label: 'Model and SQL' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Reuse type to foreign key' });
    else player.setSteps(steps);
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-type]');
    if (!b) return;
    T = b.dataset.type;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  });
  setup();
}
