// Scene: cds compile --to asyncapi with the @cap-js/asyncapi plugin. Events in a CDS
// service become an AsyncAPI document; presets in .cdsrc.json and @AsyncAPI annotations
// fill info and x-sap fields, @AsyncAPI.Extensions adds x- extensions, CDS types map to
// AsyncAPI types. All mappings follow capire (guides/protocols/asyncapi).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const AA = 'https://cap.cloud.sap/docs/guides/protocols/asyncapi';

const TYPES = {
  UUID: '{ "type": "string", "format": "uuid" }',
  Boolean: '{ "type": "boolean" }',
  Integer: '{ "type": "integer" }',
  Integer64: '{ "type": "string", "format": "int64" }',
  'Decimal(9,2)': '{ "type": "string", "format": "decimal", "x-sap-precision": 9, "x-sap-scale": 2 }',
  'Decimal(9)': '{ "type": "string", "format": "decimal", "x-sap-precision": 9 }',
  Decimal: '{ "type": "string", "format": "decimal" }',
  Double: '{ "type": "number" }',
  Date: '{ "type": "string", "format": "date" }',
  Time: '{ "type": "string", "format": "partial-time" }',
  DateTime: '{ "type": "string", "format": "date-time" }',
  Timestamp: '{ "type": "string", "format": "date-time" }',
  'String(100)': '{ "type": "string", "maxLength": 100 }',
  LargeString: '{ "type": "string" }',
};
const xIn = (t) => (TYPES[t].match(/"x-/g) || []).length;

function parseExt(text) {
  const t = String(text || '').trim();
  if (!t) return [];
  return t.split(',').map((p) => {
    const m = p.trim().match(/^([A-Za-z][\w-]*)\s*:\s*(.+)$/);
    if (!m) throw new LabError('Write extensions as key: value pairs separated by commas, like foo-bar: baz, sap-shortText: Service Base 1.');
    if (/^x-/.test(m[1])) throw new LabError('capire: do not include the x- prefix in @AsyncAPI.Extensions; the compiler adds it.');
    return [m[1], m[2].trim()];
  });
}

function cdsFor(o) {
  const ext = parseExtSafe(o.ext);
  return `${ext.length ? `@AsyncAPI.Extensions: {\n${ext.map(([k, v]) => `  ![${k}]: '${v}'`).join(',\n')}\n}\n` : ''}@AsyncAPI.Title        : '${o.title}'
@AsyncAPI.SchemaVersion: '${o.version}'
@AsyncAPI.Description  : 'Events emitted by the CatalogService.'${o.shortText ? `\n@AsyncAPI.ShortText    : '${o.shortText}'` : ''}
service CatalogService {

  entity SampleEntity { key ID : UUID; value : ${o.type}; }

  @AsyncAPI.EventSpecVersion    : '2.0'
  @AsyncAPI.EventCharacteristics: {
    ![state-transfer]: 'full-after-image'
  }
  @AsyncAPI.EventSchemaVersion  : '1.0.0'
  event SampleEntity.Changed.v1 : projection on CatalogService.SampleEntity;
}`;
}
function parseExtSafe(t) { try { return parseExt(t); } catch { return []; } }
const presetsFor = (o) => `{
  "export": {
    "asyncapi": {
      "application_namespace": "${o.ns}"${o.merged ? `,\n      "merged": {\n        "title": "${o.mTitle}",\n        "version": "${o.mVersion}"\n      }` : ''}
    }
  }
}`;
const cmdFor = (o) => `cds compile srv --service all -o docs --to asyncapi${o.merged ? ' --asyncapi:merged' : ''}`;

const ACTORS = [
  { id: 'dev', kind: 'app', title: 'Developer', sub: 'terminal', outCaption: 'Runs a command', inCaption: 'Gets the document', grow: 1.05, min: 200,
    info: { what: 'You, at a terminal, documenting the events your services emit, with the <code>@cap-js/asyncapi</code> plugin installed.', like: 'Writing down which announcements your shop makes over the loudspeaker, so others can listen for them.', code: 'npm add -D @cap-js/asyncapi', href: `${AA}#cli` } },
  { id: 'cli', kind: 'service', title: 'cds compile', sub: '--to asyncapi', grow: 2.7,
    info: { what: 'The CDS compiler with the AsyncAPI plugin. It converts events in CDS models to the AsyncAPI specification.', like: 'A clerk who turns your list of announcements into a standard timetable.',
      capire: 'You can convert events in CDS models to the AsyncAPI specification, a widely adopted standard used to describe and document message-driven asynchronous APIs.', href: AA },
    stations: [
      { id: 'load', title: 'events', code: 'srv/', does: 'Finds the services and their events',
        info: { what: 'Reads the services in <code>srv/</code> and their events. For each service, an AsyncAPI document with the service name is generated; <code>--asyncapi:merged</code> makes one for all.', like: 'Collecting every announcement from every department.', href: `${AA}#cli` } },
      { id: 'meta', title: 'presets, annotations', code: '@AsyncAPI.*', does: 'Fills info and x-sap fields',
        info: { what: 'Presets in <code>.cdsrc.json</code> and <code>@AsyncAPI</code> annotations fill the document\'s info and <code>x-sap</code> fields. Annotations take precedence over presets.', like: 'The header of the timetable: its title, version and publisher.',
          capire: 'Annotations will take precedence over presets.', href: `${AA}#annotations` } },
      { id: 'types', title: 'type mapping', code: 'CDS to AsyncAPI', does: 'Maps element types to JSON types',
        info: { what: 'Each element of an event payload gets an AsyncAPI type, for example <code>UUID</code> becomes a string with format uuid.', like: 'Writing each item\'s size in units everyone uses.', href: `${AA}#mapping` } },
    ] },
  { id: 'out', kind: 'db', title: 'AsyncAPI document', sub: 'in docs/', grow: 2, min: 320, inCaption: 'Written', outCaption: 'Done',
    info: { what: 'The generated document in <code>docs/</code>. <code>cds import --asyncapi</code> converts such a document back into a CDS service definition.', like: 'The printed timetable.', href: `${AA}#import` },
    table: { name: 'CatalogService', key: 'k', columns: ['field', 'value'], rows: [],
      info: { what: 'A summary of the fields this page is about: info, x- extensions, and the payload types of the event.', like: 'The timetable\'s header and one line of it.' } } },
];

function simulate(o) {
  for (const [f, n] of [['title', '@AsyncAPI.Title'], ['version', '@AsyncAPI.SchemaVersion']]) if (!String(o[f]).trim()) throw new LabError(`capire marks ${n} as mandatory. It doesn't say what the compiler does without it, so the simulation stops here.`);
  if (!String(o.ns).trim()) throw new LabError('capire marks the application_namespace preset as mandatory. It doesn\'t say what happens without it, so the simulation stops here.');
  if (o.merged && (!String(o.mTitle).trim() || !String(o.mVersion).trim())) throw new LabError('With --asyncapi:merged, capire marks the merged.title and merged.version presets as mandatory. Fill both.');
  if (o.merged && String(o.shortText).trim()) throw new LabError('With --asyncapi:merged, capire names the merged.short_text preset for x-sap-shortText, and doesn\'t say what happens to @AsyncAPI.ShortText then. Leave ShortText empty with merged.');
  if (!TYPES[o.type]) throw new LabError('Pick a type from the list.');
  const ext = parseExt(o.ext);
  if ([o.title, o.version, o.shortText, o.ns, o.mTitle, o.mVersion, ...ext.flat()].some((x) => /'/.test(String(x)))) throw new LabError('Leave single quotes out of the values in this simulation.');
  const steps = [];
  const rows = [];
  const add = (k, field, value) => rows.push({ k, field, value });
  add('title', 'info.title', o.merged ? o.mTitle : o.title);
  add('version', 'info.version', o.merged ? o.mVersion : o.version);
  if (!o.merged) add('descr', 'info.description', 'Events emitted by the CatalogService.');
  add('ns', 'x-sap-application-namespace', o.ns);
  const svcExt = o.merged ? [] : ext;
  const hasShort = !!o.shortText && !o.merged;
  if (hasShort) add('short', 'x-sap-shortText', o.shortText);
  svcExt.forEach(([k, v]) => { if (k === 'sap-shortText' && hasShort) return; add(`x-${k}`, `x-${k}`, v); });
  add('msg', 'message', 'SampleEntity.\u200bChanged.\u200bv1');
  add('spec', '  x-sap-event-spec-version', '2.0');
  add('char', '  x-sap-event-characteristics', '{ state-transfer: full-after-image }');
  add('ever', '  x-sap-event-version', '1.0.0');
  add('id', '  payload ID', TYPES.UUID);
  add('val', '  payload value', TYPES[o.type]);
  const xCount = rows.filter((r) => /^\s*x-/.test(r.field)).length + xIn(o.type);
  const T = (x = {}, r = []) => ({ out: { rows: r, empty: 'No document yet', ...x } });
  const g = { dev: { title: '$ cds compile', meta: 'sent' } };
  steps.push({ at: 'dev', token: { title: '$ cds compile', meta: 'command', pill: 'compile', lines: ['$ cds compile srv', '  --service all -o docs', '  --to asyncapi', ...(o.merged ? ['  --asyncapi:merged'] : [])] }, tables: T(), file: 'sh', code: ['cds compile'],
    cap: o.merged ? 'With <code>--asyncapi:merged</code>, one AsyncAPI document is generated for all the services.' : 'For each service in the <code>srv/</code> files, an AsyncAPI document with the service name is generated in the output folder.', simple: 'You ask CAP to write down the events your service sends.' });
  steps.push({ at: 'load', token: { title: 'events', meta: 'CatalogService', pill: 'events', lines: ['event SampleEntity.Changed.v1', '  projection on SampleEntity', `  { ID : UUID, value : ${o.type} }`] }, ghosts: g, notes: { load: '1 event' }, tables: T(), file: 'cds', code: ['event SampleEntity.Changed.v1'],
    cap: 'The compiler finds the service\'s event, a projection on <code>SampleEntity</code>.', simple: 'It finds the one event your service sends.' });
  const metaLines = [['title', rows[0].value], ['version', rows[1].value], ['namespace', o.ns]];
  if (hasShort) metaLines.push(['shortText', o.shortText]);
  svcExt.forEach(([k, v]) => metaLines.push([`x-${k}`, k === 'sap-shortText' && hasShort ? `${v} (overridden)` : v]));
  if (o.merged && ext.length) metaLines.push(['service extensions', 'ignored with merged']);
  steps.push({ at: 'meta', token: { title: 'info, x-sap', meta: o.merged ? 'merged presets' : 'annotations', pill: 'meta', lines: metaLines }, ghosts: g, notes: { meta: o.merged ? 'Uses merged presets' : 'Annotations win' }, tables: T(), file: o.merged ? 'cfg' : 'cds', code: o.merged ? ['"merged"', '"title"'] : ['@AsyncAPI.Title', '@AsyncAPI.Extensions', '@AsyncAPI.ShortText'],
    cap: o.merged ? `With <code>--asyncapi:merged</code>, <code>merged.title</code> and <code>merged.version</code> from the presets are used${ext.length ? ', and extensions defined via <code>@AsyncAPI.Extensions</code> on services are ignored' : ''}.`
      : ext.some(([k]) => k === 'sap-shortText') && hasShort ? 'Both <code>@AsyncAPI.ShortText</code> and <code>@AsyncAPI.Extensions: { ![sap-shortText]: … }</code> are given: the specific annotation overrides the one in Extensions.'
        : ext.length ? 'The compiler adds the <code>x-</code> prefix to each key of <code>@AsyncAPI.Extensions</code>, because the AsyncAPI specification requires all extensions to be prefixed with <code>x-</code>.'
          : 'Annotations on the service fill <code>info.title</code>, <code>info.version</code> and <code>info.description</code>; the <code>application_namespace</code> preset fills <code>x-sap-application-namespace</code>.',
    simple: 'It writes the title, version and extra labels at the top.' });
  steps.push({ at: 'types', token: { title: 'payload', meta: 'type mapping', pill: 'types', lines: [['ID', 'UUID'], ['', TYPES.UUID], ['value', o.type], ['', TYPES[o.type]]] }, ghosts: g, notes: { types: `${o.type} mapped` }, tables: T(), file: 'cds', code: ['entity SampleEntity'],
    cap: `<code>${o.type}</code> maps to <code>${TYPES[o.type]}</code>.`, simple: 'Each piece of the event gets a standard type.' });
  steps.push({ at: 'out', token: { title: 'docs/', meta: 'written', pill: 'file', lines: [`${o.merged ? 'one merged document' : 'CatalogService'}`, `${xCount} x- fields`] }, ghosts: g, active: ['types'], tables: T({ fresh: rows.map((r) => r.k) }, rows), file: 'sh', code: ['-o docs'],
    cap: 'The document is written to <code>docs/</code>.', simple: 'The finished document appears in the docs folder.' });
  steps.push({ at: 'dev:back', route: 'direct', token: { title: 'done', meta: 'docs/', pill: 'done', lines: [`${xCount} x- fields`] }, ghosts: g, tables: T({}, rows), file: 'sh', code: [],
    cap: 'Done. <code>cds import --asyncapi</code> would turn such a document back into a CDS service definition.', simple: 'Done.' });
  return { steps, outcome: `${o.merged ? 'merged document' : 'document'} with ${xCount} x- fields`, tone: 'ok', rows };
}

const DEF = { title: 'CatalogService Events', version: '1.0.0', shortText: '', ext: '', ns: 'sap.example', merged: false, mTitle: 'All Events', mVersion: '1.0.0', type: 'String(100)' };
const PRESETS = [
  { label: 'capire\'s example', values: {}, expect: 'document with 4 x- fields', note: 'The namespace and the three event annotations.' },
  { label: 'Add an extension', values: { ext: 'foo-bar: baz' }, expect: 'document with 5 x- fields', note: '<code>foo-bar</code> becomes <code>x-foo-bar</code>.' },
  { label: 'ShortText beats Extensions', values: { shortText: 'Service Base', ext: 'sap-shortText: Service Base 1' }, expect: 'document with 5 x- fields', note: 'One <code>x-sap-shortText</code>, with the value from <code>@AsyncAPI.ShortText</code>.' },
  { label: 'Merged ignores service extensions', values: { merged: true, ext: 'foo-bar: baz' }, expect: 'merged document with 4 x- fields', note: 'Service-level extensions are ignored with <code>--merged</code>.' },
  { label: 'Decimal(9,2)', values: { type: 'Decimal(9,2)' }, expect: 'document with 6 x- fields', note: 'Adds <code>x-sap-precision</code> and <code>x-sap-scale</code>.' },
  { label: 'Integer64', values: { type: 'Integer64' }, expect: 'document with 4 x- fields', note: 'A string with format int64, no x- field.' },
  { label: 'Timestamp', values: { type: 'Timestamp' }, expect: 'document with 4 x- fields', note: 'A string with format date-time, same as DateTime.' },
];

const SCV = { plain: DEF, ext: { ...DEF, shortText: 'Service Base', ext: 'foo-bar: baz, sap-shortText: Service Base 1' }, merged: { ...DEF, merged: true, ext: 'foo-bar: baz' }, dec: { ...DEF, type: 'Decimal(9,2)' } };

export function mountAsyncapi(stage) {
  const choices = stage.querySelector('#aa-choices');
  const flow = new Flow(stage.querySelector('#aa-flow'), { actors: ACTORS, label: 'cds compile to AsyncAPI' });
  const code = codePanel(stage.querySelector('#aa-code'), [
    { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: cdsFor(DEF) },
    { id: 'cfg', label: '.cdsrc.json', lang: 'js', code: presetsFor(DEF) },
    { id: 'sh', label: 'terminal', lang: 'text', code: cmdFor(DEF) },
  ], { label: 'Service, presets and command' });
  const S = Object.fromEntries(Object.entries(SCV).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.plain;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'cds', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'AsyncAPI flow' });
  const setCode = (o) => { code.setCode('cds', cdsFor(o)); code.setCode('cfg', presetsFor(o)); code.setCode('sh', cmdFor(o)); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    setCode(SCV[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change annotations, presets, extensions and types',
    intro: 'Edit the annotations and presets, add extensions, switch <code>--asyncapi:merged</code>, and pick the type of the event\'s <code>value</code> element. The table shows what lands in the document.',
    fields: [
      { id: 'title', label: '<code>@AsyncAPI.Title</code>', type: 'text' },
      { id: 'version', label: '<code>@AsyncAPI.SchemaVersion</code>', type: 'text' },
      { id: 'shortText', label: '<code>@AsyncAPI.ShortText</code>', type: 'text', hint: 'Optional' },
      { id: 'ext', label: '<code>@AsyncAPI.Extensions</code> on the service', type: 'text', wide: true, hint: 'key: value pairs, comma separated, without x-' },
      { id: 'ns', label: 'Preset <code>application_namespace</code>', type: 'text' },
      { id: 'type', label: 'Type of <code>value</code>', type: 'select', options: Object.keys(TYPES) },
      { id: 'mTitle', label: 'Preset <code>merged.title</code>', type: 'text' },
      { id: 'mVersion', label: 'Preset <code>merged.version</code>', type: 'text' },
      { id: 'merged', label: '<code>--asyncapi:merged</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'aa-scale', title: 'Precision and scale',
        task: 'Make the payload of <code>value</code> carry both <code>x-sap-precision</code> and <code>x-sap-scale</code>.',
        start: {}, outcome: 'document with 6 x- fields',
        check: (v, r) => (/x-sap-scale/.test(r.rows.find((x) => x.k === 'val').value) ? true : 'value has no x-sap-scale yet.'),
        hint: 'Which CDS type has a precision and a scale?', solution: { type: 'Decimal(9,2)' },
        done: '<code>Decimal</code> with <code>{precision, scale}</code> maps to a decimal string with <code>x-sap-precision</code> and <code>x-sap-scale</code>.' },
      { id: 'aa-short', title: 'Who wins the short text',
        task: 'The service has <code>@AsyncAPI.Extensions: { ![sap-shortText]: \'Service Base 1\' }</code>. Make <code>x-sap-shortText</code> read <code>Catalog</code> without removing that extension.',
        start: { ext: 'sap-shortText: Service Base 1' }, outcome: 'document with 5 x- fields',
        check: (v, r) => (/sap-shortText/.test(v.ext) && r.rows.find((x) => x.field === 'x-sap-shortText')?.value === 'Catalog' ? true : 'Keep the extension, and get Catalog as the value.'),
        hint: 'A specific annotation takes precedence over the same key in Extensions.', solution: { ext: 'sap-shortText: Service Base 1', shortText: 'Catalog' },
        done: 'If a specific annotation exists for a given extension, it takes precedence over the definition using <code>@AsyncAPI.Extensions</code>.' },
      { id: 'aa-merge', title: 'One document for all',
        task: 'Generate one merged document for all services, titled <code>Bookshop Events</code>.',
        start: {}, outcome: 'merged document with 4 x- fields',
        check: (v, r) => (r.rows[0].value === 'Bookshop Events' ? true : `info.title is ${r.rows[0].value}.`),
        hint: 'With --asyncapi:merged, the title comes from a preset, not the annotation.', solution: { merged: true, mTitle: 'Bookshop Events' },
        done: '<code>merged.title</code> is mandatory when the merged flag is given, and its title is used in the generated document.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setCode(v);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="plain"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What do you need to add before <code>cds compile --to asyncapi</code> works?', options: ['Nothing, it is built in', 'The @cap-js/asyncapi plugin', 'cds-swagger-ui-express'], answer: 1,
      why: 'capire: install the plugin with <code>npm add -D @cap-js/asyncapi</code>.' },
    { q: 'A preset and an annotation set the same field. Which wins?', options: ['The preset', 'The annotation'], answer: 1,
      why: 'Annotations will take precedence over presets.' },
    { q: 'How do you write the key of an extension in <code>@AsyncAPI.Extensions</code>?', options: ['With the x- prefix', 'Without the x- prefix'], answer: 1,
      why: 'The compiler automatically adds the <code>x-</code> prefix, so do not include it.' },
    { q: 'How does <code>Integer64</code> map?', options: ['{ "type": "integer" }', '{ "type": "string", "format": "int64" }', '{ "type": "number" }'], answer: 1,
      why: 'capire\'s type mapping table: <code>Integer64</code> becomes a string with format int64.' },
  ], { href: AA });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#aa-flow'));
  }
  return { flow, player };
}
