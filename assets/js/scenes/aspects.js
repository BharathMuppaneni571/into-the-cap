// Scene: named aspects applied to Books in the cds compiler, as includes (shortcut syntax)
// or as a sequence of extend directives. Both produce the same effective entity, which
// compiles to one database table.
// From capire guides/domain (Aspects) and cds/cdl (Aspects, Named Aspects, Shortcut Syntax);
// aspect definitions from cds/common. An entity without key elements gets no PRIMARY KEY
// clause, as in capire's flattened-structs DDL example.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/';
const IDENT = /^[$A-Za-z_]\w*$/;

const COMMON_ASPECTS = {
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
};
const ORDER = ['cuid', 'managed', 'NamedAspect'];

const COMMON = `aspect cuid {
  key ID : UUID; //> automatically filled in
}

aspect managed {
  createdAt  : Timestamp @cds.on.insert : $now;
  createdBy  : User      @cds.on.insert : $user;
  modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;
  modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;
}`;

// SQL types for SQLite, per capire's type mapping (cds/types, guides/databases/cdl-to-ddl);
// User is declared in @sap/cds/common as String(255).
const SQL = { UUID: 'NVARCHAR(36)', Timestamp: 'TIMESTAMP_TEXT', User: 'NVARCHAR(255)', String: 'NVARCHAR(255)', Integer: 'INTEGER', Boolean: 'BOOLEAN' };
const FIELD_TYPES = ['String', 'Integer', 'Boolean', 'Timestamp'];

