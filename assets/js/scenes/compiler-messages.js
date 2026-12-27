// Scene: a CDL model with a mistake goes into the CDS compiler, which reports a message with an
// ID and a severity; capire's Compiler Messages page explains it and shows the fix.
// The five models and fixes are capire's own examples, cds/compiler/messages.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CM = 'https://cap.cloud.sap/docs/cds/compiler/messages';
const MAX = 9007199254740991;

// capire's messages: severity, summary, explanation, fix
const MSG = {
  'wildcard-excluding-one': { sev: 'Info', sum: 'You\'re replacing an element in your projection, that is already included by using the wildcard <code>*</code>.',
    why: '<code>IsbnBook:id</code> replaces <code>Book:id</code>, which was included in <code>IsbnBook</code> through the wildcard <code>*</code>.', fix: 'Add the replaced element to the list of wildcard excludes.' },
  'type-missing-enum-value': { sev: 'Warning', sum: 'An enum definition is missing explicit values for one or more of its entries.',
    why: 'Enum definitions that aren\'t based on string-types do not get implicit values. They have therefore to be defined explicitly in the model.', fix: 'Explicitly assign a value or change the type to a string if the values are not important in your model.' },
  'type-unexpected-foreign-keys': { sev: 'Error', sum: 'Foreign keys were specified in a composition-of-aspect.',
    why: 'Compositions of aspects are managed by the compiler. Specifying a foreign key list is not supported.', fix: 'Either remove the explicit list of foreign keys and let the compiler handle the composition, or use a composition of entity instead.' },
  'syntax-expecting-unsigned-int': { sev: 'Error', sum: 'The compiler expects a safe non-negative integer here.',
    why: 'The string length must be a safe integer: not too large, and not a decimal.', fix: 'You have to provide a safe integer.' },
  'check-proper-type-of': { sev: 'Info', sum: 'An element in a type of expression doesn\'t have proper type information.',
    why: '<code>ViewFoo:calculatedField</code> is a calculated field without an explicit type. The element still inherits <code>ViewFoo:calculatedField</code>\'s annotations and other properties but won\'t have a proper type, which is required by some backends.', fix: 'Assign an explicit type to <code>ViewFoo:calculatedField</code>.' },
};

function model(v) {
  if (v.case === 'projection') {
    return { code: `entity Book {
  key id : String;
  isbn : String;
  content : String;
};
entity IsbnBook as projection on Book {
  *,
  isbn as id
}${v.excluding ? ' excluding { id }' : ''};`, line: 'isbn as id', id: v.excluding ? null : 'wildcard-excluding-one', where: 'IsbnBook:id' };
  }
  if (v.case === 'enum') {
    const vals = v.values;
    return { code: `entity Books {
  // …
  category: ${v.base} enum {
    Fiction${vals ? ' = 1' : ''};
    Action${vals ? ' = 2' : ''};
    // …
  } default #Action;
};`, line: 'Fiction', id: v.base === 'Integer' && !vals ? 'type-missing-enum-value' : null, where: 'Books:category' };
  }
  if (v.case === 'composition') {
    const toEntity = v.target === 'entity';
    return { code: `aspect Item {
  key ID : UUID;
  field : String;
};
entity Model {
  key ID : UUID;
  Item : Composition of ${toEntity ? 'Model.Item' : 'Item'}${v.keys ? ' { ID }' : ''};
};${toEntity ? '\nentity Model.Item : Item { };' : ''}`, line: 'Composition of', id: !toEntity && v.keys ? 'type-unexpected-foreign-keys' : null, where: 'Model:Item' };
  }
  if (v.case === 'length') {
    const t = String(v.length).trim();
    if (!/^-?\d+(\.\d+)?$/.test(t)) throw new LabError('Type a number for the string length, like 42 or 42.1.');
    if (t.startsWith('-')) throw new LabError('capire\'s page shows a too-large and a decimal length. What the compiler says about a negative length isn\'t shown there, so it isn\'t modelled.');
    const bad = t.includes('.') || Number(t) > MAX || t.length > 16;
    return { code: `type MyString : String(${t});`, line: 'String(', id: bad ? 'syntax-expecting-unsigned-int' : null, where: 'MyString', why: t.includes('.') ? 'decimal' : (bad ? 'too large' : '') };
  }
  if (v.case === 'typeof') {
    return { code: `entity Foo {
  key id : Integer;
};
view ViewFoo as select from Foo {
  1+1 as calculatedField @(anno)${v.typed ? ' : Integer' : ''}
};
entity Bar {
  e : ViewFoo:calculatedField;
};`, line: 'e : ViewFoo:calculatedField', id: v.typed ? null : 'check-proper-type-of', where: 'Bar:e' };
  }
  throw new LabError('Pick one of the models offered.');
}

