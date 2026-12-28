// Scene: extending a SaaS application. An extension developer pushes an extension project
// with cds push; cds build validates the provider's restrictions locally, the MTX sidecar's
// ExtensibilityService stores it, and the tenant model is recompiled and deployed, which adds
// columns to the tenant's tables. Removing or retyping activated elements is rejected locally.
// Model: capire guides/extensibility/customization (XTravels sample) and
// guides/multitenancy/mtxs (ExtensibilityService, extension restrictions, extension lifecycle).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const EX = 'https://cap.cloud.sap/docs/guides/extensibility/customization';
const MTXS = 'https://cap.cloud.sap/docs/guides/multitenancy/mtxs';

const EXT_COLS = ['x_priority', 'x_CostCenter_code', 'x_region', 'priority'];
const TRAVELS = [
  { ID: 1, Description: 'Sample travel A', x_priority: 'medium', x_CostCenter_code: 'TRAVEL', x_region: null, priority: null },
  { ID: 2, Description: 'Sample travel B', x_priority: 'medium', x_CostCenter_code: 'TRAVEL', x_region: null, priority: null },
];
const FIELD_CDL = {
  x_priority: (t) => `  x_priority   : ${t === 'Integer' ? 'Integer' : "String enum {high; medium; low} default 'medium'"};`,
  x_CostCenter: () => "  x_CostCenter : Association to x_CostCenters default 'TRAVEL';",
  x_region: () => '  x_region     : String;',
  priority: () => '  priority     : String;',
};
const COL_OF = { x_priority: 'x_priority', x_CostCenter: 'x_CostCenter_code', x_region: 'x_region', priority: 'priority' };

function extFor(fields, ann = 'none', type = 'String') {
  const n = fields.length;
  return `namespace x_travels.ext; // for new entities like x_CostCenters below
using { sap, sap.capire.travels.Travels } from '@capire/xtravels';
extend Travels with { // ${n} new field${n === 1 ? '' : 's'}....
${fields.map((f) => FIELD_CDL[f](type)).join('\n')}
}
entity x_CostCenters : sap.common.CodeList { // Value Help
  key code : String(10);
}${ann !== 'none' ? `\nannotate Travels:${fields[0]} with ${ann === '@title' ? "@title: 'Priority'" : ann};` : ''}`;
}
const allowFor = (prefix, newFields) => `{
  "cds": {
    "requires": {
      "cds.xt.ExtensibilityService": {
        "element-prefix": ["${prefix}"],
        "extension-allowlist": [
          {
            "for": ["sap.capire.travels"],
            "kind": "entity",
            "new-fields": ${newFields}
          },
          {
            "for": ["TravelService"],
            "new-entities": 2
          },
          {
            "for": ["x_travels.ext"],
            "kind": "entity",
            "new-fields": 0
          }
        ]
      }
    }
  }
}`;

