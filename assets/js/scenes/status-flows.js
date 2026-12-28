// Scene: a bound action on a flow-controlled Travels entity. A generic handler checks @from
// (409 Conflict if the status doesn't match), the action runs, and a generic handler sets the
// status to @to, or back with $flow.previous. Models follow capire, guides/services/status-flows.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/guides/services/status-flows';

// capire's two flows: the simple one, and the one with $flow.previous
const MODELS = {
  simple: {
    states: ['Open', 'Accepted', 'Rejected'],
    actions: { acceptTravel: { from: ['Open'], to: 'Accepted' }, rejectTravel: { from: ['Open'], to: 'Rejected' }, deductDiscount: { from: ['Open'] } },
    rows: [{ ID: 1, Status: 'Open' }, { ID: 2, Status: 'Accepted' }, { ID: 3, Status: 'Rejected' }],
  },
  previous: {
    states: ['Open', 'InReview', 'Accepted', 'Rejected', 'Blocked'],
    actions: {
      acceptTravel: { from: ['InReview'], to: 'Accepted' }, rejectTravel: { from: ['InReview'], to: 'Rejected' }, deductDiscount: { from: ['Open'] },
      reviewTravel: { from: ['Open'], to: 'InReview' }, reopenTravel: { from: ['InReview'], to: 'Open' },
      blockTravel: { from: ['Open', 'InReview'], to: 'Blocked' }, unblockTravel: { from: ['Blocked'], to: '$flow.previous' },
    },
    rows: [{ ID: 1, Status: 'Open' }, { ID: 2, Status: 'InReview' }, { ID: 3, Status: 'Blocked' }],
    previous: { 3: 'InReview' },
  },
};
const ORDER = ['acceptTravel', 'rejectTravel', 'deductDiscount', 'reviewTravel', 'reopenTravel', 'blockTravel', 'unblockTravel'];

