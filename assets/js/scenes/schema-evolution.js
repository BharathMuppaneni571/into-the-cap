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

// Scene: Schema Evolution. A model change is deployed with one of the strategies capire describes:
// drop-create in development, a migration script by CAP, automatic migration, or HDI on SAP HANA.
// The table shows whether the rows survive. Source: capire guides/databases/schema-evolution.

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/databases/schema-evolution`;
const T = 'sap_capire_bookshop_Books';

const FORMER = `namespace sap.capire.bookshop;
entity Books {
  key ID : Integer;
  title  : String(111);
  descr  : String(2000);
}`;
const CHANGES = {
  add: { label: 'Add an element bar', line: '  bar    : String;                //> add a new element', lossy: false },
  grow: { label: 'Increase title to String(300)', line: '  title  : String(300);           //> increase length to 300', lossy: false },
  entity: { label: 'Add an entity Foo', line: 'entity Foo { key ID: UUID }      //> add a new entity', lossy: false },
  rename: { label: 'Rename descr to details', line: '  details : String(2000);         //> ... to `details`', lossy: true },
  remove: { label: 'Remove descr', line: '  // descr removed', lossy: true },
  shrink: { label: 'Reduce title to String(50)', line: '  title  : String(50);            //> reduce the length', lossy: true },
  retype: { label: 'Change descr to Integer', line: '  descr  : Integer;               //> incompatible type change', lossy: true },
};
function current(ch) {
  const L = ['namespace sap.capire.bookshop;', 'entity Books {', '  key ID : Integer;'];
  L.push(ch === 'grow' || ch === 'shrink' ? CHANGES[ch].line : '  title  : String(111);');
  if (ch === 'rename') L.push('  // descr : String(2000);        //> rename former `descr` ...', CHANGES.rename.line);
  else if (ch === 'remove') L.push(CHANGES.remove.line);
  else if (ch === 'retype') L.push(CHANGES.retype.line);
  else L.push('  descr  : String(2000);');
  if (ch === 'add') L.push(CHANGES.add.line);
  L.push('}');
  if (ch === 'entity') L.push(CHANGES.entity.line);
  return L.join('\n');
}

const ROWS = [
  { ID: 201, title: 'Wuthering Heights', descr: 'Emily Brontë\'s only novel', bar: '' },
  { ID: 207, title: 'Jane Eyre', descr: 'A novel by Charlotte Brontë', bar: '' },
  { ID: 251, title: 'The Raven', descr: 'A narrative poem', bar: '' },
];
const STRAT = {
  dropcreate: { cmd: 'cds deploy', label: 'Drop-create (development)' },
  script: { cmd: 'cds deploy --script --delta-from former.csn -o migration.sql', label: 'Migration script by CAP' },
  auto: { cmd: 'cds deploy', label: 'Automatic migration' },
  hdi: { cmd: 'cds deploy', label: 'HDI on SAP HANA' },
};

const ACTORS = [
  { id: 'user', kind: 'app', title: 'Developer', sub: 'terminal', outCaption: 'Changes the model, deploys', inCaption: 'Reads the result', grow: 1.15, min: 210,
    info: { what: 'You, after changing <code>db/schema.cds</code>, deploying the new model to a database that already holds data.', like: 'Renovating a shop while the shelves are still full.' } },
  { id: 'srv', kind: 'service', title: 'cds deploy', sub: 'schema evolution', grow: 2.6,
    info: { what: 'CAP\'s built-in schema evolution support. It adapts the database schema to the changed model, and in production it must not lose data.', like: 'A builder who works out what to change without throwing the stock away.',
      capire: 'CAP provides built-in support for schema evolution across the supported databases, allowing developers to modify their CDS models and have the underlying database schema updated accordingly.', href: G },
    stations: [
      { id: 'diff', title: 'compare', code: 'former.csn vs model', does: 'Finds what changed in the model',
        info: { what: 'For a migration, CAP compares the former state of the schema with the current model: from a captured <code>former.csn</code>, or, with automatic migration, from the state it stored after the last successful deploy.',
          like: 'Laying the old floor plan over the new one.',
          capire: 'Before applying any changes, CAP compares the new state of the CDS models with the stored state and translates any differences into appropriate SQL statements to migrate the schema.', href: `${G}#automatic-migration` } },
      { id: 'script', title: 'statements', code: 'ALTER, CREATE, DROP', does: 'Writes the SQL and flags lossy changes',
        info: { what: 'The differences become SQL statements. Changes that could lose data, such as dropping an element, get a warning and a comment in the script.',
          like: 'A work order with a red sticker on every step that throws something away.',
          capire: 'When <code>cds deploy --script</code> detects such disallowed changes during the generation of migration scripts, it prints a warning and adds corresponding comments to the generated SQL script, which you can then review and address manually.', href: `${G}#disallowed-changes` } },
      { id: 'apply', title: 'apply', code: 'run, abort or write', does: 'Runs, refuses or only writes the script',
        info: { what: 'What happens with the statements depends on the strategy: drop-create runs them, <code>--script</code> only writes them to a file for you to review, automatic migration runs only non-lossy changes and aborts otherwise.',
          like: 'The builder either starts work, hands you the plan to approve, or refuses a step that would break things.',
          capire: 'CAP applies only non-lossy changes automatically. If it detects lossy changes, <code>cds deploy</code> aborts with respective errors and includes comments in the generated SQL script, similar to the general approach described above.', href: `${G}#automatic-migration` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'with data', grow: 1.9, min: 300, inCaption: 'Statements in', outCaption: 'Result',
    info: { what: 'A database that already holds rows. The question is whether they survive the change.', like: 'The full shelves.' },
    table: { name: T, key: 'ID', columns: ['ID', 'title', 'descr', 'bar'], rows: ROWS, info: { what: 'The Books table with three rows. <code>bar</code> only exists once a deploy adds it.', like: 'The stock that must not get lost.' } } },
];