const ACTORS = [
  { id: 'dev', kind: 'app', title: 'Your terminal', sub: 'xtravels-ext project', outCaption: 'Runs cds push', inCaption: 'Sees the result', grow: 1.1, min: 210,
    info: { what: 'An extension developer of the SaaS customer, working in a standard CAP project that extends the subscribed application.',
      like: 'A tenant of a furnished flat, sending in plans for an extra shelf.' } },
  { id: 'proj', kind: 'service', title: 'Extension project', sub: 'cds build', grow: 1.2,
    info: { what: 'Your local extension project. <code>cds push</code> runs a <code>cds build</code> on it automatically.', like: 'The tenant\'s own drawing desk.' },
    stations: [
      { id: 'build', title: 'cds build', code: 'compile + validate', does: 'Checks most restrictions locally',
        info: { what: 'Compiles the extension model and validates the constraints defined by the SaaS application, for example whether the entities are extendable. A failure aborts the push.',
          like: 'Checking the plans against the house rules before posting them.',
          capire: '<code>cds build</code> compiles the extension model and validates the constraints defined by the SaaS application, for example, it checks if the entities are extendable. It fails if there are compilation or validation errors, which also aborts <code>cds push</code>.', href: `${EX}#push-extension` } },
    ] },
  { id: 'mtx', kind: 'service', title: 'MTX sidecar', sub: 'localhost:4005', grow: 2.2,
    info: { what: 'The SaaS app\'s sidecar running the MTX services. It stores extensions per tenant and deploys the recompiled tenant model.',
      like: 'The building management office.',
      capire: 'The <em>ExtensibilityService</em> allows to add and activate tenant-specific extensions at runtime.', href: `${MTXS}#extensibilityservice` },
    stations: [
      { id: 'ext', title: 'ExtensibilityService', code: '/-/cds/extensibility', does: 'Stores the extension for the tenant',
        info: { what: 'Receives the pushed extension. It needs the role <code>cds.ExtensionDeveloper</code>, which is tenant-scoped: the extension goes to the user\'s own tenant.',
          like: 'The clerk who files the approved plans under your flat number.',
          capire: '<code>cds.ExtensionDeveloper</code>: reading the base model and pushing, activating, and deleting a tenant\'s own extensions. This is the role that <code>cds pull</code> and <code>cds push</code> require. It is <strong>tenant-scoped</strong>.', href: `${MTXS}#roles` } },
      { id: 'deploy', title: 'activation', code: 'recompile + deploy', does: 'Recompiles and deploys the tenant model',
        info: { what: 'Every push recompiles the whole tenant model from the base plus all active extensions and deploys it. New fields become new columns; defaults fill existing rows.',
          like: 'The workers who build the shelf, in your flat only.',
          capire: 'Every push, update, or delete recompiles the whole tenant model and deploys it. There is no per-element step: the database gets whatever the recompiled model yields. Restriction violations and incompatible schema changes fail with <code>422</code> and roll back.', href: `${MTXS}#activation` } },
    ] },
  { id: 'db', kind: 'db', title: 'Tenant database', sub: 'test tenant t1-ext', grow: 1.6, min: 270, inCaption: 'DDL in', outCaption: 'Done',
    info: { what: 'The database of the tenant the developer belongs to. Other tenants of the same SaaS app don\'t see the extension.', like: 'Your own flat.' },
    table: { name: 'Travels', key: 'ID', columns: ['ID', 'Description', ...EXT_COLS], rows: TRAVELS,
      info: { what: 'The tenant\'s Travels table. Extension fields appear as new columns once activated.', like: 'The wall where the new shelf goes.' } } },
];

// hide extension columns that the current state doesn't have
function hideCols(flow) {
  const set = flow.set.bind(flow);
  flow.set = (st) => {
    set(st);
    const shown = st.tables?.db?.cols || [];
    const t = flow.host.querySelector('[data-table="db"] table');
    if (!t) return;
    const all = ['ID', 'Description', ...EXT_COLS];
    t.querySelectorAll('tr').forEach((tr) => {
      [...tr.children].forEach((cell, i) => { if (cell.colSpan > 1) return; cell.hidden = i > 1 && !shown.includes(all[i]); });
    });
  };
}

const BLOCKED = ['@restrict', '@requires', '@readonly', '@mandatory', '@assert.*', '@cds.persistence.*'];
const TENANT = { bob: 't1-ext', carol: 't1', alice: 't1' };