const ACTORS = [
  { id: 'you', kind: 'app', title: 'Your model', sub: '.cds source', outCaption: 'CDL in', inCaption: 'What to fix', grow: 1, min: 200,
    info: { what: 'The CDL you wrote. Each of the five examples is one of capire\'s erroneous examples, with a switch that turns it into capire\'s fix.',
      like: 'An essay you hand in for proofreading.',
      capire: 'This page lists selected error messages and explanations on how to fix them.', href: CM } },
  { id: 'cmp', kind: 'service', title: 'CDS compiler', sub: 'cds compile, cds watch', grow: 2.6,
    info: { what: 'The compiler that reads CDL into CSN and checks the model. When something is wrong or doubtful, it reports a message with an ID and a severity.',
      like: 'A proofreader who marks each problem with a code and how bad it is.',
      capire: 'It is not a complete list of all compiler messages.', href: CM },
    stations: [
      { id: 'read', title: 'read', code: 'CDL source', does: 'Reads the source text',
        info: { what: 'The compiler reads the text of your model. Messages whose ID starts with <code>syntax-</code>, like <code>syntax-expecting-unsigned-int</code>, are about what was written here.',
          like: 'Reading the essay word by word.',
          capire: 'The compiler expects a safe non-negative integer here.', href: `${CM}#syntax-expecting-unsigned-int` } },
      { id: 'check', title: 'check', code: 'definitions', does: 'Checks what the definitions mean',
        info: { what: 'The compiler checks the definitions: projections, enums, compositions, types. Most of capire\'s examples are found here.',
          like: 'Checking that each sentence makes sense, not only its spelling.',
          capire: 'Compositions of aspects are managed by the compiler.', href: `${CM}#type-unexpected-foreign-keys` } },
      { id: 'report', title: 'report', code: 'ID + severity', does: 'Reports the message ID and severity',
        info: { what: 'Each message has an ID, such as <code>wildcard-excluding-one</code>, and a severity: Info, Warning or Error. Some Info messages may be raised to Error in the SQL, SAP HANA, and OData backends.',
          like: 'The margin note: a code for the problem and how serious it is.',
          capire: 'Message IDs are not finalized, yet.', href: CM } },
    ] },
  { id: 'msgs', kind: 'db', title: 'Messages', sub: 'compiler output', grow: 1.35, min: 250, inCaption: 'Reported', outCaption: 'Explained',
    info: { what: 'The messages the compiler reported for this model, with ID and severity. Look the ID up on capire\'s Compiler Messages page for an explanation and the fix.',
      like: 'The list of margin notes.',
      capire: 'This page lists selected error messages and explanations on how to fix them.', href: CM },
    table: { name: 'messages', key: 'id', columns: ['id', 'severity'], rows: [],
      info: { what: 'One row per message: its ID and its severity. The card above it says which definition it is about.', like: 'The proofreader\'s notes, in order.' } } },
];

