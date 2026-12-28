// Scene: What Is Joule? and its four capability types, from the SAP Help Portal (Joule service
// guide, What Is Joule?; Joule Capabilities guide, About This Document and Glossary). A prompt
// goes from you to the Joule web client, to a capability, to where the answer comes from, and
// back. How Joule picks a capability for a prompt is not described on these pages; the picture
// says so.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const H = 'https://help.sap.com/docs/';
const WHAT = `${H}joule/serviceguide/what-is-joule`;
const CAPS = `${H}joule/capabilities-guide/about-this-document`;
const GLOSS = `${H}joule/capabilities-guide/glossary`;
const PREREQ = `${H}joule/integrating-joule-with-sap/prerequisites`;

const TYPES = [
  { type: 'transactional', gives: 'business data, in the chat' },
  { type: 'navigational', gives: 'the app for the task' },
  { type: 'informational', gives: 'a summary and top 3 results' },
  { type: 'analytical insights', gives: 'simple charts and metrics' },
];
const ROW = { tx: 'transactional', nav: 'navigational', info: 'informational', ana: 'analytical insights' };

const QUOTES = `# SAP Help Portal, Joule Capabilities guide

transactional
  create or retrieve business data, complete your tasks,
  update business data, and much more

navigational
  find and navigate to the functionality or apps
  without going through multiple links

informational (conversational search)
  SAP Help Portal, or documents uploaded to the
  Joule service if you've set up document grounding
  summary + the top three search results

analytical insights
  ask a question about your business data:
  simple charts and metrics
  powered by SAP Analytics Cloud`;

