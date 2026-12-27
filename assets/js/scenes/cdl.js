// Scene: a CDL model compiles to CSN, definition by definition.
// CDL and CSN shapes follow capire's CDL and CSN pages (cds/cdl, cds/csn).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const TYPES = {
  'String(111)': { cdl: 'String(111)', csn: 'type:"cds.String", length:111' },
  'String': { cdl: 'String', csn: 'type:"cds.String"' },
  'Integer': { cdl: 'Integer', csn: 'type:"cds.Integer"' },
  'Decimal(10,3)': { cdl: 'Decimal(10,3)', csn: 'type:"cds.Decimal", precision:10, scale:3' },
  'UUID': { cdl: 'UUID', csn: 'type:"cds.UUID"' },
  'Boolean': { cdl: 'Boolean', csn: 'type:"cds.Boolean"' },
  'Date': { cdl: 'Date', csn: 'type:"cds.Date"' },
  'Timestamp': { cdl: 'Timestamp', csn: 'type:"cds.Timestamp"' },
  'LargeString': { cdl: 'LargeString', csn: 'type:"cds.LargeString"' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const IDENT = /^[$A-Za-z_]\w*$/;

export function mountCdl(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const nsInput = stage.querySelector('#cdl-ns');
  const nsHint = stage.querySelector('#cdl-ns-hint');
  const elName = stage.querySelector('#cdl-el');
  const elHint = stage.querySelector('#cdl-el-hint');
  const elType = stage.querySelector('#cdl-type');
  const flags = [...stage.querySelectorAll('input[name="cdl-flag"]')];
  let code, player, steps, cfg;

  function readCfg() {
    const ns = nsInput.value.trim();
    const name = elName.value.trim() || 'title';
    const f = Object.fromEntries(flags.map((b) => [b.value, b.checked]));
    return { ns, name, type: elType.value, ...f };
  }

  // ---------- CDL source, one array entry per line, with a tag that steps refer to
  function cdl(c) {
    const L = [];
    if (c.ns) { L.push([`namespace ${c.ns};`, 'ns']); L.push(['', null]); }
    L.push(['type Amount {', 'amount']);
    L.push(['  value    : Decimal(10,3);', 'value']);
    L.push(['  currency : String(3);', 'currency']);
    L.push(['}', 'amount']);
    L.push(['', null]);
    L.push(['entity Books {', 'books']);
    L.push(['  key ID   : Integer;', 'id']);
    const mods = `${c.key ? 'key ' : ''}${c.virtual ? 'virtual ' : ''}`;
    L.push([`  ${mods}${c.name} : ${TYPES[c.type].cdl}${c.notnull ? ' not null' : ''};`, 'el']);
    L.push(['  price    : Amount;', 'price']);
    L.push(['  author   : Association to Authors;', 'author']);
    L.push(['}', 'books']);
    L.push(['', null]);
    L.push(['entity Authors {', 'authors']);
    L.push(['  key ID : Integer;', 'authors']);
    L.push(['  name   : String(111);', 'authors']);
    L.push(['}', 'authors']);
    L.push(['', null]);
    L.push([`entity ListOfBooks as projection on Books { ID, ${c.name} };`, 'list']);
    return L;
  }

  // ---------- CSN, in capire's plain JavaScript notation
  function csn(c) {
    const q = (n) => (c.ns ? `${c.ns}.${n}` : n);
    const el = [TYPES[c.type].csn, c.key && 'key:true', c.virtual && 'virtual:true', c.notnull && 'notNull:true'].filter(Boolean).join(', ');
    return [
      ['({definitions:{', 'ns', 0],
      [`'${q('Amount')}': {kind:"type", elements:{`, 'amount', 1],
      [`'value':    {type:"cds.Decimal", precision:10, scale:3},`, 'value', 2],
      [`'currency': {type:"cds.String", length:3},`, 'currency', 2],
      ['}},', 'amount', 1],
      [`'${q('Books')}': {kind:"entity", elements:{`, 'books', 1],
      [`'ID':     {type:"cds.Integer", key:true},`, 'id', 2],
      [`'${c.name}': {${el}},`, 'el', 2],
      [`'price':  {type:"${q('Amount')}"},`, 'price', 2],
      [`'author': {type:"cds.Association", target:"${q('Authors')}"},`, 'author', 2],
      ['}},', 'books', 1],
      [`'${q('Authors')}': {kind:"entity", elements:{`, 'authors', 1],
      [`'ID':   {type:"cds.Integer", key:true},`, 'authors', 2],
      [`'name': {type:"cds.String", length:111},`, 'authors', 2],
      ['}},', 'authors', 1],
      [`'${q('ListOfBooks')}': {kind:"entity", projection:{`, 'list', 1],
      [`from: {ref:["${q('Books')}"]},`, 'list', 2],
      [`columns: [ {ref:["ID"]}, {ref:["${c.name}"]} ]`, 'list', 2],
      ['}},', 'list', 1],
      ['}})', 'ns', 0],
    ];
  }

  function build(c) {
    const rows = csn(c);
    visual.querySelector('.cdl-body').innerHTML = `
      <div class="card cdl-csn">
        <div class="card-title"><code>CSN</code><span class="cdl-count"></span></div>
        <div class="cdl-lines" role="list" aria-label="Compiled CSN">
          ${rows.map(([t, tag, ind], i) => `<div class="cdl-l" role="listitem" data-tag="${tag}" data-i="${i}" style="--ind:${ind}">${hl(t)}</div>`).join('')}
        </div>
      </div>
      <div class="cdl-names">
        <span class="cdl-names-h">Fully qualified names</span>
        <ul>${['Amount', 'Books', 'Authors', 'ListOfBooks'].map((n) => `<li data-def="${n}"><span class="cdl-ns">${c.ns ? esc(c.ns) + '.' : ''}</span>${n}</li>`).join('')}</ul>
      </div>`;
  }

  function hl(t) {
    return esc(t)
      .replace(/"([^"]*)"/g, '<span class="s">"$1"</span>')
      .replace(/'([^']*)'/g, '<span class="n">\'$1\'</span>')
      .replace(/\b(kind|elements|type|length|precision|scale|key|notNull|virtual|target|projection|from|columns|ref|definitions)(?=:)/g, '<b>$1</b>');
  }

  function buildSteps(c) {
    const S = [];
    const q = (n) => `<code>${c.ns ? esc(c.ns) + '.' : ''}${n}</code>`;
    S.push({
      tags: ['ns'], def: [],
      caption: c.ns
        ? `<code>namespace ${esc(c.ns)}</code> prefixes the names of all subsequent definitions. A namespace is not an object of its own: there is no corresponding definition in CSN.`
        : 'Without a namespace directive, names stay as written. A CSN model is a dictionary of definitions.',
    });
    S.push({ tags: ['amount'], def: ['Amount'], caption: `A type definition becomes an entry in <code>definitions</code>, named ${q('Amount')}. Structured types have an <code>elements</code> property.` });
    S.push({ tags: ['value'], caption: 'Built-in types always have to be specified with their fully qualified names in CSN: <code>Decimal(10,3)</code> becomes <code>cds.Decimal</code> with <code>precision</code> and <code>scale</code>.' });
    S.push({ tags: ['currency'], caption: '<code>String(3)</code> becomes <code>cds.String</code> with <code>length:3</code>.' });
    S.push({ tags: ['books'], def: ['Books'], caption: `Entities are structured types with <code>kind:"entity"</code>, here ${q('Books')}.` });
    S.push({ tags: ['id'], caption: 'Elements with property <code>key</code> set to true flag the entity\'s primary key.' });
    const bits = [];
    if (c.key) bits.push('<code>key:true</code> flags it as (part of) the primary key');
    if (c.virtual) bits.push('<code>virtual:true</code> has it ignored in generic persistence mapping');
    if (c.notnull) bits.push('<code>notNull:true</code> is the not null constraint as in SQL');
    S.push({ tags: ['el'], caption: `Your element <code>${esc(c.name)} : ${esc(TYPES[c.type].cdl)}</code> compiles to <code>{${esc(TYPES[c.type].csn)}}</code>${bits.length ? '; ' + bits.join('; ') : ''}.` });
    S.push({ tags: ['price'], caption: `References to custom types use the target's full name: <code>type:"${c.ns ? esc(c.ns) + '.' : ''}Amount"</code>.` });
    S.push({ tags: ['author'], caption: `An association is like a scalar type with <code>type:"cds.Association"</code> plus a <code>target</code>. Without an explicit cardinality it is to-one.` });
    S.push({ tags: ['authors'], def: ['Authors'], caption: `<code>Authors</code> compiles the same way, as ${q('Authors')}.` });
    S.push({ tags: ['list'], def: ['ListOfBooks'], caption: '<code>as projection on</code> is captured in the <code>projection</code> property, with <code>from</code> and <code>columns</code> as in CQN. Its elements are inferred.' });
    return S;
  }

  function draw(i, active = true) {
    const shown = new Set();
    const defs = new Set();
    for (let j = 0; j <= i; j++) { steps[j].tags.forEach((t) => shown.add(t)); (steps[j].def || []).forEach((d) => defs.add(d)); }
    const cur = new Set(active ? steps[i].tags : []);
    visual.querySelectorAll('.cdl-l').forEach((l) => {
      const t = l.dataset.tag;
      l.classList.toggle('is-pending', !shown.has(t));
      l.classList.toggle('is-active', cur.has(t) && !(t === 'ns' && i > 0));
    });
    // closing lines of the namespace wrapper: show at all times once step 0 ran, active only on step 0
    visual.querySelectorAll('.cdl-names li').forEach((li) => {
      li.classList.toggle('is-on', defs.has(li.dataset.def));
      li.classList.toggle('is-active', active && (steps[i].def || []).includes(li.dataset.def));
    });
    visual.querySelector('.cdl-names').classList.toggle('ns-active', active && i === 0 && !!cfg.ns);
    const n = visual.querySelectorAll('.cdl-names li.is-on').length;
    visual.querySelector('.cdl-count').textContent = `${n} definition${n === 1 ? '' : 's'}`;
  }

  function codeLines(i) {
    const L = cdl(cfg);
    const out = [];
    L.forEach(([, tag], k) => { if (steps[i].tags.includes(tag)) out.push(k + 1); });
    return out;
  }

  async function render(i, { animate, direction, isCurrent }) {
    code.show('cds', codeLines(i));
    if (animate && direction === 1 && i > 0) {
      draw(i - 1, false);
      const from = stage.querySelector('#cdl-code .l.is-active');
      const tag = steps[i].tags[0];
      const to = visual.querySelector(`.cdl-l[data-tag="${tag}"]`);
      const text = (from?.textContent || '').trim();
      await travel(layer, from, to, esc(text.length > 30 ? text.slice(0, 28) + '…' : text), { duration: 700 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) visual.querySelectorAll('.cdl-l.is-active').forEach((l, k) => appear(l, { delay: k * 40, from: 'translateX(-6px)' }));
  }

  function setup() {
    cfg = readCfg();
    build(cfg);
    steps = buildSteps(cfg);
    const src = cdl(cfg).map(([t]) => t).join('\n');
    const files = [{ id: 'cds', label: 'db/schema.cds', lang: 'cds', code: src }];
    if (!code) code = codePanel(stage.querySelector('#cdl-code'), files, { label: 'CDL source' });
    else code.setCode('cds', src);
    if (!player) player = new Player(stage, { steps, render, name: 'CDL to CSN', hold: 1700 });
    else player.setSteps(steps);
  }

  let timer;
  function validate() {
    const ns = nsInput.value.trim();
    const nsOk = ns === '' || ns.split('.').every((p) => IDENT.test(p));
    nsInput.setAttribute('aria-invalid', String(!nsOk));
    nsHint.textContent = nsOk ? (ns ? '' : 'Empty: no namespace directive.') : 'Use identifiers separated by dots, like capire.bookshop.';
    const el = elName.value.trim();
    const reserved = ['ID', 'price', 'author'].includes(el);
    const elOk = IDENT.test(el) && !reserved;
    elName.setAttribute('aria-invalid', String(!elOk));
    elHint.textContent = elOk ? '' : reserved ? 'Books already has an element with that name.' : 'Identifiers have to comply to /^[$A-Za-z_]\\w*$/.';
    return nsOk && elOk;
  }
  [nsInput, elName].forEach((inp) => inp.addEventListener('input', () => {
    clearTimeout(timer);
    if (validate()) timer = setTimeout(setup, 350);
  }));
  elType.addEventListener('change', setup);
  flags.forEach((b) => b.addEventListener('change', () => {
    // key and virtual are kept apart here: capire shows them separately
    if (b.checked && b.value === 'key') flags.find((x) => x.value === 'virtual').checked = false;
    if (b.checked && b.value === 'virtual') flags.find((x) => x.value === 'key').checked = false;
    setup();
  }));
  validate();
  setup();
}
