// Scene: the Attachments plugin (@cap-js/attachments). alice uploads a file to an incident in two
// requests (create the attachment's metadata, then PUT its content), the malware scanner sets the
// scan status, and only Clean attachments can be downloaded. In development, content is stored in
// the database and the scanner is mocked; with an object store, only a reference and the metadata
// stay in the database. Behaviour follows capire (plugins#attachments) and the plugin README and
// model that capire links to. Every run, the three buttons included, comes from one simulation.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const PLUG = 'https://cap.cloud.sap/docs/plugins/#attachments';

const modelFor = (max, accept) => `using { Attachments } from '@cap-js/attachments';

entity Incidents {
  // ...
  attachments: Composition of many Attachments;
}${max || accept ? `

annotate Incidents.attachments with {${max ? `
  content @Validation.Maximum : '${max}';` : ''}${accept ? `
  content @Core.AcceptableMediaTypes : [${accept.map((a) => `'${a}'`).join(', ')}];` : ''}
}` : ''}`;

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

const httpFor = (file, mime) => `### Creating attachment (metadata request)
POST /odata/v4/admin/Incidents(…)/attachments
Content-Type: application/json

{ "filename": "${file}" }

### Put attachment content (content request)
PUT /odata/v4/admin/Incidents(…)/attachments(ID=…)/content
Content-Type: ${mime}

< ./${file}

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
  { id: 'user', kind: 'user', title: 'alice', sub: 'Incidents app, browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 200,
    info: { what: 'alice works on an incident and adds a file to it, then opens it again later.', like: 'Someone handing in a parcel at a post office counter.' } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: '+ @cap-js/attachments', grow: 2.2,
    info: { what: 'The service that exposes Incidents. With the plugin added, it handles uploads and downloads of attachments without code of your own.',
      like: 'A post office that already knows how to accept, check and hand out parcels.',
      capire: 'The Attachments plugin enables efficient management of file attachments within your applications.', href: PLUG },
    stations: [
      { id: 'odata', title: 'Incidents.\u200battachments', code: 'composition', does: 'Creates the attachment as the incident\'s child',
        info: { what: 'The <code>attachments</code> element: a composition of the predefined aspect <code>Attachments</code>. Each attachment is a child of its incident.',
          like: 'A folder inside each incident\'s file, where its papers go.',
          capire: 'To use the Attachments plugin, simply add a composition of the predefined aspect <code>Attachments</code> like so:',
          code: "using { Attachments } from '@cap-js/attachments';\nentity Incidents { ...\n  attachments: Composition of many Attachments\n}", href: PLUG } },
      { id: 'att', title: 'attachments', code: prod ? 'object store' : 'kind: db', does: prod ? 'Stores the file in the object store' : 'Stores the file, checks type and status',
        info: { what: prod ? 'The plugin\'s attachment service. With an object store bound, it saves the file there and keeps only a reference and the metadata in the database.'
          : 'The plugin\'s attachment service. Locally, without a storage target, it stores the content in the database. It also checks the file type and that only clean files are downloaded.',
          like: 'The counter clerk who checks the parcel\'s label and decides where it is stored.',
          capire: 'Streaming and piping to avoid memory overloads', href: PLUG } },
      { id: 'scan', title: 'malwareScanner', code: prod ? 'SAP Malware Scanning' : 'mocked', lane: 'out', does: prod ? 'Scans the file and sets its status' : 'Mock scanner: always sets Clean',
        info: { what: prod ? 'SAP Malware Scanning Service checks each upload and sets the status: Clean, Infected or Failed.' : 'In the development profile, the plugin\'s own default configuration uses a mocked scanner, which always sets the status to Clean.',
          like: 'The security scanner at the post office that X-rays every parcel.',
          capire: 'Automatic malware scanning for uploaded files', href: PLUG } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: prod ? 'metadata, url' : 'SQLite, content too', grow: 1.9, min: 300, inCaption: 'SQL in', outCaption: 'Result out',
    info: { what: prod ? 'The database keeps the metadata and a reference to the file in the object store.' : 'In development, the database (here SQLite) holds the metadata and the file content itself.',
      like: 'The post office\'s ledger, and in development also its storeroom.',
      capire: 'By default, attachments are stored in the SAP HANA database.', href: PLUG },
    table: { name: 'Incidents.attachments', key: 'ID', columns: ['ID', 'filename', 'content', 'status'], rows: [],
      info: { what: 'One row per attachment: its filename, its content (or a reference with an object store) and its scan status.', like: 'One ledger line per parcel, with a column for the security check.' } } },
];

/* ---------- the simulation ---------- */

const MIMES = ['image/jpeg', 'image/png', 'application/pdf', 'text/html', 'application/octet-stream'];
function parseSize(s) {
  const m = String(s).trim().match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)$/i);
  if (!m) return null;
  return Number(m[1]) * { KB: 1 / 1024, MB: 1, GB: 1024 }[m[2].toUpperCase()];
}
const accepts = (list, mime) => list.some((a) => a === '*/*' || a === mime || (a.endsWith('/*') && mime.startsWith(a.slice(0, -1))));

function simulate(v) {
  const prod = v.storage === 'store';
  if (!['db', 'store'].includes(v.storage)) throw new LabError('Pick a storage target.');
  if (!v.scan) throw new LabError('The README doesn\'t say which status an attachment gets with scanning switched off, so that case isn\'t modelled. Switch "scan" on.');
  const file = String(v.filename ?? '').trim();
  if (!/^[\w.-]{1,40}\.\w{1,5}$/.test(file)) throw new LabError('Give a file name with an extension, like sample-1.jpg.');
  if (!MIMES.includes(v.mime)) throw new LabError('Pick one of the MIME types offered.');
  if (v.size === '' || !Number.isFinite(v.size) || v.size <= 0 || v.size > 10000) throw new LabError('Give the file size in MB, a number above 0, like 2.');
  const maxTxt = String(v.max ?? '').trim();
  const max = maxTxt ? parseSize(maxTxt) : 400;
  if (max === null) throw new LabError("Write @Validation.Maximum like '20MB', or leave it empty for the default, 400MB.");
  const accept = String(v.accept ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (accept.some((a) => !/^(\*|[\w.+-]+)\/(\*|[\w.+-]+)$/.test(a))) throw new LabError("Write MIME types like image/jpeg, image/* or */*, separated by commas.");
  if (v.size > max) throw new LabError(`${v.size}MB is over the maximum of ${maxTxt || '400MB'}. The README says the scanner removes such a file and sets its status to Failed, but not what the upload itself returns, so this case isn't modelled. Use a smaller file or a higher maximum.`);
  if (!['clean', 'infected', 'failed', 'none'].includes(v.scanner)) throw new LabError('Pick one of the scanner results offered.');
  if (!prod && v.scanner !== 'clean') throw new LabError('In the development profile, the plugin\'s default configuration uses a mocked scanner that always reports Clean. Pick the object store to try other scanner results.');
  if (prod && v.size > 400) throw new LabError('With SAP Malware Scanning Service, the capire release notes say files over 400 MB stay in a failed scan because of service limits; that case isn\'t modelled. Use a file of 400MB or less with the object store.');
  if (!['up', 'updown', 'down'].includes(v.what)) throw new LabError('Pick what alice does.');

  const status = v.scanner === 'infected' ? 'Infected' : v.scanner === 'failed' ? 'Failed' : 'Clean';
  const content = prod ? '<url>' : '<bytes>';
  const row = (c, st) => ({ ID, filename: file, content: c, status: st });
  const T = (rows, x = {}) => ({ db: { rows, empty: 'No attachments yet', ...x } });
  const res = { model: modelFor(maxTxt, accept.length ? accept : null), http: httpFor(file, v.mime), prod };
  const S = [];
  const out = (outcome, summary) => ({ steps: S, outcome, summary, ...res });

  if (v.what !== 'down') {
    const post = { title: 'POST', meta: 'metadata', pill: 'POST', lines: ['…/Incidents(…)', '  /attachments', ['filename', `"${file}"`]], em: [2] };
    S.push({ at: 'user', token: post, tables: T([]), file: 'http', code: ['POST /odata', '"filename"'],
      cap: `alice uploads <code>${file}</code> to an incident. Without a draft-enabled Fiori UI, that takes two requests. First, a POST creates the attachment's metadata.`,
      simple: `alice wants to add ${file} to an incident. First she sends just its name.` });
    S.push({ at: 'odata', ghosts: { user: { title: 'Sent', lines: ['POST …/attachments'] } }, dim: ['scan'], token: { title: 'CREATE', meta: 'composition', pill: 'CREATE', lines: ['Incidents.attachments', ['filename', `'${file}'`]] }, tables: T([]), file: 'model', code: ['attachments: Composition'],
      cap: '<code>attachments</code> is a composition of the predefined aspect <code>Attachments</code>, so the attachment is created as a child of the incident.',
      simple: 'The attachment is created inside the incident, like a paper put into its folder.' });
    S.push({ at: 'db', dim: ['scan'], token: { title: 'INSERT', meta: 'metadata', pill: 'INSERT', lines: ['INSERT INTO', '  Incidents.attachments', ['status', "'Unscanned'"]], em: [2] }, tables: T([row('', 'Unscanned')], { fresh: [ID] }), file: 'aspect', code: ["status    : String default 'Unscanned'"],
      cap: 'A row with the filename is inserted. The content is still empty, and <code>status</code> takes its default, <code>Unscanned</code>.',
      simple: 'A new line appears in the table: the name is there, the file isn\'t yet, and it\'s marked "not checked".' });
    S.push({ at: 'user:back', dim: ['scan'], notes: { scan: 'Nothing to scan yet' }, token: { title: 'Created', meta: 'metadata', pill: 'ID', lines: [['ID', `'${ID}'`]], em: [0] }, tables: T([row('', 'Unscanned')]), file: 'http', code: ['POST /odata'],
      cap: 'The response returns the ID of the new attachment, which the second request needs.', simple: 'alice gets back a number for the new attachment.' });
    const put = { title: 'PUT', meta: v.mime, pill: 'PUT', lines: [`…/attachments(ID=${ID})`, '  /content', `<${v.size}MB of ${file}>`], em: [2] };
    S.push({ at: 'user', instant: true, token: put, ghosts: { 'user:back': { title: 'ID', lines: [`ID ${ID}`] } }, tables: T([row('', 'Unscanned')]), file: 'http', code: ['PUT /odata', `< ./${file}`],
      cap: `Second, a PUT uploads the file content, ${v.size}MB of <code>${v.mime}</code>, to the attachment, using its ID.`, simple: 'Then she sends the file itself, using that number.' });
    const g = { user: { title: 'Sent', lines: ['PUT …/content'] } };
    if (accept.length && !accepts(accept, v.mime)) {
      S.push({ at: 'att', ghosts: g, dim: ['scan'], token: { title: 'rejected', meta: 'MIME type', pill: '400', lines: [v.mime, 'not in', ...accept.map((a) => `  ${a}`)], em: [0] }, tables: T([row('', 'Unscanned')]), file: 'model', code: ['@Core.AcceptableMediaTypes'],
        cap: `<code>@Core.AcceptableMediaTypes</code> allows ${accept.map((a) => `<code>${a}</code>`).join(', ')}. This validation is performed during file upload, and <code>${v.mime}</code> isn't allowed.`,
        simple: `The clerk checks the file type: ${v.mime} isn't on the allowed list.` });
      S.push({ at: 'user:back', route: 'direct', ghosts: g, dim: ['scan'], token: { title: 'Error', meta: '400', pill: '400', lines: ['MIME type not allowed'] }, tables: T([row('', 'Unscanned')]), file: 'model', code: ['@Core.AcceptableMediaTypes'],
        cap: 'When a file with a disallowed MIME type is uploaded, the request is rejected with a <code>400</code> error. No content is stored.',
        simple: 'The upload is refused, and the file isn\'t stored.' });
      return out('400: MIME type not allowed', 'The type isn\'t in @Core.AcceptableMediaTypes.');
    }
    if (prod && v.scanner === 'none') {
      S.push({ at: 'att', ghosts: g, token: { title: 'no scanner', meta: 'scan: true', pill: 'fails', lines: ['scan is on, but', 'no malware scanner', 'is bound'], em: [2] }, tables: T([row('', 'Unscanned')]), file: 'conf', code: ['"scan": true'],
        cap: 'Scanning is switched on, but no SAP Malware Scanning Service instance is bound. If there is no malware scanner available and the scanner is not disabled, the upload fails.',
        simple: 'Files must be checked, but there is no scanner, so the upload can\'t go on.' });
      S.push({ at: 'user:back', route: 'direct', ghosts: g, dim: ['scan'], token: { title: 'Error', meta: 'upload failed', pill: 'error', lines: ['upload fails:', 'no malware scanner'] }, tables: T([row('', 'Unscanned')]), file: 'conf', code: ['"scan": true'],
        cap: 'The upload fails. Bind a malware scanner instance, for example with <code>cds bind</code> in a hybrid setup. What the row shows afterwards isn\'t described, so the table is left as it was.',
        simple: 'alice\'s upload fails until a scanner is connected.' });
      return out('Error: upload fails, no malware scanner', 'The scanner is on but none is bound.');
    }
    S.push({ at: 'att', ghosts: g, token: prod ? { title: 'put', meta: 'object store', pill: 'store', lines: ['save on the storage', 'target, keep only a', 'reference in the database'] } : { title: 'put', meta: 'kind: db', pill: 'store', lines: ['store the content', 'in the database', '(development)'] },
      tables: T([row('', 'Unscanned')]), file: 'conf', code: ['"scan": true'],
      cap: prod ? 'With a dedicated storage target, the attachment is not stored in the underlying database: it is saved on the storage target, and only a reference to the file including metadata is kept in the database.'
        : 'The plugin handles the upload. When testing locally, it operates without a dedicated storage target and stores the attachment directly in the underlying database, streaming it to avoid memory overloads.',
      simple: prod ? 'The file goes to a separate file store; the table only notes where it is.' : 'The file is stored right in the database, a bit at a time.' });
    S.push({ at: 'db', token: { title: 'UPDATE', meta: prod ? 'reference' : 'content', pill: 'UPDATE', lines: [[prod ? 'url' : 'content', prod ? '<object key>' : '<bytes>'], ['status', "'Scanning'"]], em: [1] },
      tables: T([row(content, 'Scanning')], { cells: { [ID]: ['content', 'status'] }, old: { [ID]: { status: 'Unscanned' } } }), file: 'aspect', code: [prod ? 'url       : String' : 'content   : LargeBinary', 'status    :'],
      cap: `The ${prod ? 'reference' : 'content'} lands in the row. Immediately after upload, the attachment is marked as <code>Scanning</code>.`,
      simple: 'The table now has the file, and it\'s marked "being checked".' });
    S.push({ at: 'scan', token: prod ? { title: 'scan', meta: status === 'Clean' ? 'no malware' : status === 'Infected' ? 'malware found' : 'scan failed', pill: status, lines: ['SAP Malware Scanning', 'Service', ['status', `'${status}'`]], em: [2] }
      : { title: 'scan', meta: 'mocked', pill: 'Clean', lines: ['Setting scan status', 'to Clean', '(development mode)!'], em: [1] },
    tables: T([row(content, status)], { cells: { [ID]: ['status'] }, old: { [ID]: { status: 'Scanning' } } }), file: 'aspect', code: ['status    :'],
    cap: prod ? { Clean: 'The scanner finds no malware, and the status becomes <code>Clean</code>.', Infected: 'The scanner reports malware, and the status becomes <code>Infected</code>.', Failed: 'Scanning fails, and the status becomes <code>Failed</code>.' }[status]
      : 'In the development profile, the plugin\'s default configuration uses a mocked malware scanner, which always reports the file as clean, so the status becomes <code>Clean</code>.',
    simple: { Clean: 'The scanner finds nothing bad: the file is marked "clean".', Infected: 'The scanner finds a virus: the file is marked "infected".', Failed: 'The scanner couldn\'t check it: the file is marked "failed".' }[status] });
    S.push({ at: 'user:back', token: { title: 'uploaded', meta: status, pill: status, lines: [`${file} uploaded`, ['status', status]] }, tables: T([row(content, status)]), file: 'http', code: ['PUT /odata'],
      cap: status === 'Clean' ? 'The attachment is stored and clean. Only attachments with the status <code>Clean</code> are accessible.' : 'The attachments table on the incident shows the scan status.',
      simple: `alice sees her file in the list, marked "${status.toLowerCase()}".` });
    if (v.what === 'up') return out(`Done: uploaded, status ${status}`);
  }

  // download
  const g = { user: { title: 'Sent', lines: ['GET …/content'] } };
  const before = S.length ? T([row(content, status)]) : null;
  const base = T([row(content, status)]);
  S.push({ at: 'user', instant: S.length > 0, token: { title: 'GET', meta: 'content', pill: 'GET', lines: [`…/attachments(ID=${ID})`, '  /content'] }, tables: before || base, file: 'http', code: ['GET /odata'],
    cap: `alice opens the attachment from the incident's Attachments table, which downloads its content. Its status is <code>${status}</code>.`,
    simple: 'alice clicks the file to open it.' });
  if (status !== 'Clean') {
    S.push({ at: 'att', ghosts: g, dim: ['scan'], token: { title: 'rejected', meta: 'not Clean', pill: 'rejected', lines: [`status '${status}'`, 'emits Attachment', '  DownloadRejected'], em: [1, 2] }, tables: T([row(content, status)], { cells: { [ID]: ['status'] } }), file: 'conf', code: ['AttachmentDownloadRejected'],
      cap: 'Downloading an attachment is not permitted unless its status is <code>Clean</code>, so the download is rejected. The attachment service emits <code>AttachmentDownloadRejected</code>; with <code>@cap-js/audit-logging</code> as a dependency, it is logged as a security event.',
      simple: `The clerk sees the file isn't marked "clean", refuses, and writes it in the security log.` });
    S.push({ at: 'user:back', route: 'direct', ghosts: g, dim: ['scan'], token: { title: 'rejected', meta: 'no content', pill: 'rejected', lines: ['download not permitted'] }, tables: base, file: 'http', code: ['GET /odata'],
      cap: `alice gets no content. The file never left the ${prod ? 'object store' : 'database'}.`, simple: 'alice doesn\'t get the file.' });
    return out('Rejected: download not permitted', 'Only Clean attachments are accessible.');
  }
  S.push({ at: 'att', ghosts: g, dim: ['scan'], token: { title: 'download', meta: 'check', pill: 'status?', lines: ['download only if', ["status = 'Clean'", '']] }, tables: T([row(content, status)], { cells: { [ID]: ['status'] } }), file: 'aspect', code: ['status    :'],
    cap: 'Downloading an attachment is not permitted unless its status is <code>Clean</code>. This one is.', simple: 'The clerk checks the mark: "clean", so that\'s fine.' });
  S.push({ at: 'db', ghosts: g, dim: ['scan'], token: { title: 'SELECT', meta: prod ? 'reference' : 'content', pill: 'SELECT', lines: [`SELECT ${prod ? 'url' : 'content'}`, '  from Incidents.attachments', `  where ID = '${ID}'`] }, tables: T([row(content, status)], { hi: [ID] }), file: 'aspect', code: [prod ? 'url       : String' : 'content   : LargeBinary'],
    cap: prod ? 'The reference is read from the row; the content itself comes from the object store.' : 'The content is read from the row, the database being the storage in development.',
    simple: prod ? 'The table says where the file is kept.' : 'The file is taken out of the database.' });
  S.push({ at: 'db:back', ghosts: g, dim: ['scan'], token: { title: 'stream', meta: v.mime, pill: 'bytes', lines: [`<bytes of ${file}>`] }, tables: T([row(content, status)], { hi: [ID] }), file: 'aspect', code: ['content   : LargeBinary'],
    cap: 'The plugin streams and pipes the content rather than loading it into memory at once.', simple: 'The file comes out a bit at a time.' });
  S.push({ at: 'user:back', ghosts: g, dim: ['scan'], notes: { scan: 'Scanned before' }, token: { title: 'download', meta: v.mime, pill: 'file', lines: [file] }, tables: base, file: 'http', code: ['GET /odata'],
    cap: 'alice gets the file. By default, attachments are served with <code>Content-Disposition: attachment</code>, which forces a file download rather than showing it inline in the browser.', simple: `alice gets ${file} as a download.` });
  return out('Done: downloaded');
}

