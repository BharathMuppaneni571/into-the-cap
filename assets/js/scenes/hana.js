// Scene: Using SAP HANA Cloud for Production + Using Native HANA Artifacts, as an actor flow.
// cds build --for hana turns the CDS model into HDI artifacts (.hdbtable, .hdbview,
// .hdbmigrationtable), copies native files from db/src as they are, and cds deploy --to hana
// runs the HDI deployer into an HDI container. Facade entities with @cds.persistence.exists
// get nothing generated; @cds.persistence.skip leaves the entity out; HDI never deletes tables.
// Sources: guides/databases/hana (Running cds build, Generated/Custom HDI Artifacts, cds deploy,
// hdbmigrationtable, Undeploying Artifacts), guides/databases/hana-native.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const H = 'https://cap.cloud.sap/docs/guides/databases/hana';
const HN = 'https://cap.cloud.sap/docs/guides/databases/hana-native';

const UNDEPLOY = `[
  "src/gen/**/*.hdbview",
  "src/gen/**/*.hdbindex",
  "src/gen/**/*.hdbconstraint",
  "src/gen/**/*_drafts.hdbtable",
  "src/gen/**/*.hdbcalculationview"
]`;

function split(name) {
  const parts = name.split('.');
  return { ns: parts.slice(0, -2).join('.'), ctx: parts.at(-2), ent: parts.at(-1) };
}
const plain = (n) => n.toUpperCase().replace(/\./g, '_');

function modelFor(v) {
  if (v.removed) return `namespace ${split(v.name).ns};\n\n// the entity ${split(v.name).ent} was removed from the model\n// after an earlier deployment`;
  const { ns, ctx, ent } = split(v.name);
  const ann = { none: '', exists: '  @cds.persistence.exists\n', skip: '  @cds.persistence.skip\n', journal: '  @cds.persistence.journal\n' }[v.ann];
  return `namespace ${ns};

context ${ctx} {
${ann}  entity ${ent} {
    key id        : Integer;
        the_title : String(100);
  }
}${v.view ? `

service CatalogService {
  entity ${ent} as projection on ${ctx}.${ent};
}` : ''}`;
}
function srcFor(v) {
  const n = plain(v.name), out = [];
  if (v.native) out.push(`-- db/src/${n}.hdbtable\nCOLUMN TABLE ${n} (\n  ID integer,\n  THE_TITLE nvarchar(100),\n  primary key ( ID )\n)`);
  if (v.index) out.push(`-- db/src/${v.name}.hdbindex\nINDEX ${v.name.replace(/\./g, '_')}_title_index\nON ${v.name.replace(/\./g, '_')} (the_title)`);
  return out.length ? out.join('\n\n') : '-- db/src is empty';
}