const fmtFrom = (f) => (f.length === 1 ? `#${f[0]}` : `[${f.map((x) => `#${x}`).join(', ')}]`);
function modelCds(acts) {
  const names = ORDER.filter((n) => acts[n]);
  const w = Math.max(...names.map((n) => n.length));
  const fw = Math.max(...names.map((n) => fmtFrom(acts[n].from).length));
  const L = ["using { TravelService } from './travel-service';", 'annotate TravelService.Travels with @flow.status: Status actions {'];
  names.forEach((n) => {
    const a = acts[n];
    const to = a.to ? ` @to: ${a.to.startsWith('$') ? a.to : `#${a.to}`};` : ';';
    L.push(`  ${n.padEnd(w)}  @from: ${fmtFrom(a.from).padEnd(a.to ? fw : 0)}${to}`.replace(/\s+;$/, ';'));
  });
  L.push('}');
  return L.join('\n');
}

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Fiori user', sub: 'travel object page', outCaption: 'Clicks an action', inCaption: 'Sees the new status', grow: 1.1, min: 200,
    info: { what: 'A user on a SAP Fiori elements page. The action buttons are enabled or disabled from annotations CAP generates out of the flow.',
      like: 'A form with stamps: only the stamps allowed for its current state can be used.',
      capire: 'When using SAP Fiori elements, status-transition flows are automatically recognized and supported in the generated UIs.', href: `${CAPIRE}#to-fiori-uis` } },
  { id: 'srv', kind: 'service', title: 'TravelService', sub: '@flow.status: Status', grow: 2.75,
    info: { what: 'A service whose <code>Travels</code> entity is flow-controlled. The transitions are bound actions annotated with <code>@from</code> and <code>@to</code>.',
      like: 'An office with a rulebook for which stamp may follow which.',
      capire: 'Status-transition flows ensure transitions are explicitly modeled, validated, and executed in a controlled and reliable way, thereby eliminating the need for extensive custom coding.', href: CAPIRE },
    stations: [
      { id: 'from', title: 'before', code: '@from check', does: 'Checks the current status is allowed',
        info: { what: 'A generic handler that compares the travel\'s current status with the states listed in <code>@from</code>. If none matches, the request is rejected with <code>409 Conflict</code>.',
          like: 'A clerk who checks the form\'s current stamp before allowing the next one.',
          capire: 'Based on the <code>@from</code> annotation, a generic handler validates that the entity is in a valid entry state - the current state must match one of the states specified in <code>@from</code>. If validation fails, the request returns a <code>409 Conflict</code> HTTP status code with an appropriate error message.', href: `${CAPIRE}#by-generic-handlers` } },
      { id: 'act', title: 'on', code: 'the bound action', does: 'Runs the action itself',
        info: { what: 'The action itself. Custom handlers can be added as usual: <code>before</code> handlers for extra validations, <code>after</code> handlers for conditional target states.',
          like: 'The actual work the stamp stands for.',
          capire: 'While many use cases are covered by the generic handlers, you can add custom handlers for the actions, as usual.', href: `${CAPIRE}#adding-custom-handlers` } },
      { id: 'to', title: 'after', code: '@to update', does: 'Moves the status to the target',
        info: { what: 'A generic handler that sets the status element to the <code>@to</code> state after the action ran. <code>$flow.previous</code> returns to the state the travel came from.',
          like: 'Stamping the new state onto the form.',
          capire: 'At runtime, after the action execution, the status element of the entity is automatically updated to the target state defined in <code>@to</code>.', href: `${CAPIRE}#to-target-state` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'Status in', outCaption: 'Row out',
    info: { what: 'Where the travels and their status are stored.', like: 'The filing cabinet of forms.' },
    table: { name: 'Travels', key: 'ID', columns: ['ID', 'Status'], rows: MODELS.simple.rows,
      info: { what: 'The travels with their <code>@flow.status</code> element. The status is an enum, shown here by its symbol, like <code>Open</code> for <code>\'O\'</code>.', like: 'Forms with their current stamp.' } } },
];

function parseFrom(text, states) {
  const t = String(text).trim().replace(/^\[|\]$/g, '');
  if (!t) throw new LabError('Give @from at least one state, like #Open.');
  return t.split(',').map((s) => {
    const m = s.trim().match(/^#(\w+)$/);
    if (!m) throw new LabError(`This lab takes enum symbols, like #Open or [#Open, #InReview]. capire also allows raw values such as 'O', but recommends the symbols. "${s.trim()}" isn't a symbol.`);
    if (!states.includes(m[1])) throw new LabError(`#${m[1]} isn't a state of this model. It has ${states.map((x) => `#${x}`).join(', ')}.`);
    return m[1];
  });
}
function parseTo(text, states) {
  const t = String(text).trim();
  if (!t) return undefined;
  if (t === '$flow.previous') return t;
  const m = t.match(/^#(\w+)$/);
  if (!m) throw new LabError('This lab takes @to as one enum symbol like #Accepted, $flow.previous, or empty. capire also allows raw values such as \'A\'.');
  if (!states.includes(m[1])) throw new LabError(`#${m[1]} isn't a state of this model. It has ${states.map((x) => `#${x}`).join(', ')}.`);
  return m[1];
}

function simulate(o) {
  const M = MODELS[o.model];
  const acts = JSON.parse(JSON.stringify(M.actions));
  acts.acceptTravel = { from: parseFrom(o.acceptFrom, M.states), ...(parseTo(o.acceptTo, M.states) ? { to: parseTo(o.acceptTo, M.states) } : {}) };
  const a = acts[o.action];
  if (!a) throw new LabError(`${o.action} is only in the model with $flow.previous. Pick that model, or another action.`);
  const id = Number(o.travel);
  const row = M.rows.find((r) => r.ID === id);
  const cur = row.Status;
  const t = (rows, x = {}) => ({ db: { rows, ...x } });
  const steps = [];
  const code = modelCds(acts);
  const line = `  ${o.action}`;
  const http = { title: 'HTTP request', meta: 'POST', pill: o.action, lines: ['POST …/travel', `/Travels(${id})/\u200b${o.action}`] };
  const g = { user: { ...http, title: 'Sent' } };
  const enabled = (st) => ORDER.filter((n) => acts[n] && acts[n].from.includes(st));
  steps.push({ at: 'user', token: http, tables: t(M.rows), code: [line],
    cap: `The user clicks <code>${o.action}</code> on travel ${id}, which is <code>${cur}</code>. Fiori sends the bound action.`,
    simple: `The user presses the ${o.action} button on travel ${id}.` });
  const ok = a.from.includes(cur);
  steps.push({ at: 'from', token: { title: 'check', meta: '@from', pill: ok ? 'allowed' : 'conflict', lines: [['current', `#${cur}`], ['@from', fmtFrom(a.from)], ok ? 'matches' : 'no match'], em: [2] }, ghosts: g, notes: { from: ok ? 'Allowed' : 'Not allowed' }, tables: t(M.rows, { hi: [id] }), code: [line],
    cap: ok ? `The generic handler checks the current state <code>#${cur}</code> against <code>@from: ${fmtFrom(a.from)}</code>. It matches.` : `The current state <code>#${cur}</code> doesn't match any state in <code>@from: ${fmtFrom(a.from)}</code>.`,
    simple: ok ? `Travel ${id} is ${cur}, which is allowed for this action.` : `Travel ${id} is ${cur}, which is not allowed for this action.` });
  if (!ok) {
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '409', pill: '409', lines: ['409 Conflict', '(with an error message)'] }, ghosts: g, dim: ['act', 'to'], notes: { act: 'Never runs', to: 'Never runs' }, tables: t(M.rows), code: [],
      cap: 'The request returns <code>409 Conflict</code> with an appropriate error message. The action doesn\'t run, and the status stays as it is.',
      simple: 'The answer is no. The travel stays as it was.' });
    return { steps, outcome: '409 Conflict', code, tone: 'fail' };
  }
  steps.push({ at: 'act', token: { title: 'req', meta: 'bound action', pill: o.action, lines: [['event', `'${o.action}'`], ['subject', `Travels(${id})`]] }, ghosts: g, notes: { act: 'Runs' }, tables: t(M.rows), code: [],
    cap: `The action <code>${o.action}</code> runs, including any custom handlers you added for it.`, simple: 'The action does its work.' });
  let next = cur, prevNote = '';
  if (a.to === '$flow.previous') { next = M.previous?.[id]; prevNote = ` The tracked previous state was <code>#${next}</code>.`; if (!next) throw new LabError('This travel has no tracked previous state in this simulation.'); }
  else if (a.to) next = a.to;
  if (next === cur) {
    steps.push({ at: 'to', token: { title: 'status', meta: a.to ? '@to' : 'no @to', pill: 'status', lines: [a.to ? `#${cur} to #${next}` : 'no @to: unchanged'] }, ghosts: g, notes: { to: a.to ? 'Same state' : 'No @to' }, tables: t(M.rows), code: [line],
      cap: a.to ? `<code>@to</code> is <code>#${next}</code>, the state it already has.` : `<code>${o.action}</code> has <code>@from</code> but no <code>@to</code>: it is only restricted to those states, so the status stays <code>#${cur}</code>.`,
      simple: 'This action doesn\'t change the status.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: 'success', pill: 'ok', lines: [`Status: #${cur}`, `buttons: ${enabled(cur).join(', ') || 'none'}`] }, ghosts: g, tables: t(M.rows), code: [],
      cap: `Success, and the status is still <code>#${cur}</code>. The buttons stay as they were.`, simple: 'Done. The status is the same.' });
    return { steps, outcome: `Success: status stays ${cur}`, code, tone: 'ok' };
  }
  const rows = M.rows.map((r) => (r.ID === id ? { ...r, Status: next } : r));
  steps.push({ at: 'to', token: { title: 'status', meta: '@to', pill: 'status', lines: [['@to', a.to.startsWith('$') ? a.to : `#${a.to}`], ['new', `#${next}`]], em: [1] }, ghosts: g, notes: { to: `Sets #${next}` }, tables: t(M.rows), code: [line],
    cap: `After the action, the generic handler sets the status to <code>${a.to.startsWith('$') ? a.to : `#${a.to}`}</code>.${prevNote}`, simple: `CAP stamps the new status ${next} on the travel.` });
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Travels', 'SET Status = ?', 'WHERE ID = ?', `[#${next}, ${id}]`] }, ghosts: g, active: ['to'], tables: t(rows, { cells: { [id]: ['Status'] }, old: { [id]: { Status: cur } } }), code: [],
    cap: `Travel ${id} moves from <code>#${cur}</code> to <code>#${next}</code>.`, simple: `Travel ${id} is now ${next}.` });
  steps.push({ at: 'db:back', token: { title: 'row', meta: 'updated', pill: 'row', lines: [`{ ID: ${id}, Status: #${next} }`] }, ghosts: g, active: ['to'], tables: t(rows), code: [],
    cap: 'The updated travel comes back.', simple: 'The changed travel comes back.' });
  const en = enabled(next);
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'ok', lines: [`Status: #${next}`, `buttons: ${en.join(', ') || 'none'}`], em: [1] }, ghosts: g, tables: t(rows), code: [],
    cap: `Generated <code>Common.SideEffects</code> make Fiori refresh the status, and <code>Core.OperationAvailable</code> enables only the actions whose <code>@from</code> allows <code>#${next}</code>: ${en.length ? en.map((n) => `<code>${n}</code>`).join(', ') : 'none'}.`,
    simple: en.length ? `The page shows ${next}, and only the buttons that fit it stay active.` : `The page shows ${next}, and all action buttons are now off.` });
  return { steps, outcome: `Success: ${cur} to ${next}`, code, tone: 'ok' };
}

