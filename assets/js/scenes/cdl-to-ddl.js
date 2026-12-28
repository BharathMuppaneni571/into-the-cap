import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Shared wiring for this page: scenario buttons, the flow, the code panel, the player, the lab and the quiz.
function runStage(stage, { ns, actors, label, files, S, first, name, lab, quiz, quizHref, decorate, scFiles = {} }) {
  const choices = stage.querySelector(`#${ns}-choices`);
  const flow = new Flow(stage.querySelector(`#${ns}-flow`), { actors, label });
  if (decorate) decorate(flow, stage);
  const code = codePanel(stage.querySelector(`#${ns}-code`), files, { label: 'Code' });
  const original = Object.fromEntries(files.map((f) => [f.id, f.code]));
  Object.entries(scFiles[first] || {}).forEach(([id, c]) => code.setCode(id, c));
  let steps = S[first];
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    Object.entries(original).forEach(([id, c]) => code.setCode(id, scFiles[b.dataset.sc]?.[id] ?? c));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  if (lab) {
    mountLab(stage, {
      ...lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        Object.entries(original).forEach(([id, c]) => code.setCode(id, (r.files && r.files[id]) ?? c));
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { Object.entries(original).forEach(([id, c]) => code.setCode(id, c)); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (quiz) mountQuiz(document.querySelector('article.doc'), quiz, { href: quizHref });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${ns}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}

// A second table in the database card, drawn with the flow's own table look.
// States carry its rows in tables.extra: { rows, hi, fresh, struck }.
function addExtraTable(host, flow, spec) {
  const db = host.querySelector('.fl-db');
  const el = document.createElement('div');
  el.className = 'fl-table as-extra';
  const key = `db:${spec.name}:table`;
  const name = spec.info
    ? `<button type="button" class="fl-tap fl-table-btn" data-info="${key}" aria-haspopup="dialog" aria-label="Table ${esc(spec.name)}: what it holds"><code>${esc(spec.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>`
    : `<code>${esc(spec.name)}</code>`;
  if (spec.info) flow.info[key] = { title: spec.name, sub: 'table', ...spec.info };
  el.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
    <div class="fl-scroll" tabindex="0" role="region" aria-label="Table ${esc(spec.name)}, scrolls sideways"><table><thead><tr>${spec.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  db.appendChild(el);
  const render = (ts = {}) => {
    const rows = ts.rows ?? spec.rows;
    const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
    el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
      const k = String(spec.keyOf ? spec.keyOf(r) : r[spec.key]);
      const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
      return `<tr${cls ? ` class="${cls}"` : ''}>${spec.columns.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`;
    }).join('') : `<tr class="fl-empty"><td colspan="${spec.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
    const n = rows.filter((r) => !struck.includes(String(spec.keyOf ? spec.keyOf(r) : r[spec.key]))).length;
    el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
  };
  const set = flow.set.bind(flow);
  flow.set = (st) => { set(st); render(st.tables?.extra); };
  render();
}

// Let a table scroll sideways inside its card, while the table name stays put.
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

// Scene: CDL Compilation to Database-Specific DDLs. `cds compile --to sql` unfolds associations
// and structs, maps CDS types to the dialect's native types, slugifies names and writes
// CREATE TABLE / CREATE VIEW statements. Source: capire guides/databases/cdl-to-ddl.

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/databases/cdl-to-ddl`;

const MODEL0 = `namespace sap.capire.bookshop;

entity Books {
  key ID : Integer;
  title  : String(111) not null;
  descr  : LargeString;
  author : Association to Authors;
  price  : { amount : Decimal; currency : String(3); }
  stock  : Integer default 0;
  createdAt : Timestamp;
}

entity Authors {
  key ID : Integer;
  name   : String(111);
  books  : Association to many Books on books.author = $self;
}

entity ListOfBooks as projection on Books { ID, title };`;

// capire's mapping table, columns SAP HANA, SQLite, H2, PostgreSQL
const TYPES = {
  UUID: { hana: 'NVARCHAR(36)', sqlite: 'NVARCHAR(36)', h2: 'NVARCHAR(36)', postgres: 'NVARCHAR(36)' },
  String: { hana: 'NVARCHAR(5000)', sqlite: 'NVARCHAR(255)', h2: 'NVARCHAR(255)', postgres: 'NVARCHAR(255)', n: 'NVARCHAR' },
  Boolean: { all: 'BOOLEAN' }, Integer: { all: 'INTEGER' }, Int16: { all: 'SMALLINT' }, Int32: { all: 'INTEGER' }, Int64: { all: 'BIGINT' },
  UInt8: { hana: 'TINYINT', sqlite: 'TINYINT', h2: 'SMALLINT', postgres: 'SMALLINT' },
  Decimal: { hana: 'DECIMAL', sqlite: 'REAL_DECIMAL', h2: 'DECFLOAT', postgres: 'DECIMAL', pn: { hana: 'DECIMAL', sqlite: 'REAL_DECIMAL', h2: 'DECIMAL', postgres: 'DECIMAL' } },
  Double: { hana: 'DOUBLE', sqlite: 'DOUBLE', h2: 'DOUBLE', postgres: 'FLOAT8' },
  DateTime: { hana: 'SECONDDATE', sqlite: 'DATETIME_TEXT', h2: 'TIMESTAMP(0)', postgres: 'TIMESTAMP' },
  Date: { hana: 'DATE', sqlite: 'DATE_TEXT', h2: 'DATE', postgres: 'DATE' },
  Time: { hana: 'TIME', sqlite: 'TIME_TEXT', h2: 'TIME', postgres: 'TIME' },
  Timestamp: { hana: 'TIMESTAMP', sqlite: 'TIMESTAMP_TEXT', h2: 'TIMESTAMP(7)', postgres: 'TIMESTAMP' },
  Binary: { hana: 'VARBINARY(5000)', sqlite: 'BINARY_BLOB(5000)', h2: 'VARBINARY(5000)', postgres: 'BYTEA', n: { hana: 'VARBINARY', sqlite: 'BINARY_BLOB', h2: 'VARBINARY', postgres: null } },
  LargeBinary: { hana: 'BLOB', sqlite: 'BLOB', h2: 'BINARY LARGE OBJECT', postgres: 'BYTEA' },
  LargeString: { hana: 'NCLOB', sqlite: 'NCLOB', h2: 'NCLOB', postgres: 'TEXT' },
  Map: { hana: 'NCLOB', sqlite: 'JSON_TEXT', h2: 'JSON', postgres: 'JSONB' },
  Vector: { hana: 'REAL_VECTOR' },
};
const DIALECTS = { sqlite: 'SQLite', hana: 'SAP HANA', postgres: 'PostgreSQL', h2: 'H2' };

function sqlType(t, args, d) {
  const m = TYPES[t];
  if (!m) throw new LabError(`"${t}" isn't one of the built-in types this example maps (${Object.keys(TYPES).join(', ')}).`);
  if (t === 'Vector') { if (d !== 'hana') throw new LabError('capire\'s type table lists Vector for SAP HANA only (REAL_VECTOR).'); return 'REAL_VECTOR'; }
  if (m.all) return m.all;
  if (args) {
    if (t === 'String') return `NVARCHAR(${args})`;
    if (t === 'Decimal') return `${m.pn[d]}(${args})`;
    if (t === 'Binary') return m.n[d] ? `${m.n[d]}(${args})` : 'BYTEA';
  }
  return m[d];
}

function parse(src) {
  const text = String(src).replace(/\/\/.*$/gm, '');
  const ns = (text.match(/^\s*namespace\s+([\w.]+)\s*;/m) || [])[1] || '';
  const ents = [];
  const annos = [];
  text.replace(/annotate\s+(\w+)(?::\w+)?\s+with\s+(@[\w.]+(?:\s*:\s*\w+)?)\s*;/g, (m, n, a) => { annos.push([n, a.replace(/\s/g, '')]); return ''; });
  const re = /((?:@[\w.]+\s+)*)entity\s+(\w+)\s*(?:\{([\s\S]*?)\n\}|as\s+(projection\s+on|select\s+from)\s+(\w+)\s*\{([^}]*)\}\s*;)/g;
  let m;
  while ((m = re.exec(text))) {
    const [, pre, name, body, , from, cols] = m;
    const anno = (pre.match(/@[\w.]+/g) || []);
    if (body !== undefined) {
      const els = [];
      body.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
        if (/^\{|^\}/.test(l)) throw new LabError('Write each element on one line, like price : { amount : Decimal; currency : String(3); }');
        const st = l.match(/^(\w+)\s*:\s*\{(.*)\}\s*;?$/);
        if (st) { const subs = st[2].split(';').map((x) => x.trim()).filter(Boolean).map((x) => { const q = x.match(/^(\w+)\s*:\s*(\w+)(?:\(([\d,\s]+)\))?$/); if (!q) throw new LabError(`Couldn't read "${x}" inside ${st[1]}.`); return { name: q[1], type: q[2], args: q[3]?.replace(/\s/g, '') }; }); els.push({ name: st[1], struct: subs }); return; }
        const e = l.match(/^(key\s+)?(virtual\s+)?(\w+)\s*:\s*(.+?)\s*;$/);
        if (!e) throw new LabError(`Couldn't read "${l}". End each element with a semicolon, like title : String(111);`);
        const [, key, virt, en, rest] = e;
        const as = rest.match(/^(Association|Composition)\s+to\s+(many\s+)?(\w+)(\s+on\s+.+)?(\s+@[\w.]+(?::\w+)?)?$/) || rest.match(/^(Association|Composition)\s+of\s+(many\s+)?(\w+)(\s+on\s+.+)?$/);
        if (as) { els.push({ name: en, key: !!key, assoc: as[1], many: !!as[2], target: as[3], unmanaged: !!as[4], noIntegrity: /@assert\.integrity:false/.test(as[5] || '') }); return; }
        const calc = rest.match(/^(\w+)(?:\(([\d,\s]+)\))?\s*=\s*(.+?)(\s+stored)?$/);
        if (calc) { els.push({ name: en, type: calc[1], args: calc[2]?.replace(/\s/g, ''), calc: calc[3], stored: !!calc[4] }); return; }
        const sc = rest.match(/^(\w+)(?:\(([\d,\s]+)\))?(\s+not\s+null)?(?:\s+default\s+(.+))?$/);
        if (!sc) throw new LabError(`Couldn't read the type of ${en}: "${rest}".`);
        els.push({ name: en, key: !!key, virtual: !!virt, type: sc[1], args: sc[2]?.replace(/\s/g, ''), notNull: !!sc[3], def: sc[4] });
      });
      ents.push({ name, els, anno });
    } else {
      ents.push({ name, view: true, from, cols: cols.split(',').map((c) => c.trim()).filter(Boolean), anno });
    }
  }
  if (!ents.length) throw new LabError('No entity found. Write entity Name { ... } with the closing brace on its own line, or entity Name as projection on Other { a, b };');
  annos.forEach(([n, a]) => { const e = ents.find((x) => x.name === n); if (!e) throw new LabError(`annotate ${n}: there is no entity ${n}.`); e.anno.push(a.split(':')[0]); });
  ents.forEach((e) => e.anno.forEach((a) => { if (!['@cds.persistence.skip', '@cds.persistence.exists', '@cds.persistence.table'].includes(a)) throw new LabError(`${a} isn't modelled here. Try @cds.persistence.skip, .exists or .table.`); }));
  return { ns, ents };
}

function compile(src, d, integrity) {
  const { ns, ents } = parse(src);
  const slug = (n) => (ns ? `${ns}.${n}` : n).replace(/\./g, '_');
  const byName = Object.fromEntries(ents.map((e) => [e.name, e]));
  const unfold = [], typeMap = [], out = [], arts = [];
  let fks = 0;
  const colsOf = (e) => {
    const cols = [];
    e.els.forEach((el) => {
      if (el.virtual) { unfold.push(`${e.name}.${el.name}: virtual, no column`); return; }
      if (el.struct) { el.struct.forEach((s) => cols.push({ name: `${el.name}_${s.name}`, type: sqlType(s.type, s.args, d), cds: `${s.type}${s.args ? `(${s.args})` : ''}` })); unfold.push(`${el.name} → ${el.struct.map((s) => `${el.name}_${s.name}`).join(', ')}`); return; }
      if (el.assoc) {
        if (el.many || el.unmanaged) { unfold.push(`${e.name}.${el.name}: ${el.many ? 'to-many' : 'unmanaged'}, skipped`); return; }
        const t = byName[el.target];
        if (!t || t.view) throw new LabError(`${el.name} points to ${el.target}, which isn't an entity with elements in this model.`);
        const keys = t.els.filter((x) => x.key && x.type);
        if (!keys.length) throw new LabError(`${el.target} needs a key element for the foreign key.`);
        keys.forEach((k) => cols.push({ name: `${el.name}_${k.name}`, type: sqlType(k.type, k.args, d), key: el.key, notNull: el.key, cds: `${k.type} (foreign key)` }));
        unfold.push(`${el.name} → ${keys.map((k) => `${el.name}_${k.name}`).join(', ')}`);
        if (integrity && d !== 'h2' && !el.noIntegrity && el.assoc === 'Association') {
          fks++;
          cols.fk = (cols.fk || []).concat([`  CONSTRAINT ${e.name}_${el.name}`, `   FOREIGN KEY(${keys.map((k) => `${el.name}_${k.name}`).join(', ')})`, `   REFERENCES ${slug(el.target)}(${keys.map((k) => k.name).join(', ')})`, '   ON UPDATE RESTRICT', '   ON DELETE RESTRICT', '   VALIDATED', '   ENFORCED', '   INITIALLY DEFERRED']);
        }
        return;
      }
      if (el.calc && !el.stored) { unfold.push(`${e.name}.${el.name}: virtual calculated, applied at runtime`); return; }
      const ty = sqlType(el.type, el.args, d);
      typeMap.push(`${el.type}${el.args ? `(${el.args})` : ''} → ${ty}`);
      cols.push({ name: el.name, type: ty, key: el.key, notNull: el.key || el.notNull, def: el.def, calc: el.stored ? el.calc : null });
    });
    return cols;
  };
  ents.forEach((e) => {
    const has = (a) => e.anno.includes(a);
    if (e.view) {
      const src = byName[e.from];
      if (!src) throw new LabError(`${e.name} selects from ${e.from}, which isn't in this model.`);
      if (src.anno.includes('@cds.persistence.skip')) { arts.push({ artifact: slug(e.name), kind: 'skipped', note: `on a skipped entity` }); return; }
      if (has('@cds.persistence.skip')) { arts.push({ artifact: slug(e.name), kind: 'skipped', note: '@cds.persistence.skip' }); return; }
      if (has('@cds.persistence.exists')) { arts.push({ artifact: slug(e.name), kind: 'expected', note: '@cds.persistence.exists' }); return; }
      if (has('@cds.persistence.table')) {
        const srcCols = colsOf(src);
        const cols = e.cols.map((c) => { const x = srcCols.find((y) => y.name === c); if (!x) throw new LabError(`${e.name}: ${e.from} has no column ${c}.`); return x; });
        out.push(`CREATE TABLE ${slug(e.name)} (`, ...cols.map((c, i) => `  ${c.name} ${c.type}${i < cols.length - 1 ? ',' : ''}`), ');', '');
        arts.push({ artifact: slug(e.name), kind: 'TABLE', note: '@cds.persistence.table' });
        return;
      }
      e.cols.forEach((c) => { if (!src.els.some((x) => x.name === c) ) throw new LabError(`${e.name}: ${e.from} has no element ${c}.`); });
      out.push(`CREATE VIEW ${slug(e.name)} AS SELECT`, `  ${e.cols.join(', ')}`, `FROM ${slug(e.from)};`, '');
      arts.push({ artifact: slug(e.name), kind: 'VIEW', note: `from ${slug(e.from)}` });
      return;
    }
    if (has('@cds.persistence.skip')) { colsOf(e); arts.push({ artifact: slug(e.name), kind: 'skipped', note: '@cds.persistence.skip' }); return; }
    if (has('@cds.persistence.exists')) { colsOf(e); arts.push({ artifact: slug(e.name), kind: 'expected', note: '@cds.persistence.exists' }); return; }
    const cols = colsOf(e);
    const keys = cols.filter((c) => c.key).map((c) => c.name);
    const lines = cols.map((c) => `  ${c.name} ${c.type}${c.notNull ? ' NOT NULL' : ''}${c.def ? ` DEFAULT ${c.def}` : ''}${c.calc ? ` GENERATED ALWAYS AS (${c.calc}) STORED` : ''}`);
    if (keys.length) lines.push(`  PRIMARY KEY(${keys.join(', ')})`);
    if (cols.fk) lines.push(...cols.fk);
    out.push(`CREATE TABLE ${slug(e.name)} (`, ...lines.map((l, i) => (i < lines.length - 1 && !/^   /.test(lines[i + 1]) ? `${l},` : l)), ');', '');
    arts.push({ artifact: slug(e.name), kind: 'TABLE', note: `${cols.length} column${cols.length === 1 ? '' : 's'}` });
  });
  const t = arts.filter((a) => a.kind === 'TABLE').length, v = arts.filter((a) => a.kind === 'VIEW').length;
  const outcome = `${t} table${t === 1 ? '' : 's'}, ${v} view${v === 1 ? '' : 's'}${fks ? `, ${fks} foreign key${fks === 1 ? '' : 's'}` : ''}`;
  return { ns, ents, unfold, typeMap, sql: out.join('\n').trim() || '-- nothing generated', arts, outcome, slug };
}

const ACTORS = [
  { id: 'user', kind: 'app', title: 'Developer', sub: 'terminal', outCaption: 'Runs a command', inCaption: 'Reads the output', grow: 1.1, min: 200,
    info: { what: 'You, running <code>cds compile</code> in a terminal. <code>cds watch</code> and <code>cds deploy</code> invoke the same compilation automatically.', like: 'Asking an architect to turn your sketch into building plans.',
      capire: 'CDS compilation to database-specific DDLs is handled by the <code>cds compile</code> command, which is part of the <code>cds</code> CLI.', href: `${G}#using-cds-compile-` } },
  { id: 'srv', kind: 'service', title: 'cds compile', sub: '--to sql', grow: 2.6,
    info: { what: 'The CDS compiler. It follows general mapping principles to translate CDS constructs into database-specific artifacts.', like: 'The architect\'s office, where each sketch is redrawn to the local building code.',
      capire: 'The CDL-to-DDL compilation follows several general mapping principles to translate CDS constructs into database-specific artifacts, as outlined below.', href: `${G}#cdl--ddl-translation` },
    stations: [
      { id: 'unfold', title: 'unfold', code: 'associations, structs', does: 'Adds foreign keys, flattens structs',
        info: { what: 'Managed to-one associations get a foreign key column, like <code>author_ID</code>. Unmanaged and to-many associations get no column. Struct elements are flattened with the struct name as prefix.',
          like: 'Writing "author: card 101" on each book card, and splitting "price" into two boxes on the form.',
          capire: 'Elements with structured types are flattened into their parent entities, with the struct name used as a prefix for the contained elements:', href: `${G}#structs--flattened` } },
      { id: 'types', title: 'types', code: 'CDS → native', does: 'Maps CDS types to the dialect\'s types',
        info: { what: 'Each CDS type becomes the target database\'s native type, from capire\'s mapping table. <code>String</code> without a length differs: <code>NVARCHAR(5000)</code> on SAP HANA, <code>NVARCHAR(255)</code> elsewhere.',
          like: 'Converting measurements to the units each country uses.',
          capire: 'CDS types are mapped to database-specific SQL types based on the target database dialect, as outlined in the table below:', href: `${G}#types--native-types` } },
      { id: 'names', title: 'names', code: 'dots → underscores', does: 'Slugifies names, applies annotations',
        info: { what: 'Fully qualified names with dots become database-native names with underscores. <code>@cds.persistence.*</code> annotations decide whether a table or view is generated at all.',
          like: 'Writing the full address on each label, with underscores instead of dots.',
          capire: 'Entities in CDS models have fully qualified names with dots. These are converted to database-native names, by replacing dots with underscores – called \'slugification\':', href: `${G}#qualified-names--slugified` } },
    ] },
  { id: 'db', kind: 'db', title: 'DDL output', sub: 'stdout', grow: 1.9, min: 300, inCaption: 'Statements in', outCaption: 'Printed',
    info: { what: 'What the command prints: the DDL for your model. Declared entities become tables, projected entities become views.', like: 'The finished building plans.',
      capire: 'Declared entities become tables, projected entities become views:', href: `${G}#entities--tables--views` },
    table: { name: 'artifacts', key: 'artifact', columns: ['artifact', 'kind', 'note'], rows: [],
      info: { what: 'One row per entity in the model, and what the compiler made of it. The full statements are in the <code>output.sql</code> tab of the code panel.', like: 'The plan\'s table of contents.' } } },
];

function steps(o) {
  const d = o.dialect;
  const r = compile(o.model, d, o.integrity);
  const cmd = `cds compile db/schema.cds --to sql --dialect ${d}`;
  const tok = { title: 'command', meta: 'terminal', pill: 'cds compile', lines: [`$ ${cmd}`, ...(o.integrity ? ['(cds.features.assert_integrity = db)'] : [])] };
  const g = { user: { ...tok, title: 'Ran' } };
  const empty = { db: { rows: [], empty: 'Nothing printed yet' } };
  const S = [];
  S.push({ at: 'user', token: tok, tables: empty, file: 'model', code: [], cap: `You run <code>${esc(cmd)}</code>. The <code>--dialect</code> option generates DDL for a specific database: ${DIALECTS[d]}.`, simple: `You ask CAP to turn the model into ${DIALECTS[d]} tables.` });
  const firstAssoc = r.ents.flatMap((e) => e.els || []).find((x) => x.assoc || x.struct);
  S.push({ at: 'unfold', token: { title: 'unfolded', meta: `${r.unfold.length} change${r.unfold.length === 1 ? '' : 's'}`, pill: 'unfold', lines: r.unfold.length ? r.unfold : ['nothing to unfold'] }, ghosts: g, notes: { unfold: r.unfold.length ? 'Unfolded' : 'Nothing to do' }, tables: empty, file: 'model', code: firstAssoc ? [`${firstAssoc.name} `] : [],
    cap: 'Managed associations are unfolded into a foreign key element; unmanaged and to-many associations are skipped. Structs are flattened into their parent entity.', simple: 'Links become ID columns, and grouped fields are split into plain columns.' });
  const tm = [...new Set(r.typeMap)];
  S.push({ at: 'types', token: { title: `types for ${DIALECTS[d]}`, meta: d, pill: d, lines: tm.slice(0, 7).concat(tm.length > 7 ? [`… ${tm.length - 7} more`] : []) }, ghosts: g, notes: { unfold: 'Unfolded', types: `Mapped for ${DIALECTS[d]}` }, tables: empty, file: 'model', code: [],
    cap: `CDS types are mapped to ${DIALECTS[d]}'s native types. Custom types follow their underlying base type.`, simple: `Each kind of value gets the matching ${DIALECTS[d]} column type.` });
  const annotated = r.ents.filter((e) => e.anno.length);
  S.push({ at: 'names', token: { title: 'names', meta: r.ns || 'no namespace', pill: 'slugify', lines: [...r.ents.slice(0, 4).map((e) => `${r.ns ? `${r.ns}.` : ''}${e.name} → ${r.slug(e.name)}`), ...annotated.map((e) => `${e.name}: ${e.anno.join(' ')}`)] }, ghosts: g, notes: { unfold: 'Unfolded', types: 'Mapped', names: annotated.length ? 'Annotations applied' : 'Slugified' }, tables: empty, file: 'model', code: annotated.length ? ['@cds.persistence'] : ['namespace'],
    cap: `Dots become underscores${r.ns ? `, so <code>${esc(r.ns)}.Books</code> becomes <code>${esc(r.slug('Books'))}</code>` : ''}. The slugification is guaranteed and stable.${annotated.length ? ' <code>@cds.persistence</code> annotations decide what is generated.' : ''}`,
    simple: 'Names get underscores instead of dots, so every database can read them.' });
  S.push({ at: 'db', token: { title: 'DDL', meta: DIALECTS[d], pill: 'DDL', lines: r.sql.split('\n').filter((l) => /^CREATE/.test(l)) }, ghosts: g, active: ['names'], tables: { db: { rows: r.arts, fresh: r.arts.map((a) => a.artifact) } }, file: 'out', code: [1],
    cap: `The statements are written: ${esc(r.outcome)}.`, simple: 'The building plans come out: tables and views.' });
  S.push({ at: 'user:back', token: { title: 'printed', meta: r.outcome, pill: r.outcome.split(',')[0], lines: [r.outcome] }, ghosts: g, tables: { db: { rows: r.arts } }, file: 'out', code: [],
    cap: 'The DDL is printed to the console. <code>cds deploy</code> calls the same compilation under the hood, and adds deployment aspects like schema evolution.', simple: 'You can read the result, or let cds deploy run it.' });
  return { steps: S, outcome: r.outcome, tone: 'ok', files: { model: o.model, out: r.sql } };
}

const DEF = { model: MODEL0, dialect: 'sqlite', integrity: false };
const SC = {
  sqlite: {}, hana: { dialect: 'hana' }, postgres: { dialect: 'postgres' },
  skip: { model: `${MODEL0}\n\nannotate Books with @cds.persistence.skip;` },
  fk: { integrity: true },
};
const RES = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, steps({ ...DEF, ...v })]));
const S = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.steps]));
const scFiles = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.files]));

