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

// Scene: CDS Editors and IDEs. You type in VS Code; the CDS language server validates the
// sources, looks up definitions in the workspace and answers with completion, hover information,
// references, a quick fix or formatting. Features and settings from capire, tools/cds-editors;
// the model is the bookshop sample, its doc comment an example.

const SCHEMA = `namespace sap.capire.bookshop;

/** Books for sale in the bookshop */
@title: 'Books'
entity Books {
  key ID : Integer;
  title  : String;
  author : Association to Authors;
}

entity Authors {
  key ID : Integer;
  name   : String;
  books  : Association to many Books on books.author = $self;
}`;

const SRV = {
  complete: `using { sap.capire.bookshop as my } from '../db/schema';

service CatalogService {
  entity Books as projection on my.|
}`,
  hover: `using { sap.capire.bookshop as my } from '../db/schema';

service CatalogService {
  entity Books as projection on my.Books;
}`,
  refs: `using { sap.capire.bookshop as my } from '../db/schema';

service CatalogService {
  entity Books as projection on my.Books;
}`,
  quickfix: `service CatalogService {
  entity Books as projection on Books;
}`,
  format: `using { sap.capire.bookshop as my } from '../db/schema';

service CatalogService {
  entity Books as projection on my.Books;
  entity   Authors as    projection on my.Authors;
}`,
};

const SETTINGS = `Cds: Workspace Validation Mode           ActiveEditorOnly
Cds > Contributions > Enablement: Odata  on
Cds > Workspace: ScanCsn                 off
Cds > Quickfix: ImportArtifact           off   (on for quick fixes)`;

const DEFS = [
  { name: 'sap.capire.bookshop.Books', kind: 'entity', file: 'db/schema.cds' },
  { name: 'sap.capire.bookshop.Authors', kind: 'entity', file: 'db/schema.cds' },
  { name: 'CatalogService', kind: 'service', file: 'srv/cat-service.cds' },
  { name: 'CatalogService.Books', kind: 'entity', file: 'srv/cat-service.cds' },
];

const ED_HREF = 'https://cap.cloud.sap/docs/tools/cds-editors';
const FEATURE = {
  complete: { title: 'completion', code: 'identifiers', does: 'Proposes names that fit here', info: { what: 'Code completion: while you type, the language server proposes keywords, annotations, identifiers (also ones from <code>using</code> references), <code>using</code> paths and i18n translation IDs.', like: 'A phone keyboard suggesting the next word.', href: `${ED_HREF}#cds-editor` } },
  hover: { title: 'hover', code: 'doc comments', does: 'Shows doc comment and annotations', info: { what: 'Hover information: point at a name and a card shows its doc comment, <code>@title</code> and <code>@description</code> annotations, and translations. For keywords it shows extracts of capire.', like: 'A label that pops up when you hold your finger over a museum exhibit.', href: `${ED_HREF}#cds-editor` } },
  refs: { title: 'where-used', code: 'references', does: 'Finds every place a name is used', info: { what: 'Where-used navigation: go to a definition, find all references to it, and highlight its occurrences.', like: 'A book index: every page where a word appears.', href: `${ED_HREF}#cds-editor` } },
  quickfix: { title: 'quick fix', code: 'using statement', does: 'Offers a using statement for the name', info: { what: 'Quick fixes: create a <code>using</code> statement for unknown artifacts, maintain missing translations, convert <code>@cds.doc</code> and <code>@description</code> to doc comments.', like: 'A spell checker that offers the right word with one click.',
    capire: 'Enable to get quickfix proposals for artifact names, like entities, that aren\'t imported via a <code>using</code> statement.', href: `${ED_HREF}#settings` } },
  format: { title: 'format', code: 'on ; or }', does: 'Returns formatting edits for the statement', info: { what: 'Code formatting for the whole document, a selected range, or on the fly when you complete a statement with <code>;</code> or <code>}</code>. Options come from command line options, then <code>.cdsprettier.json</code>, then the defaults.', like: 'A tidy friend who straightens the books on the shelf each time you put one back.', href: `${ED_HREF}#cds-formatter` } },
};

