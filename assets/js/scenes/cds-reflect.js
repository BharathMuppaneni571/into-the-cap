// Scene: cds.linked turns a parsed model into a LinkedCSN whose definitions are instances
// of cds.linked.classes (entity, service, Association, ...). Your code then reflects on it:
// m.entities, m.each(kind), m.find(kind), Books.keys, author._target, instanceof checks.
// API and wording from capire (node.js/cds-reflect). Every result on this page was
// recorded from @sap/cds 10.2.3 for the model shown, and is embedded as data.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/node.js/cds-reflect';
const DATA = {"src":"entity Books {\n  key ID: UUID;\n  title: String;\n  author: Association to Authors;\n}\nentity Authors {\n  key ID: UUID;\n  name: String;\n}\nservice CatalogService {\n  entity ListOfBooks as projection on Books;\n}","plainKinds":[["Books","entity"],["Authors","entity"],["CatalogService","service"],["CatalogService.ListOfBooks","entity"]],"rows":[{"name":"Books","kind":"entity","cls":"entity"},{"name":"Books.ID","kind":"element","cls":"UUID"},{"name":"Books.title","kind":"element","cls":"String"},{"name":"Books.author","kind":"element","cls":"Association"},{"name":"Authors","kind":"entity","cls":"entity"},{"name":"Authors.ID","kind":"element","cls":"UUID"},{"name":"Authors.name","kind":"element","cls":"String"},{"name":"CatalogService","kind":"service","cls":"service"},{"name":"CatalogService.ListOfBooks","kind":"entity","cls":"entity"},{"name":"CatalogService.ListOfBooks.ID","kind":"element","cls":"UUID"},{"name":"CatalogService.ListOfBooks.title","kind":"element","cls":"String"},{"name":"CatalogService.ListOfBooks.author","kind":"element","cls":"Association"}],"r":{"each|entity|defs":["Books","Authors","CatalogService.ListOfBooks"],"each|entity|books":[],"find|entity|defs":["Books"],"find|entity|books":[],"each|struct|defs":["Books","Authors","CatalogService.ListOfBooks"],"each|struct|books":[],"find|struct|defs":["Books"],"find|struct|books":[],"each|type|defs":["Books","Authors","CatalogService.ListOfBooks"],"each|type|books":["Books.ID","Books.title","Books.author"],"find|type|defs":["Books"],"find|type|books":["Books.ID"],"each|service|defs":["CatalogService"],"each|service|books":[],"find|service|defs":["CatalogService"],"find|service|books":[],"each|Association|defs":[],"each|Association|books":["Books.author"],"find|Association|defs":[],"find|Association|books":["Books.author"],"each|element|defs":[],"each|element|books":["Books.ID","Books.title","Books.author"],"find|element|defs":[],"find|element|books":["Books.ID"],"each|aspect|defs":[],"each|aspect|books":[],"find|aspect|defs":[],"find|aspect|books":[],"each|any|defs":["Books","Authors","CatalogService","CatalogService.ListOfBooks"],"each|any|books":["Books.ID","Books.title","Books.author"],"find|any|defs":["Books"],"find|any|books":["Books.ID"],"entities":["Books","Authors","CatalogService.ListOfBooks"],"services":["CatalogService"],"Books.keys":["Books.ID"],"Books.associations":["Books.author"],"Books.elements":["Books.ID","Books.title","Books.author"],"Books.compositions":"undefined","Books.texts":"undefined","author._target":"Authors","author.target":"Authors","author.is2one":true,"author.is2many":false,"author.isAssociation":true,"author.foreignKeys":["ID"],"author.keys":"[{\"ref\":[\"ID\"]}]","Books instanceof cds.entity":true,"Books instanceof cds.struct":true,"CatalogService instanceof cds.entity":false,"CatalogService instanceof cds.service":true,"author instanceof cds.Association":true,"m.is_linked":true,"Books.is_entity":true,"Books.is_struct":true,"CatalogService.entities":["ListOfBooks"],"collect|entity|name":["Books","Authors","CatalogService.ListOfBooks"],"CatalogService.is_service":true}};

const z = (s) => String(s).replace(/\./g, '.\u200b');
const ROWS = DATA.rows.filter((r) => !/^CatalogService\.ListOfBooks\./.test(r.name)).map((r) => ({ name: z(r.name), class: r.cls }));
const PLAIN = ROWS.map((r) => ({ ...r, class: '(plain)' }));

