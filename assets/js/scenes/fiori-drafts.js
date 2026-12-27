// Scene: Fiori draft choreography for a draft-enabled Books entity. Each request is mapped
// to a draft event (NEW, EDIT, PATCH, SAVE, DISCARD) or a direct request to active data,
// checked against draft locks, and served by the generic handler on active and draft rows.
// Requests, locks, timeouts, bypass and validation follow capire, guides/uis/fiori and node.js/fiori.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const GUIDE = 'https://cap.cloud.sap/docs/guides/uis/fiori';
const NODE = 'https://cap.cloud.sap/docs/node.js/fiori';

const ACTIVE = [
  { k: '201a', ID: 201, IsActiveEntity: 'true', stock: 12, by: '' },
  { k: '251a', ID: 251, IsActiveEntity: 'true', stock: 333, by: '' },
];

const REQS = {
  new: { line: 'POST   /Books {"ID":252}', method: 'POST', url: '/Books', ev: 'NEW' },
  draftnew: { line: 'POST   /Books/draftNew {"ID":252}', method: 'POST', url: '/Books/draftNew', ev: 'NEW' },
  edit: { line: 'POST   /Books(ID=201,IsActiveEntity=true)/draftEdit', method: 'POST', url: '/Books(ID=201,\u200bIsActiveEntity=true)/draftEdit', ev: 'EDIT' },
  patchd: { line: 'PATCH  /Books(ID=201,IsActiveEntity=false) {...}', method: 'PATCH', url: '/Books(ID=201,\u200bIsActiveEntity=false)', ev: 'PATCH' },
  save: { line: 'POST   /Books(ID=201,IsActiveEntity=false)/draftActivate', method: 'POST', url: '/Books(ID=201,\u200bIsActiveEntity=false)/draftActivate', ev: 'SAVE' },
  discard: { line: 'DELETE /Books(ID=201,IsActiveEntity=false)', method: 'DELETE', url: '/Books(ID=201,\u200bIsActiveEntity=false)', ev: 'DISCARD' },
  patcha: { line: 'PATCH  /Books(ID=201,IsActiveEntity=true) {...}', method: 'PATCH', url: '/Books(ID=201,\u200bIsActiveEntity=true)', ev: 'UPDATE' },
  deletea: { line: 'DELETE /Books(ID=201,IsActiveEntity=true)', method: 'DELETE', url: '/Books(ID=201,\u200bIsActiveEntity=true)', ev: 'DELETE' },
};
const HTTP_FILE = ['# Requests to draft data', REQS.new.line + '         //> NEW', REQS.edit.line + '   //> EDIT', REQS.patchd.line + '       //> PATCH', REQS.save.line + ' //> SAVE', REQS.discard.line + '         //> DISCARD',
  '', '# With cds.fiori.draft_new_action: true', REQS.draftnew.line + ' //> NEW',
  '', '# Requests to active data', REQS.patcha.line + '        //> UPDATE', REQS.deletea.line + '          //> DELETE'].join('\n');