const LAB_DEFAULTS = { model: 'simple', travel: '1', action: 'acceptTravel', acceptFrom: '[#Open]', acceptTo: '#Accepted' };
const PREV = { model: 'previous', acceptFrom: '#InReview', acceptTo: '#Accepted' };
const PRESETS = [
  { label: 'Accept an open travel', values: {}, expect: 'Success: Open to Accepted', note: '#Open is in @from, so the status moves to @to.' },
  { label: 'Accept it again', values: { travel: '2' }, expect: '409 Conflict', note: '#Accepted isn\'t a valid entry state.' },
  { label: 'Reject an open travel', values: { action: 'rejectTravel' }, expect: 'Success: Open to Rejected', note: 'Another transition from #Open.' },
  { label: 'deductDiscount on open', values: { action: 'deductDiscount' }, expect: 'Success: status stays Open', note: 'Restricted to #Open, but without @to.' },
  { label: 'deductDiscount on rejected', values: { travel: '3', action: 'deductDiscount' }, expect: '409 Conflict', note: 'Only open travels qualify.' },
  { label: 'Review, then accept is allowed', values: { ...PREV, travel: '2' }, expect: 'Success: InReview to Accepted', note: 'In this flow, acceptTravel needs #InReview.' },
  { label: 'Block an open travel', values: { ...PREV, action: 'blockTravel' }, expect: 'Success: Open to Blocked', note: '@from: [#Open, #InReview].' },
  { label: 'Unblock: back to previous', values: { ...PREV, travel: '3', action: 'unblockTravel' }, expect: 'Success: Blocked to InReview', note: '$flow.previous restores the tracked previous state.' },
];