const INFO = {
  app: { what: 'Your JavaScript. It has a parsed model, for example from <code>cds.load()</code>, and wants to look into it: which entities, which keys, where an association points.',
    like: 'Holding a building plan and wanting to ask it questions: how many rooms, which door leads where.',
    capire: 'Find here information about reflecting parsed CDS models in CSN representation.', href: CAP },
  srv: { what: 'The reflection API. <code>cds.linked</code> links the model once; after that, every definition can answer questions about itself.',
    like: 'A plan that has been turned into a model house you can walk through.',
    capire: 'The passed in model gets modified, and the returned linked model is actually the modified passed-in csn.', href: `${CAP}#cds-linked` },
  link: { what: 'Each definition becomes an instance of one of the built-in classes: an entity is a <code>cds.entity</code>, a service a <code>cds.service</code>, an association element a <code>cds.Association</code>. Linking twice costs nothing.',
    like: 'Giving every room in the plan a badge that says what it is and what it can do.',
    capire: 'Method <code>cds.linked</code> (or <code>cds.reflect</code> which is an alias to the same method) turns a given parsed model into an instance of class <code>LinkedCSN</code>, and all definitions within into instances of class <code>LinkedDefinition</code>, recursively.', code: "let csn = cds.load('some-model.cds')\nlet linked = cds.linked(csn) // linked === csn", href: `${CAP}#cds-linked` },
  reflect: { what: 'Your question runs on the linked model: shortcuts like <code>.entities</code> and <code>.keys</code>, filters like <code>each(\'struct\')</code>, or properties of an association like <code>._target</code>.',
    like: 'Walking through the model house and reading the badges.',
    capire: 'Derived kinds are supported, for example, <code>m.each(\'struct\')</code> matches structs as well as entities; kind <code>\'any\'</code> matches all.', href: `${CAP}#each` },
  db: { what: 'The definitions in the linked model, with the elements of <code>Books</code> and <code>Authors</code>.', like: 'The rooms of the house, with their badges.' },
  table: { what: 'One row per definition or element. <code>class</code> is the name of the class it is an instance of after linking. Elements are instances of their type, such as <code>UUID</code> or <code>Association</code>.', like: 'A list of rooms and their badges.' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'cds repl', outCaption: 'Asks the model', inCaption: 'Gets the answer', grow: 1, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds.linked', sub: 'reflection', grow: 2.0, info: INFO.srv, stations: [
    { id: 'link', title: 'link', code: 'cds.linked(csn)', does: 'Turns definitions into class instances', info: INFO.link },
    { id: 'reflect', title: 'reflect', code: 'entities, each, keys, …', does: 'Answers questions about the model', info: INFO.reflect },
  ] },
  { id: 'db', kind: 'db', title: 'Linked model', sub: 'm.definitions', grow: 2.2, min: 300, inCaption: 'Looked at', outCaption: 'Found', info: INFO.db,
    table: { name: 'definitions', key: 'name', columns: ['name', 'class'], rows: ROWS, info: INFO.table } },
];

const IMPL = `let m = cds.linked\`
  ${DATA.src.split('\n').join('\n  ')}
\`
let { Books, Authors } = m.entities
let isEntity = Books instanceof cds.entity
let keys = Books.keys
for (let d of m.each('struct')) console.log (d.kind, d.name)
let { author } = Books.elements
if (author.is2one) author._target //> Authors`;

