// Scene: integrating Joule with an SAP solution, from the SAP Help Portal (Integrating Joule with
// SAP Solutions: Integrating Your SAP Solution, and the integration pages for SAP S/4HANA Cloud
// Public Edition, SAP S/4HANA Cloud Private Edition and SAP SuccessFactors). The token walks the
// integration steps in the order SAP lists them, to the place each step is done.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const G = 'https://help.sap.com/docs/joule/integrating-joule-with-sap/';
const OV = `${G}integrating-your-sap-solution`;
const PUB = `${G}integration-with-sap-s-4hana-cloud-public-edition`;
const PCE = `${G}integration-with-sap-s-4hana-cloud-private-edition`;
const SF = `${G}integration-with-sap-successfactors`;

const NAME = { pub: 'SAP S/4HANA Cloud Public Edition', pce: 'SAP S/4HANA Cloud Private Edition', sf: 'SAP SuccessFactors' };
const HREF = { pub: PUB, pce: PCE, sf: SF };

// [step as SAP lists it, short name, where it is done] in SAP's order
const STEPS = {
  pub: [
    ['Expose the SAP Fiori Launchpad Content to SAP BTP', 'Expose launchpad content', 'in the product'],
    ['Configure Trust to the Identity Authentication Tenant', 'Configure trust', 'SAP BTP'],
    ['Configure User Attributes for Joule from the Identity Directory', 'User attributes', 'Cloud Identity'],
    ['Register the SAP S/4HANA Cloud Public Edition System', 'Register the system', 'SAP BTP'],
    ['Create SAP Build Work Zone Application and Instance', 'Work Zone app and instance', 'SAP BTP'],
    ['Run the Joule Booster', 'Joule booster', 'SAP BTP'],
    ['Configure Identity Provisioning Service', 'Identity Provisioning', 'Cloud Identity'],
    ['Configure Trusted Domain in SAP BTP', 'Trusted domain', 'SAP BTP'],
    ['Configure Trusted Domains in Identity Authentication', 'Trusted domains', 'Cloud Identity'],
    ['Maintain Custom Content Security Policy', 'Content security policy', 'in the product'],
    ['Enable the Joule Icon on SAP Fiori Launchpad', 'Joule icon', 'in the product'],
    ['Set Up Document Grounding', 'Document grounding', 'SAP BTP'],
  ],
  pce: [
    ['Configure Trust to the Identity Authentication Tenant', 'Configure trust', 'SAP BTP'],
    ['Configure Trusted Domain in SAP BTP', 'Trusted domain', 'SAP BTP'],
    ['Configure User Attributes for Joule from the Identity Directory', 'User attributes', 'Cloud Identity'],
    ['Configure Trusted Domains in Identity Authentication', 'Trusted domains', 'Cloud Identity'],
    ['Set Up SAP S/4HANA Cloud Private Edition as a Content Provider', 'Content provider', 'in the product'],
    ['Expose SAP Fiori Launchpad Content to SAP BTP', 'Expose launchpad content', 'in the product'],
    ['SAP Build Work Zone and SAP Start', 'Work Zone and SAP Start', 'SAP BTP'],
    ['Run the Joule Booster', 'Joule booster', 'SAP BTP'],
    ['Configure Destinations', 'Destinations', 'SAP BTP'],
    ['Configure Identity Provisioning Service', 'Identity Provisioning', 'Cloud Identity'],
    ['Configure and Activate Joule Plug-In in a Target Mapping', 'Joule plug-in', 'in the product'],
  ],
  sf: [
    ['Register an SAP SuccessFactors System in a Global Account in SAP BTP', 'Register the system', 'SAP BTP'],
    ['Run the Joule Booster', 'Joule booster', 'SAP BTP'],
    ['Integrating SAP SuccessFactors Work Zone with SAP SuccessFactors Using Unified Customer Landscape', 'SuccessFactors Work Zone', 'SAP BTP'],
    ['Configure Identity Provisioning Service', 'Identity Provisioning', 'Cloud Identity'],
    ['Setting Up Joule in SAP SuccessFactors Mobile', 'Joule in Mobile', 'in the product'],
    ['Grant Permission to Users', 'Grant permission', 'in the product'],
  ],
};