function simulate(o) {
  const fields = String(o.fields ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!fields.length) throw new LabError('Add at least one field, like x_priority.');
  const unknown = fields.filter((f) => !FIELD_CDL[f]);
  if (unknown.length) throw new LabError(`This simulation knows the fields x_priority, x_CostCenter, x_region and priority, not ${unknown.join(', ')}.`);
  if (new Set(fields).size !== fields.length) throw new LabError('Each field once, please.');
  const limit = Number(o.newFields);
  if (!Number.isInteger(limit) || limit < 0 || limit > 9) throw new LabError('Give new-fields as a whole number from 0 to 9.');
  const prefix = String(o.prefix ?? '').trim();
  if (!/^[A-Za-z_]+$/.test(prefix)) throw new LabError('Give the element prefix as letters and underscores, like x_.');
  if (o.change !== 'add' && (!fields.includes('x_priority') || !fields.includes('x_CostCenter'))) throw new LabError('Removing or retyping starts from an activated extension with x_priority and x_CostCenter. Keep both in the field list.');
  const type = o.change === 'retype' ? 'Integer' : 'String';
  const pushed = o.change === 'shrink' ? fields.filter((f) => f !== 'x_CostCenter') : fields;
  const files = { ext: extFor(pushed, o.ann, type), allow: allowFor(prefix, limit) };
  const tenant = TENANT[o.user];
  const before = o.change === 'add' ? [] : ['x_priority', 'x_CostCenter_code'];
  const T = (cols = before, x = {}) => ({ db: { rows: TRAVELS, cols, ...x } });
  const steps = [];
  const cmd = { title: 'command', meta: 'terminal', pill: 'cds push', lines: ['cds push --to', `http://localhost:4005 -u ${o.user}:`, o.change === 'add' ? `${pushed.length} new field${pushed.length === 1 ? '' : 's'} on Travels` : o.change === 'shrink' ? 'again, without x_CostCenter' : 'again, x_priority : Integer'], em: [2] };
  const g = { dev: { ...cmd, title: 'Ran' } };
  steps.push({ at: 'dev', token: cmd, tables: T(), file: 'ext', code: ['extend Travels with'],
    cap: `${o.user} pushes the extension: <code>cds push --to http://localhost:4005 -u ${o.user}:</code>. ${o.user === 'bob' ? 'In capire\'s local setup, bob\'s pushes go to the test tenant <code>t1-ext</code>.' : o.user === 'carol' ? 'In capire\'s local setup, carol\'s pushes go to the production tenant <code>t1</code>.' : 'alice is a pre-defined mock user of tenant t1 with the role <code>admin</code> only.'}`,
    simple: o.change === 'add' ? 'The developer sends in plans for new fields.' : o.change === 'shrink' ? 'The developer sends in plans that take a field away again.' : 'The developer sends in plans that change a field\'s type.' });

  // local build: prefix, limits, annotations
  const noPrefix = pushed.filter((f) => !f.startsWith(prefix));
  const tooMany = pushed.length > limit;
  const blocked = o.ann !== 'none' && BLOCKED.includes(o.ann);
  if (noPrefix.length || tooMany || blocked) {
    const why = noPrefix.length ? `${noPrefix.map((f) => `<code>${f}</code>`).join(', ')} doesn't start with the element prefix <code>${prefix}</code>` : tooMany ? `${pushed.length} new fields on <code>sap.capire.travels.Travels</code>, but <code>new-fields</code> allows ${limit}` : `<code>${o.ann}</code> is blocked by default because it affects the persistence or security`;
    steps.push({ at: 'build', token: { title: 'cds build', meta: 'validation', pill: 'error', lines: [noPrefix.length ? `prefix: ${prefix} required` : tooMany ? `new-fields: ${pushed.length} > ${limit}` : `annotation ${o.ann} blocked`] }, ghosts: g, notes: { build: 'Fails' }, tables: T(), file: 'allow', code: [noPrefix.length ? '"element-prefix"' : tooMany ? '"new-fields": ' + limit : '"extension-allowlist"'],
      cap: `<code>cds build</code> validates the provider's restrictions locally: ${why}. The build fails, which also aborts <code>cds push</code>.`, simple: 'The plans break a house rule, so they are never sent.' });
    steps.push({ at: 'dev:back', route: 'direct', token: { title: 'terminal', meta: 'aborted', pill: 'aborted', lines: ['cds build failed', 'cds push aborted'] }, ghosts: g, dim: ['ext', 'deploy'], notes: { ext: 'Not run', deploy: 'Not run' }, tables: T(), file: 'allow', code: [],
      cap: 'Nothing reached the sidecar, and the tenant is unchanged. Most checks happen at design time.', simple: 'Nothing changed in the flat.' });
    return { steps, outcome: 'Build failed', files, tone: 'fail' };
  }
  steps.push({ at: 'build', token: { title: 'cds build', meta: 'validation', pill: 'ok', lines: [`prefix ${prefix}: ok`, `new fields ${pushed.length} of ${limit}`, o.ann === '@title' ? '@title: allowed' : 'no blocked annotations'] }, ghosts: g, notes: { build: 'Passes' }, tables: T(), file: 'allow', code: [`"new-fields": ${limit}`],
    cap: `The build compiles the extension and checks it: every new element starts with <code>${prefix}</code>, and ${pushed.length} new field${pushed.length === 1 ? '' : 's'} on <code>sap.capire.travels</code> entities stay within <code>new-fields: ${limit}</code>.`, simple: 'The plans follow the house rules.' });

  if (o.user === 'alice') {
    steps.push({ at: 'ext', token: { title: 'ExtensibilityService', meta: 'role check', pill: 'Forbidden', lines: ['needs cds.ExtensionDeveloper', 'alice has: admin'] }, ghosts: g, notes: { ext: 'Fails: role missing' }, tables: T(), file: 'ext', code: [],
      cap: 'The ExtensibilityService needs <code>cds.ExtensionDeveloper</code>, the role that <code>cds pull</code> and <code>cds push</code> require. alice only has <code>admin</code>.', simple: 'Only the tenant\'s appointed developers may file plans.' });
    steps.push({ at: 'dev:back', route: 'direct', token: { title: 'terminal', meta: 'rejected', pill: 'Forbidden', lines: ['push rejected:', 'missing cds.ExtensionDeveloper'] }, ghosts: g, dim: ['deploy'], notes: { deploy: 'Not run' }, tables: T(), file: 'ext', code: [],
      cap: 'The push is rejected; the tenant is unchanged.', simple: 'The plans are sent back unfiled.' });
    return { steps, outcome: 'Forbidden', files, tone: 'fail' };
  }
  steps.push({ at: 'ext', token: { title: 'ExtensibilityService', meta: tenant, pill: 'stored', lines: [`tenant ${tenant}`, 'csn: [extension CSN]', `${o.user}: cds.ExtensionDeveloper`] }, ghosts: g, notes: { ext: `Stored for ${tenant}` }, tables: T(), file: 'ext', code: [],
    cap: `The ExtensibilityService receives the extension for tenant <code>${tenant}</code>. ${o.user} has <code>cds.ExtensionDeveloper</code>, which is tenant-scoped. Each extension is stored under a tag in <code>cds.xt.Extensions</code>; pushing the same tag replaces it.`,
    simple: `The office files the plans under flat ${tenant}.` });

  if (o.change !== 'add') {
    const why = o.change === 'shrink' ? 'Pushing the smaller version removes <code>x_CostCenter</code>. Locally, with <code>schema_evolution: \'auto\'</code>, dropping a column is lossy and not performed: <code>def-unsupported-element-drop</code>.' : 'Giving <code>x_priority</code> the new type <code>Integer</code> recompiles cleanly, but a different type is a lossy change that schema evolution doesn\'t support.';
    steps.push({ at: 'deploy', token: { title: 'activation', meta: 'schema evolution', pill: '422', lines: [o.change === 'shrink' ? 'drop column x_CostCenter_code' : 'x_priority: String → Integer', '→ 422, rolled back'] }, ghosts: g, notes: { ext: 'Stored', deploy: 'Fails: 422' }, tables: T(), file: 'ext', code: [o.change === 'retype' ? 'x_priority   : Integer' : 'extend Travels with'],
      cap: `The whole tenant model is recompiled and deployed. ${why} The deployment fails with <code>422</code> and rolls back.`, simple: 'Taking away or reshaping something already built isn\'t allowed here, so nothing changes.' });
    steps.push({ at: 'dev:back', token: { title: 'terminal', meta: '422', pill: '422', lines: ['422', 'rolled back'] }, ghosts: g, tables: T(), file: 'ext', code: [],
      cap: 'The tenant keeps its activated schema. On SAP HANA it would be different: a removed field drops its column and the data in it, and every type change is rejected.', simple: 'The flat stays as it was.' });
    return { steps, outcome: '422, rolled back', files, tone: 'fail' };
  }
  const cols = pushed.map((f) => COL_OF[f]);
  const ddl = pushed.map((f) => f === 'x_priority' ? "ADD COLUMN x_priority … DEFAULT 'medium'" : f === 'x_CostCenter' ? "ADD COLUMN x_CostCenter_code … DEFAULT 'TRAVEL'" : `ADD COLUMN ${COL_OF[f]} …`);
  steps.push({ at: 'deploy', token: { title: 'activation', meta: 'recompile', pill: 'deploy', lines: ['base model + extensions', ...ddl.map((d) => d.replace('ADD COLUMN ', '+ '))] }, ghosts: g, notes: { ext: 'Stored', deploy: 'Deploys tenant model' }, tables: T(), file: 'ext', code: pushed.includes('x_priority') ? ["default 'medium'"] : [],
    cap: 'Every push recompiles the whole tenant model from the base plus all active extensions and deploys it. New elements become new columns.', simple: 'The workers build what the plans say.' });
  steps.push({ at: 'db', token: { title: 'DDL', meta: tenant, pill: 'ALTER', lines: ['ALTER TABLE Travels', ...ddl] }, ghosts: g, active: ['deploy'], tables: T(cols, { cells: Object.fromEntries(TRAVELS.map((r) => [r.ID, cols])) }), file: 'ext', code: pushed.includes('x_priority') ? ["default 'medium'"] : [],
    cap: pushed.some((f) => f === 'x_priority' || f === 'x_CostCenter') ? 'The defaults are applied as <code>ADD COLUMN … DEFAULT …</code>, which also fills the column for every existing travel. A <code>default</code> on an association sets its foreign key, <code>x_CostCenter_code</code>.' : 'The new column is added. This simulated field has no <code>default</code>, so no value is filled in for existing travels.',
    simple: 'The new columns appear, already filled with sensible values.' });
  steps.push({ at: 'dev:back', token: { title: 'terminal', meta: 'done', pill: 'activated', lines: [`extension activated`, `in tenant ${tenant}`] }, ghosts: g, tables: T(cols), file: 'ext', code: [],
    cap: `The extension is active in tenant <code>${tenant}</code> only. ${tenant === 't1-ext' ? 'After all tests, verifications and approvals, the same push as carol activates it in production tenant <code>t1</code>.' : 'This is the production tenant.'}`, simple: 'The shelf is up, in this flat only.' });
  return { steps, outcome: `Activated in ${tenant}`, files, tone: 'ok' };
}

