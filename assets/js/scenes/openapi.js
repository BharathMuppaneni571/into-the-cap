// Scene: cds compile --to openapi. The developer's command loads the CDS service,
// maps it to OData CSDL with its annotations, and turns that into an OpenAPI document.
// Command options, annotation-to-field mappings and FAQ cases follow capire
// (guides/protocols/openapi). The default server URL is the service base path.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const OA = 'https://cap.cloud.sap/docs/guides/protocols/openapi';

function cdsFor(o) {
  const a = [];
  const rr = [];
  if (!o.readable) rr.push('Readable: false');
  if (o.byKey !== 'default') rr.push(`ReadByKeyRestrictions: { Readable: ${o.byKey === 'yes'} }`);
  if (rr.length) a.push(`  @Capabilities.ReadRestrictions: { ${rr.join(', ')} }`);
  if (!o.insertable) a.push('  @Capabilities.InsertRestrictions: { Insertable: false }');
  if (!o.updatable) a.push('  @Capabilities.UpdateRestrictions: { Updatable: false }');
  if (!o.deletable) a.push('  @Capabilities.DeleteRestrictions: { Deletable: false }');
  return `using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService {
  entity Books as projection on my.Books;
}
${a.length ? `\nannotate CatalogService.Books with\n${a.join('\n')};` : ''}${o.min || o.descr ? `\nannotate CatalogService.Books with {\n  stock${o.descr ? ` @Core.Description: '${o.descr}'` : ''}${o.min ? ' @Validation.Minimum: 0' : ''};\n}` : ''}`;
}
const cmdFor = (o) => `cds compile srv --service all -o docs --to openapi${o.diagram ? ' --openapi:diagram' : ''}${o.url ? ` --openapi:url "${o.url}"` : ''}`;

const ACTORS = [
  { id: 'dev', kind: 'app', title: 'Developer', sub: 'terminal', outCaption: 'Runs a command', inCaption: 'Gets the API file', grow: 1.1, min: 200,
    info: { what: 'You, at a terminal, converting your CDS services to OpenAPI files, for example to hand them to API consumers or tools.', like: 'Asking for a printed menu of everything your kitchen can cook.', href: `${OA}#cli` } },
  { id: 'cli', kind: 'service', title: 'cds compile', sub: '--to openapi', grow: 2.7,
    info: { what: 'The CDS compiler. With <code>--to openapi</code> it converts CDS models to the OpenAPI Specification, a widely adopted API description standard.', like: 'A translator who writes your menu in the format every delivery app understands.',
      capire: 'You can convert CDS models to the OpenAPI Specification, a widely adopted API description standard.', href: OA },
    stations: [
      { id: 'csn', title: 'load', code: 'srv/', does: 'Reads the CDS service definitions',
        info: { what: 'Loads the services in <code>srv/</code>. <code>--service all</code> converts every service there.', like: 'Reading the recipe book.', href: `${OA}#cli` } },
      { id: 'csdl', title: 'OData CSDL', code: '$metadata', does: 'Maps to OData, with your annotations',
        info: { what: 'The model as an OData CSDL (<code>$metadata</code>) document, with your Core, Capabilities, Validation and other annotations in it.', like: 'A formal list of dishes, with notes like "not for takeaway".',
          capire: 'The OData to OpenAPI Mapping can be fine-tuned via annotations in the CSDL (<code>$metadata</code>) documents.', href: `${OA}#annotations` } },
      { id: 'oas', title: 'OpenAPI', code: 'paths, schemas', does: 'Writes paths, operations and schemas',
        info: { what: 'Each entity set becomes paths with operations (GET, POST, PATCH, DELETE), each annotation fills its OpenAPI field.', like: 'The printed menu itself.',
          capire: 'The default value of the server URL is the service base path as declared in the CDS source.', href: `${OA}#cli` } },
    ] },
  { id: 'out', kind: 'db', title: 'OpenAPI document', sub: 'in docs/', grow: 1.9, min: 300, inCaption: 'Written', outCaption: 'Done',
    info: { what: 'The generated API file in the <code>docs/</code> folder. Swagger UI, embedded with <code>cds-swagger-ui-express</code> or the online Swagger editor, can show it.', like: 'The finished menu, ready to hand out.', href: `${OA}#swagger-ui` },
    table: { name: 'CatalogService', key: 'k', columns: ['part', 'content'], rows: [],
      info: { what: 'What the document holds for <code>Books</code>: the server, the operations, and the fields your annotations add.', like: 'The menu\'s pages.' } } },
];