const GLOSSARY = `# Glossary, Joule Capabilities guide

Prompt
  Natural language input from users typed into the
  chat or spoken to a digital assistant.

Capability
  A set of skills that semantically belong together
  alongside the language understanding in the domain.

Conversation
  An open-ended, pre-defined collection of dialog
  steps (request or response) between a user and a
  digital assistant version.`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'business user', outCaption: 'Prompt', inCaption: 'Answer', grow: 1, min: 180,
    info: { what: 'You, working in an SAP application. You type or speak a request in natural language.',
      like: 'Asking a colleague who knows every system, instead of clicking through menus.',
      capire: '<strong>Prompt:</strong> Natural language input from users typed into the chat or spoken to a digital assistant.', href: GLOSS } },
  { id: 'joule', kind: 'service', title: 'Joule', sub: 'SAP BTP, Cloud Foundry', grow: 2,
    info: { what: 'An AI solution embedded into the flow of work. It runs in SAP BTP Cloud Foundry and is multi-tenant: each customer is provisioned on its own and its data is isolated.',
      like: 'One assistant desk shared by many companies, each with its own locked drawer.',
      capire: 'Joule is an AI solution embedded into the flow of work across SAP and non-SAP systems. Its conversational UI provides access to contextual insights and task guidance directly where people do their jobs.', href: WHAT },
    stations: [
      { id: 'client', title: 'Joule web client', code: 'SAP Fiori controls', does: 'Takes the prompt, shows the answer',
        info: { what: 'The chat you see inside your SAP application. It renders Joule\'s responses with SAP Fiori compliant UI controls.',
          like: 'The chat window that opens beside your work.',
          capire: 'A conversational user interface that is integrated with SAP applications. It is a rich web client that renders assistant responses using SAP Fiori compliant UI controls.', href: WHAT } },
      { id: 'cap', title: 'Capability', code: 'skills + language', does: 'Skills for one business domain',
        info: { what: 'A group of skills for one domain, together with the language understanding for it. Capabilities depend on your SAP solution portfolio.',
          like: 'A specialist desk, say Purchasing, that knows how to order and how to check a delivery.',
          capire: 'A capability is a set of skills that semantically belong together alongside the language understanding in the respective domain. For example, a capability Purchasing holds order creation and check delivery status skills along with the language understanding specific for each skill.', href: GLOSS } },
      { id: 'conv', title: 'Conversation', code: 'dialog steps', does: 'Request and response, step by step', lane: 'out',
        info: { what: 'Your exchange with Joule. You can keep several conversations, let a long task run in one while you go on in another, and review, delete or start conversations.',
          like: 'A chat thread you can come back to.',
          capire: 'A conversation is an open-ended, pre-defined collection of dialog steps (request or response) between an user and a digital assistant version.', href: GLOSS } },
    ] },
  { id: 'src', kind: 'service', title: 'Answer sources', sub: 'per capability', grow: 2.6,
    info: { what: 'Each capability type gets its answer from a different place. Which ones you have depends on your SAP solution.',
      like: 'The back office, the map of apps, the library and the analyst.',
      capire: 'Depending on the capabilities available with your SAP solution, you can use Joule to find and navigate to apps, find business information, complete tasks, find product information, explore insights in your data, or even find useful HR information such as available vacation days.', href: CAPS },
    stations: [
      { id: 'app', title: 'SAP application', code: 'business data', does: 'Creates, reads, updates data',
        info: { what: 'Your SAP back-end system. A transactional capability works with its business data without you leaving the chat.',
          like: 'The clerk who actually files the order.',
          capire: '<strong>Transactional capability:</strong> The capability of a digital assistant to allow users to create, display, update or delete business data without having to leave the digital assistant chat window.', href: GLOSS } },
      { id: 'wz', title: 'SAP Build Work Zone', code: 'navigation service', does: 'Resolves where to navigate',
        info: { what: 'For navigation to apps, Joule uses the navigation service of SAP Build Work Zone, standard edition. Conversational search does not need it.',
          like: 'The building directory that knows which door to send you to.',
          capire: 'To support navigation to different applications from Joule and handle role-based access scenarios, Joule leverages the navigation service of SAP Build Work Zone.', href: PREREQ } },
      { id: 'docs', title: 'Help and documents', code: 'conversational search', does: 'Searches and summarizes',
        info: { what: 'The SAP Help Portal, documents uploaded to the Joule service if you set up document grounding, and Joule\'s own knowledge base.',
          like: 'A librarian who reads the shelves and hands you the short version with three sources.',
          capire: 'An informational capability (Conversational search) helps you retrieve necessary information from the SAP Help Portal or documents uploaded to the Joule service if you\'ve Set Up Document Grounding.', href: CAPS } },
      { id: 'sac', title: 'SAP Analytics Cloud', code: 'analytical insights', does: 'Answers with charts and metrics',
        info: { what: 'Analytical insights are powered by SAP Analytics Cloud. Administrators set up that integration.',
          like: 'An analyst who answers your question with a chart.',
          capire: 'An analytical insights capability helps you explore their data and gain insights into their business, in a natural, conversational experience. Analytical insights are powered by SAP Analytics Cloud.', href: CAPS } },
    ] },
  { id: 'db', kind: 'db', title: 'Capability types', sub: 'Joule Capabilities guide', grow: 1.6, min: 260, inCaption: 'Type', outCaption: 'You get',
    info: { what: 'The four capability types the guide names, and what each one gives you.',
      like: 'The four kinds of help on the assistant\'s menu.',
      capire: 'Joule supports several capability types: transactional, navigational, informational, and analytical insights.', href: CAPS },
    table: { name: 'types', key: 'type', columns: ['type', 'gives'], rows: TYPES,
      info: { what: 'One row per capability type.', like: 'A menu card.' } } },
];

const SIMPLE = { client: 'Joule web client', cap: 'capability' };