const ACTORS = [
  { id: 'dev', kind: 'user', title: 'Developer', sub: 'terminal', outCaption: 'Runs', inCaption: 'Done', grow: 0.8, min: 150,
    info: { what: 'You, in the project root, logged in to Cloud Foundry with the correct org and space, after <code>npm add @cap-js/hana</code> (or <code>cds add hana</code>).',
      like: 'A builder handing the plans to the site crew.',
      capire: 'SAP HANA Cloud is supported as the CAP standard database and recommended for productive use with full support for schema evolution and multitenancy.', href: H } },
  { id: 'build', kind: 'service', title: 'cds build', sub: '--for hana', grow: 1.3,
    info: { what: 'Generates all deployable HDI artifacts into <code>gen/db</code>, from your CDS models, your <code>.csv</code> files and your own files in <code>db/src</code>.',
      like: 'Turning the architect\'s drawing into the parts list the crew works from.',
      capire: 'Use <code>cds build</code> to generate all necessary deployable HDI artifacts.', href: `${H}#running-cds-build` },
    stations: [
      { id: 'compile', title: 'compile', code: 'CDS to HDI files', does: 'Entities to .hdbtable, views to .hdbview',
        info: { what: 'Each entity becomes an <code>.hdbtable</code>, each view or projection an <code>.hdbview</code>, CSV content an <code>.hdbtabledata</code>, plus constraints and technical files.',
          like: 'One parts sheet per piece of furniture.',
          capire: 'As we see from the log output <code>cds build</code> generates these deployment artifacts as expected by HDI, based on CDS models and .csv files provided in your projects:', href: `${H}#generated-hdi-artifacts` } },
      { id: 'src', title: 'db/src', code: 'copied as is', does: 'Copies your native files over',
        info: { what: 'Native SAP HANA files you put into <code>db/src</code>, like an <code>.hdbindex</code>, <code>.hdbtable</code> or <code>.hdbsynonym</code>. They stay untouched and are copied to <code>gen/db/src</code>.',
          like: 'Custom-made parts you bring yourself; the crew uses them as they are.',
          capire: 'This folder stays untouched during the <code>cds</code> build and the content is copied over to the <code>gen/db/src</code> folder during the build.', href: `${HN}#create-native-sap-hana-objects` } },
    ] },
  { id: 'deploy', kind: 'service', title: 'cds deploy', sub: '--to hana', grow: 1.05,
    info: { what: 'Deploys just the database parts to SAP HANA. The server application still runs locally and connects to the remote database, for fast development roundtrips.',
      like: 'The crew that installs the parts on site.',
      capire: '<code>cds deploy</code> lets you deploy <em>just the database parts</em> of the project to an SAP HANA instance.', href: `${H}#cds-deploy-hana` },
    stations: [
      { id: 'hdi', title: '@sap/hdi-deploy', code: 'HDI deployer', does: 'Deploys the files into the container',
        info: { what: 'Creates a Cloud Foundry service of type <code>hdi-shared</code>, which creates an HDI container, and starts <code>@sap/hdi-deploy</code> locally.',
          like: 'Installing every part from the list in the right room.',
          capire: 'An HDI deployment by default never deletes artifacts. So, if you remove an entity or CSV files, the respective tables, and content remain in the database.', href: `${H}#undeploying-artifacts` } },
    ] },
  { id: 'db', kind: 'db', title: 'SAP HANA Cloud', sub: 'HDI container', grow: 1.8, min: 290, inCaption: 'Artifacts in', outCaption: 'Deployed',
    info: { what: 'Your HDI container: a database schema controlled by HDI.', like: 'The building, with its rooms.',
      capire: 'An HDI container is a database schema controlled by HDI.', href: `${HN}#introduction` },
    table: { name: 'objects', key: 'object', columns: ['object', 'type'], rows: [],
      info: { what: 'The database objects in the container, with their database names: plain names are upper case, with dots replaced by underscores.', like: 'The room list of the building.' } } },
];

/* ---------- the simulation ---------- */