function actors(k) {
  return [
    { id: 'user', kind: 'app', icon: 'editor', title: 'VS Code', sub: 'srv/cat-service.cds', outCaption: 'You type', inCaption: 'Editor shows', grow: 1.15, min: 210,
      info: { what: 'Your editor, with the SAP CDS Language Support extension installed. You type, point and click; the extension asks the language server for help.', like: 'The notebook you write in, with a helpful tutor looking over your shoulder.', href: `${ED_HREF}#vscode` } },
    { id: 'ls', kind: 'service', title: 'CDS language server', sub: 'SAP CDS Language Support', grow: 1.6, min: 250,
      info: { what: 'A helper program that understands CDS. It checks your <code>.cds</code> files and answers the editor\'s questions: what fits here, what is this, where is it used.', like: 'The tutor who knows the whole textbook by heart.',
        capire: 'Using the CDS language server implementation, editors can provide additional source code validation and Intellisense for .cds files.', href: `${ED_HREF}#cds-editor` },
      stations: [
        { id: 'check', title: 'validate', code: '.cds sources', does: 'Compiles the sources and marks problems', info: { what: 'Validation: the language server compiles the sources and marks problems, like a name it can\'t find. By default only changes in the active editor are validated immediately.', like: 'The tutor reading what you just wrote and underlining mistakes.',
          capire: 'Keeps track of the active editor in focus. Only changes there are immediately validated.', href: `${ED_HREF}#settings` } },
        { id: 'feat', ...FEATURE[k], lane: 'out' },
      ] },
    { id: 'ws', kind: 'db', icon: 'folder', plain: true, title: 'Workspace', sub: 'your CDS model', inCaption: 'Looks up', outCaption: 'Found', grow: 2, min: 280,
      info: { what: 'Your project folder with all its CDS files. The language server looks definitions up here.', like: 'The library the tutor runs to when looking something up.', href: `${ED_HREF}#cds-editor` },
      table: { name: 'definitions', key: 'name', columns: ['name', 'kind', 'file'], rows: DEFS,
        info: { what: 'The definitions found in the workspace: the entities of <code>db/schema.cds</code> and the service in <code>srv/cat-service.cds</code>, with their full names.', like: 'The library\'s card catalogue.', code: SCHEMA } } },
  ];
}

