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

const FEATURE = {
  complete: { title: 'completion', code: 'identifiers' },
  hover: { title: 'hover', code: 'doc comments' },
  refs: { title: 'where-used', code: 'references' },
  quickfix: { title: 'quick fix', code: 'using statement' },
  format: { title: 'format', code: 'on ; or }' },
};

function actors(k) {
  return [
    { id: 'user', kind: 'app', icon: 'editor', title: 'VS Code', sub: 'srv/cat-service.cds', outCaption: 'You type', inCaption: 'Editor shows', grow: 1.15, min: 210 },
    { id: 'ls', kind: 'service', title: 'CDS language server', sub: 'SAP CDS Language Support', grow: 1.6, min: 250, stations: [
      { id: 'check', title: 'validate', code: '.cds sources' },
      { id: 'feat', ...FEATURE[k], lane: 'out' },
    ] },
    { id: 'ws', kind: 'db', icon: 'folder', plain: true, title: 'Workspace', sub: 'your CDS model', inCaption: 'Looks up', outCaption: 'Found', grow: 2, min: 280,
      table: { name: 'definitions', key: 'name', columns: ['name', 'kind', 'file'], rows: DEFS } },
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
    S.push({ at: 'check', token: { title: 'diagnostic', meta: 'error', pill: 'error', lines: ['artifact Books not found'] }, notes: { check: 'Underlined' }, tables: T(), file: 'settings', code: ['Quickfix: ImportArtifact'],
      cap: 'Validation marks the unknown artifact.' });
    S.push({ at: 'ws', token: { title: 'candidates', meta: 'whole workspace', pill: 'search', lines: ['sap.capire.bookshop.Books'] }, tables: T({ hi: ['sap.capire.bookshop.Books'] }), file: 'schema', code: ['entity Books {'],
      cap: 'For that, all definitions in the workspace need to be considered, which might be slow. That is why the setting is off by default.' });
    S.push({ at: 'feat', token: { title: 'quick fix', meta: 'proposal', pill: 'fix', lines: ['Create using statement', 'for Books'] }, tables: T(), file: 'srv', code: ['projection on Books'],
      cap: 'Quick fixes: create a <code>using</code> statement for unknown artifacts, maintain missing translations, convert <code>@cds.doc</code> and <code>@description</code> to doc comments.' });
    S.push({ at: 'user:back', token: { title: 'light bulb', meta: 'click to apply', pill: 'apply', lines: ['using { sap.capire.bookshop.Books }', "  from '../db/schema';"] }, tables: T(), file: 'srv', code: ['service CatalogService'],
      cap: 'You pick the proposal and the <code>using</code> statement is added at the top of the file.' });
    return S;
  }
  // format
  S.push({ at: 'user', token: { title: 'typing', meta: 'ends with ;', pill: ';', lines: ['entity   Authors as    projection', '  on my.Authors;'] }, tables: T(), file: 'srv', code: ['entity   Authors'],
    cap: 'You finish a statement with <code>;</code>. Code formatting works for the whole document, a selected range, and on the fly when you complete statements with <code>;</code> or <code>}</code>.' });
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
    setCode(code, k) { code.setCode('srv', SRV[k]); },
    actors, steps,
  });
}