function simulate(o) {
  if (o.kind === 'nav' && !o.workzone) throw new LabError('Navigation to apps leverages the navigation service of SAP Build Work Zone. Switch on the Work Zone integration.');
  if (o.kind === 'ana' && !o.sac) throw new LabError('Analytical insights are powered by SAP Analytics Cloud, and administrators set up that integration first. Switch it on.');
  const steps = [];
  const T = (hi) => ({ db: { rows: TYPES, ...(hi ? { hi: [ROW[o.kind]] } : {}) } });
  const prompt = {
    tx: { lines: ['"I would like to order', 'a new MacBook"'], meta: 'an intent' },
    nav: { lines: ['find an app', 'for my task'], meta: 'where to go' },
    info: { lines: ['"What is the long-term', 'sick policy in my company?"'], meta: 'a question' },
    ana: { lines: ['a question about', 'my business data'], meta: 'about my data' },
  }[o.kind];
  steps.push({ at: 'user', token: { title: 'prompt', meta: prompt.meta, pill: 'prompt', lines: prompt.lines }, tables: T(), file: 'gloss', code: ['Prompt'],
    cap: 'You type or speak a prompt: natural language input to the digital assistant.', simple: 'You ask Joule in your own words.' });
  steps.push({ at: 'client', token: { title: 'chat', meta: SIMPLE.client, pill: 'chat', lines: ['conversational UI', 'in your SAP app'] }, notes: { client: 'Takes the prompt' }, tables: T(), file: 'gloss', code: ['Prompt'],
    cap: 'The Joule web client, integrated with your SAP application, takes the prompt.', simple: 'The chat window beside your work receives it.' });
  steps.push({ at: 'cap', token: { title: 'capability', meta: ROW[o.kind], pill: 'skills', lines: ['skills + language', 'understanding'] }, notes: { client: 'Took the prompt', cap: ROW[o.kind] }, tables: T(true), file: 'gloss', code: ['Capability'],
    cap: `A ${ROW[o.kind]} capability handles it: a set of skills that belong together, with the language understanding for its domain.`, simple: 'A specialist for this kind of request takes over.' });
  const base = { client: 'Took the prompt', cap: ROW[o.kind] };
  const dimAll = ['app', 'wz', 'docs', 'sac'];
  const dim = (keep) => dimAll.filter((x) => x !== keep);
  let outcome;
  if (o.kind === 'tx') {
    steps.push({ at: 'app', route: 'direct', token: { title: 'business data', meta: 'SAP application', pill: 'data', lines: ['create, display,', 'update or delete'] }, notes: { ...base, app: 'Works with data' }, dim: dim('app'), tables: T(true), file: 'caps', code: ['transactional', 'create or retrieve'],
      cap: 'A transactional capability creates, displays, updates or deletes business data without you leaving the chat window.', simple: 'The order gets placed for you, right from the chat.' });
    outcome = 'transactional: business data in the chat';
  } else if (o.kind === 'nav') {
    steps.push({ at: 'wz', route: 'direct', token: { title: 'navigation', meta: 'SAP Build Work Zone', pill: 'navigate', lines: ['navigation service', 'finds the target'] }, notes: { ...base, wz: 'Finds the app' }, dim: dim('wz'), tables: T(true), file: 'caps', code: ['navigational', 'find and navigate'],
      cap: 'For navigation to different applications, Joule leverages the navigation service of SAP Build Work Zone, which also handles role-based access.', simple: 'The building directory finds the right door.' });
    outcome = 'navigational: opens the app';
  } else if (o.kind === 'info') {
    const where = [o.filter ? 'SAP Help Portal' : 'own knowledge base', o.filter && o.grounding ? 'uploaded documents' : null].filter(Boolean);
    steps.push({ at: 'docs', route: 'direct', token: { title: 'search', meta: 'conversational search', pill: 'search', lines: o.filter ? ['product filter set:', ...where] : ['no product filter:', 'no links to documents'] }, notes: { ...base, docs: o.filter ? 'Searches docs' : 'No filter' }, dim: dim('docs'), tables: T(true), file: 'caps', code: ['informational', 'SAP Help Portal', ...(o.grounding ? ['documents uploaded'] : [])],
      cap: o.filter
        ? `With at least one product selected, Joule searches the documentation${o.grounding ? ', the documents uploaded to the Joule service,' : ''} and its own knowledge base.`
        : 'No product is selected in the product filter, so Joule doesn\'t return any responses with links to documents.',
      simple: o.filter ? 'The librarian checks the shelves for your product.' : 'Without a product picked, you get no links to documents.' });
    outcome = o.filter ? `informational: summary, top three results with links${o.grounding ? ', uploaded documents too' : ''}` : 'informational: no links to documents';
  } else {
    steps.push({ at: 'sac', route: 'direct', token: { title: 'insight', meta: 'SAP Analytics Cloud', pill: 'insight', lines: ['your business data,', 'in business terms'] }, notes: { ...base, sac: 'Answers' }, dim: dim('sac'), tables: T(true), file: 'caps', code: ['analytical insights', 'powered by SAP Analytics Cloud'],
      cap: 'Analytical insights are powered by SAP Analytics Cloud. You ask about your business data in familiar business terms.', simple: 'The analyst looks at your numbers.' });
    outcome = 'analytical insights: charts and metrics';
  }
  const res = {
    tx: { title: 'result', lines: ['your task, done', 'in the chat'] },
    nav: { title: 'app link', lines: ['opens the app', 'for your task'] },
    info: o.filter ? { title: 'answer', lines: ['summary +', 'top three results'] } : { title: 'answer', lines: ['answer without', 'links to documents'] },
    ana: { title: 'chart', lines: ['simple charts', 'and metrics'] },
  }[o.kind];
  const prev = steps[steps.length - 1].at;
  steps.push({ at: 'db', token: { title: ROW[o.kind], meta: 'capability type', pill: 'type', lines: [TYPES.find((t) => t.type === ROW[o.kind]).gives] }, notes: { ...base }, dim: dim(prev), tables: T(true), file: 'caps', code: [ROW[o.kind].split(' ')[0]],
    cap: `This is the ${ROW[o.kind]} capability type.`, simple: 'One of the four kinds of help Joule gives.' });
  steps.push({ at: 'db:back', token: { ...res, meta: ROW[o.kind], pill: res.title }, notes: { ...base }, dim: dim(prev), tables: T(true), file: 'caps', code: o.kind === 'info' ? (o.filter ? ['summary + the top three'] : ['informational']) : o.kind === 'ana' ? ['simple charts and metrics'] : [ROW[o.kind].split(' ')[0]],
    cap: {
      tx: 'Joule works with you to complete your task, and directs you to the right place for parts that can\'t be completed in Joule.',
      nav: 'Joule opens the app where you carry out the intended task.',
      info: o.filter ? 'Joule summarizes the search results and gives the summary as the answer, with the top three search results. Only responses that contain links to the source content contain SAP content.' : 'Joule answers from its own knowledge base, without links to documents.',
      ana: 'Joule answers instantly with simple charts and metrics.',
    }[o.kind], simple: 'The answer is ready.' });
  steps.push({ at: 'conv', token: { title: 'dialog step', meta: 'conversation', pill: 'dialog', lines: ['request and response,', 'kept in the conversation'] }, notes: { ...base, conv: 'Dialog step' }, dim: dim(prev), tables: T(true), file: 'gloss', code: ['Conversation', 'dialog'],
    cap: 'The request and the response are dialog steps of your conversation. You can keep several conversations and continue a long-running task in one while you work in another.', simple: 'It all stays in your chat thread.' });
  steps.push({ at: 'user:back', token: { ...res, meta: 'in the chat', pill: res.title }, notes: { ...base, conv: 'Dialog step' }, dim: dim(prev), tables: T(true), file: 'caps', code: [],
    cap: `You get ${TYPES.find((t) => t.type === ROW[o.kind]).gives}.`, simple: 'You have your answer, where you work.' });
  return { steps, outcome, tone: 'ok' };
}