function steps(k) {
  const S = [];
  const T = (x = {}) => ({ ws: { rows: DEFS, ...x } });
  if (k === 'complete') {
    S.push({ at: 'user', token: { title: 'typing', meta: 'line 4', pill: 'my.', lines: ['entity Books as', '  projection on my.'] }, tables: T(), file: 'srv', code: ['projection on my.'],
      cap: 'You type a projection and reach <code>my.</code>, the alias from the <code>using</code> statement.' });
    S.push({ at: 'check', token: { title: 'using', meta: 'resolved', pill: 'using', lines: ["sap.capire.bookshop as my", "from '../db/schema'"] }, tables: T(), file: 'srv', code: ['using { sap.capire.bookshop as my }'],
      cap: 'The language server validates the source and follows the <code>using</code> path into <code>db/schema.cds</code>.' });
    S.push({ at: 'ws', token: { title: 'lookup', meta: 'sap.capire.bookshop.*', pill: 'lookup', lines: ['definitions in', 'sap.capire.bookshop'] }, tables: T({ hi: ['sap.capire.bookshop.Books', 'sap.capire.bookshop.Authors'] }), file: 'schema', code: ['entity Books {', 'entity Authors {'],
      cap: 'It finds the definitions in that namespace.' });
    S.push({ at: 'feat', token: { title: 'proposals', meta: 'completion', pill: 'proposals', lines: ['Authors', 'Books'] }, tables: T(), file: 'srv', code: ['projection on my.'],
      cap: 'Code completion offers keywords, annotations, and identifiers, including ones defined in <code>using</code> references.' });
    S.push({ at: 'user:back', token: { title: 'suggest list', meta: 'my.', pill: 'list', lines: ['▸ Authors   entity', '  Books     entity'] }, tables: T(), file: 'srv', code: ['projection on my.'],
      cap: 'The editor shows the list. It completes <code>using</code> paths and i18n translation IDs as well.' });
    return S;
  }
  if (k === 'hover') {
    S.push({ at: 'user', token: { title: 'hover', meta: 'my.Books', pill: 'hover', lines: ['pointer over my.Books'] }, tables: T(), file: 'srv', code: ['projection on my.Books'],
      cap: 'You hover over <code>my.Books</code>.' });
    S.push({ at: 'check', token: { title: 'resolve', meta: 'my.Books', pill: 'resolve', lines: ['my.Books =', 'sap.capire.bookshop.Books'] }, tables: T(), file: 'srv', code: ['using { sap.capire.bookshop as my }'],
      cap: 'The language server resolves the name to its definition.' });
    S.push({ at: 'ws', token: { title: 'definition', meta: 'db/schema.cds', pill: 'Books', lines: ['/** Books for sale … */', "@title: 'Books'"] }, tables: T({ hi: ['sap.capire.bookshop.Books'] }), file: 'schema', code: ['/** Books for sale', "@title: 'Books'"],
      cap: 'It reads the definition with its doc comment and annotations.' });
    S.push({ at: 'feat', token: { title: 'hover text', meta: 'markdown', pill: 'hover', lines: ['entity sap.capire.bookshop.Books', 'Books for sale in the bookshop'] }, tables: T(), file: 'schema', code: ['/** Books for sale'],
      cap: 'Hover information shows doc comments, <code>@title</code> and <code>@description</code> annotations, and translations.' });
    S.push({ at: 'user:back', token: { title: 'hover card', meta: 'shown', pill: 'card', lines: ['entity sap.capire.bookshop.Books', 'Books for sale in the bookshop'] }, tables: T(), file: 'srv', code: ['projection on my.Books'],
      cap: 'The editor shows the card. For keywords, it shows documentation extracts of capire explaining the language concepts.' });
    return S;
  }
  if (k === 'refs') {
    S.push({ at: 'user', token: { title: 'Find All References', meta: 'Books', pill: 'references', lines: ['on sap.capire.bookshop.Books'] }, tables: T(), file: 'schema', code: ['entity Books {'],
      cap: 'In <code>db/schema.cds</code>, you ask for the references of <code>Books</code>.' });
    S.push({ at: 'check', token: { title: 'recompile', meta: 'depending models', pill: 'compile', lines: ['models that might have', 'changed are compiled'] }, tables: T(), file: 'settings', code: [],
      cap: '<em>Find All References</em> recompiles all models that might have changed due to a change in a depending model. Until a further change, reference calculation is reasonably fast.' });
    S.push({ at: 'ws', token: { title: 'where used', meta: '2 places', pill: 'search', lines: ['Authors.books', 'CatalogService.Books'] }, tables: T({ hi: ['sap.capire.bookshop.Authors', 'CatalogService.Books'] }), file: 'schema', code: ['books  : Association to many Books'],
      cap: 'Two definitions use <code>Books</code>: the association <code>books</code> in <code>Authors</code>, and the projection in <code>CatalogService</code>.' });
    S.push({ at: 'feat', token: { title: 'locations', meta: 'references', pill: 'locations', lines: ['db/schema.cds:14', 'srv/cat-service.cds:4'] }, tables: T(), file: 'srv', code: ['projection on my.Books'],
      cap: 'Where-used navigation: navigate to definitions, navigate to references, highlight occurrences.' });
    S.push({ at: 'user:back', token: { title: 'references', meta: '2 results', pill: 'results', lines: ['schema.cds  books : Association…', 'cat-service.cds  projection on my.Books'] }, tables: T(), file: 'srv', code: ['projection on my.Books'],
      cap: 'The editor lists both places. The CAP Project Explorer in the sidebar offers <em>Find References</em> and <em>Go to Definition</em>, too.' });
    return S;
  }
  if (k === 'quickfix') {
    S.push({ at: 'user', token: { title: 'unknown', meta: 'Books', pill: 'Books', lines: ['projection on Books', "isn't imported"] }, tables: T(), file: 'srv', code: ['projection on Books'],
      cap: 'You write <code>projection on Books</code> without a <code>using</code> statement. With <em>Cds &gt; Quickfix: ImportArtifact</em> switched on, you get quick fix proposals for such names.' });
    S.push({ at: 'check', token: { title: 'diagnostic', meta: 'error', pill: 'error', lines: ['Books is unknown here'] }, notes: { check: 'Underlined' }, tables: T(), file: 'settings', code: ['Quickfix: ImportArtifact'],
      cap: 'Validation marks the unknown artifact.' });
    S.push({ at: 'ws', token: { title: 'candidates', meta: 'whole workspace', pill: 'search', lines: ['sap.capire.bookshop.Books'] }, tables: T({ hi: ['sap.capire.bookshop.Books'] }), file: 'schema', code: ['entity Books {'],
      cap: 'For that, all definitions in the workspace need to be considered, which might be slow. That is why the setting is off by default.' });
    S.push({ at: 'feat', token: { title: 'quick fix', meta: 'proposal', pill: 'fix', lines: ['Create using statement', 'for Books'] }, tables: T(), file: 'srv', code: ['projection on Books'],
      cap: 'Quick fixes: create a <code>using</code> statement for unknown artifacts, maintain missing translations, convert <code>@cds.doc</code> and <code>@description</code> to doc comments.' });
    S.push({ at: 'user:back', token: { title: 'light bulb', meta: 'click to apply', pill: 'apply', lines: ['a using statement', 'for Books is added'] }, tables: T(), file: 'srv', code: ['service CatalogService'],
      cap: 'You pick the proposal and a <code>using</code> statement for <code>Books</code> is added. capire doesn\'t show its exact text.' });
    return S;
  }
  // format
  S.push({ at: 'user', token: { title: 'typing', meta: 'ends with ;', pill: ';', lines: ['entity   Authors as    projection', '  on my.Authors;'] }, tables: T(), file: 'srv', code: ['entity   Authors'],
    cap: 'You finish a statement with <code>;</code>. Code formatting works for the whole document, a selected range, and on the fly when you complete statements with <code>;</code> or <code>}</code>. In VS Code, Format on Type is an editor setting you tick in the user settings; this example has it on.' });
  S.push({ at: 'check', token: { title: 'parse', meta: 'statement', pill: 'parse', lines: ['entity Authors', 'as projection on my.Authors'] }, tables: T(), file: 'srv', code: ['entity   Authors'],
    cap: 'The language server parses the completed statement.' });
  S.push({ at: 'ws', token: { title: 'options', meta: '.cdsprettier.json', pill: 'options', lines: ['command line options', '.cdsprettier.json', 'default options'] }, tables: T(), file: 'settings', code: [],
    cap: 'The formatting options come from the settings: <em>CDS: Show Formatting Options Configuration</em> shows them in three tabs, Alignment, Other and Whitespace. A <code>.cdsprettier.json</code> file in the project takes precedence over the defaults.' });
  S.push({ at: 'feat', token: { title: 'edits', meta: 'whitespace', pill: 'edits', lines: ['entity Authors as projection', '  on my.Authors;'] }, tables: T(), file: 'srv', code: ['entity   Authors'],
    cap: 'It returns the edits for that statement.' });
  S.push({ at: 'user:back', token: { title: 'formatted', meta: 'on type', pill: 'formatted', lines: ['entity Books   as projection on my.Books;', 'entity Authors as projection on my.Authors;'] }, tables: T(), file: 'srv', code: ['entity   Authors'],
    cap: 'The statement is formatted. Format on save and on paste depend on the IDE: in VS Code, tick them in the user settings filtered for Format.' });
  return S;
}

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  complete: [
    'You are typing and reach <code>my.</code>, the short name your file gave to the bookshop model.',
    'The helper checks your file and follows the <code>using</code> line to the model file.',
    'It finds the things defined in the bookshop model.',
    'It offers what fits here: Authors and Books.',
    'The editor shows a small list to pick from.',
  ],
  hover: [
    'You hold the mouse over <code>my.Books</code>.',
    'The helper works out which Books you mean.',
    'It reads the definition, with the comment written above it.',
    'It turns the comment and the title into a small card.',
    'The editor shows the card: "Books for sale in the bookshop".',
  ],
  refs: [
    'In the model file, you ask where Books is used.',
    'The helper re-checks the files that might have changed.',
    'It finds two places that use Books.',
    'It collects where they are: file and line.',
    'The editor lists both places, and you can jump to each.',
  ],
  quickfix: [
    'You write <code>projection on Books</code>, but your file never said where Books comes from.',
    'The helper underlines Books as unknown.',
    'It searches the whole project for something called Books. That can be slow, so it\'s switched off by default.',
    'It finds it and offers a fix: add a <code>using</code> line.',
    'You click the light bulb and the line is added at the top of the file.',
  ],
  format: [
    'You finish a line with a semicolon. That is a sign the statement is complete.',
    'The helper reads the finished statement.',
    'It looks up how you like your code laid out, from your settings.',
    'It works out which spaces to add or remove.',
    'The line is tidied up right away.',
  ],
};

