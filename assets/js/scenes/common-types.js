// Scene: a request from the user's browser travels through the generic service provider, which cleanses the
// payload and fills in the elements that the aspects cuid and managed from @sap/cds/common bring along, and the
// row lands in the entity's table. Element declarations are copied from capire (cds/common, guides/domain
// Managed Data) and the shipped @sap/cds/common; rules: "payloads are cleansed", "key elements of type UUID are
// filled in automatically", "@cds.on.insert/update are handled in generic service providers".

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const COMMON_CDS = `aspect cuid {
  key ID : UUID; //> automatically filled in
}

aspect managed {
  createdAt  : Timestamp @cds.on.insert : $now;
  createdBy  : User      @cds.on.insert : $user;
  modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;
  modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;
}

aspect temporal {
  validFrom : Timestamp @cds.valid.from;
  validTo   : Timestamp @cds.valid.to;
}

type User : String(255);`;

const SQLT = { ID: 'NVARCHAR(36)', title: 'NVARCHAR(111)', createdAt: 'TIMESTAMP', createdBy: 'NVARCHAR(255)', modifiedAt: 'TIMESTAMP', modifiedBy: 'NVARCHAR(255)', validFrom: 'TIMESTAMP', validTo: 'TIMESTAMP' };
const UUID_OLD = 'a5d0f1b2…', UUID_NEW = '3f1c6e9a…';
const T_OLD = '08:15Z', T_NOW = '09:41Z';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function columns(c) {
  return [
    ...(c.cuid ? ['ID'] : []), 'title',
    ...(c.managed ? ['createdAt', 'createdBy', 'modifiedAt', 'modifiedBy'] : []),
    ...(c.temporal ? ['validFrom', 'validTo'] : []),
  ];
}

// a row with only the columns this configuration has; temporal columns stay null
function row(c, v) {
  const r = {};
  columns(c).forEach((k) => { r[k] = v[k] ?? (k.startsWith('valid') ? 'null' : ''); });
  return r;
}

function files(c) {
  const picked = ['cuid', 'managed', 'temporal'].filter((a) => c[a]);
  const using = picked.length ? `using { ${picked.join(', ')} } from '@sap/cds/common';\n\n` : '';
  const schema = `${using}entity ${c.name}${picked.length ? ` : ${picked.join(', ')}` : ''} {\n  title : String(111);\n}`;
  const cols = columns(c).map((n) => `  ${n} ${SQLT[n]},`);
  if (!c.cuid) cols[cols.length - 1] = cols[cols.length - 1].replace(/,$/, '');
  const sql = [`CREATE TABLE ${c.name} (`, ...cols, ...(c.cuid ? ['  PRIMARY KEY(ID)'] : []), ');'].join('\n');
  const req = [
    `POST /${c.name}`, '{ "title": "Emma" }', '// current user ($user): alice', '',
    `POST /${c.name}`, '{ "title": "Emma", "createdBy": "mallory" }', '// current user ($user): alice', '',
    `PATCH /${c.name}/${UUID_OLD}`, '{ "title": "Sanditon" }', '// current user ($user): bob',
  ].join('\n');
  return [
    { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema },
    { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON_CDS, caption: 'Excerpt of the model shipped with @sap/cds 10.2.' },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: sql, caption: 'Generic SQL types from capire\'s built-in types table. Concrete mappings differ per database.' },
    { id: 'req', label: 'requests', lang: 'http', code: req, caption: 'Request notation as in capire\'s Served Out-of-the-Box guide.' },
  ];
}