const PRESETS = [
  { label: 'SQLite', values: {}, expect: '2 tables, 1 view' },
  { label: 'SAP HANA', values: SC.hana, expect: '2 tables, 1 view', note: 'Same artifacts, other native types: <code>descr</code> is <code>NCLOB</code>, <code>createdAt</code> <code>TIMESTAMP</code>.' },
  { label: '@cds.persistence.skip on Books', values: SC.skip, expect: '1 table, 0 views', note: 'No table for <code>Books</code>, and no view on top of it either.' },
  { label: '@cds.persistence.exists on Books', values: { model: `${MODEL0}\n\nannotate Books with @cds.persistence.exists;` }, expect: '1 table, 1 view', note: 'No table, but the table is expected to exist, so the view is generated as usual.' },
  { label: '@cds.persistence.table on the view', values: { model: `${MODEL0}\n\nannotate ListOfBooks with @cds.persistence.table;` }, expect: '3 tables, 0 views' },
  { label: 'assert_integrity = db', values: SC.fk, expect: '2 tables, 1 view, 1 foreign key' },
  { label: 'assert_integrity on H2', values: { integrity: true, dialect: 'h2' }, expect: '2 tables, 1 view', note: 'Database constraints are not supported for H2.' },
];
const CHALLENGES = [
  { id: 'cd-table', title: 'A table instead of a view',
    task: 'Make <code>ListOfBooks</code> come out as a table with the view\'s signature, for example as a replica cache table.',
    start: {}, outcome: '3 tables, 0 views', check: (v) => (/ListOfBooks/.test(v.model) ? true : 'Keep ListOfBooks in the model.'),
    hint: 'One <code>@cds.persistence</code> annotation does it.', solution: { model: `${MODEL0}\n\nannotate ListOfBooks with @cds.persistence.table;` },
    done: '<code>@cds.persistence.table</code> creates a table with the effective signature of the view definition instead of an SQL view.' },
  { id: 'cd-exists', title: 'Authors already exists',
    task: 'The <code>Authors</code> table already exists in the database. Don\'t create it, but keep generating everything else.',
    start: {}, outcome: '1 table, 1 view', check: (v, r) => (/Authors/.test(v.model) && /Authors/.test(r.files.out) === false && /CREATE TABLE sap_capire_bookshop_Books/.test(r.files.out) ? true : 'Authors should not be created; Books should.'),
    hint: 'Skip it, but say that it is expected to exist.', solution: { model: `${MODEL0}\n\nannotate Authors with @cds.persistence.exists;` },
    done: '<code>@cds.persistence.exists</code> skips the entity from generated DDL; in contrast to <code>skip</code>, a table is expected to exist, so views on top are generated.' },
  { id: 'cd-fk-off', title: 'Integrity on, but not for author',
    task: 'With <code>assert_integrity = db</code> switched on, the <code>author</code> association gets a foreign key constraint. Skip it for that association, keeping the global switch on.',
    start: { integrity: true }, outcome: '2 tables, 1 view', check: (v) => (v.integrity ? true : 'Keep assert_integrity switched on.'),
    hint: 'An annotation on the association itself.', solution: { integrity: true, model: MODEL0.replace('author : Association to Authors;', 'author : Association to Authors @assert.integrity:false;') },
    done: '<code>@assert.integrity:false</code> skips foreign key constraint generation for that association.' },
];