const MODEL = `annotate AdminService.Books with @odata.draft.enabled;
annotate AdminService.Books with {
  stock @assert.range: [0, 1000];
}`;
const cfgFor = (o) => JSON.stringify({ cds: { fiori: { draft_lock_timeout: '15min', bypass_draft: o.bypass, draft_new_action: o.newAction } } }, null, 2);

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Fiori user', sub: 'list report, object page', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'A SAP Fiori elements app. While you edit, it sends the draft requests: create or edit a draft, patch fields, then activate or discard.',
      like: 'Writing a change in pencil on a copy, and only inking it onto the original when you are done.',
      capire: 'SAP Fiori uses drafts to let users save their progress while editing data and continue later without losing changes.', href: `${GUIDE}#draft-support` } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: '@odata.draft.enabled', grow: 2.75,
    info: { what: 'A service whose <code>Books</code> are draft-enabled. CAP adds a <code>Books.drafts</code> shadow entity and serves the whole draft choreography for you.',
      like: 'An office that keeps a scratch copy of every form someone is working on.',
      capire: 'All you need to do to serve an entity with draft support enabled is to annotate it with <code>@odata.draft.enabled</code>.', href: `${GUIDE}#draft-enabled-entities` },
    stations: [
      { id: 'evt', title: 'draft event', code: 'from the request', does: 'Names the step: NEW, EDIT, SAVE …',
        info: { what: 'CAP maps each request to a draft-specific event, or to a plain CRUD event when the request addresses active data with <code>IsActiveEntity=true</code>. <code>req.target</code> points to the active or the draft entity.',
          like: 'Reading the form type before deciding what to do with it.',
          capire: 'In addition to the standard CRUD events, draft entities provide draft-specific events in the lifecycle of a draft.',
          code: "const { Foo } = this.entities\nthis.before ('NEW', Foo.drafts, ...)\nthis.before ('EDIT', Foo, ...) //> note: refers to active entity\nthis.before ('PATCH', Foo.drafts, ...)\nthis.before ('SAVE', Foo.drafts, ...)\nthis.before ('DISCARD', Foo.drafts, ...)", href: `${NODE}#draft-specific-events` } },
      { id: 'lock', title: 'draft lock', code: '15min default', does: 'Blocks conflicting changes',
        info: { what: 'While a draft edits an active book, nobody can start a second draft for it or change it directly. The lock goes when the draft is saved or discarded, or others can reclaim it after the timeout.',
          like: 'A "being edited" sign on the original form.',
          capire: 'Whenever a draft is created to <em>edit</em> an active entity, this active entity is locked for any operation that could result in conflicting changes.',
          code: 'cds.fiori.draft_lock_timeout=30min', href: `${GUIDE}#draft-locks` } },
      { id: 'gen', title: 'on', code: 'generic draft handler', does: 'Copies, changes or removes rows',
        info: { what: 'CAP\'s built-in handlers: EDIT copies the active row into the drafts, PATCH changes the draft, SAVE writes it back to the active row and removes the draft, DISCARD removes the draft.',
          like: 'The clerk who copies, corrects, inks or shreds the scratch copy.',
          capire: 'The <code>SAVE</code> event is triggered when the user saves / activates a draft. This results in either a CREATE or an UPDATE on the active entity depending on whether the draft was created via <code>NEW</code> or <code>EDIT</code>.', href: `${NODE}#save` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'active + drafts', grow: 1.35, min: 250, inCaption: 'Change in', outCaption: 'Result out',
    info: { what: 'Active data and draft data live side by side. Drafts are isolated from active data until they are saved.', like: 'The originals drawer and the scratch-copy drawer.' },
    table: { name: 'Books, Books.drafts', key: 'k', columns: ['ID', 'IsActiveEntity', 'stock'], rows: ACTIVE,
      info: { what: 'One picture for two entities: rows with <code>IsActiveEntity</code> true are active <code>Books</code>, false are <code>Books.drafts</code>.',
        like: 'Originals and their pencil copies, on one desk.' } } },
];

function startRows(o) {
  if (o.start === 'alice') return [...ACTIVE, { k: '201d', ID: 201, IsActiveEntity: 'false', stock: o.draftStock, by: 'alice' }];
  return ACTIVE;
}

function simulate(o) {
  const R = REQS[o.req];
  const rows0 = startRows(o);
  if (o.start !== 'none' && (o.draftStock === '' || !Number.isInteger(o.draftStock))) throw new LabError('Give the existing draft\'s stock a whole number, like 5.');
  const needsBody = o.req === 'patchd' || o.req === 'patcha';
  if (needsBody && (o.stock === '' || !Number.isInteger(o.stock))) throw new LabError('Give the new stock a whole number, like 5.');
  if (needsBody && o.stock > 1000) throw new LabError('Keep stock at 1000 or below, or below 0 to see the @assert.range check. Other values aren\'t modelled.');
  const draft = rows0.find((r) => r.k === '201d');
  const t = (rows, x = {}) => ({ db: { rows, ...x } });
  const http = { title: 'HTTP request', meta: R.method, pill: R.ev === 'UPDATE' || R.ev === 'DELETE' ? R.method : R.ev, lines: [`${R.method} …/admin`, R.url, ...(needsBody ? [`{ "stock": ${o.stock} }`] : o.req === 'new' || o.req === 'draftnew' ? ['{ "ID": 252 }'] : []), `(as ${o.user})`] };
  const g = { user: { ...http, title: 'Sent' } };
  const steps = [];
  steps.push({ at: 'user', token: http, tables: t(rows0), code: [R.line], file: 'http',
    cap: `${o.user} sends <code>${R.method} ${R.url.replace('\u200b', '')}</code>.`, simple: `${o.user} clicks in the Fiori app, and it sends a request.` });
  const reject = (atStation, note, cap, simple, outcome, extraDim = []) => {
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'error', lines: [note] }, ghosts: g, dim: extraDim, notes: { [atStation]: 'Rejects' }, tables: t(rows0), code: [], file: 'http', cap, simple });
    return { steps, outcome, code: cfgFor(o), tone: 'fail' };
  };
  // which event?
  let ev = R.ev, target = 'AdminService.Books';
  if (o.req === 'new' && o.newAction) ev = 'CREATE';
  if (o.req === 'draftnew' && !o.newAction) throw new LabError('The draftNew action replaces POST /Books for new drafts only with cds.fiori.draft_new_action: true. Switch it on to try it.');
  if (['NEW', 'PATCH', 'SAVE', 'DISCARD'].includes(ev)) target = 'AdminService.Books.drafts';
  const draftOps = ['patchd', 'save', 'discard'];
  if (draftOps.includes(o.req)) {
    if (o.start === 'none') throw new LabError('There is no draft yet. Start with alice editing, or send the EDIT request first.');
    if (o.user !== 'alice') throw new LabError('This simulation lets only the draft\'s owner, alice, patch, save or discard it.');
  }
  if (o.req === 'edit' && o.start === 'alice' && o.user === 'alice') throw new LabError('alice already has a draft of book 201. Editing it again isn\'t modelled; patch, save or discard it instead.');
  if ((o.req === 'new' || o.req === 'draftnew') && o.start !== 'none') throw new LabError('Start with "No draft" to create book 252.');
  if (o.req === 'new' && o.newAction && !o.bypass) throw new LabError('draft_new_action true with bypass_draft false isn\'t covered on capire. Switch one of them back.');
  steps.push({ at: 'evt', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', `'${ev}'`], ['target', target]], em: [0] }, ghosts: g, notes: { evt: ev }, tables: t(rows0), code: [], file: 'http',
    cap: {
      NEW: '<code>POST /Books</code> without <code>IsActiveEntity</code> creates a new draft: the <code>NEW</code> event, on <code>Books.drafts</code>.',
      CREATE: 'With <code>draft_new_action: true</code>, <code>IsActiveEntity=true</code> is assumed, so <code>POST /Books</code> is a plain <code>CREATE</code> on active data.',
      EDIT: '<code>draftEdit</code> on the active book is the <code>EDIT</code> event. Its handlers are registered on the active entity, <code>Books</code>.',
      PATCH: 'A <code>PATCH</code> with <code>IsActiveEntity=false</code> edits a field in the draft: the <code>PATCH</code> event, an alias for <code>UPDATE</code>, on <code>Books.drafts</code>.',
      SAVE: '<code>draftActivate</code> is the <code>SAVE</code> event on <code>Books.drafts</code>.',
      DISCARD: '<code>DELETE</code> with <code>IsActiveEntity=false</code> is the <code>DISCARD</code> event: the draft goes, the active book stays.',
      UPDATE: '<code>IsActiveEntity=true</code> addresses active data directly: a plain <code>UPDATE</code>, bypassing drafts.',
      DELETE: '<code>IsActiveEntity=true</code> addresses active data directly: a plain <code>DELETE</code>.',
    }[ev],
    simple: { NEW: 'CAP sees: start a new draft.', CREATE: 'CAP sees: create a real book right away.', EDIT: 'CAP sees: start editing book 201.', PATCH: 'CAP sees: change a field in the draft.', SAVE: 'CAP sees: save the draft.', DISCARD: 'CAP sees: throw the draft away.', UPDATE: 'CAP sees: change the real book directly.', DELETE: 'CAP sees: delete the real book directly.' }[ev] });

  // bypass check
  if ((ev === 'UPDATE' || ev === 'CREATE') && !o.bypass) {
    return reject('evt', 'draft flow can\'t be bypassed', '<code>cds.fiori.bypass_draft: false</code> prevents bypassing the draft flow for CREATE and UPDATE operations entirely, so the direct update is refused. capire doesn\'t show the exact error.', 'This app is set to allow changes only through drafts, so the direct change is refused.', 'Rejected: bypass_draft is false', ['lock', 'gen']);
  }
  // lock check
  const locked = o.start === 'alice';
  const timedOut = o.minutes >= 15;
  if (locked && ['edit', 'patcha', 'deletea'].includes(o.req) && o.user !== 'alice' && o.req === 'edit' && timedOut) {
    // reclaim after timeout
    steps.push({ at: 'lock', token: { title: 'lock', meta: `${o.minutes} min idle`, pill: 'lock', lines: ["alice's draft", `idle ${o.minutes} min ≥ 15 min`, 'lock released'] }, ghosts: g, notes: { lock: 'Timed out' }, tables: t(rows0, { hi: ['201d'] }), code: ['draft_lock_timeout'], file: 'cfg',
      cap: `alice's draft has been idle ${o.minutes} minutes, past <code>draft_lock_timeout</code> (15 minutes by default). Every user can now delete other users' drafts to create an own draft.`,
      simple: 'alice left her draft alone for too long, so bob may take over.' });
    const rows = [...ACTIVE, { k: '201d', ID: 201, IsActiveEntity: 'false', stock: 12, by: o.user }];
    steps.push({ at: 'gen', token: { title: 'req', meta: 'EDIT', pill: 'EDIT', lines: ["delete alice's draft", `copy 201 into a draft for ${o.user}`] }, ghosts: g, notes: { gen: 'Replaces the draft' }, tables: t(rows0, { struck: ['201d'] }), code: [], file: 'http',
      cap: 'There can\'t be two drafts at the same time on the same entity, so alice\'s draft is deleted and a new one is copied from the active book.', simple: 'alice\'s scratch copy is thrown away, and bob gets a fresh one.' });
    steps.push({ at: 'db', token: { title: 'drafts', meta: 'insert', pill: 'INSERT', lines: [`Books.drafts 201 (${o.user})`] }, ghosts: g, active: ['gen'], tables: t(rows, { fresh: ['201d'] }), code: [], file: 'http', cap: `A new draft of 201 for ${o.user} is stored. alice's unsaved changes are gone.`, simple: 'bob\'s new scratch copy appears.' });
    steps.push({ at: 'db:back', token: { title: 'draft', meta: 'created', pill: 'draft', lines: [`{ ID: 201, IsActiveEntity: false, stock: 12 }`] }, ghosts: g, active: ['gen'], tables: t(rows), code: [], file: 'http', cap: 'The new draft comes back.', simple: 'The new copy comes back.' });
    steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'draft', pill: 'draft', lines: [`${o.user} edits book 201`, 'active book locked again'] }, ghosts: g, tables: t(rows), code: [], file: 'http', cap: `${o.user} now edits book 201, and the active book is locked for ${o.user}'s draft.`, simple: `${o.user} can now edit the book.` });
    return { steps, outcome: 'EDIT: old draft replaced', code: cfgFor(o), tone: 'ok' };
  }
  if (locked && ['edit', 'patcha', 'deletea'].includes(o.req)) {
    if (timedOut && o.req !== 'edit') throw new LabError('capire describes reclaiming a timed-out lock by creating an own draft, not what direct updates or deletes do then. Keep the idle time under 15 minutes, or send EDIT.');
    steps.push({ at: 'lock', token: { title: 'lock', meta: 'held', pill: 'lock', lines: ["alice's draft of 201", `idle ${o.minutes} min < 15 min`] }, ghosts: g, notes: { lock: 'Locked by alice' }, tables: t(rows0, { hi: ['201a', '201d'] }), code: ['draft_lock_timeout'], file: 'cfg',
      cap: o.req === 'edit' ? 'alice\'s draft locks book 201: no other draft can be created for the same active instance.' : `alice's draft locks book 201: no direct updates or deletes to the active instance are allowed${o.user === 'alice' ? ', not even by alice' : ''}. Directly updating an active entity does not bypass draft locks.`,
      simple: 'Book 201 has a "being edited" sign on it, so this change is blocked.' });
    return reject('lock', 'locked by a draft', 'The request is refused to prevent lost updates. The active book and alice\'s draft stay as they are. capire doesn\'t show the exact error.', 'The answer says no. Nothing changes.', 'Rejected: locked by a draft', ['gen']);
  }
  steps.push({ at: 'lock', token: { title: 'lock', meta: locked ? 'own draft' : 'none', pill: 'lock', lines: [locked ? 'alice owns the draft' : ev === 'NEW' || ev === 'CREATE' ? 'new book: nothing to lock' : 'no draft on 201'] }, ghosts: g, notes: { lock: locked ? 'Owner: alice' : 'No lock' }, tables: t(rows0), code: [], file: 'http',
    cap: ev === 'NEW' ? 'Draft locks are not applied when creating drafts for new entities, as there is no active entity to be locked.' : locked ? 'alice owns this draft, so her request goes on.' : 'No draft locks book 201, so the request goes on.',
    simple: locked ? 'It is alice\'s own draft, so she may go on.' : 'Nothing is blocking it.' });

  let rows = rows0, x = {}, back, resp, outcome, gcap, gsimple, dcap, dsimple;
  if (ev === 'NEW') {
    const N = { k: '252d', ID: 252, IsActiveEntity: 'false', stock: '', by: o.user };
    rows = [...rows0, N]; x = { fresh: ['252d'] };
    gcap = 'The generic handler creates a new row in <code>Books.drafts</code>. A <code>before</code> handler could modify the initial draft data.'; gsimple = 'A blank scratch copy is made for a new book.';
    dcap = 'The new draft is stored. Nothing is active yet.'; dsimple = 'The new scratch copy appears.';
    back = ['{ ID: 252, IsActiveEntity: false }']; resp = ['draft of 252 created']; outcome = 'NEW: draft created';
  } else if (ev === 'CREATE') {
    const N = { k: '252a', ID: 252, IsActiveEntity: 'true', stock: '', by: '' };
    rows = [...rows0, N]; x = { fresh: ['252a'] };
    gcap = 'The generic handler creates an active book right away, without a draft.'; gsimple = 'A real book is created at once.';
    dcap = 'Book 252 is stored as active data.'; dsimple = 'The new book appears.';
    back = ['{ ID: 252, IsActiveEntity: true }']; resp = ['book 252 created']; outcome = 'CREATE: active created';
  } else if (ev === 'EDIT') {
    const D = { k: '201d', ID: 201, IsActiveEntity: 'false', stock: 12, by: o.user };
    rows = [...rows0, D]; x = { fresh: ['201d'] };
    gcap = 'The generic handler copies the active book into a new entry of <code>Books.drafts</code>, and the active book is now locked.'; gsimple = 'The real book is copied onto a scratch copy, and the original gets a "being edited" sign.';
    dcap = 'The draft row of 201 appears next to the active one.'; dsimple = 'The scratch copy appears.';
    back = ['{ ID: 201, IsActiveEntity: false, stock: 12 }']; resp = [`${o.user} edits book 201`]; outcome = 'EDIT: draft created, active locked';
  } else if (ev === 'PATCH') {
    const bad = o.stock < 0;
    rows = rows0.map((r) => (r.k === '201d' ? { ...r, stock: o.stock } : r)); x = { cells: { '201d': ['stock'] }, old: { '201d': { stock: draft.stock } } };
    gcap = bad ? '<code>@assert.range</code> is validated on the draft too, and the error message is returned. Unlike with active entities, the draft is still updated, so the user can correct it later.' : 'The generic handler changes the field in the draft. The active book isn\'t touched.';
    gsimple = bad ? 'The value is out of range: the change is kept in the draft anyway, with a warning to fix it later.' : 'The change goes onto the scratch copy only.';
    dcap = 'Only the draft row changes.'; dsimple = 'The scratch copy changes; the real book doesn\'t.';
    back = [`{ ID: 201, IsActiveEntity: false, stock: ${o.stock} }`]; resp = bad ? ['draft updated', 'message: ASSERT_RANGE', '(persisted, fetched by Fiori)'] : ['draft updated']; outcome = bad ? 'PATCH: draft updated, with a message' : 'PATCH: draft updated';
  } else if (ev === 'SAVE') {
    if (draft.stock < 0) {
      steps.push({ at: 'gen', token: { title: 'validation', meta: 'active rules', pill: 'check', lines: [`stock ${draft.stock}`, '@assert.range: [0, 1000]', 'ASSERT_RANGE'], em: [2] }, ghosts: g, notes: { gen: 'Invalid: rejects' }, tables: t(rows0, { hi: ['201d'] }), code: ['@assert.range'], file: 'model',
        cap: 'When a draft is saved, all validations for active entities run as usual. The draft\'s stock is out of range, so the activation is rejected.', simple: 'Before inking the copy onto the original, CAP checks it. The stock is not allowed.' });
      return reject('gen', 'ASSERT_RANGE', 'Invalid data is rejected, so only valid data gets activated. The draft stays, so alice can fix it; the active book is unchanged.', 'Saving is refused. The draft stays so alice can fix it.', 'Rejected: ASSERT_RANGE');
    }
    rows = ACTIVE.map((r) => (r.k === '201a' ? { ...r, stock: draft.stock } : r)).concat([{ ...draft }]);
    x = { cells: { '201a': ['stock'] }, old: { '201a': { stock: 12 } }, struck: ['201d'] };
    gcap = 'The draft was created via <code>EDIT</code>, so <code>SAVE</code> results in an <code>UPDATE</code> on the active book. The draft is removed and the lock released.'; gsimple = 'The scratch copy is inked onto the original, then thrown away.';
    dcap = 'The active row takes the draft\'s values, and the draft row goes.'; dsimple = 'The real book changes, and the copy disappears.';
    back = [`{ ID: 201, IsActiveEntity: true, stock: ${draft.stock} }`]; resp = ['book 201 saved', 'lock released']; outcome = 'SAVE: active updated, draft removed';
  } else if (ev === 'DISCARD') {
    x = { struck: ['201d'] };
    gcap = 'The draft entity is deleted and the active entity isn\'t changed. The lock is released.'; gsimple = 'The scratch copy is thrown away. The real book stays as it was.';
    dcap = 'The draft row goes, as if it never existed.'; dsimple = 'The copy disappears.';
    back = ['(draft removed)']; resp = ['draft discarded', 'lock released']; outcome = 'DISCARD: draft removed';
  } else if (ev === 'UPDATE') {
    rows = rows0.map((r) => (r.k === '201a' ? { ...r, stock: o.stock } : r)); x = { cells: { '201a': ['stock'] }, old: { '201a': { stock: 12 } } };
    if (o.stock < 0) {
      steps.push({ at: 'gen', token: { title: 'validation', meta: 'active rules', pill: 'check', lines: [`stock ${o.stock}`, 'ASSERT_RANGE'], em: [1] }, ghosts: g, notes: { gen: 'Invalid: rejects' }, tables: t(rows0, { hi: ['201a'] }), code: ['@assert.range'], file: 'model',
        cap: 'Direct requests to active data get the same validations as saving a draft: stock -1 is out of range.', simple: 'The value isn\'t allowed, so the change is refused.' });
      return reject('gen', 'ASSERT_RANGE', 'Invalid data is rejected and the active book is unchanged.', 'The change is refused. Nothing changes.', 'Rejected: ASSERT_RANGE');
    }
    gcap = 'Since cds 10, CAP Node.js serves requests to active data by default: the generic handler updates the active book directly, with no draft.'; gsimple = 'The real book is changed directly, without a scratch copy.';
    dcap = 'The active row changes.'; dsimple = 'The real book changes.';
    back = [`{ ID: 201, IsActiveEntity: true, stock: ${o.stock} }`]; resp = ['book 201 updated']; outcome = 'UPDATE: active updated';
  } else {
    x = { struck: ['201a'] }; rows = rows0;
    gcap = 'No draft locks the book, so the generic handler deletes the active book directly.'; gsimple = 'The real book is deleted directly.';
    dcap = 'The active row goes.'; dsimple = 'The book disappears.';
    back = ['(deleted)']; resp = ['book 201 deleted']; outcome = 'DELETE: active deleted';
  }
  steps.push({ at: 'gen', token: { title: 'req', meta: ev, pill: ev, lines: [['event', `'${ev}'`], ['target', target]] }, ghosts: g, notes: { gen: { NEW: 'Creates a draft', CREATE: 'Creates active', EDIT: 'Copies to a draft', PATCH: 'Changes the draft', SAVE: 'Activates', DISCARD: 'Removes the draft', UPDATE: 'Updates active', DELETE: 'Deletes active' }[ev] }, tables: t(rows0), code: ev === 'PATCH' && o.stock < 0 ? ['@assert.range'] : [], file: ev === 'PATCH' && o.stock < 0 ? 'model' : 'http', cap: gcap, simple: gsimple });
  const after = x.struck ? rows.filter((r) => !x.struck.includes(r.k)) : rows;
  steps.push({ at: 'db', token: { title: 'change', meta: target.endsWith('drafts') && ev !== 'SAVE' ? 'Books.drafts' : 'Books', pill: ev, lines: back }, ghosts: g, active: ['gen'], tables: t(rows, x), code: [], file: 'http', cap: dcap, simple: dsimple });
  steps.push({ at: 'db:back', token: { title: 'result', meta: ev, pill: 'result', lines: back }, ghosts: g, active: ['gen'], tables: t(after), code: [], file: 'http', cap: 'The result goes back through the service.', simple: 'The result comes back.' });
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'ok', lines: resp, em: resp.length > 1 ? [1] : [] }, ghosts: g, tables: t(after), code: [], file: 'http',
    cap: ev === 'PATCH' && o.stock < 0 ? 'The response carries the message. While in draft state, error messages are persisted and remain visible; generated side-effect annotations tell Fiori to fetch them after every PATCH.' : 'The Fiori app shows the new state.',
    simple: ev === 'PATCH' && o.stock < 0 ? 'The app shows the change and a warning that stays until it is fixed.' : 'The app shows the result.' });
  return { steps, outcome, code: cfgFor(o), tone: 'ok' };
}