function simulate(o) {
  const ch = o.change, st = o.strategy, dbk = st === 'hdi' ? 'hana' : o.db;
  const C = CHANGES[ch];
  const files = { schema: current(ch), pkg: st === 'auto' ? `{ "cds": { "requires": {\n   "db": {\n      "kind": "${dbk === 'postgres' ? 'postgres' : 'sqlite'}",\n      "credentials": { "url": "db.sqlite" },\n      "schema_evolution": "auto"\n   }\n}}}` : '{ "cds": { "requires": {\n   "db": { "kind": "sqlite" }\n}}}' };
  if (st === 'auto' && dbk === 'postgres') files.pkg = files.pkg.replace('      "credentials": { "url": "db.sqlite" },\n', '');
  const sqlite = dbk === 'sqlite';
  if (sqlite && (ch === 'shrink' || ch === 'retype') && st !== 'dropcreate') throw new LabError('SQLite is essentially typeless, so type and length statements don\'t show up in its migration scripts. capire doesn\'t show what --script or auto report for this change on SQLite. Pick PostgreSQL, or drop-create.');
  const tok = { title: 'deploy', meta: STRAT[st].label, pill: 'cds deploy', lines: [`$ ${STRAT[st].cmd}`, ['change', C.label], ...(st === 'dropcreate' ? [] : [['database', { sqlite: 'SQLite', postgres: 'PostgreSQL', hana: 'SAP HANA' }[dbk]]])] };
  const g = { user: { ...tok, title: 'Ran' } };
  const base = { db: { rows: ROWS } };
  const S = [];
  S.push({ at: 'user', token: tok, tables: base, file: 'schema', code: [C.line.trim().slice(0, 12)],
    cap: `You change the model (${esc(C.label.toLowerCase())}) and run <code>${esc(STRAT[st].cmd)}</code>${st === 'auto' ? ', with <code>"schema_evolution": "auto"</code> configured' : ''}.`, simple: `You change the plan (${C.label.toLowerCase()}) and update the database.` });
  if (st === 'hdi') {
    S.push({ at: 'diff', token: { title: 'HDI', meta: 'SAP HANA', pill: 'HDI', lines: ['HANA Deployment Infrastructure', 'handles schema evolution'] }, ghosts: g, notes: { diff: 'Done by HDI' }, dim: ['script', 'apply'], tables: base, file: 'schema', code: [],
      cap: 'When deploying to SAP HANA, the HANA Deployment Infrastructure (HDI) handles schema evolution automatically, creating, altering, or dropping database objects as needed. capire\'s SAP HANA guide has the details.', simple: 'On SAP HANA, a separate deployment service takes care of it.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'result', meta: 'HDI', pill: 'HDI', lines: ['see the SAP HANA guide,', 'section HDI Schema Evolution'] }, ghosts: g, dim: ['script', 'apply'], notes: { diff: 'Done by HDI', script: 'Not by CAP', apply: 'Not by CAP' }, tables: base, code: [],
      cap: 'What HDI does with this particular change isn\'t described on this page, so the picture stops here.', simple: 'This page doesn\'t say what HDI does with it.' });
    return { steps: S, outcome: 'Handled by HDI', tone: 'ok', files };
  }
  if (st === 'dropcreate') {
    const stm = [`DROP TABLE IF EXISTS ${T};`, ...(ch === 'entity' ? ['DROP TABLE IF EXISTS sap_capire_bookshop_Foo;'] : []), `CREATE TABLE ${T} ...;`, ...(ch === 'entity' ? ['CREATE TABLE sap_capire_bookshop_Foo ...;'] : [])];
    files.out = stm.join('\n');
    S.push({ at: 'diff', token: { title: 'no comparison', meta: 'drop-create', pill: 'drop-create', lines: ['drop the tables,', 'create them from the current model'] }, ghosts: g, notes: { diff: 'Not needed' }, tables: base, file: 'schema', code: [],
      cap: 'In development, schema evolution is typically handled by drop-create: dropping and recreating tables from the current CDS model. Nothing needs to be compared.', simple: 'For development, CAP simply throws the old tables away and builds new ones.' });
    S.push({ at: 'script', token: { title: 'statements', meta: `${stm.length}`, pill: 'DROP + CREATE', lines: stm }, ghosts: g, notes: { diff: 'Not needed', script: 'Drop, then create' }, tables: base, file: 'out', code: [1],
      cap: 'The statements drop existing tables and recreate them according to the current CDS definitions, as <code>cds deploy --dry</code> shows.', simple: 'The plan: drop every table, then create it again.' });
    S.push({ at: 'apply', token: { title: 'run', meta: 'all', pill: 'run', lines: ['runs every statement,', 'incompatible changes included'] }, ghosts: g, notes: { diff: 'Not needed', script: 'Drop, then create', apply: 'Runs all' }, tables: base, code: [],
      cap: 'It makes incompatible changes the standard, such as adding, removing, or renaming entities and fields. This is also what happens automatically when running <code>cds watch</code>.', simple: 'Any change is fine, because nothing is kept anyway.' });
    S.push({ at: 'db', token: { title: 'SQL', meta: 'to the database', pill: 'DROP', lines: stm }, ghosts: g, active: ['apply'], tables: { db: { rows: ROWS, struck: ROWS.map((r) => r.ID) } }, file: 'out', code: [1],
      cap: 'Dropping the table removes its rows. In production this would result in data loss.', simple: 'The old rows are thrown away with the table.' });
    S.push({ at: 'user:back', token: { title: 'result', meta: 'recreated', pill: 'recreated', lines: ['tables recreated', '3 existing rows gone'] }, ghosts: g, tables: { db: { rows: [], empty: 'Recreated, empty' } }, code: [],
      cap: 'The schema fully reflects the model, but the former rows are gone. Fine for development; you can and should even drop and recreate the whole database or schema there.', simple: 'The new tables are empty: good for development, never for production.' });
    return { steps: S, outcome: 'Recreated: 3 rows lost', tone: 'ok', files };
  }
  // migration by CAP: compare, statements, lossy?
  const stm = [], warn = [];
  if (ch === 'add') stm.push(`ALTER TABLE ${T} ADD bar VARCHAR(255);`);
  if (ch === 'grow' && !sqlite) stm.push(`ALTER TABLE ${T} ALTER title TYPE VARCHAR(300);`);
  if (ch === 'entity') stm.push('CREATE TABLE sap_capire_bookshop_Foo (', '  ID VARCHAR(36) NOT NULL,', '  PRIMARY KEY(ID)', ');');
  if (ch === 'rename' || ch === 'remove') { stm.push('-- [WARNING] this statement is lossy', `ALTER TABLE ${T} DROP descr;`); warn.push('[WARNING] db/schema.cds: Dropping elements leads to data loss (in entity:"sap.capire.bookshop.Books"/element:"descr")'); }
  if (ch === 'rename') stm.push(`ALTER TABLE ${T} ADD details VARCHAR(2000);`);
  if (ch === 'shrink') stm.push('-- [WARNING] this statement is lossy', `ALTER TABLE ${T} ALTER title TYPE VARCHAR(50);`);
  if (ch === 'retype') stm.push('-- [WARNING] this statement is lossy', `ALTER TABLE ${T} ALTER descr TYPE INTEGER;`);
  if (C.lossy) warn.push('[WARNING] Found potentially lossy changes - check generated SQL statements');
  files.out = stm.length ? stm.join('\n') : '-- no statements: SQLite is essentially typeless';
  S.push({ at: 'diff', token: { title: 'differences', meta: st === 'auto' ? 'vs stored state' : 'vs former.csn', pill: 'diff', lines: [C.label] }, ghosts: g, notes: { diff: '1 change found' }, tables: base, file: 'schema', code: [C.line.trim().slice(0, 12)],
    cap: st === 'auto' ? 'CAP compares the current model with the schema state it stored in an internal table after the last successful deploy.' : 'CAP compares the current model with <code>former.csn</code>, captured earlier with <code>cds deploy --dry --model-only -o former.csn</code>.', simple: 'CAP compares the old plan with the new one.' });
  S.push({ at: 'script', token: { title: 'statements', meta: C.lossy ? 'lossy' : 'non-lossy', pill: C.lossy ? 'lossy' : 'ALTER', lines: [...(stm.length ? stm : ['(none on SQLite)']), ...warn], em: stm.map((l, i) => (/WARNING/.test(l) ? i : -1)).filter((i) => i >= 0).concat(warn.map((_, j) => (stm.length || 1) + j)) }, ghosts: g, notes: { diff: '1 change found', script: C.lossy ? 'Lossy: warned' : 'Non-lossy' }, tables: base, file: 'out', code: stm.length ? [1] : [],
    cap: C.lossy ? `${esc(C.label)} is one of the disallowed changes: it could lose data. CAP prints a warning and adds a comment to the statement.` : sqlite && ch === 'grow' ? 'SQLite is essentially typeless, so statements for changing the type or length of a column don\'t show up in migration scripts for SQLite.' : 'The difference becomes a non-lossy statement.',
    simple: C.lossy ? 'This change would throw data away, so CAP marks it with a warning.' : 'The change can be made without losing anything.' });
  if (st === 'script') {
    S.push({ at: 'apply', token: { title: 'migration.sql', meta: 'written', pill: '-o migration.sql', lines: ['written to migration.sql,', 'for you to review and apply'] }, ghosts: g, notes: { diff: '1 change found', script: C.lossy ? 'Lossy: warned' : 'Non-lossy', apply: 'Only writes the file' }, tables: base, file: 'out', code: [],
      cap: 'With <code>--script</code>, CAP generates a migration script that you can review and apply to the database. It doesn\'t run it.', simple: 'CAP writes the plan into a file for you to check. Nothing runs yet.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'result', meta: 'script', pill: 'migration.sql', lines: [`${stm.filter((l) => !l.startsWith('--')).length} statement(s) in migration.sql`, ...(C.lossy ? ['with lossy warnings'] : [])] }, ghosts: g, dim: [], tables: base, file: 'out', code: [],
      cap: C.lossy ? 'You get the script with the lossy statement commented, and address it manually: for a rename, capire suggests adding new elements and migrating data instead.' : 'You get a script to review. The table is untouched until you apply it.', simple: 'The database is unchanged; you decide what to run.' });
    return { steps: S, outcome: C.lossy ? 'Script written with lossy warnings' : 'Script written, nothing applied', tone: 'ok', files };
  }
  // auto
  if (C.lossy) {
    S.push({ at: 'apply', token: { title: 'abort', meta: 'lossy change', pill: 'abort', lines: ['cds deploy aborts', 'with respective errors'] }, ghosts: g, notes: { diff: '1 change found', script: 'Lossy: warned', apply: 'Aborts' }, tables: base, code: [],
      cap: 'CAP applies only non-lossy changes automatically. This one is lossy, so <code>cds deploy</code> aborts with errors and includes comments in the generated SQL script.', simple: 'CAP refuses to run a change that would lose data.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error', meta: 'aborted', pill: 'aborted', lines: ['deploy aborted', 'table unchanged, 3 rows kept'] }, ghosts: g, tables: base, code: [],
      cap: 'Nothing was changed: the rows are safe, and the lossy change waits for you.', simple: 'The database stays as it was.' });
    return { steps: S, outcome: 'Aborted: lossy change', tone: 'fail', files };
  }
  const after = ch === 'add' ? ROWS.map((r) => ({ ...r, bar: 'null' })) : ROWS;
  S.push({ at: 'apply', token: { title: 'run', meta: 'non-lossy', pill: 'run', lines: ['applies the statements', 'stores the new schema state'] }, ghosts: g, notes: { diff: '1 change found', script: 'Non-lossy', apply: 'Runs' }, tables: base, code: [],
    cap: 'Non-lossy changes are applied automatically. After a successful deploy, CAP stores the resulting state of the schema in an internal table.', simple: 'The change is safe, so CAP runs it.' });
  S.push({ at: 'db', token: { title: 'SQL', meta: 'to the database', pill: stm.length ? 'ALTER' : 'nothing', lines: stm.length ? stm : ['(no statement on SQLite)'] }, ghosts: g, active: ['apply'], tables: { db: { rows: after, ...(ch === 'add' ? { cells: Object.fromEntries(ROWS.map((r) => [r.ID, ['bar']])) } : { hi: ROWS.map((r) => r.ID) }) } }, file: 'out', code: stm.length ? [1] : [],
    cap: ch === 'add' ? 'The column <code>bar</code> is added; the existing rows stay and get no value in it.' : ch === 'entity' ? 'A new table is created; the rows of Books are untouched.' : sqlite ? 'On SQLite nothing needs to run for a longer string.' : 'The column gets the longer type; the rows stay.', simple: 'The table changes, and every row is still there.' });
  S.push({ at: 'user:back', token: { title: 'result', meta: 'migrated', pill: 'migrated', lines: ['schema migrated', '3 rows kept'] }, ghosts: g, tables: { db: { rows: after } }, code: [],
    cap: 'The schema matches the model and no data was lost.', simple: 'Updated, and nothing was lost.' });
  return { steps: S, outcome: 'Migrated: 3 rows kept', tone: 'ok', files };
}