/* ----- the lab: pick a feature, what you type, and the settings ----- */
const DOCS = { Books: '/** Books for sale in the bookshop */', Authors: '' };
const REFS = { Books: [['Authors.books', 'db/schema.cds:14'], ['CatalogService.Books', 'srv/cat-service.cds:4']], Authors: [['Books.author', 'db/schema.cds:8']] };
const STMT = /^\s*entity\s+(\w+)\s+as\s+projection\s+on\s+my\.(\w+)\s*(;?)\s*$/;
const settingsFor = (v) => SETTINGS.replace(/ImportArtifact\s+off\s+\(on for quick fixes\)/, `ImportArtifact           ${v.importArtifact ? 'on' : 'off'}`);
function srvFor(v) {
  const using = v.using ? "using { sap.capire.bookshop as my } from '../db/schema';\n\n" : '';
  const tgt = String(v.target).trim();
  if (v.feature === 'format') return `${using}service CatalogService {\n  entity Books as projection on my.Books;\n  ${tgt}\n}`;
  if (v.feature === 'complete') return `${using}service CatalogService {\n  entity Books as projection on ${tgt}|\n}`;
  if (v.feature === 'quickfix' || v.feature === 'hover') return `${using}service CatalogService {\n  entity Books as projection on ${tgt};\n}`;
  return `${using}service CatalogService {\n  entity Books as projection on my.Books;\n}`;
}