/* ----- the calls the lab offers ----- */
const CALLS = {
  each: { label: "m.each(kind, defs)", code: (v) => `[...m.each('${v.kind}'${v.defs === 'books' ? ', Books.elements' : ''})]`, key: (v) => `each|${v.kind}|${v.defs}` },
  all: { label: "m.all(kind, defs)", code: (v) => `m.all('${v.kind}'${v.defs === 'books' ? ', Books.elements' : ''})`, key: (v) => `each|${v.kind}|${v.defs}` },
  find: { label: "m.find(kind, defs)", code: (v) => `m.find('${v.kind}'${v.defs === 'books' ? ', Books.elements' : ''})`, key: (v) => `find|${v.kind}|${v.defs}`, one: true },
  entities: { label: 'm.entities', code: () => '[...m.entities]', key: () => 'entities' },
  services: { label: 'm.services', code: () => '[...m.services]', key: () => 'services' },
  keys: { label: 'Books.keys', code: () => '[...Books.keys]', key: () => 'Books.keys' },
  assocs: { label: 'Books.associations', code: () => '[...Books.associations]', key: () => 'Books.associations' },
  elements: { label: 'Books.elements', code: () => '[...Books.elements]', key: () => 'Books.elements' },
  target: { label: 'author._target', code: () => 'author._target', key: () => 'author._target', hi: () => ['Authors'] },
  is2one: { label: 'author.is2one', code: () => 'author.is2one', key: () => 'author.is2one', hi: () => ['Books.author'] },
  is2many: { label: 'author.is2many', code: () => 'author.is2many', key: () => 'author.is2many', hi: () => ['Books.author'] },
  fks: { label: 'author.foreignKeys', code: () => 'Object.keys(author.foreignKeys)', key: () => 'author.foreignKeys', hi: () => ['Books.author'] },
  ent: { label: 'Books instanceof cds.entity', code: () => 'Books instanceof cds.entity', key: () => 'Books instanceof cds.entity', hi: () => ['Books'] },
  struct: { label: 'Books instanceof cds.struct', code: () => 'Books instanceof cds.struct', key: () => 'Books instanceof cds.struct', hi: () => ['Books'] },
  svcent: { label: 'CatalogService instanceof cds.entity', code: () => 'CatalogService instanceof cds.entity', key: () => 'CatalogService instanceof cds.entity', hi: () => ['CatalogService'] },
  issvc: { label: 'CatalogService.is_service', code: () => 'CatalogService.is_service', key: () => 'CatalogService.is_service', hi: () => ['CatalogService'] },
  collect: { label: 'm.collect(picker, collector)', code: () => 'm.collect (d => d.is_entity, d => d.name)', key: () => 'collect|entity|name' },
  assoc: { label: 'author instanceof cds.Association', code: () => 'author instanceof cds.Association', key: () => 'author instanceof cds.Association', hi: () => ['Books.author'] },
};
const KINDS = ['entity', 'struct', 'type', 'service', 'Association', 'element', 'aspect', 'any'];
const fmt = (x) => (Array.isArray(x) ? (x.length ? `[ ${x.join(', ')} ]` : '[]') : String(x));
const short = (s) => (s.length > 32 ? `${s.slice(0, 31)}…` : s);

const CAPTIONS = {
  each: (v, res) => `<code>each</code> fetches definitions matching the filter, here the kind <code>'${v.kind}'</code>, in ${v.defs === 'books' ? '<code>Books.elements</code>' : '<code>this.definitions</code>, the default'}. ${v.kind === 'struct' || v.kind === 'type' ? 'Derived kinds are supported, so entities match too. ' : v.kind === 'any' ? 'Kind <code>\'any\'</code> matches all. ' : ''}${res.length ? `${res.length} match${res.length === 1 ? 'es' : ''}.` : 'Nothing matches.'}`,
  all: (v, res) => `<code>all</code> is a convenience shortcut to <code>[... model.each()]</code>. ${res.length} match${res.length === 1 ? 'es' : ''}.`,
  find: (v, res) => `<code>find</code> returns the first match, if any${res.length ? `: <code>${res[0]}</code>` : ': there is none, so the result is <code>undefined</code>'}.`,
  entities: () => '<code>.entities</code> is a convenient shortcut to access all entity definitions in a model.',
  services: () => '<code>.services</code> is a convenient shortcut to access all service definitions in a model.',
  keys: () => '<code>.keys</code> is a shortcut to the entity definition\'s declared keys.',
  assocs: () => '<code>.associations</code> is a shortcut to the entity definition\'s Association elements.',
  elements: () => '<code>.elements</code> are the entity\'s declared elements, as an instance of <code>LinkedDefinitions</code>.',
  target: () => '<code>._target</code> is a reference to the association\'s resolved linked target definition.',
  is2one: () => '<code>.is2one</code> is a convenient shortcut to check whether an association has to-one cardinality.',
  is2many: () => '<code>.is2many</code> is a convenient shortcut to check whether an association has to-many cardinality.',
  fks: () => '<code>.foreignKeys</code> are the effective foreign keys of the managed association, as linked definitions.',
  ent: () => 'All entity definitions in a linked model are instances of <code>cds.entity</code>.',
  struct: () => '<code>cds.entity</code> is a subclass of <code>cds.struct</code>, so entities are structs too.',
  svcent: () => 'Service definitions are instances of <code>cds.service</code>, which extends <code>context</code>, not <code>struct</code>.',
  issvc: () => '<code>.is_service</code> is a tag property of linked service definitions.',
  collect: (v, res) => `<code>collect()</code>, new in the August 2025 release, filters and picks out properties of definitions: the first function picks the entities, the second collects their names. ${res.length} values.`,
  assoc: () => 'All linked definitions of type Association or Composition, including elements, are instances of <code>cds.Association</code>.',
};

