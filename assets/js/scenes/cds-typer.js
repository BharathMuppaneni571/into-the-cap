import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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

// a second table inside the database card, drawn like the first one; with `info` its name opens a detail panel
function addTable(host, actorId, t, flow) {
  const dbEl = host.querySelector(`.fl-actor[data-actor="${actorId}"]`);
  const el = document.createElement('div');
  el.className = 'fl-table fl-table2';
  const infoId = `${actorId}:table2`;
  if (t.info && flow) flow.info[infoId] = { title: t.name, sub: 'table', ...t.info };
  const name = t.info ? `<button type="button" class="fl-tap fl-table-btn" data-info="${infoId}" aria-haspopup="dialog" aria-label="Table ${esc(t.name)}: what it holds"><code>${esc(t.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>` : `<code>${esc(t.name)}</code>`;
  el.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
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
 * One stage: scenario buttons, an actor flow, the shared player, a code panel,
 * the lab (edit the input and run it) and the quick check.
 * cfg: { flow, code, choices, initial, label, name, hold, oneway,
 *        files: [{ id, label, lang, code }], actors(k), steps(k), second?(k) -> table def, setCode?(code, k),
 *        simple?: { k: [one plain sentence per step] },
 *        lab?: { mountLab options, run(values) -> { steps, outcome, scene, summary? }, labCode?(code, result, values) },
 *        quiz?: [questions], quizHref }
 * Each step is a flow state plus { file, code: [needles], cap, simple?, tables2? }.
 */
function mountScene(stage, cfg) {
  const host = stage.querySelector(cfg.flow);
  const choices = stage.querySelector(cfg.choices);
  let k = cfg.initial, flow, S, player, second = null;
  const code = codePanel(stage.querySelector(cfg.code), cfg.files, { label: cfg.codeLabel || 'Code' });

  function build(scene, steps) {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const actors = cfg.actors(scene);
    flow = new Flow(host, { actors, label: cfg.label });
    host.classList.toggle('flow-oneway', !!cfg.oneway);
    host.classList.toggle('flow-noback', actors.some((a) => a.noBack));
    actors.forEach((a) => {
      if (a.icon && ICONS[a.icon]) host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`).innerHTML = ICONS[a.icon];
      if (a.plain) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-plainbox');
      if (a.noBack) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-noback');
    });
    const t2 = cfg.second?.(scene);
    second = t2 ? addTable(host, t2.actor, t2, flow) : null;
    wrapTables(host);
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      if (second) second.render(st.tables2);
      keepLit(host);
    };
    S = steps;
    flow.reserve(S);
  }

  // plain captions, one per step, from cfg.simple unless a step brings its own
  const withSimple = (scene, steps) => {
    const list = cfg.simple?.[scene] || [];
    steps.forEach((st, i) => { if (!st.simple && list[i]) st.simple = list[i]; });
    return steps;
  };

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap, simple: s.simple }));

  function setup(play) {
    cfg.setCode?.(code, k);
    build(k, withSimple(k, cfg.steps(k)));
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

  // manual controls: edit the input, run it, and the flow plays the result
  if (cfg.lab) {
    const { labCode, ...opts } = cfg.lab;
    mountLab(stage, {
      ...opts,
      onRun(r, v) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        k = r.scene;
        cfg.setCode?.(code, k);
        labCode?.(code, r, v);
        build(r.scene, r.steps);
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { choices.querySelector(`[data-sc="${cfg.initial}"]`)?.click(); },
    });
  }
  if (cfg.quiz) mountQuiz(document.querySelector('article.doc'), cfg.quiz, { href: cfg.quizHref });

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

const TY_HREF = 'https://cap.cloud.sap/docs/tools/cds-typer';
// a scene key is a scenario, or '<scenario>:<output directory>' from the lab
function actors(k) {
  const [base, dir] = k.split(':');
  const out = dir || '@cds-models';
  const cli = base === 'cli' || base === 'facet';
  const facet = base === 'facet';
  const st = facet
    ? [{ id: 'a', title: 'facet', code: 'typer', does: 'Sets up type generation for the project', info: { what: '<code>cds add typer</code> adds type generation to your project as a facet.', like: 'Signing up for a delivery service: it sets up the mailbox, but nothing arrives yet.', capire: 'Type generation can be added to your project as facet via <code>cds add typer</code>.', href: `${TY_HREF}#typer-facet` } },
      { id: 'b', title: 'adds', code: 'four things', does: 'Adds dependency, jsconfig, imports, .gitignore', info: { what: 'It adds <code>@cap-js/cds-typer</code> as a dev-dependency, creates or modifies <code>jsconfig.json</code>, sets up the <code>#cds-models/</code> subpath import in <code>package.json</code>, and adds <code>@cds-models</code> to <code>.gitignore</code>.', like: 'Four boxes ticked on the sign-up form.', href: `${TY_HREF}#typer-facet` } },
      { id: 'c', title: 'npm i', code: 'you still run it', lane: 'out', does: 'You install the dev-dependency', info: { what: 'The dev-dependency is only listed. You install it yourself with <code>npm i</code>.', like: 'The parcel is ordered, but you still have to pick it up.', href: `${TY_HREF}#typer-facet` } }]
    : [{ id: 'a', title: 'compile', code: 'your model', does: 'Compiles your CDS model', info: { what: 'cds-typer compiles your CDS model. In VS Code, its output, warnings and errors show in the output window called <code>CDS</code>.', like: 'Reading the whole recipe book before writing the index.', href: `${TY_HREF}#cds-typer-vscode` } },
      { id: 'b', title: 'emit', code: 'one file per namespace', does: 'Writes singular and plural classes', info: { what: 'For each entity it writes two classes: a singular one for one entity and a plural one for a collection, like <code>Book</code> and <code>Books</code>. One <code>index.ts</code> (and <code>index.js</code>) per namespace.', like: 'Making two labels for each shelf: "a book" and "the books".',
        capire: 'Each <em>index.ts</em> file will contain type information for one namespace.', href: `${TY_HREF}#emitted-type-files` } },
      { id: 'c', title: 'import', code: '#cds-models/…', lane: 'out', does: 'Your code imports the classes', info: { what: 'Your service code imports the generated classes through the subpath <code>#cds-models/</code>, which the facet maps to the output folder.', like: 'A shortcut on your desktop that opens the right folder.',
        capire: 'Adding type support via <code>cds add typer</code> includes configuring subpath imports.', href: `${TY_HREF}#subpath-imports` } }];
  return [
    cli ? { id: 'user', kind: 'app', icon: 'terminal', title: base === 'cli' ? 'Build script' : 'Developer', sub: base === 'cli' ? 'your CI' : 'terminal', outCaption: 'Runs a command', inCaption: 'Ready', grow: 1, min: 200,
      info: base === 'cli' ? { what: 'A build step in your pipeline that runs <code>cds-typer</code> from the command line, because the generated types are not in version control.', like: 'A factory robot that prints the labels before the boxes are checked.', href: `${TY_HREF}#integrate-into-your-ci` }
        : { what: 'You, at a terminal in your project\'s root.', like: 'Setting up a new tool once, before you use it every day.', href: `${TY_HREF}#typer-facet` } }
      : { id: 'user', kind: 'app', icon: 'editor', title: 'VS Code', sub: 'SAP CDS Language Support', outCaption: 'You save', inCaption: 'Your code gets', grow: 1, min: 200,
        info: { what: 'VS Code with the SAP CDS Language Support extension. With <em>CDS &gt; Type Generator &gt; Enabled</em> set, saving a <code>.cds</code> file of your model runs cds-typer.', like: 'A notebook that updates its own index every time you save a page.',
          capire: 'Saving any <em>.cds</em> file of your model from VS Code triggers the type generation process.', href: `${TY_HREF}#cds-typer-vscode` } },
    { id: 'tp', kind: 'service', title: facet ? 'cds add typer' : 'cds-typer', sub: facet ? '@sap/cds-dk' : '@cap-js/cds-typer', grow: 1.7, min: 250, stations: st,
      info: facet ? { what: 'The <code>typer</code> facet of <code>cds add</code>. It prepares the project so cds-typer can run and your code can import its output.', like: 'An installer that sets things up once.', href: `${TY_HREF}#typer-facet` }
        : { what: 'cds-typer turns your CDS model into JavaScript classes with TypeScript types, so your editor knows what fields an entity has.', like: 'A label maker that reads your shelf plan and prints a label for every shelf.', href: TY_HREF } },
    { id: 'out', kind: 'db', icon: 'folder', plain: true, title: facet ? 'Project folder' : out, sub: facet ? 'bookshop/' : 'emitted type files', inCaption: 'Written', outCaption: facet ? 'Ready' : 'Imported', grow: 2, min: 280,
      info: facet ? { what: 'Your project folder, where the facet changes files.', like: 'Your desk after setting up the new tool.' }
        : { what: 'The output folder, <code>@cds-models</code> in the project root by default. Its folders mimic the namespaces of your model. The files are meant to be ephemeral: you can delete and recreate them any time.', like: 'A box of printed labels you can always reprint.',
          capire: 'The generated types <em>are meant to be ephemeral</em>.', href: `${TY_HREF}#emitted-type-files` },
      table: facet ? { name: 'bookshop/', key: 'file', columns: ['file', 'change'], rows: [{ file: 'package.json', change: '' }, { file: '.gitignore', change: '' }], info: { what: 'The project files the facet touches, with what changes in each.', like: 'A checklist of what was set up.' } }
        : { name: `${out}/`, key: 'file', columns: ['file', 'exports'], rows: [], info: { what: 'The generated files: one <code>index.ts</code> with the types and one <code>index.js</code> for runtime, per namespace, with the classes each exports.', like: 'The labels, sorted into one envelope per shelf.' } } },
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

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  save: [
    'You save a model file in VS Code, and that starts the type maker.',
    'The type maker reads your whole model: books, authors and the rest.',
    'For each kind of thing it makes two names: one for a single book and one for many books.',
    'The files land in the @cds-models folder, in sub-folders named after your model\'s namespace.',
    'Your code can load them with a short path that starts with #cds-models.',
    'Now your handler knows what a book looks like.',
    'The editor can help you: it knows a book has a title and an author. Without the types it would know nothing.',
  ],
  plural: [
    'This model calls its things Mice and Sheep, where guessing the single form would go wrong, so it says the names itself.',
    'The type maker reads the model, with the names you gave.',
    'It makes Mouse and Mice, and Sheep and FlockOfSheep.',
    'The files land in @cds-models/farm.',
    'Your code loads them from #cds-models/farm.',
    'You get exactly the names you chose.',
    'The type files can be thrown away and made again at any time.',
  ],
  enum: [
    'This model has fixed lists of allowed values, like a priority of Low, Medium or High.',
    'The type maker reads the model, lists included.',
    'The lists are kept when your app runs too, so you can pick a value by name.',
    'The files land in @cds-models/incidents.',
    'Your code loads them from #cds-models/incidents.',
    'While you type, the editor offers the allowed values.',
    'Ticket.status.UNASSIGNED stands for the letter U, so you never mistype it.',
  ],
  cli: [
    'In your build pipeline, a script runs the type maker from the command line, because the type files aren\'t saved in version control.',
    'The type maker reads your whole model.',
    'For each kind of thing it makes a single and a plural name.',
    'The files land in @cds-models.',
    'Now the files exist for the rest of the build.',
    'Your code\'s imports of #cds-models work when the tests run.',
    'If the typescript package is there, cds build also runs a TypeScript build step.',
  ],
  facet: [
    'You run cds add typer to set up type making in your project.',
    'It notices this is a JavaScript project, so it will create a jsconfig.json.',
    'It does four things for you.',
    'It updates package.json and .gitignore, and creates jsconfig.json.',
    'The type maker is only written down as needed, not installed yet.',
    'You install it yourself with npm i.',
    'From now on, saving a model file in VS Code makes the types.',
  ],
};

/* ----- the lab: edit a small model and the options ----- */
// pairs capire shows; other names need @singular or @plural
const KNOWN = { Books: 'Book', Authors: 'Author', Tickets: 'Ticket' };
function parseModel(text) {
  let ns = null, pend = {}; const ents = [];
  String(text).split('\n').forEach((raw, i) => {
    const line = raw.replace(/\/\/.*$/, '').trim();
    if (!line) return;
    let m;
    if ((m = line.match(/^namespace\s+([A-Za-z_][\w]*(?:\.[A-Za-z_]\w*)*)\s*;$/))) {
      if (ns || ents.length) throw new LabError('Put one namespace line first.');
      ns = m[1]; return;
    }
    if ((m = line.match(/^@(singular|plural)\s*:\s*'([A-Za-z_]\w*)'$/))) { pend[m[1]] = m[2]; return; }
    if ((m = line.match(/^entity\s+([A-Za-z_]\w*)\s*(?::\s*\w+\s*)?\{[^{}]*\}\s*;?$/))) { ents.push({ name: m[1], ...pend }); pend = {}; return; }
    throw new LabError(`Line ${i + 1} isn't modelled here. This lab reads: namespace x.y;  @singular: 'Name'  @plural: 'Name'  entity Name {}`);
  });
  if (Object.keys(pend).length) throw new LabError('An @singular or @plural line must come right before an entity.');
  if (!ns) throw new LabError('Start with a namespace line, like namespace sap.capire.bookshop; capire shows the output folders by namespace.');
  if (!ents.length) throw new LabError('Add at least one entity, like entity Books {}.');
  return { ns, ents };
}
function names(e) {
  if (e.singular && e.plural) throw new LabError(`${e.name} has both @singular and @plural. capire shows one of the two per entity; use one.`);
  if (e.singular) return [e.singular, e.name];
  if (e.plural) return [e.name, e.plural];
  if (KNOWN[e.name]) return [KNOWN[e.name], e.name];
  throw new LabError(`capire doesn't spell out the singular/plural heuristic, only that it assumes English plural nouns and can fail. Give ${e.name} an @singular or @plural, or use a name capire shows: Books, Authors, Tickets.`);
}

function simulateTy(v) {
  const { ns, ents } = parseModel(v.model);
  const dir = String(v.outDir).trim();
  if (!/^[@\w][\w@./-]*$/.test(dir) || dir.includes('..')) throw new LabError('Give the output directory as a simple folder name, like @cds-models.');
  const cls = ents.flatMap(names);
  const dup = cls.find((c, i) => cls.indexOf(c) !== i);
  if (dup) throw new LabError(`Two exports would both be called ${dup}. Rename one entity or change its annotation.`);
  const path = ns.replace(/\./g, '/');
  const cli = v.trigger === 'cli';
  const scene = `${cli ? 'cli' : 'save'}:${dir}`;
  const S = [];
  const empty = { out: { rows: [], empty: 'No types generated yet' } };
  const cmdLine = `npx @cap-js/cds-typer "*" --outputDirectory ${dir}`;
  S.push({ at: 'user', token: cli ? { title: 'cds-typer', meta: 'build step', pill: 'cds-typer', lines: [`$ ${cmdLine}`] } : { title: 'save', meta: 'db/schema.cds', pill: 'save', lines: ['saved a .cds file of', `namespace ${ns}`] }, tables: empty, file: cli ? 'use' : 'model', code: [],
    cap: cli ? 'A build step runs cds-typer on the command line. Quote the asterisk so your shell does not expand it.' : 'You save a <code>.cds</code> file of your model in VS Code.',
    simple: cli ? 'A build script runs the type maker.' : 'You save a model file in VS Code.' });
  if (!cli && !v.enabled) {
    S.push({ at: 'a', token: { title: 'not run', meta: 'setting off', pill: 'off', lines: ['CDS > Type Generator >', 'Enabled is off'] }, notes: { a: 'Not triggered' }, dim: ['a', 'b', 'c'], tables: empty, file: 'model', code: [],
      cap: 'The extension triggers type generation on save only when cds-typer is enabled in your VS Code settings: <em>CDS &gt; Type Generator &gt; Enabled</em>.', simple: 'The type maker is switched off in the settings, so saving does nothing.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'no types', meta: 'nothing new', pill: 'none', lines: [`${dir}/ unchanged`] }, dim: ['a', 'b', 'c'], tables: empty, file: 'model', code: [],
      cap: 'No types are generated. Switch the setting on, then save again.', simple: 'No types are made.' });
    return { steps: S, outcome: 'Nothing generated: Type Generator off', scene };
  }
  const anns = ents.filter((e) => e.singular || e.plural);
  S.push({ at: 'a', token: { title: 'model', meta: 'compiled', pill: 'compile', lines: ents.map((e) => `${e.name}${e.singular ? `  @singular ${e.singular}` : ''}${e.plural ? `  @plural ${e.plural}` : ''}`) }, tables: empty, file: 'model', code: [],
    cap: `cds-typer compiles the model: namespace <code>${ns}</code>, ${ents.length} entit${ents.length === 1 ? 'y' : 'ies'}.`, simple: `The type maker reads the model: ${ents.map((e) => e.name).join(', ')}.` });
  S.push({ at: 'b', token: { title: 'classes', meta: 'singular and plural', pill: 'emit', lines: cls.map((c) => `export class ${c}`) }, tables: empty, file: 'gen', code: [],
    cap: `For each entity there are two exports, a singular and a plural form.${anns.length ? ` <code>@singular</code> / <code>@plural</code> set the names for ${anns.map((e) => `<code>${e.name}</code>`).join(', ')}.` : ''}`,
    simple: `It makes two names for each: ${ents.map((e) => names(e).join(' and ')).join('; ')}.` });
  const rows = [{ file: `${path}/index.ts`, exports: cls.join(', ') }, { file: `${path}/index.js`, exports: 'the same, at runtime' }];
  S.push({ at: 'out', token: { title: 'files', meta: `${dir}/${path}`, pill: 'files', lines: [`${path}/index.js`, `${path}/index.ts`] }, tables: { out: { rows, fresh: rows.map((r) => r.file) } }, file: 'gen', code: [],
    cap: `The files land in <code>${dir}</code>, in folders that mimic the namespace <code>${ns}</code>.${dir !== '@cds-models' ? ' That is not the default <code>@cds-models</code>.' : ''}`, simple: `The files land in ${dir}/${path}.` });
  const imp = `require('#cds-models/${path}')`;
  if (!v.facet || dir !== '@cds-models') {
    S.push({ at: 'out:back', token: { title: 'subpath import', meta: '#cds-models/', pill: 'not mapped', lines: [imp, v.facet ? `maps to @cds-models, not ${dir}` : 'no mapping configured'] }, tables: { out: { rows } }, file: 'use', code: [],
      cap: v.facet ? `The facet mapped <code>#cds-models/</code> to the default path <code>&lt;project root&gt;/@cds-models/</code>. If you are generating your types to another path and want to use subpath imports, you have to adjust this setting in your <code>package.json</code> and <code>jsconfig.json</code>.`
        : 'Without <code>cds add typer</code>, the <code>#cds-models/</code> subpath import isn\'t configured, so this import has nothing to point to. You could import the files by their absolute paths instead.',
      simple: v.facet ? `The #cds-models shortcut still points to @cds-models, not ${dir}. You have to change it in two settings files.` : 'The #cds-models shortcut was never set up, so the import can\'t find the files.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'types emitted', meta: 'import needs work', pill: 'fix import', lines: v.facet ? ['adjust package.json', 'and jsconfig.json'] : ['run cds add typer,', 'or import by path'] }, tables: { out: { rows } }, file: 'use', code: [],
      cap: 'The types exist, but your code can\'t use the short import yet.', simple: 'The types are made, but your code can\'t reach them by the short path yet.' });
    return { steps: S, outcome: v.facet ? `Emitted: map #cds-models/ to ${dir}` : 'Emitted: #cds-models/ not set up', scene };
  }
  S.push({ at: 'out:back', token: { title: 'subpath import', meta: '#cds-models/', pill: '#cds-models', lines: [imp] }, tables: { out: { rows, hi: [`${path}/index.ts`] } }, file: 'use', code: [],
    cap: 'Your code imports the generated files through the subpath <code>#cds-models/</code>, which the facet configured. These imports behave like <code>cds.entities(…)</code> at runtime.', simple: 'Your code loads them by the short path #cds-models.' });
  S.push({ at: 'c', token: { title: 'classes', meta: path, pill: 'import', lines: [`const { ${cls.slice(0, 2).join(', ')} } =`, `  ${imp}`] }, tables: { out: { rows } }, file: 'use', code: [],
    cap: 'The CRUD handlers <code>before</code>, <code>on</code> and <code>after</code> accept the generated types.', simple: 'Your handlers can use the new classes.' });
  S.push({ at: 'user:back', token: { title: 'IntelliSense', meta: 'design time', pill: 'types', lines: cls.slice(0, 4) }, tables: { out: { rows } }, file: 'use', code: [],
    cap: 'Your editor now knows these types. All properties are optional by default, as entities can be partial in handlers.', simple: 'The editor now knows what each of them looks like.' });
  return { steps: S, outcome: `Done: ${cls.length} classes in ${dir}/${path}`, scene };
}

const TY_MODEL = 'namespace sap.capire.bookshop;\n\nentity Books {}\nentity Authors {}';
const TY_DEFAULTS = { trigger: 'save', enabled: true, facet: true, outDir: '@cds-models', model: TY_MODEL };
const TY_PRESETS = [
  { label: 'Save the bookshop', values: {}, expect: 'Done: 4 classes in @cds-models/sap/capire/bookshop', note: 'Book and Books, Author and Authors.' },
  { label: 'Mice and Sheep', values: { model: "namespace farm;\n\n@singular: 'Mouse'\nentity Mice {}\n\n@plural: 'FlockOfSheep'\nentity Sheep {}" }, expect: 'Done: 4 classes in @cds-models/farm', note: 'The annotations set the names the heuristic would get wrong.' },
  { label: 'Type Generator off', values: { enabled: false }, expect: 'Nothing generated: Type Generator off', note: 'Saving triggers generation only when the setting is enabled.' },
  { label: 'From the CLI, in CI', values: { trigger: 'cli' }, expect: 'Done: 4 classes in @cds-models/sap/capire/bookshop', note: 'The same output, without VS Code.' },
  { label: 'Other output folder', values: { outDir: 'gen/types' }, expect: 'Emitted: map #cds-models/ to gen/types', note: 'The facet maps <code>#cds-models/</code> to <code>@cds-models</code>; you adjust it for another path.' },
  { label: 'No facet', values: { facet: false }, expect: 'Emitted: #cds-models/ not set up', note: 'The subpath import comes with <code>cds add typer</code>.' },
];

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
    setCode(code, kk) {
      const k = kk.split(':')[0];
      code.setCode('model', MODEL[k]);
      code.setCode('gen', GEN[k]);
      code.setCode('use', USE[k]);
      const tabs = document.querySelectorAll('#ty-code [role="tab"]');
      if (tabs[1]) tabs[1].textContent = k === 'facet' ? '@cds-models/' : k === 'save' || k === 'cli' ? 'index.ts' : 'generated classes';
      if (tabs[2]) tabs[2].textContent = k === 'cli' || k === 'facet' ? 'terminal' : 'your code';
    },
    actors, steps, simple: SIMPLE,
    lab: {
      summary: 'Edit a small model, the trigger and the output folder',
      intro: 'Write a small model (a namespace, entities, optional <code>@singular</code> / <code>@plural</code>), pick how cds-typer runs and where it writes, then run it.',
      fields: [
        { id: 'model', label: 'Model (db/schema.cds)', type: 'textarea', rows: 6, wide: true, hint: "namespace x.y;  @singular: 'Name'  @plural: 'Name'  entity Name {}" },
        { id: 'trigger', label: 'Runs by', type: 'select', options: [['save', 'saving in VS Code'], ['cli', 'npx @cap-js/cds-typer (CLI)']] },
        { id: 'outDir', label: 'Output directory', type: 'text', hint: 'Default: @cds-models' },
        { id: 'enabled', label: '<code>CDS &gt; Type Generator &gt; Enabled</code>', type: 'toggle' },
        { id: 'facet', label: 'Ran <code>cds add typer</code> (subpath import)', type: 'toggle' },
      ],
      defaults: TY_DEFAULTS,
      presets: TY_PRESETS,
      run: simulateTy,
      challenges: [
        { id: 'ty-goose', title: 'Name a class Goose',
          task: 'The model has <code>entity Geese {}</code>, and the lab can\'t tell its singular. Make cds-typer emit the classes <code>Goose</code> and <code>Geese</code>.',
          start: { model: 'namespace farm;\n\nentity Geese {}' }, outcome: 'Done: 2 classes in @cds-models/farm',
          check: (v, r) => (r.steps.find((st) => st.at === 'b')?.token.lines.includes('export class Goose') ? true : 'The singular class should be Goose.'),
          hint: 'Annotate the entity: <code>@singular</code> or <code>@plural</code>, on the line right before it.',
          solution: { model: "namespace farm;\n\n@singular: 'Goose'\nentity Geese {}" },
          done: 'The derivation of singular and plural names uses a heuristic that assumes English plural nouns, and it can fail. You can specify custom identifiers with the <code>@singular</code> or <code>@plural</code> annotations.' },
        { id: 'ty-enabled', title: 'Make saving generate types',
          task: 'You save <code>db/schema.cds</code> in VS Code, but no types appear. Fix it so that saving generates the four bookshop classes.',
          start: { enabled: false }, outcome: 'Done: 4 classes in @cds-models/sap/capire/bookshop',
          check: (v) => (v.trigger === 'save' ? true : 'Keep generating on save in VS Code.'),
          hint: 'Check the VS Code settings for the type generator.',
          solution: { enabled: true },
          done: 'See that cds-typer is enabled in your VS Code settings (CDS &gt; Type Generator &gt; Enabled). Then saving any <code>.cds</code> file of your model triggers the type generation process.' },
        { id: 'ty-subpath', title: 'Make #cds-models/ resolve',
          task: 'The types are emitted, but <code>require(\'#cds-models/sap/capire/bookshop\')</code> has nothing to point to. Make the short import work, keeping the default output folder.',
          start: { facet: false }, outcome: 'Done: 4 classes in @cds-models/sap/capire/bookshop',
          check: (v) => (String(v.outDir).trim() === '@cds-models' ? true : 'Keep the default output folder @cds-models.'),
          hint: 'Which command configures the subpath import?',
          solution: { facet: true },
          done: 'Adding type support via <code>cds add typer</code> includes configuring subpath imports: the facet adds a mapping of <code>#cds-models/</code> to <code>&lt;project root&gt;/@cds-models/</code>.' },
      ],
      labCode(code, r, v) {
        code.setCode('model', String(v.model));
        let ents = [];
        try { ents = parseModel(v.model).ents; } catch { /* the run already reported it */ }
        const ns = (String(v.model).match(/namespace\s+([\w.]+)/) || [])[1] || '';
        const dir = String(v.outDir).trim();
        code.setCode('gen', `// ${dir}/${ns.replace(/\./g, '/')}/index.ts\n${ents.flatMap(names).map((c) => `export class ${c} { … }`).join('\n')}`);
        code.setCode('use', v.trigger === 'cli' ? `npx @cap-js/cds-typer "*" --outputDirectory ${dir}` : `const { ${ents.length ? names(ents[0]).join(', ') : '…'} } = require('#cds-models/${ns.replace(/\./g, '/')}')`);
        const tabs = document.querySelectorAll('#ty-code [role="tab"]');
        if (tabs[1]) tabs[1].textContent = 'index.ts';
        if (tabs[2]) tabs[2].textContent = v.trigger === 'cli' ? 'terminal' : 'your code';
      },
    },
    quiz: [
      { q: 'For <code>entity Books</code>, which classes does cds-typer emit?', options: ['Books only', 'Book and Books'], answer: 1,
        why: 'capire: for each entity there are two exports, a singular and a plural form.' },
      { q: 'Your entity is called <code>Mice</code>. How do you get the class name <code>Mouse</code>?', options: ['Rename the entity', "Annotate it with @singular: 'Mouse'"], answer: 1,
        why: 'The heuristic can fail; you specify custom identifiers with <code>@singular</code> or <code>@plural</code>.' },
      { q: 'Should <code>@cds-models</code> go into version control?', options: ['Yes, commit it', 'No, the types are ephemeral'], answer: 1,
        why: 'capire: the generated types are meant to be ephemeral; the facet adds <code>@cds-models</code> to <code>.gitignore</code>, so CI has to run cds-typer.' },
      { q: 'You generate the types into <code>gen/types</code>. Does <code>#cds-models/…</code> still work unchanged?', options: ['Yes', 'No, adjust package.json and jsconfig.json'], answer: 1,
        why: 'The facet maps <code>#cds-models/</code> to the default path; for another path you adjust the setting in package.json and jsconfig.json/tsconfig.json.' },
    ],
    quizHref: TY_HREF,
  });
}