function simulateEd(v) {
  const tgt = String(v.target).trim();
  const T = (x = {}) => ({ ws: { rows: DEFS, ...x } });
  const S = [];
  const f = v.feature;
  if (f === 'complete') {
    const m = tgt.match(/^my\.(\w*)$/);
    if (!m) throw new LabError('For completion, type my. and optionally the first letters, like my.B');
    if (!v.using) throw new LabError('Without the using statement, my isn\'t defined in this file. What the editor proposes then isn\'t modelled: switch the using statement on.');
    const all = ['Authors', 'Books'];
    const hits = all.filter((x) => x.toLowerCase().startsWith(m[1].toLowerCase()));
    S.push({ at: 'user', token: { title: 'typing', meta: 'line 4', pill: tgt, lines: ['entity Books as', `  projection on ${tgt}`] }, tables: T(), file: 'srv', code: [`projection on ${tgt}`],
      cap: `You type <code>${tgt}</code>.`, simple: `You type ${tgt}.` });
    S.push({ at: 'check', token: { title: 'using', meta: 'resolved', pill: 'using', lines: ['sap.capire.bookshop as my'] }, tables: T(), file: 'srv', code: ['using { sap.capire.bookshop as my }'],
      cap: 'The language server follows the <code>using</code> statement: <code>my</code> stands for <code>sap.capire.bookshop</code>.', simple: 'The helper knows that my means the bookshop model.' });
    S.push({ at: 'ws', token: { title: 'lookup', meta: 'sap.capire.bookshop.*', pill: 'lookup', lines: all.map((x) => `sap.capire.bookshop.${x}`) }, tables: T({ hi: hits.map((x) => `sap.capire.bookshop.${x}`) }), file: 'schema', code: hits.map((x) => `entity ${x} {`),
      cap: 'It finds the definitions in that namespace.', simple: 'It finds what the bookshop model defines.' });
    S.push({ at: 'feat', token: { title: 'proposals', meta: 'completion', pill: 'proposals', lines: hits.length ? hits : ['(none match)'] }, tables: T(), file: 'srv', code: [],
      cap: m[1] ? `Identifiers from the <code>using</code> reference are proposed; the list keeps those starting with <code>${m[1]}</code>.` : 'Identifiers defined in the <code>using</code> reference are proposed.',
      simple: hits.length ? `It offers ${hits.join(' and ')}.` : 'Nothing in the model starts with those letters.' });
    S.push({ at: 'user:back', token: { title: 'suggest list', meta: tgt, pill: 'list', lines: hits.length ? hits.map((x, i) => `${i ? ' ' : '▸'} ${x}   entity`) : ['no suggestions'] }, tables: T(), file: 'srv', code: [],
      cap: hits.length ? 'The editor shows the list to pick from.' : 'No identifier fits what you typed.', simple: hits.length ? 'The editor shows the list.' : 'There is nothing to pick.' });
    return { steps: S, outcome: hits.length ? `Done: ${hits.length} proposal${hits.length === 1 ? '' : 's'}` : 'Done: no matching proposals', scene: 'complete' };
  }
  if (f === 'hover') {
    const m = tgt.match(/^my\.(Books|Authors)$/);
    if (!m) throw new LabError('Point at my.Books or my.Authors.');
    if (!v.using) throw new LabError('Without the using statement, my isn\'t defined, so there is nothing to resolve. Switch the using statement on.');
    const n = m[1];
    const doc = DOCS[n];
    S.push({ at: 'user', token: { title: 'hover', meta: tgt, pill: 'hover', lines: [`pointer over ${tgt}`] }, tables: T(), file: 'srv', code: [tgt], cap: `You hover over <code>${tgt}</code>.`, simple: `You hold the mouse over ${tgt}.` });
    S.push({ at: 'check', token: { title: 'resolve', meta: tgt, pill: 'resolve', lines: [`${tgt} =`, `sap.capire.bookshop.${n}`] }, tables: T(), file: 'srv', code: ['using { sap.capire.bookshop as my }'],
      cap: 'The language server resolves the name to its definition.', simple: `The helper works out which ${n} you mean.` });
    S.push({ at: 'ws', token: { title: 'definition', meta: 'db/schema.cds', pill: n, lines: doc ? [doc.slice(0, 26) + ' … */', "@title: 'Books'"] : [`entity ${n} {`, '(no doc comment)'] }, tables: T({ hi: [`sap.capire.bookshop.${n}`] }), file: 'schema', code: [doc ? '/** Books for sale' : `entity ${n} {`],
      cap: doc ? 'It reads the definition with its doc comment and annotations.' : `It reads the definition. <code>${n}</code> has no doc comment and no <code>@title</code> in this model.`,
      simple: doc ? 'It reads the definition, with the comment above it.' : `${n} has no comment written above it.` });
    S.push({ at: 'feat', token: { title: 'hover text', meta: 'markdown', pill: 'hover', lines: [`entity sap.capire.bookshop.${n}`, ...(doc ? ['Books for sale in the bookshop'] : [])] }, tables: T(), file: 'schema', code: [],
      cap: doc ? 'Hover information shows doc comments and <code>@title</code>.' : 'There is no doc comment, <code>@title</code> or <code>@description</code> to add to the card.', simple: doc ? 'It makes a small card from the comment.' : 'The card only has the name.' });
    S.push({ at: 'user:back', token: { title: 'hover card', meta: 'shown', pill: 'card', lines: [`entity sap.capire.bookshop.${n}`, ...(doc ? ['Books for sale in the bookshop'] : [])] }, tables: T(), file: 'srv', code: [],
      cap: doc ? 'The editor shows the card with the doc comment.' : 'The editor shows the card with the definition only. Add a doc comment to <code>Authors</code> to see it here.', simple: doc ? 'The editor shows the card.' : 'The card shows the name, without a description.' });
    return { steps: S, outcome: doc ? 'Done: shows the doc comment' : 'Done: no doc comment to show', scene: 'hover' };
  }
  if (f === 'refs') {
    if (!REFS[tgt]) throw new LabError('Ask for the references of Books or Authors.');
    if (!v.using) throw new LabError('Without the using statement, the projection in srv/cat-service.cds doesn\'t resolve. Switch it on.');
    const r = REFS[tgt];
    S.push({ at: 'user', token: { title: 'Find All References', meta: tgt, pill: 'references', lines: [`on sap.capire.bookshop.${tgt}`] }, tables: T(), file: 'schema', code: [`entity ${tgt} {`],
      cap: `In <code>db/schema.cds</code>, you ask for the references of <code>${tgt}</code>.`, simple: `You ask where ${tgt} is used.` });
    S.push({ at: 'check', token: { title: 'recompile', meta: 'depending models', pill: 'compile', lines: ['models that might have', 'changed are compiled'] }, tables: T(), file: 'settings', code: [],
      cap: '<em>Find All References</em> recompiles all models that might have changed due to a change in a depending model.', simple: 'The helper re-checks the files that might have changed.' });
    S.push({ at: 'ws', token: { title: 'where used', meta: `${r.length} place${r.length === 1 ? '' : 's'}`, pill: 'search', lines: r.map((x) => x[0]) }, tables: T({ hi: tgt === 'Books' ? ['sap.capire.bookshop.Authors', 'CatalogService.Books'] : ['sap.capire.bookshop.Books'] }), file: 'schema', code: tgt === 'Books' ? ['books  : Association to many Books'] : ['author : Association to Authors'],
      cap: tgt === 'Books' ? 'Two definitions use <code>Books</code>: the association <code>books</code> in <code>Authors</code>, and the projection in <code>CatalogService</code>.' : 'One definition uses <code>Authors</code>: the association <code>author</code> in <code>Books</code>. <code>Authors.books</code> points back with <code>$self</code>, which doesn\'t name Authors.',
      simple: `It finds ${r.length === 1 ? 'one place' : 'two places'} that use ${tgt}.` });
    S.push({ at: 'feat', token: { title: 'locations', meta: 'references', pill: 'locations', lines: r.map((x) => x[1]) }, tables: T(), file: 'schema', code: [],
      cap: 'Where-used navigation collects the locations.', simple: 'It collects the file and line of each.' });
    S.push({ at: 'user:back', token: { title: 'references', meta: `${r.length} result${r.length === 1 ? '' : 's'}`, pill: 'results', lines: r.map((x) => `${x[1]}  ${x[0]}`) }, tables: T(), file: 'srv', code: [],
      cap: 'The editor lists them, and you can navigate to each.', simple: 'The editor lists them, and you can jump to each.' });
    return { steps: S, outcome: `Done: ${r.length} reference${r.length === 1 ? '' : 's'}`, scene: 'refs' };
  }
  if (f === 'quickfix') {
    const m = tgt.match(/^(my\.)?(Books|Authors)$/);
    if (!m) throw new LabError('Write the name after "projection on": Books, Authors, my.Books or my.Authors.');
    if (m[1] && !v.using) throw new LabError('my. needs the using statement that defines it. Switch the using statement on, or write Books without my.');
    const n = m[2];
    S.push({ at: 'user', token: { title: 'typing', meta: n, pill: tgt, lines: [`projection on ${tgt}`] }, tables: T(), file: 'srv', code: [`projection on ${tgt}`],
      cap: `You write <code>projection on ${tgt}</code>.`, simple: `You write projection on ${tgt}.` });
    if (m[1]) {
      S.push({ at: 'check', token: { title: 'resolved', meta: 'no error', pill: 'ok', lines: [`${tgt} =`, `sap.capire.bookshop.${n}`] }, notes: { check: 'No problem' }, dim: ['feat'], tables: T(), file: 'srv', code: ['using { sap.capire.bookshop as my }'],
        cap: `<code>${tgt}</code> resolves through the <code>using</code> statement, so nothing is underlined.`, simple: 'The name is known, so nothing is underlined.' });
      S.push({ at: 'user:back', token: { title: 'nothing to fix', meta: 'no light bulb', pill: 'ok', lines: ['no diagnostic'] }, dim: ['feat'], tables: T(), file: 'srv', code: [],
        cap: 'There is no unknown artifact, so there is no quick fix to offer.', simple: 'There is nothing to fix.' });
      return { steps: S, outcome: 'Done: nothing to fix', scene: 'quickfix' };
    }
    S.push({ at: 'check', token: { title: 'diagnostic', meta: 'error', pill: 'error', lines: [`${n} is unknown here`] }, notes: { check: 'Underlined' }, tables: T(), file: 'srv', code: [`projection on ${tgt}`],
      cap: `<code>${n}</code> isn't imported via a <code>using</code> statement, so validation marks it.`, simple: `${n} is underlined: the file doesn't say where it comes from.` });
    if (!v.importArtifact) {
      S.push({ at: 'feat', token: { title: 'no proposal', meta: 'setting off', pill: 'off', lines: ['Quickfix: ImportArtifact', 'is off'] }, notes: { feat: 'Off' }, tables: T(), file: 'settings', code: ['Quickfix: ImportArtifact'],
        cap: '<em>Cds &gt; Quickfix: ImportArtifact</em> is off by default, because all definitions in the workspace need to be considered, which might be slow. So no import is proposed.', simple: 'Searching the whole project for a fix is switched off, so no fix is offered.' });
      S.push({ at: 'user:back', token: { title: 'underlined', meta: 'no fix', pill: 'error', lines: [`${n} stays underlined`] }, tables: T(), file: 'settings', code: ['Quickfix: ImportArtifact'],
        cap: 'The error stays, without a light bulb. Switch the setting on to get the proposal.', simple: 'The mistake stays underlined, with no fix to click.' });
      return { steps: S, outcome: 'No proposal: ImportArtifact is off', scene: 'quickfix' };
    }
    S.push({ at: 'ws', token: { title: 'candidates', meta: 'whole workspace', pill: 'search', lines: [`sap.capire.bookshop.${n}`] }, tables: T({ hi: [`sap.capire.bookshop.${n}`] }), file: 'schema', code: [`entity ${n} {`],
      cap: 'With the setting on, all definitions in the workspace are considered.', simple: `It searches the whole project and finds ${n}.` });
    S.push({ at: 'feat', token: { title: 'quick fix', meta: 'proposal', pill: 'fix', lines: ['Create using statement', `for ${n}`] }, tables: T(), file: 'srv', code: [],
      cap: 'Quick fix: create a <code>using</code> statement for the unknown artifact.', simple: 'It offers a fix: add a using line.' });
    S.push({ at: 'user:back', token: { title: 'light bulb', meta: 'click to apply', pill: 'apply', lines: ['a using statement', `for ${n} is added`] }, tables: T(), file: 'srv', code: [],
      cap: `You pick the proposal and a <code>using</code> statement for <code>${n}</code> is added. capire doesn't show its exact text.`, simple: 'You click it and the line is added.' });
    return { steps: S, outcome: 'Done: using statement proposed', scene: 'quickfix' };
  }
  // format on type
  const m = tgt.match(STMT);
  if (!m) throw new LabError('Type a projection like: entity   Authors as    projection on my.Authors;');
  if (m[1] !== m[2] || !['Books', 'Authors'].includes(m[2])) throw new LabError('Use Books or Authors, with the same name on both sides, like entity Authors as projection on my.Authors;');
  if (!v.using) throw new LabError('my. needs the using statement. Switch it on.');
  const done = `entity ${m[1]} as projection on my.${m[2]};`;
  S.push({ at: 'user', token: { title: 'typing', meta: m[3] ? 'ends with ;' : 'not finished', pill: m[3] || '…', lines: [tgt] }, tables: T(), file: 'srv', code: [tgt.slice(0, 12)],
    cap: m[3] ? 'You finish the statement with <code>;</code>.' : 'The statement isn\'t finished yet: there is no <code>;</code>.', simple: m[3] ? 'You finish the line with a semicolon.' : 'The line has no semicolon yet.' });
  if (!m[3]) {
    S.push({ at: 'check', token: { title: 'waiting', meta: 'no ; or }', pill: 'wait', lines: ['statement not complete'] }, dim: ['feat'], tables: T(), file: 'srv', code: [],
      cap: 'On-the-fly formatting happens when you complete statements with <code>;</code> or <code>}</code>, so nothing happens yet.', simple: 'Tidying only happens when a line is finished with ; or }.' });
    S.push({ at: 'user:back', token: { title: 'unchanged', meta: 'as typed', pill: 'as typed', lines: [tgt] }, dim: ['feat'], tables: T(), file: 'srv', code: [],
      cap: 'The line stays as you typed it. Format the document or a range to tidy it anyway.', simple: 'The line stays as you typed it.' });
    return { steps: S, outcome: 'Not formatted yet: no ; or }', scene: 'format' };
  }
  S.push({ at: 'check', token: { title: 'parse', meta: 'statement', pill: 'parse', lines: [`entity ${m[1]}`, `as projection on my.${m[2]}`] }, tables: T(), file: 'srv', code: [],
    cap: 'The language server parses the completed statement.', simple: 'The helper reads the finished line.' });
  S.push({ at: 'ws', token: { title: 'options', meta: 'precedence', pill: 'options', lines: ['1 command line options', '2 .cdsprettier.json', '3 default options'] }, tables: T(), file: 'settings', code: [],
    cap: 'The effective formatting options are calculated in order: command line options, then <code>.cdsprettier.json</code>, then the defaults.', simple: 'It checks how you like your code laid out.' });
  S.push({ at: 'feat', token: { title: 'edits', meta: 'whitespace', pill: 'edits', lines: [done] }, tables: T(), file: 'srv', code: [],
    cap: 'It returns the whitespace edits for that statement.', simple: 'It works out which spaces to change.' });
  S.push({ at: 'user:back', token: { title: 'formatted', meta: 'on type', pill: 'formatted', lines: [done] }, tables: T(), file: 'srv', code: [],
    cap: 'The statement is formatted. The exact spacing depends on your formatting options.', simple: 'The line is tidied up.' });
  return { steps: S, outcome: 'Done: statement formatted', scene: 'format' };
}