function opsFor(o) {
  const list = [];
  const getList = o.readable;
  const getKey = o.byKey === 'yes' ? true : o.byKey === 'no' ? false : o.readable;
  if (getList) list.push({ k: 'GET /Books', part: 'GET /Books', content: 'read the entity set' });
  if (o.insertable) list.push({ k: 'POST /Books', part: 'POST /Books', content: 'insert a new entity' });
  if (getKey) list.push({ k: 'GET key', part: 'GET /Books({ID})', content: 'read a single entity by key' });
  if (o.updatable) list.push({ k: 'PATCH key', part: 'PATCH /Books({ID})', content: 'modify an existing entity' });
  if (o.deletable) list.push({ k: 'DELETE key', part: 'DELETE /Books({ID})', content: 'delete an existing entity' });
  return list;
}

function simulate(o) {
  const url = String(o.url || '').trim();
  if (url && !/^https?:\/\/|^\//.test(url) && !url.includes('${service-path}')) throw new LabError('Give --openapi:url a URL, for example https://api.example.com/${service-path}.');
  if (o.descr && /'/.test(o.descr)) throw new LabError('Leave single quotes out of the description in this simulation.');
  const steps = [];
  const ops = opsFor(o);
  const server = url ? url.replace('${service-path}', 'odata/v4/catalog').replace(/([^:])\/\//g, '$1/') : '/odata/v4/catalog';
  const rows = [{ k: 'servers', part: 'servers', content: `url ${server}` }, ...ops];
  if (o.descr) rows.push({ k: 'descr', part: 'schema stock', content: `description '${o.descr}'` });
  if (o.min) rows.push({ k: 'min', part: 'schema stock', content: 'minimum 0' });
  if (o.diagram) rows.push({ k: 'diagram', part: 'diagram', content: 'yuml entity-relationship diagram' });
  const T = (x = {}, r = []) => ({ out: { rows: r, empty: 'No file yet', ...x } });
  const annos = [];
  if (o.descr) annos.push(['Core.Description', `stock '${o.descr}'`]);
  if (!o.readable || o.byKey !== 'default') annos.push(['ReadRestrictions', `Readable ${o.readable}${o.byKey !== 'default' ? `, by key ${o.byKey === 'yes'}` : ''}`]);
  if (!o.insertable) annos.push(['InsertRestrictions', 'Insertable false']);
  if (!o.updatable) annos.push(['UpdateRestrictions', 'Updatable false']);
  if (!o.deletable) annos.push(['DeleteRestrictions', 'Deletable false']);
  if (o.min) annos.push(['Validation.Minimum', 'stock 0']);
  steps.push({ at: 'dev', token: { title: '$ cds compile', meta: 'command', pill: 'compile', lines: ['$ cds compile srv', '  --service all -o docs', '  --to openapi', ...(o.diagram ? ['  --openapi:diagram'] : []), ...(url ? [`  --openapi:url ${url}`] : [])] }, tables: T(), file: 'sh', code: ['cds compile'],
    cap: 'You convert all services in <code>srv/</code> and store the API files in the <code>docs/</code> folder.', simple: 'You ask CAP to write an API description file.' });
  const g = { dev: { title: '$ cds compile', meta: 'sent' } };
  steps.push({ at: 'csn', token: { title: 'model', meta: 'srv/', pill: 'model', lines: ['service CatalogService', '  entity Books'] }, ghosts: g, notes: { csn: 'Loads CatalogService' }, tables: T(), file: 'cds', code: ['service CatalogService', 'entity Books'],
    cap: '<code>--service all</code>: every service in <code>srv/</code> is converted, here <code>CatalogService</code> with its entity <code>Books</code>.', simple: 'It reads your service.' });
  steps.push({ at: 'csdl', token: { title: 'CSDL', meta: '$metadata', pill: 'CSDL', lines: ['EntitySet Books', ...(annos.length ? annos : ['(no annotations)'])] }, ghosts: g, notes: { csdl: annos.length ? `${annos.length} annotation${annos.length === 1 ? '' : 's'}` : 'No annotations' }, tables: T(), file: 'cds', code: annos.length ? ['@Core', '@Capabilities', '@Validation'] : [],
    cap: annos.length ? 'Your annotations land in the OData CSDL, where they fine-tune the OData to OpenAPI mapping.' : 'Without annotations, the mapping uses its defaults.', simple: annos.length ? 'Your notes on the service come along.' : 'There are no extra notes.' });
  const dropped = 5 - ops.length;
  steps.push({ at: 'oas', token: { title: 'OpenAPI', meta: `${ops.length} operations`, pill: 'paths', lines: [...ops.map((x) => x.part), ...(dropped ? [`(${dropped} left out)`] : [])] }, ghosts: g, notes: { oas: `${ops.length} operations` }, tables: T(), file: 'cds', code: annos.length ? ['@Capabilities'] : [],
    cap: dropped ? `Capabilities annotations decide which operations exist: ${dropped} operation${dropped === 1 ? ' is' : 's are'} left out of the paths.` : 'Each operation the entity set supports becomes an operation on a path: list and by-key reads, insert, modify and delete.',
    simple: dropped ? 'Some actions are left off the menu.' : 'Every action you can do with books goes on the menu.' });
  steps.push({ at: 'out', token: { title: 'docs/', meta: 'written', pill: 'file', lines: [`${rows.length} parts for Books`] }, ghosts: g, active: ['oas'], tables: T({ fresh: rows.map((r) => r.k) }, rows), file: 'sh', code: ['-o docs'],
    cap: `The document is written to <code>docs/</code>. ${url ? 'With <code>--openapi:url</code>, the server URL is the one you set.' : 'The server URL defaults to the service base path, <code>/odata/v4/catalog</code>.'}${o.diagram ? ' With <code>--openapi:diagram</code>, it includes a yuml entity-relationship diagram.' : ''}`,
    simple: 'The finished API file appears in the docs folder.' });
  steps.push({ at: 'dev:back', route: 'direct', token: { title: 'done', meta: 'docs/', pill: 'done', lines: ['open it in Swagger UI', 'or the Swagger editor'] }, ghosts: g, tables: T({}, rows), file: 'sh', code: [],
    cap: 'In Node.js apps, <code>cds-swagger-ui-express</code> serves Swagger UI at <code>$api-docs/...</code>; the online Swagger editor can open the files too.', simple: 'You can now look at it in Swagger UI.' });
  return { steps, outcome: `${ops.length} operation${ops.length === 1 ? '' : 's'}`, tone: 'ok', ops: ops.map((x) => x.part), rows };
}

const DEF = { readable: true, byKey: 'default', insertable: true, updatable: true, deletable: true, descr: '', min: false, diagram: false, url: '' };
const PRESETS = [
  { label: 'No annotations', values: {}, expect: '5 operations', note: 'List and by-key reads, insert, modify, delete.' },
  { label: 'Suppress both GETs', values: { readable: false }, expect: '3 operations', note: 'capire FAQ: <code>ReadRestrictions</code> with <code>Readable: false</code>.' },
  { label: 'Suppress GET list only', values: { readable: false, byKey: 'yes' }, expect: '4 operations', note: 'capire FAQ: <code>Readable: false</code> with <code>ReadByKeyRestrictions: { Readable: true }</code>.' },
  { label: 'Suppress GET by key only', values: { byKey: 'no' }, expect: '4 operations', note: 'capire FAQ: <code>ReadByKeyRestrictions: { Readable: false }</code>.' },
  { label: 'No inserts', values: { insertable: false }, expect: '4 operations', note: '<code>InsertRestrictions/Insertable</code> maps to the POST operation.' },
  { label: 'Read-only API', values: { insertable: false, updatable: false, deletable: false }, expect: '2 operations', note: 'Only the two GET operations stay.' },
  { label: 'Described, with diagram and URL', values: { descr: 'Books in stock', min: true, diagram: true, url: 'https://api.example.com/${service-path}' }, expect: '5 operations', note: 'Annotations add fields; the options add the diagram and set the server URL.' },
];

function scenarios() {
  return {
    plain: simulate(DEF).steps,
    descr: simulate({ ...DEF, descr: 'Books in stock', min: true }).steps,
    nolist: simulate({ ...DEF, readable: false, byKey: 'yes' }).steps,
    ro: simulate({ ...DEF, insertable: false, updatable: false, deletable: false }).steps,
  };
}
const SCV = { plain: DEF, descr: { ...DEF, descr: 'Books in stock', min: true }, nolist: { ...DEF, readable: false, byKey: 'yes' }, ro: { ...DEF, insertable: false, updatable: false, deletable: false } };

export function mountOpenapi(stage) {
  const choices = stage.querySelector('#oa-choices');
  const flow = new Flow(stage.querySelector('#oa-flow'), { actors: ACTORS, label: 'cds compile to OpenAPI' });
  const code = codePanel(stage.querySelector('#oa-code'), [
    { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: cdsFor(DEF) },
    { id: 'sh', label: 'terminal', lang: 'text', code: cmdFor(DEF) },
  ], { label: 'Service and command' });
  const S = scenarios();
  let steps = S.plain;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'cds', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'OpenAPI flow' });
  const setCode = (o) => { code.setCode('cds', cdsFor(o)); code.setCode('sh', cmdFor(o)); };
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
    summary: 'Add annotations and options, see the document change',
    intro: 'Switch operations off with Capabilities annotations, add a description and a minimum, set the CLI options, then run the compile.',
    fields: [
      { id: 'descr', label: '<code>@Core.Description</code> on stock', type: 'text', hint: 'Empty for none' },
      { id: 'byKey', label: '<code>ReadByKeyRestrictions/Readable</code>', type: 'select', options: [['default', 'not set'], ['yes', 'true'], ['no', 'false']] },
      { id: 'url', label: '<code>--openapi:url</code>', type: 'text', hint: 'Empty for the default, the service base path' },
      { id: 'readable', label: '<code>ReadRestrictions/Readable</code> true', type: 'toggle' },
      { id: 'insertable', label: '<code>InsertRestrictions/Insertable</code> true', type: 'toggle' },
      { id: 'updatable', label: '<code>UpdateRestrictions/Updatable</code> true', type: 'toggle' },
      { id: 'deletable', label: '<code>DeleteRestrictions/Deletable</code> true', type: 'toggle' },
      { id: 'min', label: '<code>@Validation.Minimum: 0</code> on stock', type: 'toggle' },
      { id: 'diagram', label: '<code>--openapi:diagram</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'oa-ro', title: 'A read-only API',
        task: 'Make the document offer only the two GET operations for <code>Books</code>.',
        start: {}, outcome: '2 operations',
        check: (v, r) => (r.ops.every((x) => x.startsWith('GET')) ? true : `Still there: ${r.ops.filter((x) => !x.startsWith('GET')).join(', ')}.`),
        hint: 'Three Capabilities restrictions, one per write operation.', solution: { insertable: false, updatable: false, deletable: false },
        done: 'Insert, Update and Delete restrictions map to the POST, PATCH and DELETE operations.' },
      { id: 'oa-key', title: 'Only by key',
        task: 'Suppress the GET list request on <code>Books</code>, but still allow GET by key.',
        start: {}, outcome: '4 operations',
        check: (v, r) => (!r.ops.includes('GET /Books') && r.ops.includes('GET /Books({ID})') ? true : 'GET /Books must go, GET /Books({ID}) must stay.'),
        hint: 'capire\'s FAQ combines Readable with ReadByKeyRestrictions.', solution: { readable: false, byKey: 'yes' },
        done: 'Exactly capire\'s FAQ: <code>Readable: false</code> with <code>ReadByKeyRestrictions: { Readable: true }</code>.' },
      { id: 'oa-doc', title: 'Document the API',
        task: 'Make the document carry a <code>description</code> and a <code>minimum</code> of 0 for the <code>stock</code> property.',
        start: {}, outcome: '5 operations',
        check: (v, r) => (r.rows.some((x) => x.k === 'descr') && r.rows.some((x) => x.k === 'min') ? true : 'Both the description and the minimum are needed.'),
        hint: 'One Core and one Validation annotation, both on the property.', solution: { descr: 'Books in stock', min: true },
        done: 'On a Property, <code>Core.Description</code> maps to the <code>description</code> of the Schema Object (fallback if <code>LongDescription</code> not present), and <code>Validation.Minimum</code> to <code>minimum</code>.' },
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
    { q: 'Which command converts all services in <code>srv/</code> to OpenAPI files in <code>docs/</code>?', options: ['cds compile srv --service all -o docs --to openapi', 'cds build --openapi', 'cds add openapi'], answer: 0,
      why: 'That is capire\'s example command for the CLI.' },
    { q: 'What is the default server URL in the generated document?', options: ['http://localhost:4004', 'The service base path as declared in the CDS source', 'Empty'], answer: 1,
      why: 'The default value of the server URL is the service base path. <code>--openapi:url</code> or <code>--openapi:servers</code> change it.' },
    { q: 'How do you suppress both GET requests on an entity set?', options: ['@readonly', '@Capabilities.ReadRestrictions: { Readable: false }', '@Core.Computed'], answer: 1,
      why: 'capire\'s FAQ: <code>ReadRestrictions</code> with <code>Readable: false</code> suppresses GET list and GET by key.' },
    { q: 'How do you get Swagger UI in a Node.js app?', options: ['It is built in', 'Add cds-swagger-ui-express', 'Only via the online editor'], answer: 1,
      why: 'In Node.js apps, Swagger UI is served with the <code>cds-swagger-ui-express</code> package at <code>$api-docs/...</code>.' },
  ], { href: OA });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#oa-flow'));
  }
  return { flow, player };
}