const listing = (k) => `# Integration with ${NAME[k]}
# SAP Help Portal, Integrating Joule with SAP Solutions

${STEPS[k].map(([s], i) => `${String(i + 1).padStart(2)}. ${s}`).join('\n')}`;

// what SAP says about a step, where its page says more than the title
const EXTRA = (k, s) => ({
  'Run the Joule Booster': k === 'pub' ? 'It also enables the communication scenario SAP_COM_0882 in the background.' : k === 'sf' ? 'Afterwards, the destinations LPS_SFSF_rt, LPS_SFSF_dt and SFSF_SSO are managed on the backend and do not appear under Connectivity, Destinations.' : 'SAP S/4HANA PCE is selected in the Select Capabilities step.',
  'Configure Destinations': 'With a single system, you can map its custom name to the destination S4HANA_PCE_SSO in the Joule Admin Center.',
  'Set Up Document Grounding': 'Conversational search can then use documents uploaded to the Joule service.',
  'Configure User Attributes for Joule from the Identity Directory': 'The SAML attributes email, Email_verified, family_name, given_name, groups and user_uuid must be present.',
}[s]);

const sid = (k, i) => `${k}${i + 1}`;

function actorsFor(k) {
  return [
    { id: 'user', kind: 'user', title: 'You', sub: 'administrator', outCaption: 'Integrates', inCaption: 'Joule in the product', grow: 1, min: 180,
      info: { what: 'The administrator who provisions and configures Joule before users can access it.',
        like: 'The person who connects a new appliance to every room that needs it.',
        capire: 'As an administrator, you must provision and configure Joule before your users can access it.', href: SF } },
    { id: 'steps', kind: 'service', title: 'Steps', sub: `${NAME[k]}, in SAP's order`, grow: 6,
      info: { what: `The integration steps SAP lists for ${NAME[k]}, one block per step, in order. The small line in each block says where the step is done.`,
        like: 'The installation checklist, ticked off one by one.',
        capire: 'These steps comprise the Joule-specific and product-specific prerequisites and depend on your initial system setup.', href: HREF[k] },
      stations: STEPS[k].map(([full, short, where], i) => ({ id: sid(k, i), title: `${i + 1}. ${short}`, code: where, does: '',
        info: { what: `Step ${i + 1}: ${full}.${EXTRA(k, full) ? ` ${EXTRA(k, full)}` : ''}`,
          like: 'One line of the checklist.',
          capire: full, href: HREF[k] } })) },
    { id: 'db', kind: 'db', title: 'Integration steps', sub: 'in SAP\'s order', grow: 1.8, min: 290, inCaption: 'Step', outCaption: 'Done',
      info: { what: 'The integration steps for the chosen product, in the order the SAP Help Portal lists them.',
        like: 'The installation checklist.',
        capire: 'You are guided through the integration steps with instructions.', href: OV },
      table: { name: 'steps', key: 'n', columns: ['n', 'step'], rows: [],
        info: { what: 'One row per step.', like: 'A checklist.' } } },
  ];
}

const rowsFor = (k) => STEPS[k].map(([s], i) => ({ n: i + 1, step: s }));
const wrap = (s) => {
  const out = []; let line = '';
  s.split(' ').forEach((w) => { if ((line + ' ' + w).trim().length > 24 && line) { out.push(line); line = w; } else line = `${line} ${w}`.trim(); });
  if (line) out.push(line);
  return out.slice(0, 4);
};