const DEF = { change: 'add', strategy: 'auto', db: 'postgres' };
const SC = { auto: {}, dev: { strategy: 'dropcreate' }, script: { change: 'rename', strategy: 'script' }, lossy: { change: 'remove' } };
const RES = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate({ ...DEF, ...v })]));
const S = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.steps]));
const scFiles = Object.fromEntries(Object.entries(RES).map(([k, r]) => [k, r.files]));

const PRESETS = [
  { label: 'Add an element, auto', values: {}, expect: 'Migrated: 3 rows kept' },
  { label: 'Add an element, drop-create', values: SC.dev, expect: 'Recreated: 3 rows lost' },
  { label: 'Rename, --script', values: SC.script, expect: 'Script written with lossy warnings' },
  { label: 'Remove descr, auto', values: SC.lossy, expect: 'Aborted: lossy change' },
  { label: 'Longer title on SQLite, auto', values: { change: 'grow', db: 'sqlite' }, expect: 'Migrated: 3 rows kept', note: 'SQLite is essentially typeless: no ALTER ... TYPE statement is needed.' },
  { label: 'Shorter title, auto', values: { change: 'shrink' }, expect: 'Aborted: lossy change', note: 'Reducing the length of strings is a disallowed change.' },
  { label: 'New entity, --script', values: { change: 'entity', strategy: 'script' }, expect: 'Script written, nothing applied' },
];
const CHALLENGES = [
  { id: 'se-keep', title: 'Keep the rows',
    task: 'Adding <code>bar</code> with drop-create loses all three books. Deploy the same change so that the rows survive.',
    start: SC.dev, outcome: 'Migrated: 3 rows kept', check: (v) => (v.change === 'add' ? true : 'Keep the change: add an element bar.'),
    hint: 'One strategy compares and applies non-lossy changes for you.', solution: { change: 'add', strategy: 'auto' },
    done: 'With <code>"schema_evolution": "auto"</code>, CAP translates the difference into <code>ALTER TABLE ... ADD bar</code> and keeps the data.' },
  { id: 'se-review', title: 'Review before anything runs',
    task: 'You want to rename <code>descr</code>, and automatic migration aborts. Get a script you can review, without changing the database.',
    start: { change: 'rename' }, outcome: 'Script written with lossy warnings', check: (v) => (v.change === 'rename' ? true : 'Keep the rename.'),
    hint: 'One option writes the statements to a file instead of running them.', solution: { change: 'rename', strategy: 'script' },
    done: '<code>cds deploy --script --delta-from former.csn</code> writes the statements, the lossy <code>DROP</code> commented with a warning, for you to address manually.' },
  { id: 'se-safe', title: 'A change auto applies',
    task: 'Automatic migration aborts on removing <code>descr</code>. Pick a different model change that it applies without losing data, keeping the strategy and database.',
    start: SC.lossy, outcome: 'Migrated: 3 rows kept', check: (v) => (v.strategy === 'auto' && v.db === 'postgres' && v.change !== 'remove' ? true : 'Keep auto on PostgreSQL, and pick another change.'),
    hint: 'Adding things is safe; dropping, renaming or shrinking isn\'t.', solution: { change: 'grow' },
    done: 'Increasing a length, adding elements or entities are non-lossy. Instead of removing a field, capire suggests deprecating it first.' },
];