const DEF = { kind: 'tx', filter: true, grounding: false, workzone: true, sac: true };
const SC = { tx: DEF, nav: { ...DEF, kind: 'nav' }, info: { ...DEF, kind: 'info' }, ana: { ...DEF, kind: 'ana' } };
const PRESETS = [
  { label: 'Order something', values: {}, expect: 'transactional: business data in the chat', note: 'The glossary\'s example: I would like to order a new MacBook.' },
  { label: 'Open an app', values: SC.nav, expect: 'navigational: opens the app', note: 'Uses the navigation service of SAP Build Work Zone.' },
  { label: 'Ask a policy question', values: SC.info, expect: 'informational: summary, top three results with links', note: 'With a product picked in the filter.' },
  { label: 'No product filter', values: { ...SC.info, filter: false }, expect: 'informational: no links to documents', note: 'Without a product, Joule returns no links to documents.' },
  { label: 'With document grounding', values: { ...SC.info, grounding: true }, expect: 'informational: summary, top three results with links, uploaded documents too', note: 'Documents uploaded to the Joule service join the search.' },
  { label: 'Search without Work Zone', values: { ...SC.info, workzone: false }, expect: 'informational: summary, top three results with links', note: 'Conversational search does not require SAP Build Work Zone.' },
  { label: 'Explore my data', values: SC.ana, expect: 'analytical insights: charts and metrics', note: 'Powered by SAP Analytics Cloud.' },
];