function simulate(v) {
  const c = CALLS[v.call];
  if (!c) throw new LabError('Pick a call.');
  const withKind = ['each', 'all', 'find'].includes(v.call);
  if (!withKind && v.defs !== 'defs') throw new LabError('The second argument, defs, only applies to each, all and find. Set it back to m.definitions.');
  if (withKind && !KINDS.includes(v.kind)) throw new LabError(`Pick a kind: ${KINDS.join(', ')}.`);
  const res = DATA.r[c.key(v)];
  const code = c.code(v);
  const arr = Array.isArray(res) ? res : null;
  const value = c.one ? (arr.length ? arr[0] : 'undefined') : fmt(res);
  const hi = (c.hi ? c.hi(v) : arr || []).map(z);
  const tok = { title: short(code), meta: 'on the linked model', pill: v.call, lines: [code] };
  const g = { app: { ...tok, title: 'Sent' } };
  const steps = [
    { at: 'app', token: tok, tables: { db: { rows: ROWS } }, cap: `Your code evaluates <code>${code}</code> on the linked model <code>m</code>.`, simple: 'Your code asks the model a question.' },
    { at: 'link', token: tok, ghosts: g, notes: { link: 'Already linked, reused' }, tables: { db: { rows: ROWS } }, cap: 'The model is already linked. The operation is idempotent: you can repeatedly invoke it on already linked models with zero overhead.', simple: 'The model was already prepared, so nothing needs doing here.' },
    { at: 'reflect', token: { ...tok, lines: [code, `//> ${short(value)}`] }, ghosts: g, notes: { reflect: v.call === 'find' ? 'First match' : 'Answers' }, tables: { db: { rows: ROWS } }, cap: CAPTIONS[v.call](v, arr || []), simple: 'CAP looks through the definitions for the answer.' },
    { at: 'db', token: { title: 'matches', meta: `${hi.length} row${hi.length === 1 ? '' : 's'}`, pill: 'found', lines: [short(value)] }, ghosts: g, active: ['reflect'], tables: { db: { rows: ROWS, hi } }, cap: hi.length ? `${hi.length} row${hi.length === 1 ? '' : 's'} light${hi.length === 1 ? 's' : ''} up.` : 'No definition matches.', simple: hi.length ? 'These are the ones it found.' : 'It found nothing.' },
    { at: 'app:back', route: 'direct', token: { title: 'result', meta: '', pill: 'result', lines: [`//> ${value}`] }, ghosts: g, tables: { db: { rows: ROWS } }, cap: `<code>${code}</code> gives <code>${value}</code>.`, simple: 'Your code has the answer.' },
  ];
  return { steps, outcome: `${code} = ${value}`, code };
}