function simulate(v) {
  const name = String(v.name ?? '').trim();
  if (!/^[A-Za-z]\w*(\.[A-Za-z]\w*){2,4}$/.test(name)) throw new LabError('Write the entity name as namespace.Context.Entity with plain identifiers, like data.model.Bookshop.Books.');
  if (!['none', 'exists', 'skip', 'journal'].includes(v.ann) || !['build', 'deploy'].includes(v.run)) throw new LabError('Pick one of the options offered.');
  v = { ...v, name };
  const { ent } = split(name);
  const N = plain(name), VIEW = plain(`CatalogService.${ent}`);
  const IDX = `${name.replace(/\./g, '_')}_title_index`;
  if (v.removed && (v.ann !== 'none' || v.native)) throw new LabError('For a removed entity, keep "no annotation" and no native file: the picture shows what stays from an earlier deployment.');
  if (v.native && v.ann === 'none') throw new LabError(`db/src would define ${N} while the build also generates ${name}.hdbtable for the same table. To use a native table, add @cds.persistence.exists to the entity, so it acts as a facade.`);
  if (v.native && v.ann !== 'exists') throw new LabError('A native table for this entity goes with @cds.persistence.exists, which tells CDS the object already exists.');
  if (v.index && (v.ann === 'skip' || v.removed)) throw new LabError('The index would point to a table that isn\'t in the database. Not modelled here.');
  if (v.index && v.ann === 'exists' && !v.native) throw new LabError('The index needs the table: add the native table in db/src too.');

  const code = { model: modelFor(v), src: srcFor(v) };
  const files = [], container = [], fresh = [];
  if (!v.removed) {
    if (v.ann === 'none') files.push(`gen/db/src/gen/${name}.hdbtable`);
    if (v.ann === 'journal') files.push(`gen/db/src/gen/${name}.hdbmigrationtable`, 'last-dev/csn.json');
    if (v.view && v.ann !== 'skip') files.push(`gen/db/src/gen/CatalogService.${ent}.hdbview`);
  }
  const copied = [];
  if (v.native) copied.push(`gen/db/src/${N}.hdbtable`);
  if (v.index) copied.push(`gen/db/src/${name}.hdbindex`);

  const S = [];
  const prev = v.removed ? [{ object: N, type: 'table' }, ...(v.view ? [{ object: VIEW, type: 'view' }] : [])] : [];
  const T = (rows = prev, x = {}) => ({ db: { rows, ...x } });
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code, v });
  const cmd = v.run === 'build' ? 'cds build --for hana' : 'cds deploy --to hana';
  const g0 = { dev: { title: 'Ran', meta: 'terminal', lines: [cmd] } };

  S.push({ at: 'dev', token: { title: cmd, meta: 'project root', pill: v.run === 'build' ? 'cds build' : 'cds deploy', lines: [cmd, ...(v.run === 'deploy' ? ['(runs cds build first)'] : [])] }, tables: T(), file: 'model', code: [],
    cap: v.run === 'build'
      ? 'You run <code>cds build --for hana</code>. Deployment to SAP HANA is done via the SAP HANA Deployment Infrastructure (HDI), and the build generates the artifacts HDI expects.'
      : `You run <code>cds deploy --to hana</code>. It executes <code>cds build</code> and also resolves binding information.${v.removed ? ' Your container already holds objects from an earlier deployment.' : ''}`,
    simple: v.run === 'build' ? 'You ask CAP to prepare the database files.' : 'You ask CAP to prepare the database files and put them into SAP HANA.' });

  const annNote = { none: `${ent} becomes ${ent}.hdbtable`, journal: 'hdbmigrationtable', exists: 'Nothing for the facade', skip: 'Left out, also the view' }[v.ann];
  const compileCap = v.removed
    ? `The entity is no longer in the model, so the build generates nothing for it${v.view ? ', and no view either' : ''}.`
    : {
      none: `The entity <code>${name}</code> becomes <code>${name}.hdbtable</code>${v.view ? `, and the projection in CatalogService becomes <code>CatalogService.${ent}.hdbview</code>` : ''}. Its database name is the plain name: upper case, dots replaced by underscores, <code>${N}</code>.`,
      journal: `<code>@cds.persistence.journal</code> makes the build generate <code>${name}.hdbmigrationtable</code> instead of an <code>.hdbtable</code>, and <code>last-dev/csn.json</code> representing the model state of the last build. Both are source files and must be checked into version control.${v.view ? ' The projection still becomes an <code>.hdbview</code>.' : ''}`,
      exists: `<code>@cds.persistence.exists</code> tells CDS that this object already exists on the database and must not be generated. No <code>.hdbtable</code> is written: the entity is a <em>facade entity</em>.${v.view ? ' The annotation isn\'t propagated, so the projection on the facade still becomes an <code>.hdbview</code>.' : ''}`,
      skip: `<code>@cds.persistence.skip</code> denotes that the artifact isn't available in the database. Nothing is generated${v.view ? '; as the annotation is propagated, the projection doesn\'t become part of the database schema either' : ''}.`,
    }[v.ann];
  S.push({ at: 'compile', token: { title: 'Generated', meta: 'gen/db/src/gen', pill: 'compile', lines: files.length ? files.map((f) => f.replace('gen/db/src/gen/', '')) : ['nothing for this entity'] }, ghosts: g0,
    notes: { compile: v.removed ? 'Entity gone' : annNote }, dim: files.length ? [] : ['compile'], tables: T(), file: 'model', code: v.removed ? ['was removed'] : [v.ann === 'none' ? `entity ${ent} {` : `@cds.persistence.${v.ann}`, ...(v.view ? ['as projection on'] : [])],
    cap: compileCap,
    simple: files.length ? 'CAP writes a building plan for each table and view.' : 'CAP writes no building plan for this entity.' });

  S.push({ at: 'src', token: { title: 'db/src', meta: copied.length ? 'copied' : 'empty', pill: 'copy', lines: copied.length ? copied.map((f) => f.replace('gen/db/src/', '')) : ['no native files'] }, ghosts: g0,
    notes: { src: copied.length ? `${copied.length} file${copied.length > 1 ? 's' : ''} copied` : 'Nothing to copy' }, dim: copied.length ? [] : ['src'], tables: T(), file: 'src', code: copied.length ? [v.native ? 'COLUMN TABLE' : 'INDEX'] : [],
    cap: copied.length
      ? `Your own files in <code>db/src</code> are copied to <code>gen/db/src</code> unchanged${v.native ? `: the native <code>${N}.hdbtable</code>, whose name and columns match the facade entity after the CDS-to-DB name mapping` : ''}${v.index ? `${v.native ? ', and ' : ': '}the custom <code>${name}.hdbindex</code>` : ''}. Use folder <code>db/src</code> because <code>src</code> is HDI's default source folder.`
      : 'There are no native SAP HANA files in <code>db/src</code>, so nothing is copied.',
    simple: copied.length ? 'Your own hand-made plans are added unchanged.' : 'You have no hand-made plans to add.' });

  const all = [...files, ...copied].filter((f) => !f.startsWith('last-dev'));
  if (v.run === 'build') {
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'wrote output to', meta: '[cds] - done', pill: 'done', lines: ['gen/db/package.json', 'gen/db/src/gen/.hdiconfig', ...[...files, ...copied]] }, ghosts: g0,
      tables: T(), file: 'model', code: [],
      cap: 'The build is done and lists the files it wrote, among them the technical files HDI needs, like <code>.hdiconfig</code>. Nothing is in the database yet: that takes a deployment, with <code>cds deploy --to hana</code> or as part of deploying the whole app.',
      simple: 'The plans are ready, but nothing is built in the database yet.' });
    return out(`Built: ${files.length + copied.length} file${files.length + copied.length === 1 ? '' : 's'} for this model`);
  }

  const rows = prev.map((r) => ({ ...r }));
  const add = (object, type) => { if (!rows.some((r) => r.object === object)) { rows.push({ object, type }); fresh.push(object); } };
  if (v.native) add(N, 'table (native)');
  if (!v.removed && v.ann === 'none') add(N, 'table');
  if (!v.removed && v.ann === 'journal') add(N, 'table (migration)');
  if (!v.removed && v.view && v.ann !== 'skip') add(VIEW, 'view');
  if (v.index) add(IDX, 'index');
  const struck = v.removed && v.view ? [VIEW] : [];
  const hdiCap = v.removed
    ? `HDI deploys the new state. <code>db/undeploy.json</code>, which <code>cds add hana</code> creates, allows removing generated views, so ${v.view ? `<code>${VIEW}</code> is undeployed. But ` : ''}an HDI deployment by default never deletes artifacts: the table <code>${N}</code> and its content remain. Never have entries for tables in <code>undeploy.json</code>, as this leads to data loss.`
    : `<code>cds deploy</code> creates a Cloud Foundry service of type <code>hdi-shared</code>, which creates an HDI container, and starts <code>@sap/hdi-deploy</code> locally. The deployer creates ${rows.length ? rows.map((r) => `<code>${r.object}</code>`).join(', ') : 'nothing new'}.${v.ann === 'exists' && !v.native ? ` For the facade, CDS assumes <code>${N}</code> already exists on the database; nothing in this deployment creates it.` : ''}${v.ann === 'skip' ? ' The skipped entity isn\'t in the database: it\'s eventually implemented by custom code.' : ''}`;
  S.push({ at: 'db', token: { title: 'HDI deploy', meta: 'container', pill: 'deploy', lines: all.length ? all.map((f) => f.split('/').at(-1)) : ['no artifacts for this entity'] }, ghosts: g0, active: ['hdi'],
    tables: T(rows, { fresh, struck }), file: v.removed ? 'undeploy' : 'model', code: v.removed ? ['"src/gen/**/*.hdbview"'] : [],
    cap: hdiCap,
    simple: v.removed ? 'The old view is taken down, but the old table stays, with its data, so nothing is lost by accident.' : 'SAP HANA now has the tables and views from the plans.' });
  S.push({ at: 'dev:back', token: { title: '.cdsrc-private.json', meta: 'binding stored', pill: 'binding', lines: ['[hybrid] profile:', 'HANA credentials', 'cds watch --profile hybrid'] }, ghosts: { ...g0, db: { title: 'Deployed', meta: 'HDI container', lines: [`${rows.length - struck.length} object${rows.length - struck.length === 1 ? '' : 's'}`] } },
    tables: T(rows.filter((r) => !struck.includes(r.object))), file: 'model', code: [],
    cap: 'The binding information is stored with profile <code>hybrid</code> in <code>.cdsrc-private.json</code>. With it, <code>cds watch --profile hybrid</code> fetches the SAP HANA credentials at runtime, and your locally running server connects to the database in the cloud.',
    simple: 'CAP remembers how to reach the database, so your app on your laptop can use it.' });

  const outcome = v.removed ? (v.view ? 'Deployed: table stays, view undeployed' : 'Deployed: table stays')
    : { none: 'Deployed: table generated', journal: 'Deployed: migration table generated', exists: v.native ? 'Deployed: native table behind a facade' : 'Deployed: nothing generated for the facade', skip: 'Deployed: entity not in the database' }[v.ann];
  return out(outcome);
}