const ED_DEFAULTS = { feature: 'complete', target: 'my.', using: true, importArtifact: false };
const ED_PRESETS = [
  { label: 'Complete my.', values: {}, expect: 'Done: 2 proposals', note: 'Identifiers defined in <code>using</code> references.' },
  { label: 'Complete my.B', values: { target: 'my.B' }, expect: 'Done: 1 proposal', note: 'Only Books starts with B.' },
  { label: 'Hover an entity with no doc comment', values: { feature: 'hover', target: 'my.Authors' }, expect: 'Done: no doc comment to show', note: 'Hover shows doc comments, <code>@title</code> and <code>@description</code>; Authors has none.' },
  { label: 'References of Authors', values: { feature: 'refs', target: 'Authors' }, expect: 'Done: 1 reference', note: 'Only <code>Books.author</code> names Authors.' },
  { label: 'Quick fix, setting off', values: { feature: 'quickfix', target: 'Books', using: false }, expect: 'No proposal: ImportArtifact is off', note: 'The setting is off by default.' },
  { label: 'Quick fix, setting on', values: { feature: 'quickfix', target: 'Books', using: false, importArtifact: true }, expect: 'Done: using statement proposed', note: 'Now all definitions in the workspace are considered.' },
  { label: 'Format, no ;', values: { feature: 'format', target: 'entity   Authors as    projection on my.Authors' }, expect: 'Not formatted yet: no ; or }', note: 'On the fly means when you complete the statement.' },
  { label: 'Format on ;', values: { feature: 'format', target: 'entity   Authors as    projection on my.Authors;' }, expect: 'Done: statement formatted', note: 'Completing with <code>;</code> triggers it.' },
];