function linkScenario() {
  const tok = { title: 'cds.linked(csn)', meta: 'parsed model', pill: 'csn', lines: ['let m = cds.linked(csn)'] };
  const g = { app: { ...tok, title: 'Sent' } };
  const cells = Object.fromEntries(ROWS.map((r) => [r.name, ['class']]));
  const old = Object.fromEntries(ROWS.map((r) => [r.name, { class: '(plain)' }]));
  return [
    { at: 'app', token: tok, tables: { db: { rows: PLAIN } }, code: ['let m = cds.linked'], cap: 'Your code hands a parsed model to <code>cds.linked</code>. Instead of an already compiled CSN, you can also pass a string containing CDL source code, as here.', simple: 'Your code hands CAP a model, written as plain data.' },
    { at: 'link', token: { title: 'linking', meta: 'recursively', pill: 'link', lines: ['definitions -> LinkedDefinition', 'model -> LinkedCSN'] }, ghosts: g, notes: { link: 'Links every definition' }, tables: { db: { rows: PLAIN } }, code: ['let m = cds.linked'],
      cap: '<code>cds.linked</code> turns the model into an instance of class <code>LinkedCSN</code>, and all definitions within into instances of class <code>LinkedDefinition</code>, recursively.', simple: 'CAP gives every definition a badge that says what it is.' },
    { at: 'db', token: { title: 'classes', meta: 'cds.linked.classes', pill: 'classes', lines: ['entity, service,', 'UUID, String, Association'] }, ghosts: g, active: ['link'], tables: { db: { rows: ROWS, cells, old } }, code: [],
      cap: 'Each definition becomes an instance of one of <code>cds.linked.classes</code>: entities of <code>entity</code>, the service of <code>service</code>, elements of their type, like <code>UUID</code> or <code>Association</code>.', simple: 'Now every row knows what kind of thing it is.' },
    { at: 'reflect', route: 'direct', token: { title: 'm', meta: 'LinkedCSN', pill: 'm', lines: ['m.is_linked //> true'] }, ghosts: g, notes: { reflect: 'Ready to ask' }, tables: { db: { rows: ROWS } }, code: [], cap: '<code>.is_linked</code> is a tag property which is <code>true</code> for linked models.', simple: 'The model is ready to answer questions.' },
    { at: 'app:back', route: 'direct', token: { title: 'm', meta: 'LinkedCSN', pill: 'm', lines: ['linked === csn //> true'] }, ghosts: g, tables: { db: { rows: ROWS } }, code: ['let m = cds.linked'], cap: 'The passed in model gets modified, and the returned linked model is actually the modified passed-in csn.', simple: 'Your code gets the same model back, now with badges.' },
  ];
}

const BASE = { call: 'each', kind: 'struct', defs: 'defs' };
const SCEN = {
  entities: { ...BASE, call: 'entities' },
  struct: { ...BASE },
  target: { ...BASE, call: 'target' },
  inst: { ...BASE, call: 'ent' },
};
const LINE = { link: 'let m = cds.linked', entities: 'let { Books, Authors } = m.entities', struct: "m.each('struct')", target: 'author._target', inst: 'Books instanceof cds.entity' };

