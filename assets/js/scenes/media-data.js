import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Shared wiring for this page: scenario buttons, the flow, the code panel, the player, the lab and the quiz.
function runStage(stage, { ns, actors, label, files, S, first, name, lab, quiz, quizHref, decorate, scFiles = {} }) {
  const choices = stage.querySelector(`#${ns}-choices`);
  const flow = new Flow(stage.querySelector(`#${ns}-flow`), { actors, label });
  if (decorate) decorate(flow, stage);
  const code = codePanel(stage.querySelector(`#${ns}-code`), files, { label: 'Code' });
  const original = Object.fromEntries(files.map((f) => [f.id, f.code]));
  Object.entries(scFiles[first] || {}).forEach(([id, c]) => code.setCode(id, c));
  let steps = S[first];
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    Object.entries(original).forEach(([id, c]) => code.setCode(id, scFiles[b.dataset.sc]?.[id] ?? c));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  if (lab) {
    mountLab(stage, {
      ...lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        Object.entries(original).forEach(([id, c]) => code.setCode(id, (r.files && r.files[id]) ?? c));
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { Object.entries(original).forEach(([id, c]) => code.setCode(id, c)); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (quiz) mountQuiz(document.querySelector('article.doc'), quiz, { href: quizHref });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${ns}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}

// A second table in the database card, drawn with the flow's own table look.
// States carry its rows in tables.extra: { rows, hi, fresh, struck }.
function addExtraTable(host, flow, spec) {
  const db = host.querySelector('.fl-db');
  const el = document.createElement('div');
  el.className = 'fl-table as-extra';
  const key = `db:${spec.name}:table`;
  const name = spec.info
    ? `<button type="button" class="fl-tap fl-table-btn" data-info="${key}" aria-haspopup="dialog" aria-label="Table ${esc(spec.name)}: what it holds"><code>${esc(spec.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>`
    : `<code>${esc(spec.name)}</code>`;
  if (spec.info) flow.info[key] = { title: spec.name, sub: 'table', ...spec.info };
  el.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
    <div class="fl-scroll" tabindex="0" role="region" aria-label="Table ${esc(spec.name)}, scrolls sideways"><table><thead><tr>${spec.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  db.appendChild(el);
  const render = (ts = {}) => {
    const rows = ts.rows ?? spec.rows;
    const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
    el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
      const k = String(spec.keyOf ? spec.keyOf(r) : r[spec.key]);
      const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
      return `<tr${cls ? ` class="${cls}"` : ''}>${spec.columns.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`;
    }).join('') : `<tr class="fl-empty"><td colspan="${spec.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
    const n = rows.filter((r) => !struck.includes(String(spec.keyOf ? spec.keyOf(r) : r[spec.key]))).length;
    el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
  };
  const set = flow.set.bind(flow);
  flow.set = (st) => { set(st); render(st.tables?.extra); };
  render();
}

// Let a table scroll sideways inside its card, while the table name stays put.
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

// Scene: Serving Media Data. Media elements annotated with @Core.MediaType are streamed in and
// out by the generic handlers: PUT stores, GET streams, DELETE clears; external media come back
// as a read link. Sources: capire guides/services/media-data, node.js/streaming.

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/services/media-data`;

const MODELS = {
  fixed: `entity Books { //...
  image : LargeBinary @Core.MediaType: 'image/png';
}`,
  variable: `entity Books { //...
  image : LargeBinary @Core.MediaType: imageType;
  imageType : String  @Core.IsMediaType;
}`,
  external: `entity Books { //...
  imageUrl  : String @Core.IsURL @Core.MediaType: imageType;
  imageType : String @Core.IsMediaType;
}`,
};
const BIN = '‹binary›';
const ROWS0 = [
  { ID: 201, title: 'Wuthering Heights', image: BIN, imageUrl: '', imageType: '' },
  { ID: 207, title: 'Jane Eyre', image: '', imageUrl: '', imageType: '' },
];
const EXT_ROWS = [
  { ID: 201, title: 'Wuthering Heights', image: '', imageUrl: 'http://other-server/image.jpeg', imageType: 'image/jpeg' },
  { ID: 207, title: 'Jane Eyre', image: '', imageUrl: '', imageType: '' },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Client', sub: 'browser or Fiori app', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'Whoever uploads or downloads the picture. Media go through their own URL, <code>/Entity(&lt;ID&gt;)/mediaProperty</code>, not inside the JSON of the entity.', like: 'Someone at a photo counter handing in or picking up a print.' } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: 'generic handlers', grow: 2.3,
    info: { what: 'A service exposing <code>Books</code>. CAP serves media out of the box, using OData V4\'s support for media resources.', like: 'A photo counter that already knows how to file and fetch prints.',
      capire: 'CAP provides out-of-the-box support for serving media and other binary data.', href: G },
    stations: [
      { id: 'annot', title: 'model', code: '@Core.MediaType', does: 'Marks the element as media',
        info: { what: 'The annotation that tells CAP an element holds media data, directly or via a redirect. Its value is either the MIME type as a string, or a path to the element holding the MIME type.',
          like: 'A label on a drawer saying "photos, PNG".',
          capire: 'Indicates that the element contains media data (directly or using a redirect).', href: `${G}#annotating-media-elements` } },
      { id: 'gen', title: 'on', code: 'generic handler', does: 'Streams the media in or out',
        info: { what: 'CAP\'s generic handler for the media request. It writes the incoming bytes into the element, or reads them back out, as a stream.',
          like: 'The clerk who feeds the print through without stopping to look at it.',
          capire: 'The media data is streamed automatically.', href: `${G}#reading-media-resources` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.9, min: 300, inCaption: 'Statement in', outCaption: 'Data out',
    info: { what: 'Media data can be stored directly in the database, in a <code>LargeBinary</code> column, or in an external repository, with only a URL in the database.', like: 'The drawer itself, or a note saying which other shop has the print.',
      capire: 'Media data can be stored either directly in the database or in an external repository, and can be streamed to and from clients.', href: G },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'image', 'imageUrl', 'imageType'], rows: ROWS0,
      info: { what: 'The <code>Books</code> table. <code>image</code> holds the bytes (shown as ‹binary›); <code>imageUrl</code> and <code>imageType</code> are used by the other two model variants.', like: 'The drawer cards, one per book.' } } },
];

function simulate(o) {
  const model = o.model;
  const id = Number(o.id);
  if (![201, 207].includes(id)) throw new LabError('Pick book 201 or 207. This example has two books.');
  let rows = (model === 'external' ? EXT_ROWS : ROWS0).map((r) => ({ ...r }));
  if (model !== 'external') rows.forEach((r) => { r.imageUrl = ''; if (model === 'fixed') r.imageType = ''; });
  if (model === 'variable') rows[0].imageType = 'image/png';
  const row = rows.find((r) => r.ID === id);
  const ct = String(o.ctype).trim();
  const req = o.req;
  const path = { putImg: `/Books(${id})/image`, getImg: `/Books(${id})/image`, getEnt: `/Books(${id})`, delImg: `/Books(${id})/image`, delEnt: `/Books(${id})` }[req];
  const method = { putImg: 'PUT', getImg: 'GET', getEnt: 'GET', delImg: 'DELETE', delEnt: 'DELETE' }[req];
  if (model === 'external' && (req === 'putImg' || req === 'getImg' || req === 'delImg')) throw new LabError('With the external variant there is no image element to stream: the data lives on another server. capire shows reading the entity, which returns a media read link. Pick GET /Books(ID).');
  if (req === 'putImg') {
    if (!ct) throw new LabError('A PUT of media data passes the MIME type in the Content-Type header. Give one, like image/png.');
    if (/[\r\n]/.test(ct)) throw new LabError('Node.js does not support line breaks in HTTP headers.');
    if (model === 'fixed' && ct !== 'image/png') throw new LabError(`The model fixes the media type to 'image/png'. What happens with ${ct} isn't shown on capire. Send image/png, or pick the variable media type.`);
    if (model === 'variable') throw new LabError('capire doesn\'t say whether the runtime fills imageType from the Content-Type header, so this isn\'t simulated. Use the fixed variant to upload, or read book 201, which has imageType image/png.');
  }
  if ((req === 'getImg') && !row.image) throw new LabError(`Book ${id} has no image yet. What a GET returns then isn't shown on capire: PUT one first.`);
  const httpTok = { title: 'HTTP request', meta: method, pill: `${method} ${path}`, lines: [`${method} …${path}`, ...(req === 'putImg' ? [`Content-Type: ${ct}`, '<MEDIA>'] : [])] };
  const g = { user: { ...httpTok, title: 'Sent' } };
  const T = (extra = {}) => ({ db: { rows, ...extra } });
  const steps = [];
  const verb = { putImg: 'uploads a picture for', getImg: 'downloads the picture of', getEnt: 'reads', delImg: 'deletes the picture of', delEnt: 'deletes' }[req];
  steps.push({ at: 'user', token: httpTok, tables: T(), file: 'model', code: [],
    cap: `The client sends <code>${method} ${path}</code>${req === 'putImg' ? `, with the MIME type in the <code>Content-Type</code> header` : ''}.`, simple: `The client ${verb} book ${id}.` });
  const annLine = model === 'fixed' ? "@Core.MediaType: 'image/png'" : model === 'variable' ? '@Core.MediaType: imageType' : '@Core.IsURL';
  steps.push({ at: 'annot', token: { title: 'media element', meta: model, pill: model === 'external' ? 'imageUrl' : 'image', lines: model === 'external' ? [['imageUrl', '@Core.IsURL @Core.MediaType'], ['imageType', '@Core.IsMediaType']] : model === 'variable' ? [['image', '@Core.MediaType: imageType'], ['imageType', '@Core.IsMediaType']] : [['image', 'LargeBinary'], ['type', "'image/png'"]] },
    ghosts: g, notes: { annot: model === 'external' ? 'Redirect: URL only' : 'Media element' }, tables: T(), file: 'model', code: [annLine],
    cap: model === 'external' ? '<code>imageUrl</code> has <code>@Core.IsURL @Core.MediaType</code>: it contains a URL pointing to the media data, a redirect scenario.' : model === 'variable' ? '<code>@Core.MediaType</code> points to <code>imageType</code>, the element annotated <code>@Core.IsMediaType</code> that contains the MIME type.' : '<code>image</code> is a <code>LargeBinary</code> with a fixed media type <code>image/png</code>.',
    simple: model === 'external' ? 'The model says: the picture lives elsewhere, only its address is kept here.' : 'The model says: this field holds a picture.' });
  let sql, dbT, back, res, cap, simple, outcome;
  if (req === 'putImg') {
    const nr = rows.map((r) => (r.ID === id ? { ...r, image: BIN } : r));
    sql = ['UPDATE Books', 'SET image = ?', 'WHERE ID = ?', `[‹stream›, ${id}]`]; dbT = { db: { rows: nr, cells: { [id]: ['image'] } } }; rows = nr;
    back = ['image stored']; res = { title: 'HTTP response', meta: 'success', pill: 'done', lines: ['(no body)'] };
    cap = `The bytes stream into the <code>image</code> column of book ${id}.`; simple = 'The picture is saved into the book\'s row, bit by bit.'; outcome = 'Media stored';
  } else if (req === 'getImg') {
    sql = ['SELECT image', 'FROM Books', 'WHERE ID = ?', `[${id}]`]; dbT = T({ cells: { [id]: ['image'] } });
    back = ['‹stream of bytes›']; res = { title: 'HTTP response', meta: 'stream', pill: 'stream', lines: ['Content-Type:', '  application/octet-stream', '‹stream of bytes›'] };
    cap = `The <code>image</code> of book ${id} is read as a stream.`; simple = 'The picture is read out of the row.'; outcome = 'Media streamed';
  } else if (req === 'getEnt') {
    sql = ['SELECT ID, title, …', 'FROM Books', 'WHERE ID = ?', `[${id}]`]; dbT = T({ hi: [id] });
    if (model === 'external' && row.imageUrl) {
      back = [`imageUrl ${row.imageUrl}`, `imageType ${row.imageType}`];
      res = { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['{ ...', '  image@odata.mediaReadLink:', '   "http://other-server/image.jpeg",', '  image@odata.mediaContentType:', '   "image/jpeg",', '  imageType: "image/jpeg" }'], em: [1, 2] };
      outcome = 'Redirect link returned';
    } else {
      back = [`ID ${id}, title …`]; res = { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: [`{ "ID": ${id},`, `  "title": "${row.title}", … }`] };
      outcome = model === 'external' ? 'Entity read, no link' : 'Entity read';
    }
    cap = 'The entity\'s row is read.'; simple = 'The book\'s details are read.';
  } else if (req === 'delImg') {
    const nr = rows.map((r) => (r.ID === id ? { ...r, image: '' } : r));
    sql = ['UPDATE Books', 'SET image = NULL', 'WHERE ID = ?', `[${id}]`]; dbT = { db: { rows: nr, cells: { [id]: ['image'] }, old: row.image ? { [id]: { image: row.image } } : {} } }; rows = nr;
    back = ['image cleared']; res = { title: 'HTTP response', meta: 'success', pill: 'done', lines: ['(no body)'] };
    cap = `Only the <code>image</code> of book ${id} is cleared; the book stays.`; simple = 'Only the picture is removed; the book stays.'; outcome = 'Media deleted';
  } else {
    sql = ['DELETE FROM Books', 'WHERE ID = ?', `[${id}]`]; dbT = T({ struck: [id] });
    back = ['row deleted']; res = { title: 'HTTP response', meta: 'success', pill: 'done', lines: ['(no body)'] };
    cap = `The complete entity is deleted, including all its media data.`; simple = 'The whole book is removed, picture and all.'; outcome = 'Entity deleted';
    rows = rows.filter((r) => r.ID !== id);
  }
  steps.push({ at: 'gen', token: { title: 'req', meta: method, pill: 'req', lines: [['event', `'${{ GET: 'READ', PUT: 'UPDATE', DELETE: 'DELETE' }[method]}'`], ['target', req.endsWith('Img') ? 'Books / image' : 'Books']] }, ghosts: g, notes: { annot: 'Media element', gen: req === 'putImg' || req === 'getImg' ? 'Streams it' : `Serves ${method}` }, tables: T(), file: 'model', code: [],
    cap: req === 'putImg' || req === 'getImg' ? 'The generic handler serves the media request. The media data is streamed automatically.' : `The generic handler serves the <code>${method}</code>.`, simple: 'CAP\'s built-in handler takes care of it.' });
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: sql[0].split(' ')[0], lines: sql }, ghosts: g, active: ['gen'], tables: dbT, code: [], cap, simple });
  steps.push({ at: 'db:back', token: { title: 'result', meta: method, pill: 'result', lines: back }, ghosts: g, active: ['gen'], tables: { db: { rows: req === 'delEnt' ? dbT.db.rows : rows, ...(req === 'delEnt' ? { struck: [id] } : {}) } }, code: [],
    cap: req === 'getImg' ? 'The bytes come back, to be streamed to the client rather than sent inside a JSON payload. On SQLite, which doesn\'t support streaming, LargeBinary fields are read as a whole.' : 'The database is done.', simple: 'The database answers.' });
  steps.push({ at: 'user:back', token: res, ghosts: g, tables: { db: { rows: req === 'delEnt' ? dbT.db.rows : rows, ...(req === 'delEnt' ? { struck: [id] } : {}) } }, code: [],
    cap: req === 'getImg' ? 'The response\'s <code>Content-Type</code> header is typically <code>application/octet-stream</code>.' : outcome === 'Redirect link returned' ? 'The client gets the entity with a media read link to the other server, in the format used by OData-Version 4.0.' : 'The client gets the response.',
    simple: req === 'getImg' ? 'The client receives the picture.' : outcome === 'Redirect link returned' ? 'The client gets the address where the picture really lives.' : 'Done.' });
  return { steps, outcome, tone: 'ok', files: { model: MODELS[model] } };
}

// POST first, then PUT the media: capire's two steps
function createSteps() {
  const NEW = { ID: 252, title: 'Eleonora', image: '', imageUrl: '', imageType: '' };
  const r1 = [...ROWS0, NEW], r2 = [...ROWS0, { ...NEW, image: BIN }];
  const post = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: ['POST …/Books', 'Content-Type: application/json', '{ "ID": 252, "title": "Eleonora" }'] };
  const put = { title: 'HTTP request', meta: 'PUT', pill: 'PUT image', lines: ['PUT …/Books(252)/image', 'Content-Type: image/png', '<MEDIA>'] };
  return [
    { at: 'user', token: post, tables: { db: { rows: ROWS0 } }, file: 'model', code: [], cap: 'As a first step, create an entity without media data using a <code>POST</code> request to the entity.', simple: 'First the client creates the book, without a picture.' },
    { at: 'gen', token: { title: 'req', meta: 'CREATE', pill: 'req', lines: [['event', "'CREATE'"], ['data', '{ ID: 252, title: … }']] }, ghosts: { user: { ...post, title: 'Sent' } }, notes: { gen: 'Serves CREATE' }, tables: { db: { rows: ROWS0 } }, code: [], cap: 'The generic handler serves the create like any other.', simple: 'CAP stores a new book.' },
    { at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books', '(ID, title)', "VALUES (252, 'Eleonora')"] }, ghosts: { user: { ...post, title: 'Sent' } }, active: ['gen'], tables: { db: { rows: r1, fresh: [252] } }, code: [], cap: 'A new row arrives, with no image yet.', simple: 'The new book has an empty picture slot.' },
    { at: 'user', token: put, tables: { db: { rows: r1 } }, code: ["@Core.MediaType: 'image/png'"], cap: 'After creating the entity, you can insert a media property using the <code>PUT</code> method. The MIME type is passed in the <code>Content-Type</code> header.', simple: 'Then the client sends the picture on its own.' },
    { at: 'annot', token: { title: 'media element', meta: 'fixed', pill: 'image', lines: [['image', 'LargeBinary'], ['type', "'image/png'"]] }, ghosts: { user: { ...put, title: 'Sent' } }, notes: { annot: 'Media element' }, tables: { db: { rows: r1 } }, code: ["@Core.MediaType: 'image/png'"], cap: '<code>image</code> is the media element, with type <code>image/png</code>.', simple: 'The model says this field holds a PNG picture.' },
    { at: 'gen', token: { title: 'req', meta: 'PUT', pill: 'req', lines: [['target', 'Books / image'], ['body', '‹stream›']] }, ghosts: { user: { ...put, title: 'Sent' } }, notes: { annot: 'Media element', gen: 'Streams it' }, tables: { db: { rows: r1 } }, code: [], cap: 'The media data is streamed automatically.', simple: 'CAP passes the picture through without holding it all at once.' },
    { at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', 'SET image = ?', 'WHERE ID = ?', '[‹stream›, 252]'] }, ghosts: { user: { ...put, title: 'Sent' } }, active: ['gen'], tables: { db: { rows: r2, cells: { 252: ['image'] } } }, code: [], cap: 'The bytes land in the <code>image</code> column of book 252.', simple: 'The picture is now in the new book\'s row.' },
    { at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'done', lines: ['(no body)'] }, ghosts: { user: { ...put, title: 'Sent' } }, tables: { db: { rows: r2 } }, code: [], cap: 'Two requests: one for the entity\'s JSON, one for its media.', simple: 'Done: book first, picture second.' },
  ];
}

const DEF = { model: 'fixed', req: 'getImg', id: 201, ctype: 'image/png' };
const S = {
  get: simulate(DEF).steps,
  put: simulate({ ...DEF, req: 'putImg', id: 207 }).steps,
  create: createSteps(),
  ext: simulate({ ...DEF, model: 'external', req: 'getEnt' }).steps,
  del: simulate({ ...DEF, req: 'delImg' }).steps,
};
const PRESETS = [
  { label: 'GET /Books(201)/image', values: {}, expect: 'Media streamed' },
  { label: 'PUT an image for 207', values: { req: 'putImg', id: 207 }, expect: 'Media stored' },
  { label: 'DELETE /Books(201)/image', values: { req: 'delImg' }, expect: 'Media deleted' },
  { label: 'DELETE /Books(201)', values: { req: 'delEnt' }, expect: 'Entity deleted', note: 'Deleting the complete entity removes all its media data too.' },
  { label: 'External: GET /Books(201)', values: { model: 'external', req: 'getEnt' }, expect: 'Redirect link returned' },
  { label: 'Variable type: GET image', values: { model: 'variable' }, expect: 'Media streamed', note: 'Book 201 has <code>imageType</code> image/png.' },
];
const CHALLENGES = [
  { id: 'md-207', title: 'Give Jane Eyre a picture',
    task: 'Book 207 has no image, so downloading it can\'t be shown. Change the request so that 207 gets an image.',
    start: { id: 207 }, outcome: 'Media stored', check: (v) => (Number(v.id) === 207 ? true : 'It is book 207 that needs the picture.'),
    hint: 'Media go to their own URL with PUT, and the MIME type goes in a header.', solution: { id: 207, req: 'putImg', ctype: 'image/png' },
    done: '<code>PUT ../Books(207)/image</code> with <code>Content-Type: image/png</code>. The media data is streamed automatically.' },
  { id: 'md-keep', title: 'Remove the picture, keep the book',
    task: 'This request removes book 201 entirely. Change it so that only its picture goes.',
    start: { req: 'delEnt' }, outcome: 'Media deleted', check: (v) => (Number(v.id) === 201 ? true : 'Keep it on book 201.'),
    hint: 'You can delete a media data element individually, by its own URL.', solution: { req: 'delImg' },
    done: '<code>DELETE ../Books(201)/image</code> deletes the media data element individually; <code>DELETE ../Books(201)</code> deletes the complete entity.' },
  { id: 'md-ext', title: 'Keep the picture on another server',
    task: 'Read book 201 so that the response points to a picture stored on another server.',
    start: { req: 'getEnt' }, outcome: 'Redirect link returned',
    hint: 'One model variant stores only a URL, with <code>@Core.IsURL</code>.', solution: { req: 'getEnt', model: 'external' },
    done: 'With <code>@Core.IsURL @Core.MediaType</code>, the element contains a URL, and the response carries <code>image@odata.mediaReadLink</code>.' },
];

export function mountMediaData(stage) {
  return runStage(stage, {
    ns: 'md', actors: ACTORS, label: 'Media data streamed in and out', name: 'Media data flow', first: 'get', S,
    files: [{ id: 'model', label: 'db/schema.cds', lang: 'cds', code: MODELS.fixed }],
    scFiles: { ext: { model: MODELS.external } },
    decorate: (flow, st) => wrapTables(st.querySelector('#md-flow')),
    lab: {
      summary: 'Change the model variant and the request',
      intro: 'Pick one of capire\'s model variants and a request, then run it. The table shows what is stored.',
      fields: [
        { id: 'model', label: 'Model variant', type: 'select', options: [['fixed', 'Fixed media type image/png'], ['variable', 'Variable media type (imageType)'], ['external', 'External repository (@Core.IsURL)']] },
        { id: 'req', label: 'Request', type: 'select', options: [['getImg', 'GET /Books(ID)/image'], ['putImg', 'PUT /Books(ID)/image'], ['getEnt', 'GET /Books(ID)'], ['delImg', 'DELETE /Books(ID)/image'], ['delEnt', 'DELETE /Books(ID)']] },
        { id: 'id', label: 'Book ID', type: 'select', options: [['201', '201, has an image'], ['207', '207, no image']] },
        { id: 'ctype', label: 'Content-Type header (PUT)', type: 'text' },
      ],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'How do you add a picture to a book that already exists?', options: ['POST the bytes inside the JSON', 'PUT to /Books(201)/image with a Content-Type header', 'PATCH /Books(201)'], answer: 1,
        why: 'Insert a media property using the PUT method on its own URL; the MIME type is passed in the <code>Content-Type</code> header.' },
      { q: 'Which annotation marks an element holding the MIME type of another element?', options: ['@Core.MediaType', '@Core.IsMediaType', '@Core.IsURL'], answer: 1,
        why: '<code>@Core.IsMediaType</code> indicates that the element contains a MIME type, which <code>@Core.MediaType</code> of another element can reference.' },
      { q: 'What does SQLite do with LargeBinary fields?', options: ['Streams them in chunks', 'Reads them as a whole into memory'], answer: 1,
        why: 'SQLite doesn\'t support streaming: LargeBinary fields are read as a whole and stored in memory, which can impact performance.' },
      { q: 'An element has <code>@Core.ContentDisposition.Filename</code>. How do you still get it displayed inline?', options: ['Remove the file name', "Add @Core.ContentDisposition.Type: 'inline'"], answer: 1, why: '<code>@Core.ContentDisposition.Type</code> can be used to instruct the browser to display the element inline, even if <code>@Core.ContentDisposition.Filename</code> is specified. If omitted, the behavior is <code>attachment</code>.' },
      { q: 'Should binary data in a JSON payload be raw bytes?', options: ['Yes', 'No, a Base64 encoded string'], answer: 1, why: 'Binary data in payloads must be a Base64 encoded string.' },
    ],
    quizHref: G,
  });
}