const INFO = {
  app: { what: 'Your model: an entity <code>Books</code> and the aspects it uses. <code>cuid</code> and <code>managed</code> come from <code>@sap/cds/common</code>; <code>NamedAspect</code> is your own.',
    like: 'A basic recipe plus a few cards with extras, like "add a key" or "add timestamps", that you can clip onto any recipe.',
    capire: 'Use keyword <code>aspect</code> as shown in the example to declare definitions that are only meant to be used in such extensions, not as types for elements.', href: `${CAP}cds/cdl#named-aspects` },
  srv: { what: 'The cds compiler applies the aspects to <code>Books</code>, then compiles the result to SQL. Includes with <code>:</code> and <code>extend</code> directives give the same entity.',
    like: 'A cook who clips all the extra cards onto the recipe, then cooks one dish.',
    capire: 'The separation into aspects is fully transparent to consumers.', href: `${CAP}guides/domain/#aspects` },
  merge: { what: 'Each aspect adds its elements to <code>Books</code>, in order, then the entity\'s own elements are added last.',
    like: 'Stacking transparent sheets on top of each other: in the end you see one picture.',
    capire: 'By extending an entity with an aspect, you add all the aspect\'s fields, actions, and annotations to the entity.', code: 'entity Books : cuid, managed { … }\n// is the same as\nentity Books {}\nextend Books with cuid;\nextend Books with managed;\nextend Books with { … }', href: `${CAP}cds/cdl#includes` },
  sql: { what: 'The effective entity becomes one table. Nothing in it says which aspect an element came from.',
    like: 'The finished dish: you can\'t see which card each ingredient came from.',
    capire: 'Declared entities become tables, projected entities become views', href: `${CAP}guides/databases/cdl-to-ddl#entities--tables--views` },
  db: { what: 'The database, SQLite here, where table <code>Books</code> is created.', like: 'The kitchen where the dish is served.',
    capire: 'Databases are deployed based on the entity definitions in your CDS models.', href: `${CAP}guides/databases/cdl-to-ddl` },
  table: { what: 'One row per column of the new table. The <code>from</code> column is only a label on this page, so you can see where each element came from.', like: 'A list of ingredients with a sticky note on each.' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your model', sub: 'db/schema.cds', outCaption: 'CDL source', inCaption: '', grow: 1.1, min: 200, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds compiler', sub: 'cds compile', grow: 2.2, info: INFO.srv, stations: [
    { id: 'merge', title: 'apply', code: 'aspects to Books', does: 'Adds each aspect\'s elements to Books', info: INFO.merge },
    { id: 'sql', title: 'to sql', code: 'Books to a table', does: 'Compiles the effective Books into one table', info: INFO.sql },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.9, min: 290, inCaption: 'DDL in', outCaption: '', info: INFO.db,
    table: { name: 'Books', key: 'column', columns: ['column', 'type', 'from'], rows: [], info: INFO.table } },
];

const zw = (s) => s.replace(/([a-z])([A-Z])/g, '$1\u200b$2');
const full = (o) => ({ asp: { n: 'someAdditionalField', t: 'String' }, own: { n: 'title', t: 'String' }, ...o });

function aspectsOf(o) {
  return {
    ...COMMON_ASPECTS,
    NamedAspect: { src: 'db/schema.cds', els: [{ n: o.asp.n, t: o.asp.t, full: `${o.asp.n} : ${o.asp.t};` }] },
  };
}
const effective = (o) => {
  const A = aspectsOf(o);
  return [...o.picked.flatMap((a) => A[a].els.map((e) => ({ ...e, from: a }))), { n: o.own.n, t: o.own.t, full: `${o.own.n} : ${o.own.t};`, from: null }];
};

function schema(o) {
  const common = o.picked.filter((a) => a !== 'NamedAspect');
  const lines = [];
  if (common.length) lines.push(`using { ${common.join(', ')} } from '@sap/cds/common';`, '');
  lines.push(`aspect NamedAspect { ${o.asp.n} : ${o.asp.t} }`, '');
  if (o.syntax === 'include') {
    lines.push(`entity Books${o.picked.length ? ' : ' + o.picked.join(', ') : ''} {`, `  ${o.own.n} : ${o.own.t};`, '}');
  } else {
    lines.push('entity Books {}');
    o.picked.forEach((a) => lines.push(`extend Books with ${a};`));
    lines.push('extend Books with {', `  ${o.own.n} : ${o.own.t};`, '}');
  }
  return lines.join('\n');
}
const effectiveCode = (o) => ['// the effective entity, as consumers see it', 'entity Books {', ...effective(o).map((e) => `  ${e.full}`), '}'].join('\n');
function files(o) {
  return [
    { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema(o) },
    { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON, caption: 'Excerpt of the model shipped with @sap/cds 10.2.' },
    { id: 'eff', label: 'effective', lang: 'cds', code: effectiveCode(o), caption: 'Written out by hand to show the merged result; the compiler keeps it as a model, not as a file.' },
  ];
}

function buildSteps(o) {
  o = full(o);
  const A = aspectsOf(o);
  const inc = o.syntax === 'include';
  const empty = { db: { rows: [], empty: 'No table yet' } };
  const srcLines = schema(o).split('\n').filter((l) => l && !l.startsWith('using') && !l.startsWith('aspect'));
  const srcTok = { title: 'db/schema.cds', meta: inc ? 'includes' : 'extends', pill: 'schema.cds', lines: srcLines };
  const g = { app: { ...srcTok, title: 'Sent' } };
  const elLine = (e) => `${e.key ? 'key ' : ''}${e.n} : ${e.t}`;
  const books = (els, fresh = []) => ({ title: 'Books', meta: `${els.length} element${els.length === 1 ? '' : 's'}`, pill: 'Books', lines: els.length ? els.map(elLine) : ['{ }'], em: els.map((e, k) => (fresh.includes(e.n) ? k : -1)).filter((k) => k >= 0) });
  const steps = [];
  steps.push({ at: 'app', token: srcTok, tables: empty, file: 'schema', code: ['aspect NamedAspect'],
    cap: '<code>aspect NamedAspect</code> declares a definition that is only meant to be used in extensions, not as a type for elements. <code>cuid</code> and <code>managed</code> are aspects from <code>@sap/cds/common</code>.',
    simple: 'Your model has Books and a few ready-made extras, called aspects, that can be added to it.' });
  steps.push({ at: 'merge', token: books([]), ghosts: g, notes: { merge: 'Starts with Books' }, tables: empty, file: 'schema', code: ['entity Books'],
    cap: inc
      ? `<code>entity Books : ${o.picked.join(', ') || '…'}</code> is syntactical sugar, equivalent to a sequence of <code>extend</code> directives.`
      : '<code>define entity Books {}</code> starts with no elements. Each <code>extend</code> adds to it, in order.',
    simple: inc ? 'The short form with a colon means the same as adding each extra one by one.' : 'Books starts out empty. Each extend adds something to it.' });
  let landed = [];
  o.picked.forEach((a) => {
    const els = A[a].els.map((e) => ({ ...e, from: a }));
    landed = [...landed, ...els];
    steps.push({ at: 'merge', token: books(landed, els.map((e) => e.n)), ghosts: g, notes: { merge: `Applies ${a}` }, tables: empty,
      file: a === 'NamedAspect' || !inc ? 'schema' : 'common', code: inc ? (a === 'NamedAspect' ? ['entity Books'] : [`aspect ${a}`]) : [`extend Books with ${a}`],
      cap: `${inc ? `Including <code>${a}</code>` : `<code>extend Books with ${a}</code>`} adds all the aspect's fields to the entity: ${els.map((e) => `<code>${e.n}</code>`).join(', ')}.`,
      simple: `The extra <code>${a}</code> adds ${els.length === 1 ? 'one field' : `${els.length} fields`}: ${els.map((e) => `<code>${e.n}</code>`).join(', ')}.` });
  });
  const own = { n: o.own.n, t: o.own.t, full: `${o.own.n} : ${o.own.t};`, from: null };
  landed = [...landed, own];
  steps.push({ at: 'merge', token: books(landed, [own.n]), ghosts: g, notes: { merge: 'Adds its own' }, tables: empty, file: 'schema', code: inc ? [`${own.n} : ${own.t}`] : ['extend Books with {', `${own.n} : ${own.t}`],
    cap: inc ? `Then the elements declared in the entity's own braces: <code>${own.n}</code>.` : `<code>extend Books with { ${own.n} : ${own.t}; }</code> adds the entity's own element last.`,
    simple: `Last come Books' own fields: <code>${own.n}</code>.` });
  const n = landed.length;
  const hasKey = landed.some((e) => e.key);
  steps.push({ at: 'merge', token: books(landed), ghosts: g, notes: { merge: 'One effective Books' }, tables: empty, file: 'eff', code: [],
    cap: `The separation into aspects is fully transparent to consumers: they see one <code>Books</code> with ${n} element${n === 1 ? '' : 's'}, the same for both syntaxes.`,
    simple: `Anyone using Books just sees one entity with ${n} field${n === 1 ? '' : 's'}. They can't tell which extra each came from.` });
  const ddl = ['CREATE TABLE Books (', ...landed.map((e, i) => `  ${e.n} ${SQL[e.t]}${i < landed.length - 1 || hasKey ? ',' : ''}`), ...(hasKey ? ['  PRIMARY KEY(ID)'] : []), ');'];
  const g2 = { ...g, merge: { title: 'Books', lines: [`${n} elements`] } };
  steps.push({ at: 'sql', token: { title: 'SQL DDL', meta: 'one table', pill: 'DDL', lines: ddl }, ghosts: g2, notes: { sql: 'CREATE TABLE' }, tables: empty, file: 'eff', code: [],
    cap: `Compiled to SQL, the effective entity becomes one table. Nothing in it says which aspect an element came from.${hasKey ? '' : ' There is no key element, so there is no <code>PRIMARY KEY</code> constraint.'}`,
    simple: `The compiler writes one table for it.${hasKey ? '' : ' Without cuid there is no key.'}` });
  const rows = landed.map((e) => ({ column: zw(e.n), type: SQL[e.t], from: e.from || 'own' }));
  steps.push({ at: 'db', token: { title: 'SQL DDL', meta: 'runs', pill: 'CREATE TABLE', lines: ['CREATE TABLE Books (…)'] }, ghosts: { ...g2, sql: { title: 'SQL DDL', lines: ['CREATE TABLE Books'] } }, active: ['sql'],
    tables: { db: { rows, fresh: rows.map((r) => r.column) } }, file: 'eff', code: [],
    cap: `Table <code>Books</code> has ${n} column${n === 1 ? '' : 's'}. The <code>from</code> column here is only a label for you: the database sees one flat table.`,
    simple: `The database builds Books with ${n} column${n === 1 ? '' : 's'}.` });
  return { steps, outcome: `OK: Books has ${n} column${n === 1 ? '' : 's'}${hasKey ? '' : ', no key'}` };
}

/* ----- the lab ----- */
function check(v) {
  if (!['include', 'extend'].includes(v.syntax)) throw new LabError('Pick a syntax.');
  const picked = ORDER.filter((a) => v[a]);
  const asp = { n: String(v.aspField).trim(), t: v.aspType };
  const own = { n: String(v.ownField).trim(), t: v.ownType };
  [asp, own].forEach((f) => {
    if (!IDENT.test(f.n)) throw new LabError('Element names have to comply to /^[$A-Za-z_]\\w*$/, like isbn or stock.');
    if (!FIELD_TYPES.includes(f.t)) throw new LabError('Pick a type from the list.');
  });
  const names = effective({ picked, asp, own }).map((e) => e.n);
  const dup = names.find((x, i) => names.indexOf(x) !== i);
  if (dup) throw new LabError(`Books would get two elements called ${dup}. capire's model doesn't show what the compiler does then, so pick another name or switch an aspect off.`);
  return { syntax: v.syntax, picked, asp, own };
}

const LAB_DEFAULTS = { syntax: 'include', cuid: true, managed: false, NamedAspect: true, aspField: 'someAdditionalField', aspType: 'String', ownField: 'title', ownType: 'String' };
const PRESETS = [
  { label: 'As on the stage', values: {}, expect: 'OK: Books has 3 columns', note: 'ID from cuid, someAdditionalField from NamedAspect, and title.' },
  { label: 'Add managed', values: { managed: true }, expect: 'OK: Books has 7 columns', note: 'managed adds four fields: createdAt, createdBy, modifiedAt and modifiedBy.' },
  { label: 'Same with extend', values: { managed: true, syntax: 'extend' }, expect: 'OK: Books has 7 columns', note: 'Includes are syntactical sugar for a sequence of extends: the same entity.' },
  { label: 'No aspects', values: { cuid: false, NamedAspect: false }, expect: 'OK: Books has 1 column, no key', note: 'Without cuid there is no key element, so no PRIMARY KEY.' },
  { label: 'Your own aspect field', values: { aspField: 'isbn', aspType: 'String' }, expect: 'OK: Books has 3 columns', note: 'Change the aspect once, and every entity that uses it gets the new field.' },
  { label: 'managed only', values: { cuid: false, NamedAspect: false, managed: true, ownField: 'stock', ownType: 'Integer' }, expect: 'OK: Books has 5 columns, no key', note: 'managed brings no key: that comes from cuid.' },
];

export function mountAspects(stage) {
  const synBtns = [...stage.querySelectorAll('#ap-syntax button')];
  const boxes = [...stage.querySelectorAll('input[name="ap-aspect"]')];
  const flow = new Flow(stage.querySelector('#ap-flow'), { actors: ACTORS, label: 'Named aspects applied to Books in the cds compiler, ending as one database table' });
  let S, code, player;

  const read = () => full({
    syntax: synBtns.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.syntax,
    picked: ORDER.filter((a) => boxes.find((b) => b.value === a).checked),
  });

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function load(o, built, autoplay, keep = 0) {
    S = built.steps;
    flow.state = null;
    flow.reserve(S);
    const f = files(full(o));
    if (!code) code = codePanel(stage.querySelector('#ap-code'), f, { label: 'Model and effective entity' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2300, name: 'Aspects' });
    else player.setSteps(caps);
    if (keep) player.go(Math.min(keep, S.length - 1));
    else if (autoplay && !reducedMotion()) player.play();
  }

  function setup(autoplay, keep = 0) {
    const o = read();
    load(o, buildSteps(o), autoplay, keep);
  }

  synBtns.forEach((b) => b.addEventListener('click', () => {
    synBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    // keep the learner's place when only the syntax changes
    setup(false, player ? player.index : 0);
  }));
  boxes.forEach((b) => b.addEventListener('change', () => setup(true)));
  setup(false);

  mountLab(stage, {
    summary: 'Pick aspects, the syntax, and the fields',
    intro: 'Switch aspects on or off, change the syntax, rename the field your own aspect adds, or Books\' own element. Run it to see the effective entity and the table.',
    fields: [
      { id: 'syntax', label: 'Syntax', type: 'select', options: [['include', 'entity Books : …'], ['extend', 'extend Books with …']] },
      { id: 'aspField', label: 'NamedAspect adds', type: 'text', hint: 'An element name' },
      { id: 'aspType', label: 'of type', type: 'select', options: FIELD_TYPES },
      { id: 'ownField', label: 'Books\' own element', type: 'text' },
      { id: 'ownType', label: 'of type', type: 'select', options: FIELD_TYPES },
      { id: 'cuid', label: 'Apply <code>cuid</code>', type: 'toggle' },
      { id: 'managed', label: 'Apply <code>managed</code>', type: 'toggle' },
      { id: 'NamedAspect', label: 'Apply <code>NamedAspect</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'ap-key', title: 'Give Books a key', task: 'Books has no key. Give it one without writing a <code>key</code> element yourself.',
        start: { cuid: false }, outcome: 'OK: Books has 3 columns',
        check: (v) => v.cuid || 'Books still has no key element.',
        hint: 'One aspect from <code>@sap/cds/common</code> adds a canonical primary key.',
        solution: { cuid: true },
        done: '<code>cuid</code> adds <code>key ID : UUID</code>: canonical, universally unique primary keys. The effective entity gets a <code>PRIMARY KEY</code>.' },
      { id: 'ap-extend', title: '7 columns with extend', task: 'Get a Books table with 7 columns, written as a sequence of <code>extend</code> directives.',
        start: {}, outcome: 'OK: Books has 7 columns',
        check: (v) => v.syntax === 'extend' || 'Use the extend syntax.',
        hint: 'Which aspect adds four fields at once? And which syntax is the sugar for the other?',
        solution: { syntax: 'extend', managed: true },
        done: 'Includes are syntactical sugar, equivalent to a sequence of extends. <code>managed</code> adds <code>createdAt</code>, <code>createdBy</code>, <code>modifiedAt</code> and <code>modifiedBy</code>.' },
      { id: 'ap-two', title: 'Just a key and a title', task: 'Make Books end up with exactly two columns: a key and <code>title</code>.',
        start: { managed: true }, outcome: 'OK: Books has 2 columns',
        check: (v) => (v.cuid && String(v.ownField).trim() === 'title') || 'Keep cuid on and Books\' own element called title.',
        hint: 'Switch off the aspects that add anything besides the key.',
        solution: { managed: false, NamedAspect: false },
        done: 'By extending an entity with an aspect, you add all the aspect\'s fields: leave an aspect out, and its fields stay out.' },
    ],
    run: (v) => buildSteps(check(v)),
    onRun(r, v) { load(check(v), r, true); },
    onReset() { setup(false); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: '<code>entity Books : cuid, managed { title : String; }</code> is the same as…', options: ['A new entity that inherits from two classes', 'A sequence of <code>extend</code> directives', 'Two separate tables joined together'], answer: 1,
      why: 'Includes are syntactical sugar and equivalent to using a sequence of extends: <code>extend Books with cuid;</code>, <code>extend Books with managed;</code>, then the own elements.' },
    { q: 'Can you use <code>aspect NamedAspect</code> as the type of an element, like <code>foo : NamedAspect</code>?', options: ['Yes, like any type', 'No, aspects are meant for extensions'], answer: 1,
      why: 'capire: use keyword <code>aspect</code> to declare definitions that are only meant to be used in such extensions, not as types for elements.' },
    { q: 'How many tables does <code>Books : cuid, managed</code> produce?', options: ['One', 'Three: one per aspect plus Books'], answer: 0,
      why: 'Consumers always see effective models: the separation into aspects is fully transparent, and the effective entity becomes one table.' },
    { q: 'Users and Groups share a <code>name</code> key. Which strategy does capire prefer for mapping such a hierarchy to tables?', options: ['Table per leaf class', 'Table per class', 'Single table with a discriminator element'], answer: 2,
      why: 'capire: put everything into a single table and an additional type discriminator element, like <code>kind</code>. Simple model, no UNIONs, no excess JOINs. CDS intentionally doesn\'t provide any automatic mapping of inheritance hierarchies.' },
    { q: 'Why does capire prefer separate reuse aspects over one <em>max base class</em>?', options: ['Consumers pick only the aspects they need, and the aspects don\'t depend on each other', 'Base classes are not supported in CDS'], answer: 0,
      why: 'Single base classes combine several independent aspects, and consumers have to take them all. Separate reuse aspects allow freedom of choice and distributed ownership. <code>abstract entity</code> still works, but is deprecated.' },
  ], { href: `${CAP}cds/cdl#aspects` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ap-flow'));
  }
}