function scenarios(c) {
  const N = c.name, n = esc(N);
  const cols = columns(c);
  const existing = row(c, { ID: UUID_OLD, title: 'Persuasion', createdAt: T_OLD, createdBy: 'carol', modifiedAt: T_OLD, modifiedBy: 'carol' });
  const key = c.cuid ? 'ID' : 'title';
  const base = [existing];
  const T = (extra = {}) => ({ db: { rows: base, ...extra } });
  const picked = ['cuid', 'managed', 'temporal'].filter((a) => c[a]);
  const intro = picked.length
    ? `Table <code>${n}</code> has a column for each element that ${picked.map((a) => `<code>${a}</code>`).join(', ')} added.`
    : `<code>${n}</code> includes no aspects, so the table only has <code>title</code>. Tick an aspect above.`;
  const json = (lines) => lines.map(([a, b]) => [a, String(b).replace(/'/g, '"')]);
  const S = {};

  // ---- POST, optionally with a managed field in the payload
  const create = (mallory) => {
    const body = mallory ? ['{ "title": "Emma",', '  "createdBy": "mallory" }'] : ['{ "title": "Emma" }'];
    const http = { title: 'HTTP request', meta: 'POST', pill: `POST /${N}`, lines: [`/${N}`, ...body, '$user: alice'] };
    const g = { user: { ...http, title: 'Sent' } };
    const data = [['title', "'Emma'"]];
    const reqLine = mallory ? '"createdBy": "mallory"' : '{ "title": "Emma" }';
    const steps = [];
    steps.push({ at: 'user', token: http, tables: T(), code: ['req', [reqLine]],
      cap: `${intro} Now <code>alice</code> sends <code>POST /${n}</code>.`, simple: mallory ? 'Alice sends a new entry, and also tries to write who created it: mallory.' : 'Alice sends a new entry with just a title.' });
    if (mallory) {
      steps.push({ at: 'clean', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, ['createdBy', "'mallory'"]], em: [1] }, ghosts: g, notes: { clean: 'Finds createdBy' }, tables: T(), code: ['common', ['createdBy  :']],
        cap: '<code>createdBy</code> is a managed field. Managed data fields are write-protected for external clients.', simple: 'The service spots a field that only CAP itself may fill in.' });
      steps.push({ at: 'clean', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: [...data, 'createdBy: ignored'], em: [1] }, ghosts: g, notes: { clean: 'Ignores createdBy' }, tables: T(), code: ['common', ['createdBy  :']],
        cap: 'Payloads are cleansed: the value <code>mallory</code> sent for <code>createdBy</code> is ignored.', simple: 'So it throws that value away. Clients can\'t fake who created something.' });
    } else {
      steps.push({ at: 'clean', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: data }, ghosts: g, notes: { clean: c.managed ? 'Nothing to remove' : 'No managed fields' }, tables: T(), code: ['req', [reqLine]],
        cap: 'The generic service provider gets the payload as <code>req.data</code>. It holds no managed fields, so nothing is cleansed.', simple: 'The service checks the data. There is nothing to throw away.' });
    }
    const lines = data.slice();
    if (c.cuid) {
      lines.unshift(['ID', UUID_NEW]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: lines.slice(), em: [0] }, ghosts: g, notes: { fill: 'New UUID' }, tables: T(), code: ['common', ['key ID : UUID']],
        cap: 'The service provider runtimes automatically fill in UUID-typed keys like <code>ID</code> with auto-generated UUIDs.', simple: 'CAP gives the new entry a unique ID number, made up on the spot.' });
    }
    if (c.managed) {
      lines.push(['createdAt', T_NOW], ['modifiedAt', T_NOW]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: lines.slice(), em: [lines.length - 2, lines.length - 1] }, ghosts: g, notes: { fill: '$now' }, tables: T(), code: ['common', ['createdAt  :', 'modifiedAt :']],
        cap: '<code>@cds.on.insert : $now</code> fills <code>createdAt</code> and <code>modifiedAt</code> with the current server time, in UTC. <code>modifiedAt</code> is set on CREATE too.', simple: 'CAP writes down the time it was created and changed: right now.' });
      lines.push(['createdBy', "'alice'"], ['modifiedBy', "'alice'"]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: lines.slice(), em: [lines.length - 2, lines.length - 1] }, ghosts: g, notes: { fill: '$user' }, tables: T(), code: ['common', ['createdBy  :', 'modifiedBy :']],
        cap: `<code>@cds.on.insert : $user</code> fills <code>createdBy</code> and <code>modifiedBy</code> with the current user's ID: <code>alice</code>${mallory ? ', not mallory' : ''}.`, simple: 'CAP writes down who did it: alice, the one really logged in.' });
    }
    if (!c.cuid && !c.managed) {
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines }, ghosts: g, notes: { fill: 'Nothing to fill' }, tables: T(), code: ['schema', ['entity ']],
        cap: 'Without <code>cuid</code> or <code>managed</code> there is nothing to fill in automatically.', simple: 'There are no extra fields, so CAP has nothing to fill in.' });
    }
    const vals = Object.fromEntries(lines.map(([a, b]) => [a, String(b).replace(/'/g, '')]));
    const nr = row(c, vals);
    const rows = [...base, nr];
    const sqlCols = cols.filter((x) => !x.startsWith('valid'));
    const sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: [`INSERT INTO ${N}`, `(${sqlCols.join(', ')})`, `VALUES (${sqlCols.map(() => '?').join(', ')})`] };
    steps.push({ at: 'db', token: sql, ghosts: g, active: ['fill'], tables: { db: { rows, fresh: [nr[key]] } }, show: c.temporal ? 'validTo' : null, code: ['sql', [`CREATE TABLE ${N}`]],
      cap: `The new row is stored in <code>${n}</code>.${c.temporal ? ' <code>validFrom</code> and <code>validTo</code> stay null: writing temporal data must be done in custom handlers.' : ''}`, simple: `The new row is saved in the table${c.temporal ? '. The valid-from and valid-to dates stay empty: your own code would have to fill them' : ''}.` });
    steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: json(lines) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: ['req', [reqLine]],
      cap: c.managed ? `<code>alice</code> gets the created entry back, with the values the runtime filled in${mallory ? '. <code>createdBy</code> is <code>alice</code>' : ''}.` : '<code>alice</code> gets the created entry back.', simple: 'Alice gets the saved entry back.' });
    return steps;
  };
  S.create = create(false);
  if (c.managed) S.mallory = create(true);

  // ---- PATCH by bob
  if (c.cuid) {
    const http = { title: 'HTTP request', meta: 'PATCH', pill: 'PATCH', lines: [`/${N}/\u200b${UUID_OLD}`, '{ "title": "Sanditon" }', '$user: bob'] };
    const g = { user: { ...http, title: 'Sent' } };
    const steps = [];
    steps.push({ at: 'user', token: http, tables: T({ hi: [UUID_OLD] }), code: ['req', [`PATCH /${N}`]],
      cap: `${intro} <code>bob</code> changes the title of the existing entry with <code>PATCH</code>.`, simple: 'Bob changes the title of an entry that carol made earlier.' });
    steps.push({ at: 'clean', token: { title: 'req.data', meta: 'UPDATE', pill: 'req', lines: [['title', "'Sanditon'"]] }, ghosts: g, notes: { clean: 'Nothing to remove' }, tables: T(), code: ['req', ['{ "title": "Sanditon" }']],
      cap: 'The payload holds no managed fields, so nothing is cleansed. <code>ID</code> comes from the URL and is not generated again.', simple: 'Nothing to throw away. The entry keeps its ID.' });
    const lines = [['ID', UUID_OLD], ['title', "'Sanditon'"]];
    if (c.managed) {
      lines.push(['modifiedAt', T_NOW], ['modifiedBy', "'bob'"]);
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'UPDATE', pill: 'req', lines: lines.slice(), em: [2, 3] }, ghosts: g, notes: { fill: '@cds.on.update' }, tables: T(), code: ['common', ['modifiedAt :', 'modifiedBy :']],
        cap: 'Only <code>modifiedAt</code> and <code>modifiedBy</code> carry <code>@cds.on.update</code>, so they get <code>$now</code> and <code>$user</code>: <code>bob</code>.', simple: 'CAP writes down when it was changed and by whom: bob.' });
    } else {
      steps.push({ at: 'fill', token: { title: 'req.data', meta: 'UPDATE', pill: 'req', lines }, ghosts: g, notes: { fill: 'Nothing to fill' }, tables: T(), code: ['schema', ['entity ']],
        cap: 'Without <code>managed</code> nothing records who changed the entry, or when.', simple: 'Without managed, nobody notes who changed it or when.' });
    }
    const changed = ['title', ...(c.managed ? ['modifiedAt', 'modifiedBy'] : [])];
    const upd = { ...existing, title: 'Sanditon', ...(c.managed ? { modifiedAt: T_NOW, modifiedBy: 'bob' } : {}) };
    const old = { title: 'Persuasion', ...(c.managed ? { modifiedAt: T_OLD, modifiedBy: 'carol' } : {}) };
    const sql = { title: 'SQL', meta: 'to the database', pill: 'UPDATE', lines: [`UPDATE ${N}`, `SET ${changed.map((x) => `${x} = ?`).join(',\n    ')}`, 'WHERE ID = ?'] };
    steps.push({ at: 'db', token: sql, ghosts: g, active: ['fill'], tables: { db: { rows: [upd], cells: { [UUID_OLD]: changed }, old: { [UUID_OLD]: old } } }, code: ['sql', [`CREATE TABLE ${N}`]],
      cap: c.managed ? '<code>title</code>, <code>modifiedAt</code> and <code>modifiedBy</code> change. <code>createdAt</code> and <code>createdBy</code> keep their values.' : 'Only <code>title</code> changes.', simple: c.managed ? 'The title and the changed-by fields update. Who created it stays the same.' : 'Only the title changes.' });
    steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: json(lines) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows: [upd] } }, code: ['req', [`PATCH /${N}`]],
      cap: c.managed ? 'The table now records that <code>bob</code> made the latest change, while <code>carol</code> stays the creator.' : '<code>bob</code> gets the updated entry back. Tick <code>managed</code> to record who changed it.', simple: 'Bob gets the changed entry back.' });
    S.update = steps;
  }
  return S;
}

