// Scene: SAP Document Management Service plugin (@cap-js/sdm). A file is attached to a project:
// the plugin creates the attachments row (metadata, no content) and stores the content in the
// SAP Document Management repository; renames and deletes reach both. Model: capire plugins
// (#@cap-js/sdm) and the plugin's README that capire links to (Use @cap-js/sdm plugin,
// Support for Non-Draft Attachments, Validation and Error Handling, Known Restrictions).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

/* ----- mount: flow, player, code panel, scenario buttons, lab, quiz ----- */

const ICONS = {
  terminal: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>',
  folder: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  cloud: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 25h15a6 6 0 0 0 .8-11.95A8 8 0 0 0 9.3 12 6.5 6.5 0 0 0 9 25z"/></svg>',
  docs: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h11l5 5v19H9z"/><path d="M20 4v5h5M13 15h8M13 19h8M13 23h5"/></svg>',
  flow: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="8" height="7" rx="2"/><rect x="21" y="6" width="8" height="7" rx="2"/><rect x="12" y="20" width="8" height="7" rx="2"/><path d="M11 9.5h10M7 13v4a3 3 0 0 0 3 3h2M25 13v4a3 3 0 0 1-3 3h-2"/></svg>',
  server: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="9" rx="2"/><rect x="4" y="18" width="24" height="9" rx="2"/><path d="M9 9.5h.01M9 22.5h.01M14 9.5h9M14 22.5h9"/></svg>',
  cluster: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l11 6.5v13L16 29 5 22.5v-13z"/><path d="M16 10l5.5 3.2v6.6L16 23l-5.5-3.2v-6.6z"/></svg>',
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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

// a second table inside the database card, drawn like the first one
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
      const rows = ts.rows ?? t.rows ?? [];
      const key = t.key ?? t.columns[0];
      const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
      const cells = ts.cells || {};
      el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
        const k = String(r[key]);
        const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>${t.columns.map((c) => `<td${(cells[k] || []).includes(c) ? ' class="is-hi"' : ''}>${esc(r[c])}</td>`).join('')}</tr>`;
      }).join('') : `<tr class="fl-empty"><td colspan="${t.columns.length}">${esc(ts.empty ?? t.empty ?? 'No rows yet')}</td></tr>`;
      const n = rows.filter((r) => !struck.includes(String(r[key]))).length;
      el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
    },
  };
}

function mountScene(stage, p, cfg) {
  const choices = stage.querySelector(`#${p}-choices`);
  const host = stage.querySelector(`#${p}-flow`);
  const flow = new Flow(host, { actors: cfg.actors, label: cfg.label });
  cfg.actors.forEach((a) => {
    if (a.icon && ICONS[a.icon]) { const ic = host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`); if (ic) ic.innerHTML = ICONS[a.icon]; }
  });
  const second = cfg.second ? addTable(host, cfg.second.actor, cfg.second, flow) : null;
  wrapTables(host);
  if (second) {
    const set = flow.set.bind(flow);
    flow.set = (st) => { set(st); second.render(st.tables2); };
  }
  const code = codePanel(stage.querySelector(`#${p}-code`), cfg.files, { label: cfg.codeLabel ?? 'Code' });
  const S = cfg.scenarios;
  const first = Object.keys(S)[0];
  let steps = S[first];
  flow.reserve(Object.values(S).flat());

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
    io.observe(host);
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}


const CAP = 'https://cap.cloud.sap/docs/plugins/#@cap-js/sdm';
const RM = 'https://www.npmjs.com/package/@cap-js/sdm';

const MODEL = `using { sap.capire.incidents as my } from '../db/schema';
using { sap.attachments.Attachments } from '@cap-js/sdm';

extend my.Projects with { attachments: Composition of many Attachments }

// Service definition
service ProcessorService {
  entity Projects as projection on my.Projects; // Non-draft entity
  entity Projects.attachments as projection on my.Projects.attachments;
}`;

const http = (o) => {
  if (o.op === 'upload') return `POST /Projects(ID=<project-id>)/attachments
Content-Type: application/json

{
  "filename": "${o.filename}"
}

PUT /Projects(ID=<project-id>)/attachments(ID=<attachment-id>)/content
Content-Type: application/pdf

<binary file content>`;
  if (o.op === 'rename') return `PATCH /Projects(ID=<project-id>)/attachments(ID=<attachment-id>)
Content-Type: application/json

{
  "filename": "${o.newname}"
}`;
  return `DELETE /Projects(ID=<project-id>)/attachments(ID=<attachment-id>)`;
};

const START_ROWS = [{ ID: 'a1', filename: 'specs.pdf', note: 'Kick-off' }];
const START_DOCS = [{ document: 'specs.pdf', createdBy: 'alice' }];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'Fiori app or HTTP client', outCaption: 'Sends', inCaption: 'Gets the response', grow: 1, min: 180,
    info: { what: 'Someone who attaches a file to a project, renames it or deletes it. For a non-draft entity these are plain OData requests on the <code>attachments</code> composition.',
      like: 'Handing a document to the front desk to file with a case.' } },
  { id: 'srv', kind: 'service', title: 'ProcessorService', sub: 'with @cap-js/sdm', grow: 2,
    info: { what: 'Your service. Because <code>Projects</code> has a composition of <code>Attachments</code> from <code>@cap-js/sdm</code>, the plugin handles the attachment requests for it.',
      like: 'A clerk who keeps the index card here and sends the paper to the archive.',
      capire: 'To use this CAP-level integration, extend a domain model by using the predefined aspect called Attachments', href: CAP, code: "extend my.Incidents with {\n  attachments: Composition of many Attachments\n}" },
    stations: [
      { id: 'check', title: 'validate', code: 'filename', does: 'Checks the file name first',
        info: { what: 'The plugin validates non-draft attachments: it rejects restricted characters such as <code>/</code> and <code>\\</code>, empty file names, duplicate file names within the same entity, and operations on attachments that don\'t exist.',
          like: 'The clerk checks the label before filing anything.', href: CAP } },
      { id: 'sdm', title: '@cap-js/sdm', code: 'repository call', does: 'Stores, renames or deletes the file',
        info: { what: 'The plugin talks to the SAP Document Management repository: PUT on <code>/content</code> uploads the file there, a changed file name renames it there, and DELETE removes it there.',
          like: 'The courier who carries the paper to the archive and back.',
          capire: 'Automatic Management of File Operations: Effortlessly manage file operations, including upload, view, download, delete, and rename functions, with built-in automation.', href: CAP } },
    ] },
  { id: 'db', kind: 'db', title: 'Where it lands', sub: 'repository and app database', icon: 'cloud', grow: 1.6, min: 260, inCaption: 'Write', outCaption: 'Done',
    info: { what: 'Two places. The file content goes to the SAP Document Management repository. The attachment record (file name, note) is a row of the <code>attachments</code> composition in your app\'s database.',
      like: 'The archive holds the paper; the index card stays in the office.',
      capire: 'The SAP Document Management Service plugin lets you easily store attachments (documents) in an SAP Document Management service Repository.', href: CAP },
    table: { name: 'SDM repository', key: 'document', columns: ['document', 'createdBy'], rows: START_DOCS,
      info: { what: 'The documents in the repository that is configured for the app. Only non-versioned repositories are supported.', like: 'The shelves in the archive.' } } },
];
const SECOND = { actor: 'db', name: 'Projects.attachments', key: 'ID', columns: ['ID', 'filename', 'note'], rows: START_ROWS,
  info: { what: 'The attachment records in your app\'s database. A POST creates the record without content; the content lives in the repository.', like: 'The index cards in the office.' } };

const BAD = /[/\\]/;

function simulate(o) {
  if (o.repo === 'versioned') return { steps: rejectSteps(o, 'Not supported', 'This plugin does not support the use of versioned repositories.', 'This kind of archive is not supported.'), outcome: 'Not supported' };
  const exists = o.existing === 'one';
  const rows = exists ? START_ROWS : [];
  const docs = exists ? START_DOCS : [];
  const T = (r = rows, d = docs, x = {}, y = {}) => ({ tables: { db: { rows: d, ...x } }, tables2: { rows: r, ...y } });
  const name = String(o.filename ?? '').trim();
  const validate = (n) => {
    if (!n) return ['Rejected: empty filename', 'The plugin rejects null or empty file names.'];
    if (BAD.test(n)) return ['Rejected: restricted character', `The plugin rejects file names containing forbidden characters (e.g., <code>/</code>, <code>\\</code>): <code>${esc(n)}</code>.`];
    return null;
  };
  const files = { http: http({ ...o, filename: name, newname: String(o.newname ?? '').trim() }) };
  const steps = [];
  const g = (t) => ({ user: { title: t } });

  if (o.op === 'upload') {
    const v = validate(name) || (exists && name === 'specs.pdf' ? ['Rejected: duplicate filename', 'The plugin prevents duplicate file names within the same entity: <code>specs.pdf</code> is already attached to this project. The same name is fine on another project.'] : null);
    steps.push({ at: 'user', token: { title: 'POST', meta: 'metadata', pill: 'POST', lines: ['POST …/attachments', `{ "filename": "${name}" }`] }, ...T(), file: 'http', code: ['POST /Projects'],
      cap: `First the client creates the attachment record with its metadata: <code>${esc(name) || '(empty)'}</code>.`, simple: 'Someone wants to attach a file to a project.' });
    steps.push({ at: 'check', token: { title: 'validate', meta: 'filename', pill: 'check', lines: [['filename', `"${name}"`], v ? 'not allowed' : 'ok: allowed, not a duplicate'], em: [1] }, ghosts: g('POST'), notes: { check: v ? 'Rejected' : 'Allowed' }, ...T(), file: 'http', code: ['"filename"'],
      cap: v ? v[1] : 'The plugin validates the file name: no restricted characters, not empty, not already used on this project.', simple: v ? 'The name is not allowed, so nothing is filed.' : 'The name looks fine.' });
    if (v) {
      steps.push({ at: 'user:back', token: { title: 'error', meta: 'rejected', pill: 'rejected', lines: [v[0]], em: [0] }, ghosts: g('POST'), ...T(), file: 'http', code: ['"filename"'],
        cap: 'The request is rejected. No record is created and nothing reaches the repository.', simple: 'The file is turned away. Nothing changes.' });
      return { steps, outcome: v[0], files };
    }
    const newRow = { ID: 'a2', filename: name, note: '' };
    steps.push({ at: 'db', token: { title: 'INSERT', meta: 'app database', pill: 'INSERT', lines: ['INSERT Projects.attachments', `filename: '${name}'`, 'no content yet'], em: [2] }, ghosts: g('POST'), dim: ['sdm'], notes: { check: 'Allowed', sdm: 'Not for POST' }, ...T([...rows, newRow], docs, {}, { fresh: ['a2'] }), file: 'http', code: ['"filename"'],
      cap: 'This creates the database record without content. The response includes the generated attachment ID.', simple: 'An index card for the file is written. The file itself is not here yet.' });
    steps.push({ at: 'user', token: { title: 'PUT', meta: 'content', pill: 'PUT', lines: ['PUT …/attachments(ID=a2)/content', 'Content-Type: application/pdf', '<binary file content>'], em: [0] }, ghosts: { user: { title: 'ID: a2' } }, ...T([...rows, newRow], docs, {}, { hi: ['a2'] }), file: 'http', code: ['PUT /Projects'],
      cap: 'Then the client uploads the actual file content to the attachment created in step 1, with the matching Content-Type.', simple: 'Now the file itself is sent.' });
    steps.push({ at: 'sdm', token: { title: 'upload', meta: 'to SDM', pill: 'upload', lines: [`document: ${name}`, 'into the repository'] }, ghosts: { user: { title: 'PUT' } }, notes: { check: 'Allowed', sdm: 'Uploading' }, ...T([...rows, newRow], docs), file: 'http', code: ['<binary file content>'],
      cap: 'The plugin validates the file name and uploads the file directly to SDM. This is where the actual file is stored.', simple: 'The courier takes the file to the archive.' });
    steps.push({ at: 'db', token: { title: 'stored', meta: 'SDM repository', pill: 'stored', lines: [`${name}`, 'stored in the repository'] }, ghosts: { user: { title: 'PUT' } }, active: ['sdm'], ...T([...rows, newRow], [...docs, { document: name, createdBy: 'alice' }], { fresh: [name] }, { hi: ['a2'] }), file: 'http', code: ['<binary file content>'],
      cap: 'The document is now in the SAP Document Management repository, and the attachment row in your database points to it.', simple: 'The file is on the archive shelf, and the card in the office says so.' });
    steps.push({ at: 'user:back', token: { title: 'response', meta: 'uploaded', pill: 'done', lines: [`${name} attached`] }, ...T([...rows, newRow], [...docs, { document: name, createdBy: 'alice' }]), file: 'http', code: [],
      cap: 'Done. To add more files, repeat the POST and PUT for each one.', simple: 'The file is attached.' });
    return { steps, outcome: 'Uploaded', files };
  }

  // rename and delete need the attachment to exist
  const target = name;
  const found = exists && target === 'specs.pdf';
  const reqTok = o.op === 'rename'
    ? { title: 'PATCH', meta: 'metadata', pill: 'PATCH', lines: ['PATCH …/attachments(ID=a1)', `{ "filename": "${String(o.newname ?? '').trim()}" }`], em: [1] }
    : { title: 'DELETE', meta: 'attachment', pill: 'DELETE', lines: ['DELETE …/attachments(ID=a1)'] };
  steps.push({ at: 'user', token: reqTok, ...T(), file: 'http', code: [o.op === 'rename' ? 'PATCH' : 'DELETE'],
    cap: o.op === 'rename' ? `The client changes the file name of <code>${esc(target)}</code>.` : `The client deletes the attachment <code>${esc(target)}</code>.`, simple: o.op === 'rename' ? 'Someone wants to give a file a new name.' : 'Someone wants to remove a file.' });
  if (!found) {
    steps.push({ at: 'check', token: { title: 'validate', meta: 'existence', pill: 'check', lines: [`${target || '(empty)'}`, 'no such attachment'], em: [1] }, ghosts: g(reqTok.title), notes: { check: 'Rejected' }, ...T(), file: 'http', code: [],
      cap: 'The plugin validates that attachments exist before operations. There is no such attachment on this project.', simple: 'There is no file with that name, so nothing happens.' });
    steps.push({ at: 'user:back', token: { title: 'error', meta: 'rejected', pill: 'rejected', lines: ['Rejected: attachment not found'], em: [0] }, ghosts: g(reqTok.title), ...T(), file: 'http', code: [],
      cap: 'The request is rejected; neither the database nor the repository changes.', simple: 'Nothing changes.' });
    return { steps, outcome: 'Rejected: attachment not found', files };
  }
  if (o.op === 'rename') {
    const nn = String(o.newname ?? '').trim();
    const v = validate(nn);
    steps.push({ at: 'check', token: { title: 'validate', meta: 'new filename', pill: 'check', lines: [['filename', `"${nn}"`], v ? 'not allowed' : 'ok'], em: [1] }, ghosts: g('PATCH'), notes: { check: v ? 'Rejected' : 'Allowed' }, ...T(), file: 'http', code: ['"filename"'],
      cap: v ? v[1] : 'The new file name passes the checks.', simple: v ? 'The new name is not allowed.' : 'The new name looks fine.' });
    if (v) {
      steps.push({ at: 'user:back', token: { title: 'error', meta: 'rejected', pill: 'rejected', lines: [v[0]], em: [0] }, ghosts: g('PATCH'), ...T(), file: 'http', code: ['"filename"'],
        cap: 'The update is rejected, and the file keeps its name in both places.', simple: 'The file keeps its old name.' });
      return { steps, outcome: v[0], files };
    }
    if (nn === target) throw new LabError('The new name is the same as the old one, so there is nothing to rename. Pick a different name.');
    steps.push({ at: 'sdm', token: { title: 'rename', meta: 'in SDM', pill: 'rename', lines: [`${target}`, `→ ${nn}`] }, ghosts: g('PATCH'), notes: { check: 'Allowed', sdm: 'Renaming' }, ...T(), file: 'http', code: ['"filename"'],
      cap: 'The plugin automatically renames the file in SDM if the filename changes.', simple: 'The archive label is changed too.' });
    steps.push({ at: 'db', token: { title: 'renamed', meta: 'both places', pill: 'renamed', lines: [`filename: '${nn}'`] }, ghosts: g('PATCH'), active: ['sdm'], ...T([{ ...START_ROWS[0], filename: nn }], [{ document: nn, createdBy: 'alice' }], { fresh: [nn] }, { cells: { a1: ['filename'] } }), file: 'http', code: ['"filename"'],
      cap: 'The attachment row and the repository document both carry the new name.', simple: 'The card and the archive label now say the same new name.' });
    steps.push({ at: 'user:back', token: { title: 'response', meta: 'renamed', pill: 'done', lines: [`${nn}`] }, ...T([{ ...START_ROWS[0], filename: nn }], [{ document: nn, createdBy: 'alice' }]), file: 'http', code: [],
      cap: 'Done, without draft activation: a non-draft entity updates attachment metadata immediately.', simple: 'The file has its new name.' });
    return { steps, outcome: 'Renamed', files };
  }
  steps.push({ at: 'sdm', token: { title: 'delete', meta: 'in SDM', pill: 'delete', lines: [`${target}`, 'remove from repository'] }, ghosts: g('DELETE'), notes: { check: 'Exists', sdm: 'Deleting' }, ...T(), file: 'http', code: ['DELETE'],
    cap: 'The plugin removes the file from SDM.', simple: 'The courier takes the file off the archive shelf.' });
  steps.push({ at: 'db', token: { title: 'deleted', meta: 'both places', pill: 'deleted', lines: [`${target}`, 'gone from DB and SDM'] }, ghosts: g('DELETE'), active: ['sdm'], ...T(rows, docs, { struck: [target] }, { struck: ['a1'] }), file: 'http', code: ['DELETE'],
    cap: 'A DELETE removes the attachment immediately from both the database and SDM.', simple: 'The file and its card are both gone.' });
  steps.push({ at: 'user:back', token: { title: 'response', meta: 'deleted', pill: 'done', lines: [`${target} deleted`] }, ...T([], []), file: 'http', code: [],
    cap: 'Done. Deleting the parent project would delete all of its attachments from both places, too.', simple: 'The file is removed.' });
  return { steps, outcome: 'Deleted', files };
}

function rejectSteps(o, outcome, why, simple) {
  return [
    { at: 'user', token: { title: 'request', meta: o.op, pill: o.op, lines: [`${o.op} ${o.filename || ''}`] }, tables: { db: { rows: START_DOCS } }, tables2: { rows: START_ROWS }, file: 'cds', code: ['@cap-js/sdm'],
      cap: 'The app is bound to a versioned repository.', simple: 'The archive keeps every old copy of each file.' },
    { at: 'user:back', token: { title: 'not supported', meta: 'repository', pill: 'no', lines: [outcome], em: [0] }, tables: { db: { rows: START_DOCS } }, tables2: { rows: START_ROWS }, file: 'cds', code: ['@cap-js/sdm'],
      cap: why, simple },
  ];
}

const DEF = { op: 'upload', filename: 'report.pdf', newname: 'final-report.pdf', existing: 'one', repo: 'plain' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  upload: run({}),
  rename: run({ op: 'rename', filename: 'specs.pdf' }),
  remove: run({ op: 'delete', filename: 'specs.pdf' }),
  dup: run({ filename: 'specs.pdf' }),
};

export function mountDocumentManagement(stage) {
  return mountScene(stage, 'sd', {
    actors: ACTORS,
    second: SECOND,
    label: 'An attachment through the SDM plugin',
    files: [{ id: 'http', label: 'requests.http', lang: 'http', code: http({ ...DEF }) }, { id: 'cds', label: 'srv/service.cds', lang: 'cds', code: MODEL }],
    codeLabel: 'Requests and model',
    scenarios: SCEN,
    lab: {
      summary: 'Upload, rename or delete, and see both stores',
      intro: 'Project 1 already has <code>specs.pdf</code> attached (unless you clear it). Pick an operation and a file name, then run it and watch the attachments table and the repository.',
      fields: [
        { id: 'op', label: 'Operation', type: 'select', options: [['upload', 'upload (POST + PUT)'], ['rename', 'rename (PATCH)'], ['delete', 'delete (DELETE)']] },
        { id: 'filename', label: 'File name (for rename and delete: the attachment to change)', type: 'text' },
        { id: 'newname', label: 'New file name (rename only)', type: 'text' },
        { id: 'existing', label: 'Project 1 starts with', type: 'select', options: [['one', 'specs.pdf attached'], ['none', 'no attachments']] },
        { id: 'repo', label: 'Repository', type: 'select', options: [['plain', 'non-versioned'], ['versioned', 'versioned']] },
      ],
      defaults: DEF,
      presets: [
        { label: 'Upload a new file', values: {}, expect: 'Uploaded', note: 'A record first, then the content in SDM.' },
        { label: 'Upload a duplicate name', values: { filename: 'specs.pdf' }, expect: 'Rejected: duplicate filename', note: 'Same names are fine across different entities, not within one.' },
        { label: 'Slash in the name', values: { filename: 'q1/report.pdf' }, expect: 'Rejected: restricted character' },
        { label: 'Empty name', values: { filename: '' }, expect: 'Rejected: empty filename' },
        { label: 'Rename specs.pdf', values: { op: 'rename', filename: 'specs.pdf' }, expect: 'Renamed', note: 'Renamed in SDM too.' },
        { label: 'Delete specs.pdf', values: { op: 'delete', filename: 'specs.pdf' }, expect: 'Deleted' },
        { label: 'Delete a missing file', values: { op: 'delete', filename: 'specs.pdf', existing: 'none' }, expect: 'Rejected: attachment not found' },
        { label: 'Versioned repository', values: { repo: 'versioned' }, expect: 'Not supported' },
      ],
      challenges: [
        { id: 'sd-rename', title: 'Fix a bad name',
          task: 'Rename <code>specs.pdf</code>. The start value has a slash in the new name; change it so the rename goes through.',
          start: { op: 'rename', filename: 'specs.pdf', newname: 'specs/v2.pdf' }, outcome: 'Renamed',
          hint: 'Restricted characters such as / and \\ are rejected.', solution: { op: 'rename', filename: 'specs.pdf', newname: 'specs-v2.pdf' },
          done: 'The plugin automatically renames the file in SDM if the filename changes.' },
        { id: 'sd-upload-same', title: 'Attach the same name again',
          task: 'Upload a file called <code>specs.pdf</code> so it is accepted, without changing its name.',
          start: { filename: 'specs.pdf' }, outcome: 'Uploaded',
          check: (v) => (String(v.filename).trim() === 'specs.pdf' ? true : 'Keep the name specs.pdf.'),
          hint: 'Duplicates are checked within the same entity only.', solution: { filename: 'specs.pdf', existing: 'none' },
          done: 'Duplicate detection prevents duplicate file names within the same entity; with no specs.pdf on the project yet, the upload is fine.' },
        { id: 'sd-remove', title: 'Remove it everywhere',
          task: 'Get rid of <code>specs.pdf</code> so it is gone from both your database and the repository.',
          start: { op: 'delete', filename: 'spec.pdf' }, outcome: 'Deleted',
          hint: 'The plugin validates that the attachment exists before the operation. Check the name.', solution: { op: 'delete', filename: 'specs.pdf' },
          done: 'A DELETE removes the attachment immediately from both the database and SDM.' },
      ],
      run: (v) => simulate({ ...DEF, ...v }),
    },
    quiz: [
      { q: 'You POST to <code>…/attachments</code> with just a file name. Where is the file content after that?', options: ['In the SDM repository', 'Nowhere yet: the record has no content until the PUT', 'In the app database'], answer: 1,
        why: 'The POST creates the database record without content. The PUT on <code>/content</code> then uploads the file directly to SDM.' },
      { q: 'What happens in SDM when you PATCH a new <code>filename</code>?', options: ['Nothing, only the row changes', 'The plugin renames the file in SDM'], answer: 1,
        why: 'The plugin automatically renames the file in SDM if the filename changes.' },
      { q: 'Which repository kind does the plugin not support?', options: ['Versioned repositories', 'Non-versioned repositories'], answer: 0,
        why: 'Known restriction: the plugin does not support the use of versioned repositories. Versioned repositories are on capire\'s outlook list.' },
      { q: 'In a SaaS app, what happens when a tenant subscribes?', options: ['A repository is onboarded automatically', 'You create the repository by hand for each tenant'], answer: 0,
        why: 'Automated onboarding and offboarding: a repository is provisioned on subscription and removed on unsubscription.' },
    ],
    quizHref: CAP,
  });
}