function simulate(o) {
  if (o.managed && o.product !== 'sf') throw new LabError(`The ${NAME[o.product]} integration page lists customer-managed steps. For SAP-managed provisioning, SAP handles the technical setup; pick SAP SuccessFactors to see both approaches.`);
  const k = o.product;
  const rows = rowsFor(k);
  const ids = STEPS[k].map((x, i) => sid(k, i));
  const steps = [];
  if (o.managed) {
    steps.push({ at: 'user', token: { title: 'SAP-managed', meta: NAME.sf, pill: 'request', lines: ['SAP handles the', 'technical setup', 'and integrations'] }, dim: ids, tables: { db: { rows, struck: rows.map((r) => r.n) } }, file: 'list', code: [],
      cap: 'SAP-managed provisioning: an onboarding experience where SAP handles the technical setup and integrations.', simple: 'SAP wires it up for you.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Joule', meta: 'SAP-managed', pill: 'Joule', lines: ['no customer-managed', 'steps for you'] }, dim: ids, tables: { db: { rows, struck: rows.map((r) => r.n) } }, file: 'list', code: [],
      cap: 'The customer-managed steps in the checklist are not yours to do. SAP-managed provisioning is also required for Joule Work.', simple: 'The checklist is crossed out: SAP does it.' });
    return { steps, outcome: 'SAP-managed: SAP handles the setup', tone: 'ok', product: k };
  }
  steps.push({ at: 'user', token: { title: 'integrate', meta: NAME[k], pill: 'start', lines: [`${STEPS[k].length} steps,`, 'in SAP\'s order'] }, tables: { db: { rows } }, file: 'list', code: ['# Integration with'],
    cap: `You integrate Joule with ${NAME[k]}. SAP lists ${STEPS[k].length} steps, after the customer-managed provisioning prerequisites.`, simple: 'You start the checklist.' });
  STEPS[k].forEach(([s, , where], i) => {
    const notes = Object.fromEntries(ids.slice(0, i).map((id) => [id, 'Done']));
    const extra = EXTRA(k, s);
    steps.push({ at: ids[i], token: { title: `step ${i + 1}`, meta: where, pill: `step ${i + 1}`, lines: wrap(s) }, notes: { ...notes, [ids[i]]: 'Now' },
      tables: { db: { rows, hi: [i + 1], struck: [] } }, file: 'list', code: [`${String(i + 1).padStart(2)}. `],
      cap: `Step ${i + 1}: ${s}.${extra ? ` ${extra}` : ''}`, simple: `Step ${i + 1} of ${STEPS[k].length}.` });
  });
  const all = Object.fromEntries(ids.map((id) => [id, 'Done']));
  steps.push({ at: 'db', token: { title: 'checklist', meta: NAME[k], pill: 'done', lines: [`all ${STEPS[k].length} steps`, 'in order'] }, notes: all, tables: { db: { rows, hi: rows.map((r) => r.n) } }, file: 'list', code: [],
    cap: 'Every step is done, in the order SAP lists them.', simple: 'The checklist is complete.' });
  steps.push({ at: 'user:back', route: 'direct', token: { title: 'Joule', meta: NAME[k], pill: 'Joule', lines: k === 'sf' ? ['users with permission', 'can use Joule'] : ['the Joule icon on', 'SAP Fiori launchpad'] }, notes: all, tables: { db: { rows } }, file: 'list', code: [],
    cap: `Joule is integrated with ${NAME[k]}.`, simple: 'People can use Joule in their product.' });
  return { steps, outcome: `${STEPS[k].length} steps: ${NAME[k]}`, tone: 'ok', product: k };
}

const DEF = { product: 'pub', managed: false };
const SC = { pub: DEF, pce: { ...DEF, product: 'pce' }, sf: { ...DEF, product: 'sf' } };
const PRESETS = [
  { label: 'S/4HANA Cloud Public Edition', values: {}, expect: '12 steps: SAP S/4HANA Cloud Public Edition', note: 'The booster also enables SAP_COM_0882.' },
  { label: 'S/4HANA Cloud Private Edition', values: SC.pce, expect: '11 steps: SAP S/4HANA Cloud Private Edition', note: 'Ends with the Joule plug-in in a target mapping.' },
  { label: 'SuccessFactors, customer-managed', values: SC.sf, expect: '6 steps: SAP SuccessFactors', note: 'Ends with permissions for users.' },
  { label: 'SuccessFactors, SAP-managed', values: { ...SC.sf, managed: true }, expect: 'SAP-managed: SAP handles the setup', note: 'SAP handles the technical setup and integrations.' },
];