export function mountCdsReflect(stage) {
  const choices = stage.querySelector('#rf-choices');
  const flow = new Flow(stage.querySelector('#rf-flow'), { actors: ACTORS, label: 'Linking a model and reflecting on it' });
  const code = codePanel(stage.querySelector('#rf-code'), [{ id: 'impl', label: 'your code', lang: 'js', code: IMPL }], { label: 'Your code' });
  const S = { link: linkScenario() };
  Object.entries(SCEN).forEach(([k, v]) => { S[k] = simulate(v).steps.map((s) => ({ ...s, code: s.at === 'app' || s.at === 'reflect' || s.at === 'app:back' ? [LINE[k]] : [] })); });
  let steps = S.link;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show('impl', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Reflection flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    code.setCode('impl', IMPL);
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Ask the linked model anything',
    intro: 'Pick a call, a kind and where to look, then run it. Every answer was recorded from <code>@sap/cds</code> 10.2.3 for the model in the code panel.',
    simulated: 'The answers were recorded from @sap/cds 10.2.3 and are replayed in your browser. CAP does not run here.',
    fields: [
      { id: 'call', label: 'Call', type: 'select', options: Object.entries(CALLS).map(([k, c]) => [k, c.label]) },
      { id: 'kind', label: 'kind', type: 'select', options: KINDS, hint: 'each, all and find' },
      { id: 'defs', label: 'defs', type: 'select', options: [['defs', 'm.definitions (default)'], ['books', 'Books.elements']], hint: 'each, all and find' },
    ],
    defaults: BASE,
    presets: [
      { label: "each('struct')", values: {}, expect: "[...m.each('struct')] = [ Books, Authors, CatalogService.ListOfBooks ]", note: 'Derived kinds: entities are structs.' },
      { label: "each('Association')", values: { kind: 'Association' }, expect: "[...m.each('Association')] = []", note: 'No top-level definition is an association.' },
      { label: "each('Association', Books.elements)", values: { kind: 'Association', defs: 'books' }, expect: "[...m.each('Association', Books.elements)] = [ Books.author ]" },
      { label: "find('service')", values: { call: 'find', kind: 'service' }, expect: "m.find('service') = CatalogService" },
      { label: "find('aspect')", values: { call: 'find', kind: 'aspect' }, expect: "m.find('aspect') = undefined" },
      { label: 'Books.keys', values: { call: 'keys' }, expect: '[...Books.keys] = [ Books.ID ]' },
      { label: 'author._target', values: { call: 'target' }, expect: 'author._target = Authors' },
      { label: 'author.foreignKeys', values: { call: 'fks' }, expect: 'Object.keys(author.foreignKeys) = [ ID ]' },
      { label: 'Service is no entity', values: { call: 'svcent' }, expect: 'CatalogService instanceof cds.entity = false' },
      { label: 'collect() entity names', values: { call: 'collect' }, expect: 'm.collect (d => d.is_entity, d => d.name) = [ Books, Authors, CatalogService.ListOfBooks ]', note: 'From the August 2025 release notes.' },
    ],
    challenges: [
      { id: 'rf-all-four', title: 'All four definitions',
        task: 'Use <code>m.each()</code> to get all four top-level definitions, the service included.', start: { kind: 'entity' },
        check: (v, r) => (v.call === 'each' && v.defs === 'defs' && /= \[ .*CatalogService, .*\]$/.test(r.outcome) && r.outcome.split(',').length === 4 ? true : 'Not all four yet.'),
        hint: 'One kind matches all.', solution: { kind: 'any' },
        done: 'Kind <code>\'any\'</code> matches all definitions.' },
      { id: 'rf-elements', title: 'Every element of Books',
        task: 'Get the three elements of <code>Books</code> with <code>each</code>, without using kind <code>any</code>.', start: { kind: 'element' },
        check: (v, r) => (v.call === 'each' && v.kind !== 'any' && r.outcome.endsWith('[ Books.ID, Books.title, Books.author ]') ? true : 'Not the three Books elements yet.'),
        hint: 'Look in a different place with the second argument.', solution: { kind: 'element', defs: 'books' },
        done: 'The second argument <code>defs</code> allows to specify the definitions to fetch in; it defaults to <code>this.definitions</code>.' },
      { id: 'rf-false', title: 'An instanceof that is false',
        task: 'Find an <code>instanceof</code> check in the list that gives <code>false</code>.', start: { call: 'ent' },
        check: (v, r) => (/instanceof/.test(r.outcome) && r.outcome.endsWith('= false') ? true : 'This one is true.'),
        hint: 'A service isn\'t a struct.', solution: { call: 'svcent' },
        done: '<code>cds.service</code> extends <code>context</code>, while <code>cds.entity</code> extends <code>cds.struct</code>.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('impl', `${IMPL.split('\n').slice(0, IMPL.split('\n').indexOf('`') + 1).join('\n')}\nlet { Books } = m.entities\nlet { author } = Books.elements\n\n${r.code}`);
      steps = r.steps.map((s) => ({ ...s, code: s.at === 'app' || s.at === 'reflect' ? [r.code] : [] }));
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="link"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>cds.linked(csn)</code> return?', options: ['A new copy of the model', 'The passed-in csn, modified'], answer: 1,
      why: 'The passed in model gets modified, and the returned linked model is actually the modified passed-in csn.' },
    { q: 'Which definitions does <code>m.each(\'struct\')</code> match?', options: ['Only structured types', 'Structs as well as entities'], answer: 1,
      why: 'Derived kinds are supported: <code>m.each(\'struct\')</code> matches structs as well as entities.' },
    { q: 'Where does <code>author._target</code> point for <code>author: Association to Authors</code>?', options: ['To the string \'Authors\'', 'To the linked definition of Authors'], answer: 1,
      why: '<code>._target</code> is a reference to the association\'s resolved linked target definition.' },
    { q: 'Why prefer <code>let { Books, Authors } = m.entities</code> over array destructuring?', options: ['It is faster', 'Orders of definitions could change'], answer: 1,
      why: 'Orders of definitions could change, so you should always prefer object destructuring over array destructuring.' },
  ], { href: CAP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#rf-flow'));
  }
  return { flow, player };
}
