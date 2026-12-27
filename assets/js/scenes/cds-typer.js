import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ICONS = {
  terminal: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>',
  editor: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M3 11h26M9 16h8M9 20h12M9 24h5"/></svg>',
  folder: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  cloud: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 25h15a6 6 0 0 0 .8-11.95A8 8 0 0 0 9.3 12 6.5 6.5 0 0 0 9 25z"/></svg>',
  bell: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 22V14a8 8 0 0 1 16 0v8l2 3H6z"/><path d="M13 28a3 3 0 0 0 6 0"/></svg>',
};

// a table wider than its card scrolls sideways inside the card
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    if (t.parentElement.classList.contains('fl-scroll')) return;
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

// keep lit cells in view inside sideways-scrolling tables
function keepLit(host) {
  host.querySelectorAll('.fl-scroll').forEach((wrap) => {
    if (wrap.scrollWidth <= wrap.clientWidth + 2) return;
    const lit = [...wrap.querySelectorAll('td.is-hi, tr.is-fresh td, tr.is-hi td, tr.is-struck td')];
    if (!lit.length) return;
    const b = wrap.getBoundingClientRect();
    const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
    const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
    if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
    else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
  });
}

// a second table inside the database card, drawn like the first one
function addTable(host, actorId, t) {
  const dbEl = host.querySelector(`.fl-actor[data-actor="${actorId}"]`);
  const el = document.createElement('div');
  el.className = 'fl-table fl-table2';
  el.innerHTML = `<div class="fl-table-name"><code>${esc(t.name)}</code><span class="fl-table-count"></span></div>
    <table><thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  dbEl.appendChild(el);
  return {
    render(ts = {}) {
      const rows = ts.rows ?? [];
      const key = t.key ?? t.columns[0];
      const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
      const cells = ts.cells || {};
      el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
        const k = String(r[key]);
        const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>${t.columns.map((c) => `<td${(cells[k] || []).includes(c) ? ' class="is-hi"' : ''}>${esc(r[c])}</td>`).join('')}</tr>`;
      }).join('') : `<tr class="fl-empty"><td colspan="${t.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
      const n = rows.filter((r) => !struck.includes(String(r[key]))).length;
      el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
    },
  };
}

/**
 * One stage: scenario buttons, an actor flow, the shared player and a code panel.
 * cfg: { flow, code, choices, initial, label, name, hold, oneway,
 *        files: [{ id, label, lang, code }], actors(k), steps(k), second?(k) -> table def, setCode?(code, k) }
 * Each step is a flow state plus { file, code: [needles], cap, tables2? }.
 */
function mountScene(stage, cfg) {
  const host = stage.querySelector(cfg.flow);
  const choices = stage.querySelector(cfg.choices);
  let k = cfg.initial, flow, S, player, second = null;
  const code = codePanel(stage.querySelector(cfg.code), cfg.files, { label: cfg.codeLabel || 'Code' });

  function build() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const actors = cfg.actors(k);
    flow = new Flow(host, { actors, label: cfg.label });
    host.classList.toggle('flow-oneway', !!cfg.oneway);
    host.classList.toggle('flow-noback', actors.some((a) => a.noBack));
    actors.forEach((a) => {
      if (a.icon && ICONS[a.icon]) host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`).innerHTML = ICONS[a.icon];
      if (a.plain) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-plainbox');
      if (a.noBack) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-noback');
    });
    const t2 = cfg.second?.(k);
    second = t2 ? addTable(host, t2.actor, t2) : null;
    wrapTables(host);
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      if (second) second.render(st.tables2);
      keepLit(host);
    };
    S = cfg.steps(k);
    flow.reserve(S);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap }));

  function setup(play) {
    cfg.setCode?.(code, k);
    build();
    if (!player) player = new Player(stage, { steps: caps(), render, hold: cfg.hold ?? 2600, name: cfg.name });
    else player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    setup(true);
  });
  setup(false);
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}

// Scene: CDS Typer. Saving a .cds file in VS Code (or running the CLI) makes cds-typer compile
// the model and emit one index.js and index.ts per namespace into @cds-models; your service code
// imports the classes through the subpath #cds-models and gets typed handlers. Models, generated
// files and imports from capire, tools/cds-typer.