export function mountJouleIntegrations(stage) {
  const choices = stage.querySelector('#ji-choices');
  const code = codePanel(stage.querySelector('#ji-code'), [
    { id: 'list', label: 'Integration steps', lang: 'yaml', code: listing('pub') },
  ], { label: 'The integration steps, as the SAP Help Portal lists them' });
  // one block per step, so the flow needs its own blocks for each product
  let flow = null, shown = null;
  function useProduct(k, extra = []) {
    if (shown === k && flow) { if (extra.length) flow.reserve([...simulate({ product: k, managed: false }).steps, ...extra]); return; }
    if (flow) flow.ro?.disconnect();
    const old = stage.querySelector('#ji-flow');
    const host = document.createElement('div');
    host.id = 'ji-flow';
    old.replaceWith(host);
    flow = new Flow(host, { actors: actorsFor(k), label: `Integration steps for Joule with ${NAME[k]}` });
    flow.reserve([...simulate({ product: k, managed: false }).steps, ...extra]);
    shown = k;
    code.setCode('list', listing(k));
  }
  const S = Object.fromEntries(Object.entries(SC).map(([key, v]) => [key, simulate(v).steps]));
  let steps = S.pub;
  useProduct('pub');
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'list', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2400, name: 'Joule integration steps' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    useProduct(SC[b.dataset.sc].product);
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick the SAP solution and the approach',
    intro: 'Choose the product and how Joule is provisioned. The flow walks the steps SAP lists, to the place where each is done.',
    simulated: 'This is a simulation in your browser that follows the SAP Help Portal. It does not touch any system.',
    fields: [
      { id: 'product', label: 'SAP solution', type: 'select', options: [['pub', NAME.pub], ['pce', NAME.pce], ['sf', NAME.sf]] },
      { id: 'managed', label: 'SAP-managed provisioning', type: 'toggle', hint: 'SAP handles the technical setup and integrations.' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'ji-sf', title: 'Let SAP do it',
        task: 'For SAP SuccessFactors, choose the approach where you do none of the technical steps yourself.',
        start: { product: 'sf' }, outcome: 'SAP-managed: SAP handles the setup',
        hint: 'There are two provisioning approaches.', solution: { managed: true },
        done: 'SAP-managed provisioning: an onboarding experience where SAP handles the technical setup and integrations.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      useProduct(v.product, r.steps);
      steps = r.steps;
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="pub"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which communication scenario does the booster enable in the background for SAP S/4HANA Cloud Public Edition?', options: ['SAP_COM_0882', 'SAP_COM_0008', 'None'], answer: 0,
      why: 'You run the Joule booster that, among other settings, enables the Joule Integration communication scenario SAP_COM_0882 in the background.' },
    { q: 'Does conversational search need SAP Build Work Zone?', options: ['Yes, always', 'No', 'Only in SAP SuccessFactors'], answer: 1,
      why: 'The Joule conversational search capability does not require integration with SAP Build Work Zone, standard edition.' },
    { q: 'After the booster, where are the SuccessFactors destinations LPS_SFSF_rt, LPS_SFSF_dt and SFSF_SSO?', options: ['Under Connectivity, Destinations', 'Managed on the backend, not under Connectivity, Destinations', 'In SAP Build Work Zone'], answer: 1,
      why: 'After the booster, these destinations are managed on the backend and do not appear under Connectivity, Destinations.' },
    { q: 'Which integration needs SAP Build Work Zone, according to SAP\'s table?', options: ['SAP Concur Solutions', 'SAP SuccessFactors', 'SAP Digital Manufacturing'], answer: 1,
      why: 'SAP\'s table marks SAP SuccessFactors with Yes; SAP Concur Solutions and SAP Digital Manufacturing with No.' },
  ], { href: OV });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ji-flow'));
  }
  return { flow, player };
}
