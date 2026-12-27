// Scene: the Attachments plugin (@cap-js/attachments). alice uploads a file to an incident in two
// requests (create the attachment's metadata, then PUT its content), the malware scanner sets the
// scan status, and only Clean attachments can be downloaded. In development, content is stored in
// the database and the scanner is mocked; with an object store, only a reference and the metadata
// stay in the database. Behaviour follows capire (plugins#attachments) and the plugin README and
// model that capire links to.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const MODEL = `using { Attachments } from '@cap-js/attachments';

entity Incidents {
  // ...
  attachments: Composition of many Attachments;
}`;

const ASPECT = `// from @cap-js/attachments, abridged
type Attachment {
  url       : String;
  content   : LargeBinary;
  mimeType  : String default 'application/octet-stream';
  filename  : String;
  status    : String default 'Unscanned';
  lastScan  : Timestamp;
}
aspect Attachments : cuid, managed, MediaData {
  note : String;
}`;

const HTTP = `### Creating attachment (metadata request)
POST /odata/v4/admin/Incidents(…)/attachments
Content-Type: application/json

{ "filename": "sample-1.jpg" }

### Put attachment content (content request)
PUT /odata/v4/admin/Incidents(…)/attachments(ID=…)/content
Content-Type: image/jpeg

< ./sample-1.jpg

### Fetching attachment content
GET /odata/v4/admin/Incidents(…)/attachments(ID=…)/content`;

const CONF = `{
  "cds": {
    "attachments": {
      "scan": true
    }
  }
}

// emitted by the attachment service, logged as
// security events with @cap-js/audit-logging:
// AttachmentDownloadRejected
// AttachmentSizeExceeded
// AttachmentUploadRejected`;

const ID = '3f9c…';