export function mountCdlToDdl(stage) {
  return runStage(stage, {
    ns: 'cd', actors: ACTORS, label: 'A CDS model compiled to DDL', name: 'Compile flow', first: 'sqlite', S, scFiles,
    files: [
      { id: 'model', label: 'db/schema.cds', lang: 'cds', code: MODEL0 },
      { id: 'out', label: 'output.sql', lang: 'sql', code: RES.sqlite.files.out },
    ],
    lab: {
      summary: 'Edit the model, pick a dialect',
      intro: 'Edit the CDL (one element per line, closing brace on its own line), pick a database and run it. The <code>output.sql</code> tab shows the statements.',
      fields: [
        { id: 'model', label: 'db/schema.cds', type: 'textarea', rows: 12, wide: true, hint: 'annotate X with @cds.persistence.skip; / .exists; / .table;' },
        { id: 'dialect', label: '--dialect', type: 'select', options: Object.entries(DIALECTS) },
        { id: 'integrity', label: 'cds.features.assert_integrity = db', type: 'toggle' },
      ],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => steps(v),
    },
    quiz: [
      { q: 'What does an entity defined <code>as projection on</code> another become?', options: ['A table', 'A view', 'Nothing'], answer: 1, why: 'Declared entities become tables, projected entities become views.' },
      { q: 'What column does <code>author : Association to Authors</code> add?', options: ['None', 'author_ID', 'author'], answer: 1, why: 'Managed associations are unfolded with an added foreign key element, <code>author_ID</code>; unmanaged ones are skipped.' },
      { q: 'What is <code>String</code> without a length on SAP HANA?', options: ['NVARCHAR(255)', 'NVARCHAR(5000)', 'NCLOB'], answer: 1, why: 'capire\'s table: <code>NVARCHAR(5e3)</code> on SAP HANA, <code>NVARCHAR(255)</code> on SQLite, H2 and PostgreSQL.' },
      { q: 'How is <code>sap.capire.bookshop.Books</code> named in the database?', options: ['sap.capire.bookshop.Books', 'sap_capire_bookshop_Books', 'BOOKS'], answer: 1, why: 'Dots are replaced with underscores: slugification, guaranteed and stable.' },
      { q: 'What does <code>gross : Decimal = total * (1+VAT);</code>, without <code>stored</code>, add to the table?', options: ['A GENERATED ALWAYS AS column', 'No column: it is applied at runtime when reading'], answer: 1, why: 'Virtual calculated elements are not represented in the database schema at all, but applied at runtime by the CAP database layers when reading data from the database.' },
      { q: 'Can <code>@sql.prepend</code> be used on a view?', options: ['Yes', 'No, only on entities translating to tables'], answer: 1, why: '<code>@sql.prepend</code> is only supported for entities translating to tables. It can\'t be used with views or with elements.' },
    ],
    quizHref: G,
  });
}