export function mountJouleOverview(stage) {
  const choices = stage.querySelector('#jw-choices');
  const flow = new Flow(stage.querySelector('#jw-flow'), { actors: ACTORS, label: 'A prompt through Joule and back' });
  const code = codePanel(stage.querySelector('#jw-code'), [
    { id: 'caps', label: 'Capability types', lang: 'yaml', code: QUOTES },
    { id: 'gloss', label: 'Glossary', lang: 'yaml', code: GLOSSARY },
  ], { label: 'The Joule Capabilities guide, quoted' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.tx;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'caps', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Joule capability flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick a capability type and what is set up',
    intro: 'Choose the kind of help you ask for and what your landscape has. The flow shows where the answer comes from, as the SAP Help Portal describes it.',
    simulated: 'This is a simulation in your browser that follows the SAP Help Portal. It does not run Joule.',
    fields: [
      { id: 'kind', label: 'Capability type', type: 'select', options: [['tx', 'Transactional'], ['nav', 'Navigational'], ['info', 'Informational (conversational search)'], ['ana', 'Analytical insights']] },
      { id: 'filter', label: 'A product is selected in the product filter', type: 'toggle', hint: 'Conversational search only.' },
      { id: 'grounding', label: 'Document grounding is set up', type: 'toggle', hint: 'Conversational search only.' },
      { id: 'workzone', label: 'Integrated with SAP Build Work Zone', type: 'toggle' },
      { id: 'sac', label: 'Integrated with SAP Analytics Cloud', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'jw-links', title: 'Get links to the sources',
        task: 'Your conversational search answers come back without any links to documents. Make Joule return links.',
        start: { kind: 'info', filter: false }, outcome: 'informational: summary, top three results with links',
        hint: 'Look at the product filter.', solution: { filter: true },
        done: 'When at least one product is selected, Joule returns responses with links to the help portal or uploaded content.' },
      { id: 'jw-own', title: 'Search your own documents',
        task: 'Let conversational search also find the documents your company uploaded.',
        start: { kind: 'info' }, outcome: 'informational: summary, top three results with links, uploaded documents too',
        hint: 'Uploaded documents count only after one setup step.', solution: { grounding: true },
        done: 'Documents uploaded to the Joule service are searched if you\'ve set up document grounding.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="tx"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Where does Joule run?', options: ['On your laptop', 'In SAP BTP Cloud Foundry, as a multi-tenant application', 'Inside each SAP back-end system'], answer: 1,
      why: 'This service runs in SAP BTP Cloud Foundry. Joule is a multi-tenant application: tenants are provisioned independently and their data is isolated.' },
    { q: 'You use conversational search with no product selected in the product filter. What do you get?', options: ['Links to the SAP Help Portal', 'No responses with links to documents', 'An error'], answer: 1,
      why: 'If no product filter is selected, Joule doesn\'t return any responses with links to documents.' },
    { q: 'What powers analytical insights?', options: ['SAP Analytics Cloud', 'SAP Build Work Zone', 'The SAP Help Portal'], answer: 0,
      why: 'Analytical insights are powered by SAP Analytics Cloud.' },
    { q: 'Which capability lets you create, display, update or delete business data without leaving the chat?', options: ['Navigational', 'Informational', 'Transactional'], answer: 2,
      why: 'The glossary defines the transactional capability exactly that way.' },
  ], { href: CAPS });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#jw-flow'));
  }
  return { flow, player };
}