const COMMON = 'https://cap.cloud.sap/docs/cds/common';
const MANAGED = 'https://cap.cloud.sap/docs/guides/domain/#managed-data';
const CT_INFO = {
  user: { what: 'Whoever sends the request. The authentication middleware tells CAP who it is; that user ID is what <code>$user</code> means.',
    like: 'A visitor signing a guest book, while a guard checks their badge.', href: MANAGED },
  srv: { what: 'CAP\'s generic service provider. Before the data reaches the database, it removes managed fields clients tried to send, and fills in the fields the aspects ask for.',
    like: 'A school office that stamps the date and the clerk\'s name on every form, whatever the form says.', capire: 'The annotations <code>@cds.on.insert/update</code> are handled in generic service providers so to fill in those fields automatically.', href: `${COMMON}#aspect-managed` },
  clean: { what: 'Removes values for managed fields (<code>createdAt</code>, <code>createdBy</code>, <code>modifiedAt</code>, <code>modifiedBy</code>) from what the client sent.',
    like: 'Crossing out the "office use only" box if a visitor filled it in.', capire: 'Data cannot be filled in from external clients → payloads are cleansed', href: MANAGED },
  fill: { what: 'Fills in a new UUID for a <code>cuid</code> key on create, and <code>$now</code> and <code>$user</code> for the managed fields: all four on create, only the modified pair on update.',
    like: 'The office stamp: date and name, added every time.', capire: 'The service provider runtimes automatically fill in UUID-typed keys like these with auto-generated UUIDs.',
    code: 'createdAt  : Timestamp @cds.on.insert : $now;\ncreatedBy  : User      @cds.on.insert : $user;\nmodifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;\nmodifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;', href: `${COMMON}#aspect-cuid` },
  db: { what: 'The database the provider writes to. The row holds whatever the provider sent after cleansing and filling in.',
    like: 'The filing cabinet where the stamped form is kept.', href: MANAGED },
  table: { like: 'A ruled sheet with one column per field.', capire: 'Use <code>managed</code>, to add four elements to capture <em>created by/at</em> and latest <em>modified by/at</em> management information for records.', href: `${COMMON}#aspect-managed` },
};