const ACTORS = (prod) => [
  { id: 'user', kind: 'user', title: 'alice', sub: 'Incidents app, browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 200 },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: '+ @cap-js/attachments', grow: 2.2, stations: [
    { id: 'odata', title: 'Incidents.\u200battachments', code: 'composition' },
    { id: 'att', title: 'attachments', code: prod ? 'object store' : 'kind: db' },
    { id: 'scan', title: 'malwareScanner', code: prod ? 'SAP Malware Scanning' : 'mocked', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: prod ? 'metadata, url' : 'SQLite, content too', grow: 1.9, min: 300, inCaption: 'SQL in', outCaption: 'Result out',
    table: { name: 'Incidents.attachments', key: 'ID', columns: ['ID', 'filename', 'content', 'status'], rows: [] } },
];

const row = (content, status) => ({ ID, filename: 'sample-1.jpg', content, status });
const T = (rows, x = {}) => ({ db: { rows, empty: 'No attachments yet', ...x } });

function steps(k) {
  const S = [];
  const post = { title: 'POST', meta: 'metadata', pill: 'POST', lines: ['…/Incidents(…)', '  /attachments', ['filename', '"sample-1.jpg"']], em: [2] };
  if (k === 'upload') {
    S.push({ at: 'user', token: post, tables: T([]), file: 'http', code: ['POST /odata', '"filename"'],
      cap: 'alice uploads <code>sample-1.jpg</code> to the incident Solar panel broken. Without a draft-enabled Fiori UI, that takes two requests. First, a POST creates the attachment\'s metadata.' });
    S.push({ at: 'odata', ghosts: { user: { title: 'Sent', lines: ['POST …/attachments'] } }, dim: ['scan'], token: { title: 'CREATE', meta: 'composition', pill: 'CREATE', lines: ['Incidents.attachments', ['filename', "'sample-1.jpg'"]] }, tables: T([]), file: 'model', code: ['attachments: Composition'],
      cap: '<code>attachments</code> is a composition of the predefined aspect <code>Attachments</code>, so the attachment is created as a child of the incident.' });
    S.push({ at: 'db', dim: ['scan'], token: { title: 'INSERT', meta: 'metadata', pill: 'INSERT', lines: ['INSERT INTO', '  Incidents.attachments', ['status', "'Unscanned'"]], em: [2] }, tables: T([row('', 'Unscanned')], { fresh: [ID] }), file: 'aspect', code: ["status    : String default 'Unscanned'"],
      cap: 'A row with the filename is inserted. The content is still empty, and <code>status</code> takes its default, <code>Unscanned</code>.' });
    S.push({ at: 'user:back', dim: ['scan'], notes: { scan: 'Nothing to scan yet' }, token: { title: '201', meta: 'Created', pill: '201', lines: [['ID', `'${ID}'`]], em: [0] }, tables: T([row('', 'Unscanned')]), file: 'http', code: ['POST /odata'],
      cap: 'The response returns the ID of the new attachment, which the second request needs.' });
    const put = { title: 'PUT', meta: 'image/jpeg', pill: 'PUT', lines: [`…/attachments(ID=${ID})`, '  /content', '<bytes of sample-1.jpg>'], em: [2] };
    S.push({ at: 'user', instant: true, token: put, ghosts: { 'user:back': { title: '201', lines: [`ID ${ID}`] } }, tables: T([row('', 'Unscanned')]), file: 'http', code: ['PUT /odata', '< ./sample-1.jpg'],
      cap: 'Second, a PUT uploads the file content to the attachment, using its ID.' });
    S.push({ at: 'att', ghosts: { user: { title: 'Sent', lines: ['PUT …/content'] } }, token: { title: 'put', meta: 'kind: db', pill: 'store', lines: ['store the content', 'in the database', '(development)'] }, tables: T([row('', 'Unscanned')]), file: 'conf', code: ['"scan": true'],
      cap: 'The plugin handles the upload. When testing locally, it operates without a dedicated storage target and stores the attachment directly in the underlying database, streaming it to avoid memory overloads.' });
    S.push({ at: 'db', token: { title: 'UPDATE', meta: 'content', pill: 'UPDATE', lines: [['content', '<bytes>'], ['status', "'Scanning'"]], em: [1] }, tables: T([row('<bytes>', 'Scanning')], { cells: { [ID]: ['content', 'status'] }, old: { [ID]: { status: 'Unscanned' } } }), file: 'aspect', code: ['content   : LargeBinary', 'status    :'],
      cap: 'The content lands in the row. Immediately after upload, the attachment is marked as <code>Scanning</code>.' });
    S.push({ at: 'scan', token: { title: 'scan', meta: 'mocked', pill: 'Clean', lines: ['Setting scan status', 'to Clean', '(development mode)!'], em: [1] }, tables: T([row('<bytes>', 'Clean')], { cells: { [ID]: ['status'] }, old: { [ID]: { status: 'Scanning' } } }), file: 'conf', code: ['"scan": true'],
      cap: 'Malware scanning is on by default. In development, the scanner is mocked and always reports the file as clean, so the status becomes <code>Clean</code>.' });
    S.push({ at: 'user:back', token: { title: '204', meta: 'uploaded', pill: '204', lines: ['sample-1.jpg uploaded', ['status', 'Clean']] }, tables: T([row('<bytes>', 'Clean')]), file: 'http', code: ['PUT /odata'],
      cap: 'The attachment is stored and clean. Only attachments with the status <code>Clean</code> are accessible: try the download next.' });
    return S;
  }
  if (k === 'download') {
    const g = { user: { title: 'Sent', lines: ['GET …/content'] } };
    S.push({ at: 'user', token: { title: 'GET', meta: 'content', pill: 'GET', lines: [`…/attachments(ID=${ID})`, '  /content'] }, tables: T([row('<bytes>', 'Clean')]), file: 'http', code: ['GET /odata'],
      cap: 'alice opens the attachment from the incident\'s Attachments table, which downloads its content.' });
    S.push({ at: 'att', ghosts: g, dim: ['scan'], token: { title: 'download', meta: 'check', pill: 'status?', lines: ['download only if', ["status = 'Clean'", '']] }, tables: T([row('<bytes>', 'Clean')], { cells: { [ID]: ['status'] } }), file: 'aspect', code: ['status    :'],
      cap: 'Downloading an attachment is not permitted unless its status is <code>Clean</code>. This one is.' });
    S.push({ at: 'db', ghosts: g, dim: ['scan'], token: { title: 'SELECT', meta: 'content', pill: 'SELECT', lines: ['SELECT content', '  from Incidents.attachments', `  where ID = '${ID}'`] }, tables: T([row('<bytes>', 'Clean')], { hi: [ID] }), file: 'aspect', code: ['content   : LargeBinary'],
      cap: 'The content is read from the row, the database being the storage in development.' });
    S.push({ at: 'db:back', ghosts: g, dim: ['scan'], token: { title: 'stream', meta: 'image/jpeg', pill: 'bytes', lines: ['<bytes of sample-1.jpg>'] }, tables: T([row('<bytes>', 'Clean')], { hi: [ID] }), file: 'aspect', code: ['content   : LargeBinary'],
      cap: 'The plugin streams and pipes the content rather than loading it into memory at once.' });
    S.push({ at: 'user:back', ghosts: g, dim: ['scan'], notes: { scan: 'Scanned before' }, token: { title: '200', meta: 'image/jpeg', pill: '200', lines: ['sample-1.jpg'] }, tables: T([row('<bytes>', 'Clean')]), file: 'http', code: ['GET /odata'],
      cap: 'alice gets the file, with the filename from the <code>filename</code> element as its content disposition.' });
    return S;
  }
  // infected, with an object store and SAP Malware Scanning Service
  const ref = '<url>';
  S.push({ at: 'user', token: { title: 'PUT', meta: 'content', pill: 'PUT', lines: [`…/attachments(ID=${ID})`, '  /content', '<bytes of sample-1.jpg>'], em: [2] }, tables: T([row('', 'Unscanned')]), file: 'http', code: ['PUT /odata'],
    cap: 'In production, with an object store and SAP Malware Scanning Service bound. The metadata row exists; alice PUTs the content of a file that turns out to carry malware.' });
  S.push({ at: 'att', ghosts: { user: { title: 'Sent', lines: ['PUT …/content'] } }, token: { title: 'put', meta: 'object store', pill: 'store', lines: ['save on the storage', 'target, keep only a', 'reference in the database'] }, tables: T([row('', 'Unscanned')]), file: 'conf', code: ['"scan": true'],
    cap: 'With a dedicated storage target, the attachment is not stored in the underlying database: it is saved on the storage target, and only a reference to the file including metadata is kept in the database.' });
  S.push({ at: 'db', token: { title: 'UPDATE', meta: 'reference', pill: 'UPDATE', lines: [['url', '<object key>'], ['status', "'Scanning'"]] }, tables: T([row(ref, 'Scanning')], { cells: { [ID]: ['content', 'status'] }, old: { [ID]: { status: 'Unscanned' } } }), file: 'aspect', code: ['url       : String', 'status    :'],
    cap: 'The row keeps the reference and is marked as <code>Scanning</code>.' });
  S.push({ at: 'scan', token: { title: 'scan', meta: 'malware found', pill: 'Infected', lines: ['SAP Malware Scanning', 'Service: malware found', ['status', "'Infected'"]], em: [2] }, tables: T([row(ref, 'Infected')], { cells: { [ID]: ['status'] }, old: { [ID]: { status: 'Scanning' } } }), file: 'aspect', code: ['status    :'],
    cap: 'The scanner reports malware, and the status becomes <code>Infected</code>.' });
  S.push({ at: 'user:back', token: { title: 'uploaded', meta: 'Infected', pill: 'Infected', lines: [['status', 'Infected']] }, tables: T([row(ref, 'Infected')]), file: 'http', code: ['PUT /odata'],
    cap: 'The attachments table on the incident shows the scan status.' });
  S.push({ at: 'user', instant: true, token: { title: 'GET', meta: 'content', pill: 'GET', lines: [`…/attachments(ID=${ID})`, '  /content'] }, tables: T([row(ref, 'Infected')]), file: 'http', code: ['GET /odata'],
    cap: 'alice tries to download it anyway.' });
  S.push({ at: 'att', ghosts: { user: { title: 'Sent', lines: ['GET …/content'] } }, token: { title: 'rejected', meta: 'not Clean', pill: 'rejected', lines: ["status 'Infected'", 'emits Attachment', '  DownloadRejected'], em: [1, 2] }, tables: T([row(ref, 'Infected')], { cells: { [ID]: ['status'] } }), file: 'conf', code: ['AttachmentDownloadRejected'],
    cap: 'Only attachments with the status <code>Clean</code> are accessible, so the download is rejected. The attachment service emits <code>AttachmentDownloadRejected</code>; with <code>@cap-js/audit-logging</code> as a dependency, it is logged as a security event.' });
  S.push({ at: 'user:back', route: 'direct', ghosts: { user: { title: 'Sent', lines: ['GET …/content'] } }, dim: ['scan'], token: { title: 'rejected', meta: 'no content', pill: 'rejected', lines: ['download not permitted'] }, tables: T([row(ref, 'Infected')]), file: 'http', code: ['GET /odata'],
    cap: 'alice gets no content. The file never left the object store.' });
  return S;
}

// a wide table scrolls sideways: keep the lit cells in view
function keepLitInView(flow, host) {
  const set = flow.set.bind(flow);
  flow.set = (st) => {
    set(st);
    const wrap = host.querySelector('.fl-scroll');
    if (!wrap || wrap.scrollWidth <= wrap.clientWidth + 2) return;
    const lit = [...wrap.querySelectorAll('td.is-hi')];
    if (!lit.length) { wrap.scrollLeft = 0; return; }
    const b = wrap.getBoundingClientRect();
    const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
    const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
    if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
    else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
  };
}

const CASES = ['upload', 'download', 'infected'];

export function mountAttachments(stage) {
  const host = stage.querySelector('#at-flow');
  const choices = stage.querySelector('#at-choices');
  const S = Object.fromEntries(CASES.map((c) => [c, steps(c)]));
  let k = 'upload', flow, built = '';
  const code = codePanel(stage.querySelector('#at-code'), [
    { id: 'http', label: 'requests.http', lang: 'http', code: HTTP },
    { id: 'model', label: 'schema.cds', lang: 'cds', code: MODEL },
    { id: 'aspect', label: 'Attachment type', lang: 'cds', code: ASPECT },
    { id: 'conf', label: 'package.json', lang: 'js', code: CONF },
  ], { label: 'Requests, model and configuration' });

  function makeFlow() {
    const prod = k === 'infected';
    const key = prod ? 'prod' : 'dev';
    if (built === key) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    flow = new Flow(host, { actors: ACTORS(prod), label: 'An attachment upload through AdminService and the attachments plugin into the database' });
    host.querySelectorAll('.fl-table > table').forEach((t) => {
      const w = document.createElement('div');
      w.className = 'fl-scroll';
      w.tabIndex = 0;
      w.setAttribute('role', 'region');
      w.setAttribute('aria-label', 'Table Incidents.attachments, scrolls sideways');
      t.before(w);
      w.appendChild(t);
    });
    keepLitInView(flow, host);
    flow.reserve(CASES.filter((c) => (c === 'infected') === prod).flatMap((c) => S[c]));
    built = key;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1 && !st.instant, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  makeFlow();
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'An attachment upload' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    makeFlow();
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