const SCEN = {
  accept: { ...LAB_DEFAULTS },
  conflict: { ...LAB_DEFAULTS, travel: '2' },
  discount: { ...LAB_DEFAULTS, action: 'deductDiscount' },
  unblock: { ...LAB_DEFAULTS, ...PREV, travel: '3', action: 'unblockTravel' },
};

export function mountStatusFlows(stage) {
  const choices = stage.querySelector('#sf-choices');
  const flow = new Flow(stage.querySelector('#sf-flow'), { actors: ACTORS, label: 'A bound action through the status flow checks to the Travels table' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#sf-code'), [{ id: 'impl', label: 'srv/travel-flows.cds', lang: 'cds', code: S.accept.code }], { label: 'The status flow model' });
  let run = S.accept;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show('impl', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Status flow' });
  const load = (r) => { run = r; code.setCode('impl', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the flow, the travel and the action',
    intro: 'Pick one of capire\'s two flows, a travel and an action. Edit <code>@from</code> and <code>@to</code> of <code>acceptTravel</code> to change the rules.',
    fields: [
      { id: 'model', label: 'Flow', type: 'select', options: [['simple', 'Open, Accepted, Rejected'], ['previous', 'With InReview, Blocked and $flow.previous']] },
      { id: 'travel', label: 'Travel', type: 'select', options: [['1', '1 (Open)'], ['2', '2 (Accepted, or InReview)'], ['3', '3 (Rejected, or Blocked)']], hint: 'Statuses depend on the flow' },
      { id: 'action', label: 'Action', type: 'select', options: ORDER },
      { id: 'acceptFrom', label: '<code>acceptTravel @from</code>', type: 'text', hint: 'Like #Open or [#Open, #InReview]' },
      { id: 'acceptTo', label: '<code>acceptTravel @to</code>', type: 'text', hint: 'Like #Accepted, $flow.previous, or empty' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'sf-allow', title: 'Allow accepting a rejected travel',
        task: 'Travel 3 is <code>Rejected</code>, and <code>acceptTravel</code> gets <code>409 Conflict</code>. Change the model so it moves to <code>Accepted</code>.',
        start: { travel: '3' }, outcome: 'Success: Rejected to Accepted',
        check: (v) => (v.model === 'simple' && v.action === 'acceptTravel' ? true : 'Keep the simple flow and acceptTravel.'),
        hint: 'Which annotation lists the valid entry states?', solution: { travel: '3', acceptFrom: '[#Open, #Rejected]' },
        done: '<code>@from</code> takes a single value or an array. With <code>#Rejected</code> in it, the generic check lets the action through.' },
      { id: 'sf-restrict', title: 'Restrict without moving',
        task: 'Make <code>acceptTravel</code> on the open travel succeed but leave its status <code>Open</code>, like <code>deductDiscount</code>.',
        start: {}, outcome: 'Success: status stays Open',
        check: (v) => (v.action === 'acceptTravel' ? true : 'Use acceptTravel.'),
        hint: 'deductDiscount has only one of the two annotations.', solution: { acceptTo: '' },
        done: 'An action with <code>@from</code> and no <code>@to</code> is only restricted to those states; the status isn\'t changed.' },
      { id: 'sf-previous', title: 'Unblock to where it came from',
        task: 'In the flow with <code>$flow.previous</code>, travel 3 is <code>Blocked</code>. Send it back to its previous state.',
        start: { ...PREV, travel: '3', action: 'blockTravel' }, outcome: 'Success: Blocked to InReview',
        check: (v) => (v.model === 'previous' && v.travel === '3' ? true : 'Keep the $flow.previous flow and travel 3.'),
        hint: 'One action has the special target state.', solution: { ...PREV, travel: '3', action: 'unblockTravel' },
        done: 'With <code>$flow.previous</code> in a flow, CAP tracks the sequence of states entered and returns to the previous one.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="accept"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'An action is called on a travel whose status isn\'t in <code>@from</code>. What happens?', options: ['The status is fixed first', '409 Conflict', 'It runs anyway'], answer: 1,
      why: 'The generic handler validates the entry state; if validation fails, the request returns a <code>409 Conflict</code> HTTP status code.' },
    { q: 'What may the <code>@flow.status</code> element be?', options: ['Any string', 'An enum, or an association to a code list with an enum code'], answer: 1,
      why: 'capire: the status element is expected to be an enum; alternatively an association to a code list entity with a single enum element named <code>code</code>.' },
    { q: 'Can status-transition flows restrict CRUD operations today?', options: ['Yes', 'No, only bound actions'], answer: 1,
      why: 'A current limitation: CRUD and DRAFT operations can\'t be restricted by status-transition flows. Only bound actions can be flow-controlled.' },
    { q: 'What does <code>@to: $flow.previous</code> do?', options: ['Returns to the state the entity came from', 'Keeps the current state'], answer: 0,
      why: 'Use <code>$flow.previous</code> to return a previous state from a current state that can be reached via different routes.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#sf-flow'));
  }
  return { flow, player };
}