const LAB_DEFAULTS = { start: 'none', draftStock: 5, req: 'edit', stock: 5, user: 'alice', minutes: 2, bypass: true, newAction: false };
const PRESETS = [
  { label: 'alice starts editing', values: {}, expect: 'EDIT: draft created, active locked', note: 'EDIT copies the active book into a draft and locks it.' },
  { label: 'bob edits while locked', values: { start: 'alice', user: 'bob' }, expect: 'Rejected: locked by a draft', note: 'No other draft can be created for the same active instance.' },
  { label: 'bob edits after 20 minutes', values: { start: 'alice', user: 'bob', minutes: 20 }, expect: 'EDIT: old draft replaced', note: 'After the lock timeout, every user can delete other users\' drafts to create an own draft.' },
  { label: 'alice patches stock 5', values: { start: 'alice', draftStock: 12, req: 'patchd' }, expect: 'PATCH: draft updated', note: 'Only the draft changes.' },
  { label: 'alice patches stock -1', values: { start: 'alice', draftStock: 12, req: 'patchd', stock: -1 }, expect: 'PATCH: draft updated, with a message', note: 'Drafts keep invalid data, with a message.' },
  { label: 'alice saves stock 5', values: { start: 'alice', req: 'save' }, expect: 'SAVE: active updated, draft removed', note: 'A draft from EDIT becomes an UPDATE on the active book.' },
  { label: 'alice saves stock -1', values: { start: 'alice', draftStock: -1, req: 'save' }, expect: 'Rejected: ASSERT_RANGE', note: 'Validations for active entities run when saving.' },
  { label: 'alice discards', values: { start: 'alice', req: 'discard' }, expect: 'DISCARD: draft removed', note: 'The active book is unchanged.' },
  { label: 'Direct PATCH, no draft', values: { req: 'patcha' }, expect: 'UPDATE: active updated', note: 'Allowed by default since cds 10.' },
  { label: 'Direct PATCH while locked', values: { start: 'alice', req: 'patcha', user: 'bob' }, expect: 'Rejected: locked by a draft', note: 'Direct updates don\'t bypass draft locks.' },
  { label: 'Direct PATCH, bypass_draft off', values: { req: 'patcha', bypass: false }, expect: 'Rejected: bypass_draft is false', note: 'No bypassing the draft flow for CREATE and UPDATE.' },
  { label: 'POST /Books', values: { req: 'new' }, expect: 'NEW: draft created', note: 'Without draft_new_action, POST creates a new draft.' },
  { label: 'POST /Books, draft_new_action', values: { req: 'new', newAction: true }, expect: 'CREATE: active created', note: 'IsActiveEntity=true is assumed by default.' },
];