function simulate(v) {
  const m = model(v);
  const S = [];
  const t = (rows, x = {}) => ({ msgs: { rows, empty: 'No messages', ...x } });
  const short = m.code.split('\n').find((l) => l.includes(m.line)).trim();
  S.push({ at: 'you', token: { title: 'CDL', meta: 'your model', pill: '.cds', lines: [short] }, tables: t([]), code: [m.line],
    cap: m.id ? 'You compile a model with one of capire\'s erroneous examples in it. The yellow line is the one the message will be about.' : 'You compile the model with capire\'s fix applied.',
    simple: m.id ? 'You hand your model to the compiler. Something in it isn\'t right.' : 'You hand your fixed model to the compiler.' });
  const syn = m.id?.startsWith('syntax-');
  S.push({ at: 'read', token: { title: 'reading', meta: 'source', pill: syn ? 'stop here' : 'read', lines: [short, syn ? `length is ${m.why}` : 'reads fine'], em: syn ? [1] : [] }, notes: { read: syn ? 'Found it' : 'OK' }, tables: t([]), code: [m.line],
    cap: syn ? `The string length <code>${String(v.length).trim()}</code> is ${m.why === 'decimal' ? 'a decimal' : 'not a safe integer: it is too large'}. The compiler expects a safe non-negative integer here.` : 'The source reads fine.',
    simple: syn ? 'The number in brackets isn\'t one the compiler accepts.' : 'The words are all readable.' });
  if (!syn) {
    S.push({ at: 'check', token: { title: 'checking', meta: m.where, pill: m.id ? 'problem' : 'ok', lines: m.id ? [m.where, m.id] : [m.where, 'nothing to report'], em: m.id ? [1] : [] }, notes: { check: m.id ? 'Found it' : 'OK' }, tables: t([]), code: m.id ? [m.line] : [],
      cap: m.id ? MSG[m.id].sum : 'The definition is accepted as it is.', simple: m.id ? 'The compiler spots a problem in what the model means.' : 'The model makes sense.' });
  }
  if (!m.id) {
    S.push({ at: 'you:back', route: 'direct', dim: ['report'], token: { title: 'result', meta: 'compiled', pill: 'clean', lines: ['no messages'] }, tables: t([]), code: [],
      cap: 'No message: this is capire\'s fixed version of the example.', simple: 'Nothing to fix.' });
    return { steps: S, outcome: 'No messages', code: m.code };
  }
  const M = MSG[m.id];
  const row = [{ id: m.id, severity: M.sev, at: m.where }];
  S.push({ at: 'report', token: { title: M.sev, meta: 'message', pill: m.id, lines: [['id', m.id], ['severity', M.sev]], em: [0] }, tables: t([]), code: [m.line],
    cap: `The compiler reports <code>${m.id}</code> with severity ${M.sev}.${M.sev === 'Info' ? ' The message\'s severity is Info but may be raised to Error in the SQL, SAP HANA, and OData backends.' : ''}`,
    simple: `It writes a note: ${m.id}, and how serious it is: ${M.sev}.` });
  S.push({ at: 'msgs', token: { title: 'message', meta: M.sev, pill: M.sev, lines: [m.id, ['at', m.where]] }, tables: t(row, { fresh: [m.id] }), code: [m.line],
    cap: 'The message lands in the output. Its ID is what you look up on capire\'s Compiler Messages page.', simple: 'The note is added to the list.' });
  S.push({ at: 'msgs:back', token: { title: 'explanation', meta: 'capire', pill: 'why', html: `<span>${M.why}</span>` }, tables: t(row, { hi: [m.id] }), code: [m.line],
    cap: M.why, simple: 'capire explains why the compiler complains.' });
  S.push({ at: 'you:back', token: { title: 'fix', meta: 'capire', pill: 'fix', html: `<span>${M.fix}</span>` }, tables: t(row, { hi: [m.id] }), code: [m.line],
    cap: `${M.fix} Try it in the lab below.`, simple: 'capire tells you how to fix it.' });
  return { steps: S, outcome: `${M.sev}: ${m.id}`, code: m.code };
}

const DEFAULTS = { case: 'projection', excluding: false, base: 'Integer', values: false, target: 'aspect', keys: true, length: '9007199254740992', typed: false };
const SCEN = {
  projection: { ...DEFAULTS },
  enum: { ...DEFAULTS, case: 'enum' },
  composition: { ...DEFAULTS, case: 'composition' },
  length: { ...DEFAULTS, case: 'length' },
  typeof: { ...DEFAULTS, case: 'typeof' },
};
const PRESETS = [
  { label: 'Wildcard plus a replaced element', values: {}, expect: 'Info: wildcard-excluding-one', note: 'isbn as id replaces id from *.' },
  { label: 'With excluding { id }', values: { excluding: true }, expect: 'No messages', note: 'capire\'s fix.' },
  { label: 'Integer enum without values', values: { case: 'enum' }, expect: 'Warning: type-missing-enum-value', note: 'Non-string enums get no implicit values.' },
  { label: 'String enum without values', values: { case: 'enum', base: 'String' }, expect: 'No messages', note: 'String enums get implicit values.' },
  { label: 'Foreign keys on composition of aspect', values: { case: 'composition' }, expect: 'Error: type-unexpected-foreign-keys', note: 'Managed by the compiler.' },
  { label: 'Composition of entity with keys', values: { case: 'composition', target: 'entity' }, expect: 'No messages', note: 'capire\'s fix: Model.Item.' },
  { label: 'String(42.1)', values: { case: 'length', length: '42.1' }, expect: 'Error: syntax-expecting-unsigned-int', note: 'A decimal.' },
  { label: 'String(9007199254740991)', values: { case: 'length', length: '9007199254740991' }, expect: 'No messages', note: 'The largest safe integer.' },
  { label: 'Calculated field without type', values: { case: 'typeof' }, expect: 'Info: check-proper-type-of', note: 'Bar:e gets no proper type.' },
];