const MODEL = {
  save: `using { Currency, managed, sap } from '@sap/cds/common';
namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title  : localized String;
  author : Association to Authors;
  …
}

entity Authors : managed {
  key ID : Integer;
  name   : String;
  …
}`,
  plural: `namespace farm;

@singular: 'Mouse'
entity Mice {}

@plural: 'FlockOfSheep'
entity Sheep {}`,
  enum: `namespace incidents;

/** Ticket priority */
type Priority: String enum {
  LOW = 'Low';
  MEDIUM = 'Medium';
  HIGH = 'High';
}

/** Ticket with status and priority */
entity Tickets {
  priority: Priority;
  /** Assignment status  */
  status: String enum {
    ASSIGNED = 'A';
    UNASSIGNED = 'U';
  }
}`,
};
MODEL.cli = MODEL.save;
MODEL.facet = MODEL.save;

const GEN = {
  save: `// @cds-models/sap/capire/bookshop/index.ts
export class Author { … }
export class Authors { … }
export class Book { … }
export class Books { … }`,
  plural: `import { Mouse, Mice, Sheep, FlockOfSheep } from '#cds-models/farm'`,
  enum: `const { Ticket, Priority } = require('#cds-models/incidents')`,
};
GEN.cli = GEN.save;
GEN.facet = `@cds-models/
└── sap/
  └── capire/
    └── bookshop/
      ├── index.js
      └── index.ts`;

const USE = {
  save: `//  without cds-typer
const { Books } = cds.entities('bookshop')
service.before('CREATE', Books, ({ data }) => { /* data is of type any */})

// with cds-typer
const { Books } = require('#cds-models/sap/capire/bookshop')
service.before('CREATE', Books, ({ data }) => { /* data is of type Books */})`,
  plural: `import { Mouse, Mice, Sheep, FlockOfSheep } from '#cds-models/farm'`,
  enum: `const { Ticket, Priority } = require('#cds-models/incidents')

service.before('CREATE', Ticket, (req) => {
  req.data.priority = Priority.L
  req.data.status = Ticket.status.UNASSIGNED
})`,
  cli: `npx @cap-js/cds-typer "*" --outputDirectory @cds-models`,
  facet: `cds add typer
npm i`,
};

function actors(k) {
  const cli = k === 'cli' || k === 'facet';
  const facet = k === 'facet';
  return [
    cli ? { id: 'user', kind: 'app', icon: 'terminal', title: k === 'cli' ? 'Build script' : 'Developer', sub: k === 'cli' ? 'your CI' : 'terminal', outCaption: 'Runs a command', inCaption: 'Ready', grow: 1, min: 200 }
      : { id: 'user', kind: 'app', icon: 'editor', title: 'VS Code', sub: 'SAP CDS Language Support', outCaption: 'You save', inCaption: 'Your code gets', grow: 1, min: 200 },
    { id: 'tp', kind: 'service', title: facet ? 'cds add typer' : 'cds-typer', sub: facet ? '@sap/cds-dk' : '@cap-js/cds-typer', grow: 1.7, min: 250, stations: facet
      ? [{ id: 'a', title: 'facet', code: 'typer' }, { id: 'b', title: 'adds', code: 'four things' }, { id: 'c', title: 'npm i', code: 'you still run it', lane: 'out' }]
      : [{ id: 'a', title: 'compile', code: 'your model' }, { id: 'b', title: 'emit', code: 'one file per namespace' }, { id: 'c', title: 'import', code: '#cds-models/…', lane: 'out' }] },
    { id: 'out', kind: 'db', icon: 'folder', plain: true, title: facet ? 'Project folder' : '@cds-models', sub: facet ? 'bookshop/' : 'emitted type files', inCaption: 'Written', outCaption: facet ? 'Ready' : 'Imported', grow: 2, min: 280,
      table: facet ? { name: 'bookshop/', key: 'file', columns: ['file', 'change'], rows: [{ file: 'package.json', change: '' }, { file: '.gitignore', change: '' }] }
        : { name: '@cds-models/', key: 'file', columns: ['file', 'exports'], rows: [] } },
  ];
}