/* ----- lab: send your own payload ----- */
const MANAGED_EL = ['createdAt', 'createdBy', 'modifiedAt', 'modifiedBy'];
function labSimulate(c, v) {
  const N = c.name, n = esc(N);
  const cols = columns(c);
  const user = v.user;
  const existing = row(c, { ID: UUID_OLD, title: 'Persuasion', createdAt: T_OLD, createdBy: 'carol', modifiedAt: T_OLD, modifiedBy: 'carol' });
  const key = c.cuid ? 'ID' : 'title';
  const T = (extra = {}) => ({ db: { rows: [existing], ...extra } });
  const body = parseJson(v.body, 'The request body');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('Send one JSON object, like { "title": "Emma" }.');
  const known = cols;
  const unknown = Object.keys(body).filter((x) => !known.includes(x));
  if (unknown.length) {
    const other = unknown.filter((x) => !MANAGED_EL.includes(x) && x !== 'ID' && !x.startsWith('valid'));
    if (other.length) throw new LabError(`${N} only has title here, plus the fields of the ticked aspects, not ${other.join(', ')}.`);
    const why = unknown.map((x) => (MANAGED_EL.includes(x) ? `${x} needs managed` : x === 'ID' ? 'ID needs cuid' : `${x} needs temporal`));
    throw new LabError(`${why.join('; ')}. Tick the aspect, or remove the field.`);
  }
  if ('title' in body && typeof body.title !== 'string') throw new LabError('Make title a string, like "Emma".');
  if ('validFrom' in body || 'validTo' in body) throw new LabError('capire: writing temporal data must be done in custom handlers. What the generic provider does with validFrom or validTo in a payload isn\'t modelled here.');
  const post = v.method === 'POST';
  if (post && 'ID' in body) throw new LabError('Leave ID out: capire says UUID keys are filled in automatically, and what happens to an ID sent by the client isn\'t modelled here.');
  if (!post) {
    if (!c.cuid) throw new LabError('This PATCH addresses the entry by its key ID, which comes from cuid. Tick cuid, or pick POST.');
    if ('ID' in body) throw new LabError('Leave ID out of a PATCH body: the key is in the URL.');
    if (!('title' in body)) throw new LabError('Put a new title in the PATCH body, like { "title": "Sanditon" }. Without it there is nothing to change.');
  }
  if (post && !Object.keys(body).length) throw new LabError('Send at least a title, like { "title": "Emma" }.');
  const ignored = Object.keys(body).filter((x) => MANAGED_EL.includes(x));
  const title = body.title;
  const bodyLines = JSON.stringify(body, null, 1).split('\n').map((l) => l.replace(/^ /, '  '));
  const path = post ? `/${N}` : `/${N}/\u200b${UUID_OLD}`;
  const http = { title: 'HTTP request', meta: v.method, pill: `${v.method} /${N}`, lines: [path, ...bodyLines, `$user: ${user}`] };
  const g = { user: { ...http, title: 'Sent' } };
  const S = [];
  const reqFile = `${v.method} ${post ? `/${N}` : `/${N}/${UUID_OLD}`}\n${JSON.stringify(body)}\n// current user ($user): ${user}`;
  S.push({ at: 'user', token: http, tables: T(post ? {} : { hi: [UUID_OLD] }), code: ['req', [`${v.method} `]],
    cap: `<code>${user}</code> sends <code>${v.method} /${n}</code>${post ? '' : ' to change the existing entry'}.`, simple: `${user[0].toUpperCase() + user.slice(1)} ${post ? 'sends a new entry' : 'changes an existing entry'}.` });
  const data = Object.entries(body).filter(([x]) => !MANAGED_EL.includes(x)).map(([a, b]) => [a, `'${b}'`]);
  if (ignored.length) {
    S.push({ at: 'clean', token: { title: 'req.data', meta: post ? 'CREATE' : 'UPDATE', pill: 'req', lines: [...data, ...ignored.map((x) => `${x}: ignored`)], em: data.length ? [data.length] : [0] }, ghosts: g, notes: { clean: `Ignores ${ignored.join(', ')}` }, tables: T(), code: ['common', ignored.map((x) => `${x.padEnd(10)} :`)],
      cap: `Payloads are cleansed: the value${ignored.length > 1 ? 's' : ''} sent for <code>${ignored.join('</code>, <code>')}</code> ${ignored.length > 1 ? 'are' : 'is'} ignored. Managed data fields are write-protected for external clients.`,
      simple: 'The service throws away the fields only CAP may fill in.' });
  } else {
    S.push({ at: 'clean', token: { title: 'req.data', meta: post ? 'CREATE' : 'UPDATE', pill: 'req', lines: data.length ? data : ['(empty)'] }, ghosts: g, notes: { clean: c.managed ? 'Nothing to remove' : 'No managed fields' }, tables: T(), code: ['req', [JSON.stringify(body)]],
      cap: 'The payload holds no managed fields, so nothing is cleansed.', simple: 'There is nothing to throw away.' });
  }
  const lines = data.slice();
  if (post && c.cuid) {
    lines.unshift(['ID', UUID_NEW]);
    S.push({ at: 'fill', token: { title: 'req.data', meta: 'CREATE', pill: 'req', lines: lines.slice(), em: [0] }, ghosts: g, notes: { fill: 'New UUID' }, tables: T(), code: ['common', ['key ID : UUID']],
      cap: 'The UUID-typed key <code>ID</code> is filled in with an auto-generated UUID.', simple: 'CAP gives the new entry a unique ID.' });
  }
  if (c.managed) {
    const add = post ? [['createdAt', T_NOW], ['createdBy', `'${user}'`], ['modifiedAt', T_NOW], ['modifiedBy', `'${user}'`]] : [['modifiedAt', T_NOW], ['modifiedBy', `'${user}'`]];
    const at = lines.length;
    lines.push(...add);
    S.push({ at: 'fill', token: { title: 'req.data', meta: post ? 'CREATE' : 'UPDATE', pill: 'req', lines: lines.slice(), em: add.map((_, i) => at + i) }, ghosts: g, notes: { fill: post ? '@cds.on.insert' : '@cds.on.update' }, tables: T(), code: ['common', post ? ['createdAt  :', 'createdBy  :', 'modifiedAt :', 'modifiedBy :'] : ['modifiedAt :', 'modifiedBy :']],
      cap: post ? `<code>@cds.on.insert</code> fills all four managed fields: <code>$now</code> for the times, <code>$user</code>, <code>${user}</code>, for the users.` : `Only <code>modifiedAt</code> and <code>modifiedBy</code> carry <code>@cds.on.update</code>, so they get <code>$now</code> and <code>${user}</code>.`,
      simple: post ? `CAP writes down when it was made and by whom: ${user}.` : `CAP writes down when it was changed and by whom: ${user}.` });
  }
  if (!(post && c.cuid) && !c.managed) {
    S.push({ at: 'fill', token: { title: 'req.data', meta: post ? 'CREATE' : 'UPDATE', pill: 'req', lines: lines.length ? lines : ['(empty)'] }, ghosts: g, notes: { fill: 'Nothing to fill' }, tables: T(), code: ['schema', ['entity ']],
      cap: post ? 'Without <code>cuid</code> or <code>managed</code> there is nothing to fill in automatically.' : 'Without <code>managed</code> nothing records who changed the entry, or when.', simple: 'CAP has nothing to fill in.' });
  }
  const vals = Object.fromEntries(lines.map(([a, b]) => [a, String(b).replace(/'/g, '')]));
  let rows, tbl, sql;
  if (post) {
    const nr = row(c, vals);
    if (!c.cuid && nr.title === existing.title) throw new LabError(`Without cuid, title is the key here, and "${existing.title}" already exists. Duplicate keys aren't modelled: pick another title.`);
    if (!c.cuid && !('title' in body)) throw new LabError('Without cuid, title is the key here, so send a title.');
    rows = [existing, nr];
    tbl = { db: { rows, fresh: [nr[key]] } };
    const sc = cols.filter((x) => !x.startsWith('valid'));
    sql = { title: 'SQL', meta: 'to the database', pill: 'INSERT', lines: [`INSERT INTO ${N}`, `(${sc.join(', ')})`, `VALUES (${sc.map(() => '?').join(', ')})`] };
  } else {
    const changed = ['title', ...(c.managed ? ['modifiedAt', 'modifiedBy'] : [])];
    const upd = { ...existing, title, ...(c.managed ? { modifiedAt: T_NOW, modifiedBy: user } : {}) };
    const old = Object.fromEntries(changed.map((x) => [x, existing[x]]));
    rows = [upd];
    tbl = { db: { rows, cells: { [UUID_OLD]: changed }, old: { [UUID_OLD]: old } } };
    sql = { title: 'SQL', meta: 'to the database', pill: 'UPDATE', lines: [`UPDATE ${N}`, `SET ${changed.map((x) => `${x} = ?`).join(',\n    ')}`, 'WHERE ID = ?'] };
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['fill'], tables: tbl, show: c.temporal && post ? 'validTo' : null, code: ['sql', [`CREATE TABLE ${N}`]],
    cap: post ? `The new row is stored in <code>${n}</code>${c.temporal ? '; <code>validFrom</code> and <code>validTo</code> stay null' : ''}.` : `${c.managed ? '<code>title</code>, <code>modifiedAt</code> and <code>modifiedBy</code> change; <code>createdBy</code> stays <code>carol</code>' : 'Only <code>title</code> changes'}.`,
    simple: post ? 'The new row is saved in the table.' : 'The row is changed in the table.' });
  const status = post ? '201 Created' : '200 OK';
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: status, pill: status, lines: lines.map(([a, b]) => [a, String(b).replace(/'/g, '"')]) }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: { db: { rows } }, code: ['req', [`${v.method} `]],
    cap: `<code>${user}</code> gets <code>${status}</code>${c.managed ? ` with <code>${post ? 'createdBy' : 'modifiedBy'}</code> = <code>${user}</code>` : ''}.`, simple: `${user[0].toUpperCase() + user.slice(1)} gets the saved entry back.` });
  const outcome = [status, ...(ignored.length ? [`ignored ${ignored.join(', ')}`] : []), ...(c.managed ? [`${post ? 'createdBy' : 'modifiedBy'} = ${user}`] : [])].join('; ');
  return { steps: S, outcome, req: reqFile };
}

const LAB_DEFAULTS = { method: 'POST', body: '{ "title": "Emma", "createdBy": "mallory" }', user: 'alice', cuid: true, managed: true, temporal: false };
const LAB_PRESETS = [
  { label: 'Fake createdBy', values: {}, expect: '201 Created; ignored createdBy; createdBy = alice', note: 'Payloads are cleansed, and <code>$user</code> fills <code>createdBy</code>.' },
  { label: 'Fake modifiedAt on PATCH', values: { method: 'PATCH', body: '{ "title": "Sanditon", "modifiedAt": "2001-01-01T00:00:00Z" }', user: 'bob' }, expect: '200 OK; ignored modifiedAt; modifiedBy = bob', note: 'Managed fields are write-protected on updates too.' },
  { label: 'POST without managed', values: { body: '{ "title": "Emma" }', managed: false }, expect: '201 Created', note: 'Only <code>cuid</code>: a UUID is filled in, nothing records who or when.' },
  { label: 'Fake two fields at once', values: { body: '{ "title": "Emma", "createdAt": "2001-01-01T00:00:00Z", "modifiedBy": "mallory" }' }, expect: '201 Created; ignored createdAt, modifiedBy; createdBy = alice', note: 'Every managed field in the payload is ignored, then filled in by the runtime.' },
  { label: 'alice PATCHes the title', values: { method: 'PATCH', body: '{ "title": "Sanditon" }' }, expect: '200 OK; modifiedBy = alice', note: '<code>createdBy</code> stays carol: only the modified pair has <code>@cds.on.update</code>.' },
  { label: 'bob creates, temporal on', values: { body: '{ "title": "Emma" }', user: 'bob', temporal: true }, expect: '201 Created; createdBy = bob', note: '<code>validFrom</code> and <code>validTo</code> stay null: writing temporal data needs custom handlers.' },
];
// let a table wider than its card scroll sideways inside the card, while the table name stays put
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

export function mountCommonTypes(stage) {
  const host = stage.querySelector('#ct-flow');
  const nameInput = stage.querySelector('#ct-entity');
  const hint = stage.querySelector('#ct-entity-hint');
  const boxes = [...stage.querySelectorAll('input[name="ct-aspect"]')];
  const choices = stage.querySelector('#ct-choices');
  const note = stage.querySelector('#ct-choice-note');
  let cfg, S, steps, flow, code, player, sc = 'create';

  const readCfg = () => ({ name: nameInput.value.trim() || 'Books', ...Object.fromEntries(boxes.map((b) => [b.value, b.checked])) });

  function makeFlow(c) {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const cols = columns(c);
    host.previousElementSibling?.classList.contains('fl-hint') && host.previousElementSibling.remove(); // the rebuilt flow adds its own tip
    flow = new Flow(host, {
      label: `A request travelling to table ${c.name}`,
      actors: [
        { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.75, min: 150, info: CT_INFO.user },
        { id: 'srv', kind: 'service', title: 'Service provider', sub: 'generic handlers', grow: 2, info: CT_INFO.srv, stations: [
          { id: 'clean', title: 'cleanse', code: 'managed fields', does: 'Drops managed fields sent by the client', info: CT_INFO.clean },
          { id: 'fill', title: 'fill in', code: '@cds.on.insert / update', does: 'Fills in the key, time and user', info: CT_INFO.fill },
        ] },
        { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: cols.length > 5 ? 3.2 : 2.2, min: 280, inCaption: 'SQL in', outCaption: 'Row stored', info: CT_INFO.db,
          table: { name: c.name, key: c.cuid ? 'ID' : 'title', columns: cols, rows: [], info: { ...CT_INFO.table, what: `The table for <code>${esc(c.name)}</code>: <code>title</code>, plus one column for each element the ticked aspects add.` } } },
      ],
    });
    wrapTables(host);
    // a wide table scrolls sideways: keep the lit cells in view
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      const wrap = host.querySelector('.fl-scroll');
      if (wrap.scrollWidth <= wrap.clientWidth + 2) return;
      const b0 = wrap.getBoundingClientRect();
      if (st.show) {
        const th = [...wrap.querySelectorAll('th')].find((x) => x.textContent === st.show);
        if (th) { const r = th.getBoundingClientRect(); if (r.right > b0.right) wrap.scrollLeft += r.right - b0.right + 4; }
        return;
      }
      const lit = [...wrap.querySelectorAll('td.is-hi, tr.is-fresh td, tr.is-hi td')];
      if (!lit.length) return;
      const b = wrap.getBoundingClientRect();
      const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
      const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
      if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
      else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
    };
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));

  function syncChoices() {
    const avail = { create: true, mallory: !!cfg.managed, update: !!cfg.cuid };
    if (!avail[sc]) sc = 'create';
    choices.querySelectorAll('button').forEach((b) => {
      b.disabled = !avail[b.dataset.sc];
      b.setAttribute('aria-pressed', String(b.dataset.sc === sc));
    });
    const off = [];
    if (!cfg.managed) off.push('the createdBy request needs managed');
    if (!cfg.cuid) off.push('the PATCH needs the key from cuid');
    note.textContent = off.length ? `Not available: ${off.join(', and ')}.` : '';
  }

  function setup() {
    cfg = readCfg();
    syncChoices();
    makeFlow(cfg);
    S = scenarios(cfg);
    steps = S[sc];
    flow.reserve(Object.values(S).flat());
    const f = files(cfg);
    if (!code) code = codePanel(stage.querySelector('#ct-code'), f, { label: 'Model, SQL and requests' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Aspects to table' });
    else player.setSteps(caps());
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b || b.disabled) return;
    sc = b.dataset.sc;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  let timer;
  nameInput.addEventListener('input', () => {
    const v = nameInput.value.trim();
    const ok = /^[A-Za-z_][A-Za-z0-9_]{0,23}$/.test(v);
    nameInput.setAttribute('aria-invalid', String(!ok));
    hint.textContent = !ok ? 'Use up to 24 letters, digits and underscores, starting with a letter.'
      : /^[a-z]/.test(v) ? 'capire recommends capitalized entity names, such as Books.' : '';
    clearTimeout(timer);
    if (ok) timer = setTimeout(setup, 350);
  });
  boxes.forEach((b) => b.addEventListener('change', setup));
  setup();

  // manual controls: the lab sets the aspects above, then plays its own request
  mountLab(stage, {
    summary: 'Change the payload, the user and the aspects',
    intro: 'Edit the JSON payload, pick the method, the user and the aspects, then run it. Try sending managed fields yourself and watch them get cleansed.',
    fields: [
      { id: 'method', label: 'Method', type: 'select', options: [['POST', 'POST a new entry'], ['PATCH', 'PATCH the existing entry']] },
      { id: 'user', label: 'Current user ($user)', type: 'select', options: ['alice', 'bob'] },
      { id: 'body', label: 'Payload (JSON)', type: 'json', rows: 3, wide: true, hint: 'title, plus any field the aspects add, such as createdBy' },
      { id: 'cuid', label: 'Include <code>cuid</code>', type: 'toggle' },
      { id: 'managed', label: 'Include <code>managed</code>', type: 'toggle' },
      { id: 'temporal', label: 'Include <code>temporal</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS, presets: LAB_PRESETS,
    challenges: [
      { id: 'ct-bob-creates', title: 'Who really created it?',
        task: 'The payload claims <code>mallory</code> created the entry. Keep that claim in the payload, and make <code>bob</code> end up as <code>createdBy</code>.',
        start: {}, outcome: '201 Created; ignored createdBy; createdBy = bob',
        hint: 'createdBy is filled with $user, the current user.',
        solution: { user: 'bob' },
        done: 'Payloads are cleansed: data in managed fields "cannot be filled in from external clients". <code>@cds.on.insert: $user</code> fills <code>createdBy</code> with the current user\'s ID.' },
      { id: 'ct-patch-fake', title: 'Fake modifiedBy on an update',
        task: 'As <code>bob</code>, change the title of the existing entry and claim in the payload that <code>mallory</code> modified it. See what the table records.',
        start: { method: 'PATCH', body: '{ "title": "Sanditon" }' }, outcome: '200 OK; ignored modifiedBy; modifiedBy = bob',
        hint: 'Add "modifiedBy": "mallory" to the PATCH body and pick bob.',
        solution: { method: 'PATCH', user: 'bob', body: '{ "title": "Sanditon", "modifiedBy": "mallory" }' },
        done: 'Managed data fields are write-protected for external clients, on updates too: <code>@cds.on.update: $user</code> sets <code>modifiedBy</code> to the current user.' },
      { id: 'ct-no-managed', title: 'An entry nobody signs',
        task: 'Create a new entry for which nothing records who made it, or when.',
        start: {}, outcome: '201 Created',
        hint: 'Which aspect adds createdBy and createdAt? Remember to take those fields out of the payload too.',
        solution: { body: '{ "title": "Emma" }', managed: false },
        done: '<code>managed</code> is what adds <code>createdAt</code>, <code>createdBy</code>, <code>modifiedAt</code> and <code>modifiedBy</code>. With only <code>cuid</code>, the runtime fills in just the UUID key.' },
    ],
    run: (v) => labSimulate({ ...readCfg(), cuid: v.cuid, managed: v.managed, temporal: v.temporal }, v),
    onRun(r, v) {
      boxes.forEach((b) => { b.checked = !!v[b.value]; });
      setup();
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('req', r.req);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { boxes.forEach((b) => { b.checked = b.value !== 'temporal'; }); sc = 'create'; setup(); },
  });

  const docs = document.querySelectorAll('article.doc');
  mountQuiz(docs[docs.length - 1], [
    { q: 'A client sends <code>"createdBy": "mallory"</code> in a POST. What ends up in the table?', options: ['mallory', 'The current user', 'Nothing, the request fails'], answer: 1,
      why: 'Data can\'t be filled in from external clients: payloads are cleansed, and <code>@cds.on.insert : $user</code> fills in the current user.' },
    { q: 'bob PATCHes an entry carol created. Which managed fields change?', options: ['All four', 'Only modifiedAt and modifiedBy', 'None'], answer: 1,
      why: 'Only <code>modifiedAt</code> and <code>modifiedBy</code> carry <code>@cds.on.update</code>.' },
    { q: 'Who fills in the <code>ID</code> of an entity that includes <code>cuid</code>?', options: ['You, in every request', 'The service provider runtimes', 'The database trigger'], answer: 1,
      why: 'capire: the service provider runtimes automatically fill in UUID-typed keys with auto-generated UUIDs.' },
    { q: 'An Addresses entity has <code>country : Country</code>. Which column does the table get?', options: ['country', 'country_code', 'country_ID'], answer: 1,
      why: 'Country is a managed association to the code list, whose key element is <code>code</code>, so the foreign key column is <code>country_code</code>.' },
    { q: 'You define <code>entity Regions : sap.common.CodeList { key code : String(5); }</code>. Is it auto-exposed in services with associations to it?', options: ['Only if you annotate it', 'Yes: it inherits @cds.autoexpose from sap.common.CodeList'], answer: 1,
      why: 'capire: Regions inherits all elements and annotations from the base definition sap.common.CodeList, for example the <code>@cds.autoexpose</code> annotation.' },
    { q: 'Burma (BU) was renamed to Myanmar (MM). How does capire keep BU out of pick lists without deleting it?', options: ['Delete BU from the code list', 'Add validTo and a pick list projection with where validTo >= $now'], answer: 1,
      why: 'Outdated entries have to remain as targets for references from historic records. A <code>CountriesPickList</code> projection with <code>where validTo &gt;= $now</code> serves the value help.' },
  ], { href: COMMON });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
  return { player, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