/* ---------- presets and the three buttons ---------- */

const DEFAULTS = { what: 'up', storage: 'db', scanner: 'clean', scan: true, filename: 'sample-1.jpg', mime: 'image/jpeg', size: 2, max: '', accept: '' };
const PRESETS = [
  { label: 'Upload in development', values: {}, expect: 'Done: uploaded, status Clean', note: 'Content goes into the database, and the mocked scanner reports Clean.' },
  { label: 'Upload, then download', values: { what: 'updown' }, expect: 'Done: downloaded', note: 'Only attachments with the status Clean are accessible, and this one is.' },
  { label: 'Malware found', values: { what: 'updown', storage: 'store', scanner: 'infected' }, expect: 'Rejected: download not permitted', note: 'The status is Infected, so the download is rejected and AttachmentDownloadRejected is emitted.' },
  { label: 'Scan failed', values: { what: 'updown', storage: 'store', scanner: 'failed' }, expect: 'Rejected: download not permitted', note: 'Failed isn\'t Clean either, so the download isn\'t permitted.' },
  { label: 'HTML not allowed', values: { filename: 'page.html', mime: 'text/html', accept: 'image/*, application/pdf' }, expect: '400: MIME type not allowed', note: 'A disallowed MIME type is rejected with a 400 error during upload.' },
  { label: 'PDF with image/*', values: { filename: 'report.pdf', mime: 'application/pdf', accept: 'image/*, application/pdf' }, expect: 'Done: uploaded, status Clean', note: 'Wildcards are supported, and <code>application/pdf</code> is listed as well.' },
  { label: 'No scanner bound', values: { storage: 'store', scanner: 'none' }, expect: 'Error: upload fails, no malware scanner', note: 'If no malware scanner is available and scanning isn\'t disabled, the upload fails.' },
];
const BUTTONS = { upload: {}, download: { what: 'down' }, infected: { what: 'updown', storage: 'store', scanner: 'infected' } };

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