const DEF = { user: 'bob', fields: 'x_priority, x_CostCenter', newFields: 2, prefix: 'x_', ann: 'none', change: 'add' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  push: run({}),
  three: run({ fields: 'x_priority, x_CostCenter, x_region' }),
  prefix: run({ fields: 'priority' }),
  shrink: run({ change: 'shrink' }),
  alice: run({ user: 'alice' }),
};

export function mountExtendingSaas(stage) {
  return mountScene(stage, 'xs', {
    actors: ACTORS,
    label: 'cds push from an extension project to a tenant',
    files: [{ id: 'ext', label: 'app/extensions.cds', lang: 'cds', code: extFor(['x_priority', 'x_CostCenter']) }, { id: 'allow', label: 'mtx/sidecar/package.json', lang: 'js', code: allowFor('x_', 2) }],
    codeLabel: 'Extension and provider restrictions',
    scenarios: SCEN,
    afterFlow: hideCols,
    lab: {
      summary: 'Change the extension, the restrictions and who pushes',
      intro: 'Pick the fields to add to Travels, the provider\'s restrictions and who runs <code>cds push</code>, then run it. You can also push again after activation, removing or retyping a field.',
      fields: [
        { id: 'fields', label: 'New fields on Travels', type: 'text', hint: 'x_priority, x_CostCenter, x_region, priority' },
        { id: 'user', label: 'Pushed by', type: 'select', options: [['bob', 'bob, test tenant t1-ext'], ['carol', 'carol, production tenant t1'], ['alice', 'alice, admin only']] },
        { id: 'newFields', label: 'Provider: <code>new-fields</code>', type: 'number' },
        { id: 'prefix', label: 'Provider: <code>element-prefix</code>', type: 'text' },
        { id: 'ann', label: 'Annotate the first field with', type: 'select', options: [['none', 'nothing'], ['@title', "@title: 'Priority'"], ['@mandatory', '@mandatory'], ['@readonly', '@readonly']] },
        { id: 'change', label: 'Push', type: 'select', options: [['add', 'First activation'], ['shrink', 'Again, without x_CostCenter'], ['retype', 'Again, x_priority as Integer']] },
      ],
      defaults: DEF,
      presets: [
        { label: 'Push two fields', values: {}, expect: 'Activated in t1-ext', note: 'Within <code>new-fields: 2</code> and the <code>x_</code> prefix.' },
        { label: 'Three fields', values: { fields: 'x_priority, x_CostCenter, x_region' }, expect: 'Build failed', note: 'Only 2 new fields are allowed.' },
        { label: 'No prefix', values: { fields: 'priority' }, expect: 'Build failed', note: 'All new elements have to start with <code>x_</code>.' },
        { label: '@mandatory', values: { ann: '@mandatory' }, expect: 'Build failed', note: 'Blocked by default: it affects the persistence or security.' },
        { label: '@title', values: { ann: '@title' }, expect: 'Activated in t1-ext', note: 'UI annotations like <code>@title</code> aren\'t blocked.' },
        { label: 'carol to production', values: { user: 'carol' }, expect: 'Activated in t1', note: 'Same push, production tenant.' },
        { label: 'alice', values: { user: 'alice' }, expect: 'Forbidden', note: 'Needs <code>cds.ExtensionDeveloper</code>.' },
        { label: 'Remove a field locally', values: { change: 'shrink' }, expect: '422, rolled back', note: 'Dropping a column is lossy and not performed locally.' },
        { label: 'Retype a field', values: { change: 'retype' }, expect: '422, rolled back', note: 'A different type is a lossy change.' },
      ],
      challenges: [
        { id: 'xs-three', title: 'Make room for a third field',
          task: 'Push <code>x_priority, x_CostCenter, x_region</code> as bob and get it activated.',
          start: { fields: 'x_priority, x_CostCenter, x_region' }, outcome: 'Activated in t1-ext',
          check: (v) => (/x_region/.test(v.fields) && v.user === 'bob' ? true : 'Keep all three fields and bob.'),
          hint: 'The limit is the provider\'s, in the sidecar\'s <code>extension-allowlist</code>.', solution: { fields: 'x_priority, x_CostCenter, x_region', newFields: 3 },
          done: '<code>new-fields</code> specifies the maximum number of fields that can be added. The provider sets it in the sidecar\'s <code>extension-allowlist</code>.' },
        { id: 'xs-rename', title: 'Get priority through',
          task: 'The field <code>priority</code> fails the build. Change only the provider restrictions so that it gets activated.',
          start: { fields: 'priority' }, outcome: 'Activated in t1-ext',
          check: (v) => (v.fields.trim() === 'priority' ? true : 'Keep the field named priority.'),
          hint: 'Which restriction does the name break?', solution: { fields: 'priority', prefix: 'p' },
          done: '<code>element-prefix</code> restricts field names to a prefix. capire\'s provider uses <code>x_</code>: all new elements have to start with it, to avoid naming conflicts.' },
        { id: 'xs-prod', title: 'Activate it in production',
          task: 'alice is rejected. Without changing the extension or the restrictions, get the two fields activated in the production tenant <code>t1</code>.',
          start: { user: 'alice' }, outcome: 'Activated in t1',
          check: (v) => (v.fields.replace(/\s/g, '') === 'x_priority,x_CostCenter' && Number(v.newFields) === 2 && v.prefix.trim() === 'x_' ? true : 'Keep the extension and the provider restrictions as they are.'),
          hint: 'Which pre-defined mock user of tenant t1 has <code>cds.ExtensionDeveloper</code>?', solution: { user: 'carol' },
          done: 'In capire\'s local setup, carol\'s pushes go to the production tenant <code>t1</code>. <code>cds.ExtensionDeveloper</code> is the role that <code>cds pull</code> and <code>cds push</code> require, and it is tenant-scoped.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Where are most extension restrictions checked?', options: ['In the database', 'At design time, by cds build during cds push', 'In the browser'], answer: 1,
        why: '<code>cds push</code> automatically builds the extension project, checking most restrictions locally. Some checks, like limits across several projects, only happen at runtime.' },
      { q: 'Why does every existing travel show Priority medium after activation?', options: ['Test data was pushed', 'The default is applied as ADD COLUMN … DEFAULT', 'The UI fills it in'], answer: 1,
        why: 'Defaults are applied as <code>ADD COLUMN … DEFAULT …</code>, which also fills the column for every existing row. Files under <code>test/data/</code> never reach the tenant.' },
      { q: 'You push an extension again without a field that is already activated, on SQLite locally. What happens?', options: ['The column is dropped', '422, rolled back', 'Nothing, the field stays in the model'], answer: 1,
        why: 'Locally, dropping a column is lossy and not performed: the deployment fails and rolls back. On SAP HANA, the column and its data would be dropped.' },
    ],
    quizHref: EX,
  });
}

/* ----- mount: flow, player, code panel, scenario buttons, lab, quiz ----- */
function mountScene(stage, p, cfg) {
  const choices = stage.querySelector(`#${p}-choices`);
  const flow = new Flow(stage.querySelector(`#${p}-flow`), { actors: cfg.actors, label: cfg.label });
  const code = codePanel(stage.querySelector(`#${p}-code`), cfg.files, { label: cfg.codeLabel ?? 'Code' });
  const S = cfg.scenarios;
  const first = Object.keys(S)[0];
  let steps = S[first];
  flow.reserve(Object.values(S).flat());
  cfg.afterFlow?.(flow);

  const shownCode = Object.fromEntries(cfg.files.map((f) => [f.id, f.code]));
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.files) Object.entries(st.files).forEach(([id, c]) => { if (shownCode[id] !== c) { code.setCode(id, c); shownCode[id] = c; } });
    code.show(st.file || cfg.files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: cfg.hold ?? 2800, name: cfg.label });
  const pick = (k) => {
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sc === k)));
    steps = S[k];
    flow.state = null;
    player.setSteps(caps());
  };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    pick(b.dataset.sc);
    if (!reducedMotion()) player.play();
  });
  if (cfg.lab) {
    mountLab(stage, {
      ...cfg.lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        if (r.files) r.steps.forEach((st) => { st.files = r.files; });
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { cfg.files.forEach((f) => { code.setCode(f.id, f.code); shownCode[f.id] = f.code; }); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (cfg.quiz) mountQuiz(document.querySelector('article.doc'), cfg.quiz, { href: cfg.quizHref });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${p}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