export function mountCompilerMessages(stage) {
  const choices = stage.querySelector('#cm-choices');
  const flow = new Flow(stage.querySelector('#cm-flow'), { actors: ACTORS, label: 'A model through the CDS compiler to its messages' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#cm-code'), [{ id: 'cds', label: 'db/schema.cds', lang: 'cds', code: S.projection.code }], { label: 'The model being compiled' });
  let run = S.projection;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show('cds', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Compiler message' });
  const load = (r) => { run = r; code.setCode('cds', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Break the model in several ways and read the messages',
    intro: 'Pick one of capire\'s five examples, then flip its switches: each one is the difference between capire\'s erroneous example and its fix.',
    fields: [
      { id: 'case', label: 'Model', type: 'select', options: [['projection', 'Projection with *'], ['enum', 'Enum'], ['composition', 'Composition'], ['length', 'String length'], ['typeof', 'Type of a calculated field']] },
      { id: 'excluding', label: 'Projection: <code>excluding { id }</code>', type: 'toggle' },
      { id: 'base', label: 'Enum: base type', type: 'select', options: ['Integer', 'String'] },
      { id: 'values', label: 'Enum: explicit values', type: 'toggle' },
      { id: 'target', label: 'Composition of', type: 'select', options: [['aspect', 'aspect Item'], ['entity', 'entity Model.Item']] },
      { id: 'keys', label: 'Composition: foreign keys <code>{ ID }</code>', type: 'toggle' },
      { id: 'length', label: 'String length', type: 'text', hint: 'Like 42, 42.1 or 9007199254740992' },
      { id: 'typed', label: 'Calculated field: <code>: Integer</code>', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="projection"]').click(); },
    challenges: [
      { id: 'cm-keys', title: 'Keep the foreign keys',
        task: 'You need the explicit foreign key list <code>{ ID }</code>. Get rid of the Error without removing it.',
        start: { case: 'composition' }, outcome: 'No messages',
        check: (v) => (v.case === 'composition' && v.keys ? true : 'Keep the composition model and its { ID }.'),
        hint: 'Foreign keys are fine on one kind of composition target.', solution: { case: 'composition', target: 'entity' },
        done: 'If you need to specify foreign keys, use a composition of an entity instead: <code>Composition of Model.Item { ID }</code> with <code>entity Model.Item : Item { }</code>.' },
      { id: 'cm-enum', title: 'Keep Integer, lose the warning',
        task: 'The <code>category</code> enum must stay an <code>Integer</code>. Make the warning go away.',
        start: { case: 'enum' }, outcome: 'No messages',
        check: (v) => (v.case === 'enum' && v.base === 'Integer' ? true : 'Keep the enum on Integer.'),
        hint: 'Non-string enums don\'t get implicit values.', solution: { case: 'enum', values: true },
        done: 'Explicitly assign a value to each entry, like <code>Fiction = 1; Action = 2;</code>. Explicit values also keep persisted data stable when entries are added later.' },
      { id: 'cm-length', title: 'The longest safe length',
        task: 'Give <code>MyString</code> the largest string length the compiler accepts.',
        start: { case: 'length' }, outcome: 'No messages',
        check: (v) => (v.case === 'length' && String(v.length).trim() === String(MAX) ? true : 'Not quite the largest: one more and it is too large.'),
        hint: 'capire\'s fixed example uses exactly that number.', solution: { case: 'length', length: String(MAX) },
        done: '<code>String(9007199254740991)</code> is capire\'s safe example; <code>9007199254740992</code> is too large.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Why do Integer enums need explicit values?', options: ['Integers are slower', 'Enums not based on string types get no implicit values'], answer: 1,
      why: 'Enum definitions that aren\'t based on string-types do not get implicit values. They have therefore to be defined explicitly in the model.' },
    { q: 'Can you give a composition of an aspect a foreign key list?', options: ['Yes', 'No, use a composition of an entity'], answer: 1,
      why: 'Compositions of aspects are managed by the compiler; specifying a foreign key list is not supported. Use a composition of entity instead.' },
    { q: 'Is capire\'s Compiler Messages page a complete list?', options: ['Yes', 'No, selected messages'], answer: 1,
      why: 'It lists selected error messages and explanations on how to fix them; it is not a complete list of all compiler messages, and message IDs are not finalized yet.' },
    { q: 'A projection uses <code>*</code> and <code>isbn as id</code>. How do you fix the Info message?', options: ['Remove *', 'Add <code>excluding { id }</code>'], answer: 1,
      why: 'Add the replaced element to the list of wildcard excludes: <code>} excluding { id };</code>.' },
  ], { href: CM });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cm-flow'));
  }
  return { flow, player };
}