/* ---------- presets and buttons ---------- */

const DEFAULTS = { name: 'data.model.Bookshop.Books', ann: 'none', view: true, native: false, index: false, removed: false, run: 'deploy' };
const PRESETS = [
  { label: 'Generated table and view', values: {}, expect: 'Deployed: table generated', note: 'Entities become .hdbtable, projections .hdbview.' },
  { label: 'Only cds build', values: { run: 'build' }, expect: 'Built: 2 files for this model', note: 'The build writes files to gen/db; nothing is deployed.' },
  { label: 'Custom index in db/src', values: { index: true }, expect: 'Deployed: table generated', note: 'Your .hdbindex is copied to gen/db/src and deployed.' },
  { label: 'Native table, facade entity', values: { ann: 'exists', native: true }, expect: 'Deployed: native table behind a facade', note: '@cds.persistence.exists: CDS generates no table; the native one is used.' },
  { label: 'Facade without the native file', values: { ann: 'exists' }, expect: 'Deployed: nothing generated for the facade', note: 'CDS assumes the object already exists.' },
  { label: '@cds.persistence.journal', values: { ann: 'journal' }, expect: 'Deployed: migration table generated', note: '.hdbmigrationtable plus last-dev/csn.json, both source files.' },
  { label: '@cds.persistence.skip', values: { ann: 'skip' }, expect: 'Deployed: entity not in the database', note: 'Skip is propagated: the projection is left out too.' },
  { label: 'Entity removed later', values: { removed: true }, expect: 'Deployed: table stays, view undeployed', note: 'HDI never deletes artifacts by default; undeploy.json allows views.' },
];
const BUTTONS = { gen: {}, index: { index: true }, native: { ann: 'exists', native: true }, journal: { ann: 'journal' }, removed: { removed: true } };