const SCEN = {
  edit: { ...LAB_DEFAULTS },
  patch: { ...LAB_DEFAULTS, start: 'alice', draftStock: 12, req: 'patchd' },
  save: { ...LAB_DEFAULTS, start: 'alice', req: 'save' },
  locked: { ...LAB_DEFAULTS, start: 'alice', user: 'bob' },
  direct: { ...LAB_DEFAULTS, req: 'patcha' },
};

export function mountFioriDrafts(stage) {
  const choices = stage.querySelector('#fd-choices');
  const flow = new Flow(stage.querySelector('#fd-flow'), { actors: ACTORS, label: 'Fiori draft requests through AdminService to active and draft rows' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#fd-code'), [
    { id: 'http', label: 'requests', lang: 'http', code: HTTP_FILE },
    { id: 'model', label: 'app/fiori-service.cds', lang: 'cds', code: MODEL },
    { id: 'cfg', label: 'package.json', lang: 'js', code: S.edit.code },
  ], { label: 'Draft requests, model and configuration' });
  let run = S.edit;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'http', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Draft flow' });
  const load = (r) => { run = r; code.setCode('cfg', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Pick the starting state, the request and the settings',
    intro: 'Choose what exists before the request, which request Fiori sends and who sends it. Try locks, timeouts and the cds 10 settings for active data.',
    fields: [
      { id: 'start', label: 'Before the request', type: 'select', options: [['none', 'No draft'], ['alice', 'alice is editing book 201']] },
      { id: 'draftStock', label: "Existing draft's stock", type: 'number', hint: 'Used when a draft exists' },
      { id: 'req', label: 'Request', type: 'select', options: [['new', 'POST /Books (new)'], ['draftnew', 'POST /Books/draftNew'], ['edit', 'POST …(201,true)/draftEdit'], ['patchd', 'PATCH …(201,false)'], ['save', 'POST …(201,false)/draftActivate'], ['discard', 'DELETE …(201,false)'], ['patcha', 'PATCH …(201,true), active'], ['deletea', 'DELETE …(201,true), active']] },
      { id: 'stock', label: 'New stock (for PATCH)', type: 'number', hint: '@assert.range: [0, 1000]' },
      { id: 'user', label: 'Sent by', type: 'select', options: ['alice', 'bob'] },
      { id: 'minutes', label: "Minutes since alice's last change", type: 'number', hint: 'Lock timeout: 15min by default' },
      { id: 'bypass', label: '<code>cds.fiori.bypass_draft</code> (default true since cds 10)', type: 'toggle' },
      { id: 'newAction', label: '<code>cds.fiori.draft_new_action</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'fd-reclaim', title: 'Take over an abandoned draft',
        task: 'bob wants to edit book 201, but alice\'s draft locks it. Find the condition under which bob\'s EDIT succeeds, without alice saving or discarding.',
        start: { start: 'alice', user: 'bob', req: 'edit' }, outcome: 'EDIT: old draft replaced',
        check: (v) => (v.user === 'bob' && v.req === 'edit' ? true : 'Keep bob sending EDIT.'),
        hint: 'Locks can be reclaimed after a period of inactivity.', solution: { start: 'alice', user: 'bob', req: 'edit', minutes: 20 },
        done: 'After <code>draft_lock_timeout</code>, 15 minutes by default, every user can delete other users\' drafts to create an own draft.' },
      { id: 'fd-save', title: 'Get the save through',
        task: 'alice\'s draft has stock -1, so saving is rejected. Make <code>draftActivate</code> succeed.',
        start: { start: 'alice', draftStock: -1, req: 'save' }, outcome: 'SAVE: active updated, draft removed',
        check: (v) => (v.req === 'save' ? true : 'End with the save request.'),
        hint: 'Only valid data gets activated. What would the draft need to hold?', solution: { start: 'alice', draftStock: 5, req: 'save' },
        done: 'Drafts may hold invalid data while editing, but saving runs the validations for active entities.' },
      { id: 'fd-strict', title: 'Drafts only, please',
        task: 'A direct <code>PATCH</code> to the active book goes through. Change a setting so changes to active data must go through drafts.',
        start: { req: 'patcha' }, outcome: 'Rejected: bypass_draft is false',
        hint: 'One cds.fiori setting has been true by default since cds 10.', solution: { req: 'patcha', bypass: false },
        done: '<code>cds.fiori.bypass_draft: false</code> prevents bypassing the draft flow for CREATE and UPDATE operations entirely.' },
    ],
    run: (v) => {
      if (v.minutes === '' || !Number.isFinite(v.minutes) || v.minutes < 0) throw new LabError('Give the idle time in minutes, like 2 or 20.');
      return simulate(v);
    },
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="edit"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'On which entity do you register handlers for the <code>EDIT</code> event?', options: ['Books.drafts', 'Books, the active entity'], answer: 1,
      why: 'For logical reasons handlers for the <code>EDIT</code> event are registered on the active entity, not on the drafts entity.' },
    { q: 'A draft from <code>EDIT</code> is saved. What happens on the active entity?', options: ['CREATE', 'UPDATE'], answer: 1,
      why: '<code>SAVE</code> results in a CREATE or an UPDATE on the active entity, depending on whether the draft was created via NEW or EDIT.' },
    { q: 'Does a direct update to active data bypass draft locks?', options: ['Yes', 'No'], answer: 1,
      why: 'Directly updating an active entity does not bypass draft locks. If an existing draft locks the entity, direct updates are blocked.' },
    { q: 'How long are inactive drafts kept by default?', options: ['15 minutes', '30 days'], answer: 1,
      why: 'Inactive drafts are deleted automatically after the default timeout of 30 days (<code>draft_deletion_timeout</code>). 15 minutes is the lock timeout.' },
  ], { href: `${GUIDE}#draft-support` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#fd-flow'));
  }
  return { flow, player };
}