const NS = { save: 'sap/capire/bookshop', cli: 'sap/capire/bookshop', plural: 'farm', enum: 'incidents' };
const EXPORTS = { save: 'Author, Authors, Book, Books, …', cli: 'Author, Authors, Book, Books, …', plural: 'Mouse, Mice, Sheep, FlockOfSheep', enum: 'Priority, Ticket, Tickets' };

function steps(k) {
  const S = [];
  if (k === 'facet') {
    const base = [{ file: 'package.json', change: '' }, { file: '.gitignore', change: '' }];
    const after = [
      { file: 'package.json', change: 'dev-dependency @cap-js/cds-typer, subpath imports #cds-models/' },
      { file: '.gitignore', change: '@cds-models' },
      { file: 'jsconfig.json', change: 'intellisense for the generated types' },
    ];
    S.push({ at: 'user', token: { title: 'cds add typer', meta: 'command', pill: 'cds add typer', lines: ['$ cds add typer'] }, tables: { out: { rows: base } }, file: 'use', code: ['cds add typer'],
      cap: 'Type generation can be added to your project as a facet via <code>cds add typer</code>.' });
    S.push({ at: 'a', token: { title: 'typer', meta: 'facet', pill: 'typer', lines: ['JavaScript project', 'jsconfig.json'] }, tables: { out: { rows: base } }, file: 'use', code: ['cds add typer'],
      cap: 'In a TypeScript project, the facet adjusts your <code>tsconfig.json</code> instead of creating a <code>jsconfig.json</code>.' });
    S.push({ at: 'b', token: { title: 'changes', meta: '4', pill: 'changes', lines: ['1 dev-dependency', '2 jsconfig.json', '3 subpath imports', '4 .gitignore'] }, tables: { out: { rows: base } }, file: 'gen', code: ['@cds-models/'],
      cap: 'Adding this facet effectively does four things.' });
    S.push({ at: 'out', token: { title: 'files', meta: 'written', pill: 'files', lines: ['package.json', '.gitignore', 'jsconfig.json'] }, tables: { out: { rows: after, cells: { 'package.json': ['change'], '.gitignore': ['change'] }, fresh: ['jsconfig.json'] } }, file: 'gen', code: ['@cds-models/'],
      cap: 'It adds <code>@cap-js/cds-typer</code> as a dev-dependency, creates or modifies <code>jsconfig.json</code>, enables subpath imports for the generated types in <code>package.json</code>, and adds <code>@cds-models</code>, the default output folder, to <code>.gitignore</code>.' });
    S.push({ at: 'out:back', token: { title: 'not installed yet', meta: 'dev-dependency', pill: 'npm i', lines: ['@cap-js/cds-typer', 'is listed, not installed'] }, tables: { out: { rows: after } }, file: 'use', code: ['npm i'],
      cap: 'The dev-dependency is only listed in <code>package.json</code>.' });
    S.push({ at: 'c', token: { title: 'npm i', meta: 'you run it', pill: 'npm i', lines: ['$ npm i'] }, tables: { out: { rows: after } }, file: 'use', code: ['npm i'],
      cap: 'You still have to install it using <code>npm i</code>.' });
    S.push({ at: 'user:back', token: { title: 'ready', meta: 'save a .cds file', pill: 'ready', lines: ['saving any .cds file', 'triggers type generation'] }, tables: { out: { rows: after } }, file: 'gen', code: ['@cds-models/'],
      cap: 'With the SAP CDS Language Support extension and <em>CDS &gt; Type Generator &gt; Enabled</em> set, saving any <code>.cds</code> file now triggers type generation.' });
    return S;
  }
  const ns = NS[k];
  const rows = [{ file: `${ns}/index.ts`, exports: EXPORTS[k] }, { file: `${ns}/index.js`, exports: 'the same, at runtime' }];
  const empty = { out: { rows: [], empty: 'No types generated yet' } };
  const cli = k === 'cli';
  S.push({ at: 'user', token: cli ? { title: 'cds-typer', meta: 'build step', pill: 'cds-typer', lines: ['$ npx @cap-js/cds-typer "*"', '  --outputDirectory @cds-models'] }
    : { title: 'save', meta: k === 'save' ? 'db/schema.cds' : 'db/schema.cds', pill: 'save', lines: [`saved a .cds file of`, `namespace ${ns.replace(/\//g, '.')}`] },
  tables: empty, file: cli ? 'use' : 'model', code: cli ? ['npx @cap-js/cds-typer'] : [k === 'plural' ? "@singular: 'Mouse'" : k === 'enum' ? 'type Priority' : 'entity Books'],
  cap: cli ? 'The generated types are build artifacts, kept out of version control. To use them in CI, trigger <code>cds-typer</code> in your build. Quote the asterisk so your shell does not expand it.'
    : k === 'plural' ? 'This model names its entities <code>Mice</code> and <code>Sheep</code>. <code>@singular</code> and <code>@plural</code> set custom identifiers where the naming heuristic would fail.'
      : k === 'enum' ? 'This model has a named enum type <code>Priority</code> and an inline enum on <code>status</code>.'
        : 'Saving any <code>.cds</code> file of your model in VS Code triggers the type generation process, so the types stay in sync with your model.' });
  S.push({ at: 'a', token: { title: 'model', meta: 'compiled', pill: 'compile', lines: k === 'plural' ? ['Mice   @singular Mouse', 'Sheep  @plural FlockOfSheep'] : k === 'enum' ? ['type Priority enum', 'Tickets.status enum'] : ['Books', 'Authors', '…'] }, tables: empty, file: 'model', code: k === 'plural' ? ["@singular: 'Mouse'", "@plural: 'FlockOfSheep'"] : k === 'enum' ? ['LOW = ', 'ASSIGNED = '] : ['entity Books', 'entity Authors'],
    cap: 'The type generator compiles your model. Its output, warnings and errors show in the VS Code output window called <code>CDS</code>.' });
  S.push({ at: 'b', token: { title: 'classes', meta: 'singular and plural', pill: 'emit', lines: EXPORTS[k].split(', ').map((x) => `export class ${x}`) }, tables: empty, file: 'gen', code: k === 'save' || cli ? ['export class Author {', 'export class Authors', 'export class Book {', 'export class Books'] : [1],
    cap: k === 'plural' ? 'For each entity there are two exports. Here the annotations give <code>Mouse</code> and <code>Mice</code>, <code>Sheep</code> and <code>FlockOfSheep</code>.'
      : k === 'enum' ? 'Enums are represented at runtime as well, so you can assign values to enum-typed properties with more confidence.'
        : 'For each entity, there are two exports: a singular form for the entity and a plural form for a collection. All properties are optional by default, reflecting how entities can be partial in handlers.' });
  S.push({ at: 'out', token: { title: 'files', meta: `@cds-models/${ns}`, pill: 'files', lines: [`${ns}/index.js`, `${ns}/index.ts`] }, tables: { out: { rows, fresh: rows.map((r) => r.file) } }, file: 'gen', code: k === 'save' || cli ? ['// @cds-models/sap/capire/bookshop/index.ts'] : [1],
    cap: 'The files land in a directory structure that mimics the namespaces of your model, by default in <code>@cds-models</code> in your project\'s root. Each <code>index.ts</code> holds the types of one namespace.' });
  if (cli) {
    S.push({ at: 'out:back', token: { title: 'types ready', meta: 'for tests', pill: 'ready', lines: ['@cds-models/ exists', 'in the build'] }, tables: { out: { rows } }, file: 'use', code: ['--outputDirectory @cds-models'],
      cap: 'Using <code>cds-typer</code> changes how you include your model in your service implementation, so the tests in your pipeline need these files.' });
    S.push({ at: 'c', token: { title: 'require', meta: '#cds-models', pill: 'import', lines: ["require('#cds-models/…')", 'resolves in tests'] }, tables: { out: { rows } }, file: 'use', code: ['npx @cap-js/cds-typer'],
      cap: 'Your service code\'s imports of <code>#cds-models/…</code> now resolve when the tests run.' });
    S.push({ at: 'user:back', token: { title: 'build continues', meta: 'tests', pill: 'tests', lines: ['npm test'] }, tables: { out: { rows } }, file: 'use', code: ['npx @cap-js/cds-typer'],
      cap: 'With the <code>typescript</code> package present, <code>cds build</code> also runs the <code>typescript</code> build task that cds-typer provides.' });
    return S;
  }
  const imp = k === 'plural' ? "import { Mouse, Mice, … }\n  from '#cds-models/farm'" : k === 'enum' ? "const { Ticket, Priority } =\n  require('#cds-models/incidents')" : "const { Books } =\n  require('#cds-models/sap/capire/bookshop')";
  S.push({ at: 'out:back', token: { title: 'subpath import', meta: '#cds-models/', pill: '#cds-models', lines: imp.split('\n') }, tables: { out: { rows, hi: [`${ns}/index.ts`] } }, file: 'use', code: k === 'plural' ? ['import { Mouse'] : k === 'enum' ? ["require('#cds-models/incidents')"] : ["require('#cds-models/sap/capire/bookshop')"],
    cap: 'Your code imports the generated files through the subpath <code>#cds-models/</code>, which the <code>typer</code> facet configures. These imports behave like <code>cds.entities(…)</code> at runtime.' });
  S.push({ at: 'c', token: k === 'enum' ? { title: 'enum values', meta: 'completion', pill: 'enum', lines: ['Priority.L…', 'Ticket.status.UNASSIGNED'] }
    : k === 'plural' ? { title: 'classes', meta: 'farm', pill: 'classes', lines: ['Mouse  Mice', 'Sheep  FlockOfSheep'] }
      : { title: 'handler', meta: 'typed', pill: 'Books', lines: ["before('CREATE', Books, …)", 'data is of type Books'] },
  tables: { out: { rows } }, file: 'use', code: k === 'enum' ? ['req.data.priority = Priority.L', 'Ticket.status.UNASSIGNED'] : k === 'plural' ? ['import { Mouse'] : ["service.before('CREATE', Books, ({ data }) => { /* data is of type Books */})"],
  cap: k === 'enum' ? 'Code completion offers the enum values, at design time and at runtime.'
    : k === 'plural' ? 'You import exactly the names you chose.'
      : 'The CRUD handlers <code>before</code>, <code>on</code> and <code>after</code> accept generated types, and so do most CQL constructs, like <code>SELECT(Books)</code>.' });
  S.push({ at: 'user:back', token: { title: 'IntelliSense', meta: 'design time', pill: 'types', lines: k === 'save' ? ['({ data }) =>', '  data: Books', '  data.title, data.author …'] : k === 'enum' ? ['Ticket.status.UNASSIGNED', "  is 'U'"] : ['new Mouse()', 'new Sheep()'] }, tables: { out: { rows } }, file: 'use', code: k === 'save' ? ['data is of type any', 'data is of type Books'] : [],
    cap: k === 'save' ? 'Without cds-typer, <code>data</code> is of type <code>any</code>; with it, <code>data</code> is of type <code>Books</code>. Use these imports inside <code>init()</code>, as with <code>cds.entities(…)</code>; a top-level <code>require</code> causes runtime errors unless you use <code>useEntitiesProxy</code>.'
      : 'The types are ephemeral: you can safely remove and recreate them at any time, and capire suggests deleting them when switching branches.' });
  return S;
}

export function mountTyper(stage) {
  mountScene(stage, {
    flow: '#ty-flow', code: '#ty-code', choices: '#ty-choices', initial: 'save',
    label: 'A saved CDS model compiled to typed classes and imported by your code', name: 'cds-typer',
    codeLabel: 'Model, generated types and your code',
    files: [
      { id: 'model', label: 'db/schema.cds', lang: 'cds', code: MODEL.save },
      { id: 'gen', label: 'index.ts', lang: 'js', code: GEN.save },
      { id: 'use', label: 'srv/cat-service.js', lang: 'js', code: USE.save },
    ],
    setCode(code, k) {
      code.setCode('model', MODEL[k]);
      code.setCode('gen', GEN[k]);
      code.setCode('use', USE[k]);
      const tabs = document.querySelectorAll('#ty-code [role="tab"]');
      if (tabs[1]) tabs[1].textContent = k === 'facet' ? '@cds-models/' : k === 'save' || k === 'cli' ? 'index.ts' : 'generated classes';
      if (tabs[2]) tabs[2].textContent = k === 'cli' || k === 'facet' ? 'terminal' : 'your code';
    },
    actors, steps,
  });
}