function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'Table objects, scrolls sideways');
    t.before(w);
    w.appendChild(t);
  });
}

export function mountHana(stage) {
  const host = stage.querySelector('#hn-flow');
  const choices = stage.querySelector('#hn-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'cds build and cds deploy turning a CDS model and native files into objects in an HDI container' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.gen;
  const code = codePanel(stage.querySelector('#hn-code'), [
    { id: 'model', label: 'db/schema.cds', lang: 'cds', code: S.gen.code.model },
    { id: 'src', label: 'db/src', lang: 'sql', code: S.gen.code.src },
    { id: 'undeploy', label: 'db/undeploy.json', lang: 'js', code: UNDEPLOY },
  ], { label: 'CDS model, native files and undeploy.json' });
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'HANA build and deploy' });
  const load = (r) => {
    code.setCode('model', r.code.model);
    code.setCode('src', r.code.src);
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Annotate the entity, add native files, build or deploy',
    intro: 'Name the entity, pick a persistence annotation, add native files to <code>db/src</code>, and choose build or deploy. The generated files and the container\'s objects follow.',
    fields: [
      { id: 'name', label: 'Entity', type: 'text', hint: 'namespace.Context.Entity' },
      { id: 'ann', label: 'Annotation', type: 'select', options: [['none', 'none'], ['exists', '@cds.persistence.exists'], ['skip', '@cds.persistence.skip'], ['journal', '@cds.persistence.journal']] },
      { id: 'run', label: 'Command', type: 'select', options: [['deploy', 'cds deploy --to hana'], ['build', 'cds build --for hana']] },
      { id: 'view', label: 'CatalogService has a projection on it', type: 'toggle' },
      { id: 'native', label: 'db/src has a native .hdbtable for it', type: 'toggle' },
      { id: 'index', label: 'db/src has a custom .hdbindex on the_title', type: 'toggle' },
      { id: 'removed', label: 'The entity was deployed before and is now removed', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'hn-facade', title: 'Use the existing table',
        task: 'Your team already has <code>DATA_MODEL_BOOKSHOP_BOOKS</code> as a native table in <code>db/src</code>. Make the entity use it instead of generating its own.',
        start: { native: true, ann: 'none' },
        outcome: 'Deployed: native table behind a facade',
        check: (v) => (v.native ? true : 'Keep the native table in db/src.'),
        hint: 'Which annotation tells CDS the object already exists?',
        solution: { native: true, ann: 'exists' },
        done: 'capire: add the annotation <code>@cds.persistence.exists</code> to tell CDS that this object already exists on the database and must not be generated.' },
      { id: 'hn-index', title: 'Speed up title searches',
        task: 'Add an index on <code>the_title</code> to the generated table, the way capire shows for custom HDI artifacts.',
        start: {},
        outcome: 'Deployed: table generated',
        check: (v) => (v.index ? true : 'Add the custom index file.'),
        hint: 'Custom HDI artifacts go into db/src.',
        solution: { index: true },
        done: 'capire: in addition to the generated HDI artifacts, you can add custom ones by adding according files to folder <code>db/src</code>.' },
      { id: 'hn-large', title: 'A table with lots of data',
        task: 'Books will hold a large data volume. Have this entity deployed with explicit migration versions instead of table copies.',
        start: {},
        outcome: 'Deployed: migration table generated',
        hint: 'One annotation switches an entity to .hdbmigrationtable.',
        solution: { ann: 'journal' },
        done: 'capire explains that the Migration Table artifact type uses explicit versioning and migration tasks, which saves the cost of an internal table-copy operation. Stick to .hdbtable during (early) development.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="gen"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>cds build --for hana</code> generate for an entity?', options: ['An .hdbtable file', 'A CREATE TABLE statement run at startup', 'A CSV file'], answer: 0,
      why: 'cds build generates HDI artifacts: <code>.hdbtable</code> files for entities, <code>.hdbview</code> files for views and projections, and more.' },
    { q: 'You remove an entity and redeploy. What happens to its table in SAP HANA?', options: ['It\'s dropped', 'It and its content remain'], answer: 1,
      why: 'An HDI deployment by default never deletes artifacts. Never put tables into undeploy.json, as this leads to data loss.' },
    { q: 'Which annotation turns an entity into a facade for an existing database object?', options: ['@cds.persistence.skip', '@cds.persistence.exists', '@cds.persistence.journal'], answer: 1,
      why: '<code>@cds.persistence.exists</code> tells CDS that the object already exists on the database and must not be generated.' },
    { q: 'What database name does the plain entity <code>data.model.Bookshop.Books</code> map to?', options: ['DATA_MODEL_BOOKSHOP_BOOKS', 'data.model::Bookshop.Books', 'Books'], answer: 0,
      why: 'With plain names, the database name is converted to uppercase and all dots are replaced by underscores.' },
    { q: 'A facade entity stands for an existing calculation view. What do you add next to <code>@cds.persistence.exists</code>?', options: ['@cds.persistence.calcview', '@cds.persistence.udf', 'Nothing else'], answer: 0,
      why: '<code>@cds.persistence.calcview</code> is the hint for a calculation view, <code>@cds.persistence.udf</code> for a user-defined function; parameters are then rendered as <code>PLACEHOLDER."$$name$$"</code> or as ordinary parameters.' },
    { q: 'By default, what SQL type does <code>cds</code> map a UUID to?', options: ['VARBINARY(16)', 'nvarchar(36)', 'BIGINT'], answer: 1,
      why: 'capire: by default, <code>cds</code> maps UUIDs to <code>nvarchar(36)</code> in SQL databases, in line with SAP HANA\'s recommendation to avoid handling binary arrays on the client side.' },
    { q: 'You shorten <code>String(100)</code> to <code>String(50)</code> on a <code>@cds.persistence.journal</code> entity. What does <code>cds build</code> do with <code>"enable-drop"</code> at its default?', options: ['Renders the DROP and ADD as comments for manual resolution', 'Drops and re-adds the column right away'], answer: 0,
      why: 'The default of <code>"enable-drop"</code> is <code>false</code>: changes that would lose data are only added as comments starting with <code>&gt;&gt;&gt;&gt;</code>, and <code>cds build</code> fails until you resolve them.' },
  ], { href: H });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