export function mountAttachments(stage) {
  const host = stage.querySelector('#at-flow');
  const choices = stage.querySelector('#at-choices');
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.upload, flow, built = '', extra = [];
  const code = codePanel(stage.querySelector('#at-code'), [
    { id: 'http', label: 'requests.http', lang: 'http', code: httpFor('sample-1.jpg', 'image/jpeg') },
    { id: 'model', label: 'schema.cds', lang: 'cds', code: modelFor('', null) },
    { id: 'aspect', label: 'Attachment type', lang: 'cds', code: ASPECT },
    { id: 'conf', label: 'package.json', lang: 'js', code: CONF },
  ], { label: 'Requests, model and configuration' });

  function makeFlow(force) {
    const key = run.prod ? 'prod' : 'dev';
    if (built === key && !force) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    flow = new Flow(host, { actors: ACTORS(run.prod), label: 'An attachment upload through AdminService and the attachments plugin into the database' });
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
    flow.reserve([...Object.values(S), ...extra].filter((r) => r.prod === run.prod).flatMap((r) => r.steps));
    built = key;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1 && !st.instant, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  makeFlow();
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'An attachment upload' });
  const load = (r, force) => {
    run = r;
    code.setCode('http', r.http);
    code.setCode('model', r.model);
    makeFlow(force);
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
    summary: 'Change the file, the rules and the scanner',
    intro: 'Pick what alice does, where files are stored and what the scanner reports. Change the file and the size and type rules, then run it.',
    fields: [
      { id: 'what', label: 'alice', type: 'select', options: [['up', 'uploads a file'], ['updown', 'uploads, then downloads it'], ['down', 'downloads an uploaded file']] },
      { id: 'storage', label: 'Storage', type: 'select', options: [['db', 'database, development'], ['store', 'object store, production']] },
      { id: 'scanner', label: 'Scanner result', type: 'select', options: [['clean', 'Clean'], ['infected', 'Infected'], ['failed', 'Failed'], ['none', 'no scanner bound']], hint: 'Development: mocked, always Clean' },
      { id: 'filename', label: 'File name', type: 'text' },
      { id: 'mime', label: 'MIME type', type: 'select', options: MIMES },
      { id: 'size', label: 'Size in MB', type: 'number' },
      { id: 'max', label: '<code>@Validation.Maximum</code>', type: 'text', hint: "Like 20MB. Empty: default 400MB" },
      { id: 'accept', label: '<code>@Core.AcceptableMediaTypes</code>', type: 'text', hint: 'Like image/*, application/pdf. Empty: all' },
      { id: 'scan', label: '<code>"scan": true</code>', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    challenges: [
      { id: 'at-images', title: 'Images and PDFs only',
        task: 'alice\'s <code>photo.png</code> is rejected. Change <code>@Core.AcceptableMediaTypes</code> so the PNG gets through, while HTML files would still be refused. Don\'t change the file.',
        start: { filename: 'photo.png', mime: 'image/png', accept: 'application/pdf' },
        outcome: 'Done: uploaded, status Clean',
        check: (v) => {
          const list = String(v.accept).split(',').map((x) => x.trim()).filter(Boolean);
          if (v.mime !== 'image/png' || v.filename !== 'photo.png') return 'Keep the file as photo.png, image/png.';
          if (!list.length || accepts(list, 'text/html')) return 'With this list, text/html would be allowed too. Keep HTML out.';
          return true;
        },
        hint: 'Wildcard patterns like <code>image/*</code> are supported.',
        solution: { accept: 'image/*, application/pdf' },
        done: 'The type check runs during file upload. <code>image/*</code> matches <code>image/png</code>, and a disallowed type, like <code>text/html</code>, is rejected with a <code>400</code> error.' },
      { id: 'at-reject', title: 'Get a download refused',
        task: 'Make alice\'s download be refused, so that the attachment service emits <code>AttachmentDownloadRejected</code>. Keep her uploading and then downloading the file.',
        start: { what: 'updown' },
        outcome: 'Rejected: download not permitted',
        check: (v) => (v.what === 'updown' ? true : 'alice should upload the file and then download it.'),
        hint: 'In development the scanner always says Clean. What can a real scanner report?',
        solution: { storage: 'store', scanner: 'infected' },
        done: 'Downloading an attachment is not permitted unless its status is <code>Clean</code>. <code>Infected</code> and <code>Failed</code> are both refused, and with <code>@cap-js/audit-logging</code> the rejection is logged as a security event.' },
      { id: 'at-big', title: 'Fit a 600MB file',
        task: 'alice needs to upload a 600MB file in development, but the default maximum is 400MB. Change the annotation so the upload goes through.',
        start: { filename: 'scan.pdf', mime: 'application/pdf', size: 600 },
        outcome: 'Done: uploaded, status Clean',
        check: (v) => (Number(v.size) >= 600 ? (v.storage === 'db' ? true : 'Stay in development, on the database.') : 'Keep the file at 600MB.'),
        hint: '<code>@Validation.Maximum</code> takes a size like <code>\'20MB\'</code>; the lab also reads GB.',
        solution: { max: '1GB' },
        done: 'The maximum file size is set with <code>@Validation.Maximum</code> on the content; without it, the default is 400MB.' },
    ],
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      extra = [r];
      load(r, true);
    },
    onReset() { choices.querySelector('[data-sc="upload"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What do you add to an entity to get attachments?', options: ['A composition of the aspect Attachments', 'A custom upload handler', 'A LargeBinary element only'], answer: 0,
      why: 'capire: simply add a composition of the predefined aspect <code>Attachments</code>; the plugin then handles uploads and downloads.' },
    { q: 'The scanner marked an attachment <code>Infected</code>. Can alice download it?', options: ['Yes', 'No'], answer: 1,
      why: 'Downloading an attachment is not permitted unless its status is <code>Clean</code> (plugin README). The service emits <code>AttachmentDownloadRejected</code>.' },
    { q: 'With an object store bound, what is kept in the database?', options: ['The whole file', 'A reference and the metadata', 'Nothing'], answer: 1,
      why: 'With a dedicated storage target, the file is saved there and only a reference to it, including metadata, stays in the database (plugin README).' },
    { q: 'Allowed types are <code>[\'image/*\', \'application/pdf\']</code>. alice uploads <code>text/html</code>. What happens?', options: ['It is stored, but not scanned', 'It is rejected with a 400 error'], answer: 1,
      why: 'The MIME type check is performed during file upload, and a disallowed type is rejected with a <code>400</code> error (plugin README).' },
    { q: 'alice uploads <code>report.pdf</code> twice to the same incident. What does the second one get called, by default?', options: ['report.pdf, replacing the first', 'report-1.pdf', 'The upload is rejected'], answer: 1,
      why: 'File names are deduplicated by default: duplicates get a numerical suffix, like <code>report-1.pdf</code>. Set <code>deduplicateFileNames</code> to <code>false</code> to turn it off (plugin README).' },
  ], { href: PLUG });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