export function mountEditors(stage) {
  mountScene(stage, {
    flow: '#ed-flow', code: '#ed-code', choices: '#ed-choices', initial: 'complete',
    label: 'An edit in VS Code travelling to the CDS language server and back', name: 'CDS language server',
    codeLabel: 'The files being edited and the settings',
    files: [
      { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: SRV.complete },
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: SCHEMA },
      { id: 'settings', label: 'settings', lang: 'text', code: SETTINGS },
    ],
    setCode(code, k) { code.setCode('srv', SRV[k]); code.setCode('settings', SETTINGS); },
    actors, steps, simple: SIMPLE,
    lab: {
      summary: 'Pick a feature, type something, change the settings',
      intro: 'Choose a feature, type what you would type or point at in <code>srv/cat-service.cds</code>, switch the <code>using</code> statement and the quick fix setting, then run it.',
      fields: [
        { id: 'feature', label: 'Feature', type: 'select', options: [['complete', 'Code completion'], ['hover', 'Hover information'], ['refs', 'Find All References'], ['quickfix', 'Quick fix'], ['format', 'Format on type']] },
        { id: 'target', label: 'You type or point at', type: 'text', wide: true, hint: 'my.B · my.Authors · Books · entity   Authors as projection on my.Authors;' },
        { id: 'using', label: "File has <code>using { sap.capire.bookshop as my }</code>", type: 'toggle' },
        { id: 'importArtifact', label: '<code>Cds &gt; Quickfix: ImportArtifact</code> on', type: 'toggle' },
      ],
      defaults: ED_DEFAULTS,
      presets: ED_PRESETS,
      run: simulateEd,
      labCode(code, r, v) { code.setCode('srv', srvFor(v)); code.setCode('settings', settingsFor(v)); },
      challenges: [
        { id: 'ed-quickfix', title: 'Get the using statement proposed',
          task: 'The file has no <code>using</code> statement and says <code>projection on Books</code>. Get the editor to propose a <code>using</code> statement for it, without writing one yourself.',
          start: { feature: 'quickfix', target: 'Books', using: false }, outcome: 'Done: using statement proposed',
          check: (v) => (!v.using ? true : 'Leave the using statement out: the quick fix should add it.'),
          hint: 'Which setting gives quick fix proposals for names that aren\'t imported?',
          solution: { importArtifact: true },
          done: '<em>Cds &gt; Quickfix: ImportArtifact</em> is off by default. Enable it to get quickfix proposals for artifact names, like entities, that aren\'t imported via a <code>using</code> statement; all definitions in the workspace are then considered, which might be slow.' },
        { id: 'ed-one-proposal', title: 'Narrow the proposals to one',
          task: 'After <code>my.</code>, completion proposes Authors and Books. Type so that only <code>Authors</code> is proposed.',
          start: {}, outcome: 'Done: 1 proposal',
          check: (v, r) => (r.steps.at(-1).token.lines.join(' ').includes('Authors') ? true : 'The one proposal should be Authors.'),
          hint: 'Type the first letter after <code>my.</code>.',
          solution: { target: 'my.A' },
          done: 'Code completion covers identifiers, including ones defined in <code>using</code> references. In this lab the list keeps the names that start with what you typed.' },
        { id: 'ed-format', title: 'Trigger formatting on the fly',
          task: 'The line <code>entity   Authors as    projection on my.Authors</code> stays as typed. Make the formatter tidy it on the fly.',
          start: { feature: 'format', target: 'entity   Authors as    projection on my.Authors' }, outcome: 'Done: statement formatted',
          hint: 'On the fly means when you complete the statement.',
          solution: { target: 'entity   Authors as    projection on my.Authors;' },
          done: 'Code formatting works on the fly when completing statements using <code>;</code> or <code>}</code>, for the whole document, or for a selected range.' },
      ],
    },
    quiz: [
      { q: 'Where does the editor get the proposals after <code>my.</code>?', options: ['From a fixed keyword list', 'From the definitions the using statement refers to'], answer: 1,
        why: 'capire: code completion covers identifiers, including ones defined in <code>using</code> references.' },
      { q: 'You write <code>projection on Books</code> without importing it. Default settings. Do you get a quick fix to add the using statement?', options: ['Yes', 'No, ImportArtifact is off by default'], answer: 1,
        why: '<em>Cds &gt; Quickfix: ImportArtifact</em> defaults to off, because all definitions in the workspace need to be considered, which might be slow.' },
      { q: 'When does on-the-fly formatting kick in?', options: ['On every key you press', 'When you complete a statement with ; or }'], answer: 1,
        why: 'capire lists formatting on the fly when completing statements using <code>;</code> or <code>}</code>.' },
      { q: 'A <code>.cdsprettier.json</code> and command line options set the same option. Which wins?', options: ['.cdsprettier.json', 'The command line option'], answer: 1,
        why: 'The effective options are calculated in order of precedence: command line options, options from .cdsprettier.json, default options.' },
    ],
    quizHref: ED_HREF,
  });
}