export function mountSchemaEvolution(stage) {
  return runStage(stage, {
    ns: 'se', actors: ACTORS, label: 'A model change deployed to a database with data', name: 'Schema evolution flow', first: 'auto', S, scFiles,
    files: [
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: RES.auto.files.schema },
      { id: 'out', label: 'statements.sql', lang: 'sql', code: RES.auto.files.out },
      { id: 'pkg', label: 'package.json', lang: 'text', code: RES.auto.files.pkg },
    ],
    lab: {
      summary: 'Pick a change, a strategy and a database',
      intro: 'Choose what changes in the model and how it is deployed, then run it. Watch whether the three rows survive.',
      fields: [
        { id: 'change', label: 'Model change', type: 'select', options: Object.entries(CHANGES).map(([k, c]) => [k, c.label]) },
        { id: 'strategy', label: 'Strategy', type: 'select', options: Object.entries(STRAT).map(([k, s]) => [k, s.label]) },
        { id: 'db', label: 'Database (not for drop-create or HDI)', type: 'select', options: [['postgres', 'PostgreSQL'], ['sqlite', 'SQLite']] },
      ],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Why not use drop-create in production?', options: ['It is slow', 'It would result in data loss', 'It doesn\'t work on SQLite'], answer: 1, why: 'In production you can\'t use drop-create, as it would result in data loss.' },
      { q: 'What does automatic migration do with a lossy change?', options: ['Applies it with a warning', 'Aborts with errors', 'Ignores it'], answer: 1, why: 'CAP applies only non-lossy changes automatically; for lossy changes <code>cds deploy</code> aborts.' },
      { q: 'How should you rename a field in production?', options: ['Rename it in the model', 'Add a new field and migrate the data'], answer: 1, why: 'Renaming is a disallowed change; capire suggests adding new ones and migrating data instead.' },
      { q: 'Which command captures the current state before you change the model?', options: ['cds deploy --dry --model-only -o former.csn', 'cds watch', 'cds build --for hana'], answer: 0, why: 'Step 1 of capire\'s workflow: capture the current state with <code>cds deploy --dry --model-only -o former.csn</code>, then generate a script with <code>--delta-from former.csn</code>.' },
      { q: 'Who handles schema evolution on SAP HANA?', options: ['CAP\'s auto migration', 'HDI'], answer: 1, why: 'When deploying to SAP HANA, the HANA Deployment Infrastructure (HDI) handles schema evolution automatically.' },
    ],
    quizHref: G,
  });
}
