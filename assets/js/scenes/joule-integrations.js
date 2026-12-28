// Scene: integrating Joule with an SAP solution, from the SAP Help Portal (Integrating Joule with
// SAP Solutions: Integrating Your SAP Solution, Prerequisites, Run the Joule Booster, and the
// integration pages for SAP S/4HANA Cloud Public Edition, SAP S/4HANA Cloud Private Edition and
// SAP SuccessFactors). A map of the three places SAP names: the SAP product, SAP BTP and SAP Cloud
// Identity Services. Each step, in SAP's order, lights up the part where it is done, and the
// links SAP describes (trust, user login, provisioning, launchpad content, navigation service,
// the Joule formation) light up with the step that sets them up.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow, cardHtml } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const G = 'https://help.sap.com/docs/joule/integrating-joule-with-sap/';
const OV = `${G}integrating-your-sap-solution`;
const PUB = `${G}integration-with-sap-s-4hana-cloud-public-edition`;
const PCE = `${G}integration-with-sap-s-4hana-cloud-private-edition`;
const SF = `${G}integration-with-sap-successfactors`;
const PRE = `${G}prerequisites`;
const TRUST = `${G}configure-trust-to-identity-authentication-tenant`;
const ATTR = `${G}configure-user-attributes-from-identity-directory`;
const BOOST = `${G}run-booster`;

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


/* ----- the map: three places, their parts, and the links between them ----- */

const ZONES = [
  { id: 'prod', title: 'Your SAP product', sub: (k) => NAME[k] },
  { id: 'btp', title: 'SAP BTP', sub: () => 'subaccount and global account' },
  { id: 'id', title: 'SAP Cloud Identity Services', sub: () => 'Identity Authentication and Identity Provisioning' },
];
const WHERE = { prod: 'Your SAP product', btp: 'SAP BTP', id: 'Cloud Identity' };
const IAS_Q = 'Joule uses the Identity Authentication for user login and Identity Provisioning service to handle provisioning of identities and their authorizations to various business applications (SAP SuccessFactors, Identity Authentication Service Tenant, SAP Build Work Zone).';

// parts per place; `only` limits a part to the products whose steps use it
const NODES = [
  { id: 'content', zone: 'prod', only: ['pub', 'pce'], title: 'Launchpad content', sub: 'SAP Fiori launchpad',
    info: { what: 'The product exposes its SAP Fiori launchpad content, and SAP Build Work Zone consumes it.', like: 'The list of rooms a building shares with the front desk.',
      capire: 'The content needs to be exposed by the SAP product (source system) and consumed by SAP Build Work Zone (target system).', href: PRE } },
  { id: 'entry', zone: 'prod', title: { pub: 'Joule icon', pce: 'Joule plug-in', sf: 'Joule in Mobile' }, sub: { pub: 'on SAP Fiori launchpad', pce: 'in a target mapping', sf: 'SAP SuccessFactors Mobile' },
    info: { what: 'Where users open Joule in the product. The step that sets it up comes near the end of the list.', like: 'The door handle, fitted last.',
      capire: { pub: 'Enable the Joule Icon on SAP Fiori Launchpad', pce: 'Configure and Activate Joule Plug-In in a Target Mapping', sf: 'Setting Up Joule in SAP SuccessFactors Mobile' } } },
  { id: 'csp', zone: 'prod', only: ['pub'], title: 'Content security policy', sub: 'custom, in the product',
    info: { what: 'A custom content security policy that you maintain in the product.', like: 'The list of guests the building lets in.', capire: 'Maintain Custom Content Security Policy' } },
  { id: 'perm', zone: 'prod', only: ['sf'], title: 'Permission', sub: 'for users',
    info: { what: 'The last SuccessFactors step: grant users the permission for Joule.', like: 'Handing out the keys.', capire: 'Grant Permission to Users' } },
  { id: 'workzone', zone: 'btp', title: { pub: 'SAP Build Work Zone', pce: 'SAP Build Work Zone', sf: 'SuccessFactors Work Zone' }, sub: 'navigation service',
    info: { what: 'Joule uses its navigation service to resolve navigation targets, and it consumes the content the product exposes.', like: 'The front desk that knows where every room is.',
      capire: 'To support navigation to different applications from Joule and handle role-based access scenarios, Joule leverages the navigation service of SAP Build Work Zone.', href: PRE } },
  { id: 'joule', zone: 'btp', title: 'Joule', sub: 'provisioned by the booster',
    info: { what: 'The Joule booster provisions Joule in the subaccount you select, with the capabilities and systems you pick.', like: 'Installing the appliance itself.',
      capire: 'After a successful provisioning, a confirmation message is displayed. A Joule formation is created in the System Landscape that includes the Joule system and the selected integration systems.', href: BOOST } },
  { id: 'landscape', zone: 'btp', title: 'System Landscape', sub: 'systems and the Joule formation',
    info: { what: 'Your SAP systems are registered here, so the booster can offer them. The booster adds the Joule formation here.', like: 'The address book of every system you own.',
      capire: 'The SAP Solutions which are registered as Systems are visible in the Booster for selection.', href: BOOST } },
  { id: 'security', zone: 'btp', title: 'Trust', sub: 'trust and trusted domain',
    info: { what: 'Trust from the SAP BTP subaccount to the Identity Authentication tenant, and the trusted domain in SAP BTP.', like: 'Agreeing which ID cards the building accepts.',
      capire: 'For single-sign on to work, the domain of the Identity Authentication tenant must be same as the corresponding SAP system trust setup.', href: TRUST } },
  { id: 'dest', zone: 'btp', only: ['pce'], title: 'Destinations', sub: 'connectivity',
    info: { what: 'Step 9 for SAP S/4HANA Cloud Private Edition. With a single system, you can map its custom name to the destination S4HANA_PCE_SSO in the Joule Admin Center.', like: 'A saved route to the product.', capire: 'Configure Destinations', href: PCE } },
  { id: 'ias', zone: 'id', title: 'Identity Authentication', sub: 'user login, attributes, trusted domains',
    info: { what: 'Joule uses it for user login. The application created by the trust setup carries the user attributes Joule needs.', like: 'The ID desk at the entrance.',
      capire: IAS_Q, href: PRE } },
  { id: 'ips', zone: 'id', title: 'Identity Provisioning', sub: 'identities and authorizations',
    info: { what: 'Provisions identities and their authorizations to the business applications.', like: 'The office that hands out badges to the right people.',
      capire: IAS_Q, href: PRE } },
];
const pick = (v, k) => (v && typeof v === 'object' && !Array.isArray(v) ? v[k] : v);
const nodesFor = (k) => NODES.filter((n) => !n.only || n.only.includes(k));

const LINKS = {
  trust: { from: 'security', to: 'ias', label: 'trust' },
  login: { from: 'ias', to: 'joule', label: 'user login' },
  prov: { from: 'ips', to: 'ias', label: 'identities and authorizations' },
  content: { from: 'content', to: 'workzone', label: 'launchpad content' },
  nav: { from: 'joule', to: 'workzone', label: 'navigation service' },
  formation: { from: 'landscape', to: 'joule', label: 'Joule formation' },
};
const linksFor = (k) => Object.keys(LINKS).filter((id) => k !== 'sf' || id !== 'content');

// each step, in SAP's order: [part, other parts it touches, links it sets up]
const AT = {
  pub: [['content', [], ['content']], ['security', [], ['trust']], ['ias', []], ['landscape', []], ['workzone', []], ['joule', ['landscape'], ['formation']],
    ['ips', [], ['prov']], ['security', []], ['ias', []], ['csp', []], ['entry', []], ['joule', []]],
  pce: [['security', [], ['trust']], ['security', []], ['ias', []], ['ias', []], ['content', ['workzone'], ['content']], ['content', [], ['content']], ['workzone', []],
    ['joule', ['landscape'], ['formation']], ['dest', []], ['ips', [], ['prov']], ['entry', []]],
  sf: [['landscape', []], ['joule', ['landscape'], ['formation']], ['workzone', []], ['ips', [], ['prov']], ['entry', []], ['perm', []]],
};
const zoneOf = (id) => NODES.find((n) => n.id === id).zone;
const stepsAt = (k, id) => AT[k].map((x, i) => (x[0] === id || x[1].includes(id) ? i + 1 : 0)).filter(Boolean);

const wrap = (s, n = 26) => {
  const out = []; let line = '';
  s.split(' ').forEach((w) => { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = `${line} ${w}`.trim(); });
  if (line) out.push(line);
  return out;
};

function simulate(o) {
  if (o.managed && o.product !== 'sf') throw new LabError(`The ${NAME[o.product]} integration page lists customer-managed steps. For SAP-managed provisioning, SAP handles the technical setup; pick SAP SuccessFactors to see both approaches.`);
  const k = o.product;
  const steps = [];
  if (o.managed) {
    steps.push({ k, managed: true, done: 0, token: { title: 'SAP-managed', meta: NAME.sf, lines: ['SAP handles the technical setup', 'and integrations'] }, code: [],
      cap: 'SAP-managed provisioning: an onboarding experience where SAP handles the technical setup and integrations.', simple: 'SAP sets everything up for you.' });
    steps.push({ k, managed: true, done: 0, token: { title: 'Joule', meta: 'SAP-managed', lines: ['none of the customer-managed', 'steps are yours to do'] }, code: [],
      cap: 'The customer-managed steps on the map are not yours to do. SAP-managed provisioning is also required for Joule Work.', simple: 'Nothing on the map is yours to do.' });
    return { steps, outcome: 'SAP-managed: SAP handles the setup', tone: 'ok', product: k };
  }
  steps.push({ k, done: 0, token: { title: 'integrate', meta: NAME[k], lines: [`${STEPS[k].length} steps, in SAP's order`, 'the numbers show where each is done'] }, code: ['# Integration with'],
    cap: `You integrate Joule with ${NAME[k]}. SAP lists ${STEPS[k].length} steps, after the customer-managed provisioning prerequisites. The numbers on the map show where each step is done.`,
    simple: 'Three places, and the steps that happen in each.' });
  STEPS[k].forEach(([s], i) => {
    const [node, also, links = []] = AT[k][i];
    const extra = EXTRA(k, s);
    const where = node === 'content' && also.includes('workzone') ? 'product and SAP BTP' : WHERE[zoneOf(node)];
    const lines = [...wrap(s), ...links.map((l) => `link: ${LINKS[l].label}`)];
    steps.push({ k, done: i, cur: i + 1, node, also, links, token: { title: `step ${i + 1}`, meta: where, lines, em: links.map((x, j) => lines.length - links.length + j) }, code: [`${String(i + 1).padStart(2)}. `],
      cap: `Step ${i + 1}: ${s}.${extra ? ` ${extra}` : ''}`, simple: `Step ${i + 1} of ${STEPS[k].length}, in ${where}.` });
  });
  steps.push({ k, done: STEPS[k].length, node: 'joule', also: ['entry', 'ias', 'workzone'], links: ['login', 'nav'], token: { title: 'Joule', meta: NAME[k], lines: ['link: user login', 'link: navigation service'], em: [0, 1] }, code: [],
    cap: 'All steps are done. Joule uses the Identity Authentication for user login, and leverages the navigation service of SAP Build Work Zone to support navigation to different applications from Joule.',
    simple: 'Users log in through Identity Authentication and Joule finds apps through Work Zone.' });
  return { steps, outcome: `${STEPS[k].length} steps: ${NAME[k]}`, tone: 'ok', product: k };
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const NS = 'http://www.w3.org/2000/svg';
const ICON = {
  prod: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 20h8M12 17v3"/></svg>',
  btp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h10a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.2 8.5 4.75 4.75 0 0 0 7 18z"/></svg>',
  id: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
};

class JouleMap {
  constructor(host) {
    this.host = host;
    this.info = {};
    this.state = null;
    host.classList.add('jmap', 'has-info');
    host.addEventListener('click', (e) => {
      const b = e.target.closest('.jmap-node[data-info]');
      if (b) Flow.prototype.openInfo.call(this, b.dataset.info, b);
    });
    this.ro = new ResizeObserver(() => this.wire());
    this.ro.observe(host);
  }

  build(k) {
    this.k = k;
    this.info = {};
    const node = (n) => {
      const title = pick(n.title, k), sub = pick(n.sub, k);
      this.info[n.id] = { title, sub, ...n.info, capire: pick(n.info.capire, k), href: n.info.href || HREF[k] };
      const nums = stepsAt(k, n.id);
      return `<button type="button" class="jmap-node fl-tap" data-node="${n.id}" data-info="${n.id}" aria-haspopup="dialog" aria-label="${esc(title)}: what it is">
        <span class="jmap-name">${esc(title)}</span><span class="jmap-sub">${esc(sub)}</span>
        <span class="jmap-nums" aria-label="${nums.length ? `Steps ${nums.join(', ')}` : 'No step here for this product'}">${nums.length ? nums.map((x) => `<i data-n="${x}">${x}</i>`).join('') : '<em>no step for this product</em>'}</span>
        <span class="fl-more" aria-hidden="true">i</span></button>`;
    };
    const list = nodesFor(k);
    this.host.innerHTML = `<svg class="jmap-wires" aria-hidden="true"></svg>
      <div class="jmap-now"><div class="jmap-token"></div></div>
      <div class="jmap-grid">${ZONES.map((z) => `<section class="jmap-zone z-${z.id}" aria-label="${esc(z.title)}">
        <header class="jmap-zhead"><span class="jmap-zic">${ICON[z.id]}</span><span><strong>${esc(z.title)}</strong><small>${esc(z.sub(k))}</small></span></header>
        <div class="jmap-nodes">${list.filter((n) => n.zone === z.id).map(node).join('')}</div></section>`).join('')}</div>
`;
    this.svg = this.host.querySelector('.jmap-wires');
    this.paths = {};
    linksFor(k).forEach((id) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', 'jmap-w');
      this.svg.appendChild(p);
      this.paths[id] = { p };
    });
    this.wire();
  }

  el(id) { return this.host.querySelector(`.jmap-node[data-node="${id}"]`); }

  wire() {
    if (!this.paths) return;
    const base = this.host.getBoundingClientRect();
    this.svg.setAttribute('width', base.width);
    this.svg.setAttribute('height', base.height);
    const rel = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - base.left, t: r.top - base.top, r: r.right - base.left, b: r.bottom - base.top, cx: r.left - base.left + r.width / 2, cy: r.top - base.top + r.height / 2 }; };
    Object.entries(this.paths).forEach(([id, { p }]) => {
      const A = this.el(LINKS[id].from), B = this.el(LINKS[id].to);
      if (!A || !B) { p.setAttribute('d', ''); return; }
      const a = rel(A), b = rel(B);
      let p0, p3, c1, c2;
      const gapX = b.l > a.r ? b.l - a.r : a.l > b.r ? a.l - b.r : -1;
      if (gapX > 12) {
        const dir = b.l > a.r ? 1 : -1;
        p0 = [dir > 0 ? a.r : a.l, a.cy]; p3 = [dir > 0 ? b.l : b.r, b.cy];
        const m = Math.max(24, Math.abs(p3[0] - p0[0]) / 2);
        c1 = [p0[0] + dir * m, p0[1]]; c2 = [p3[0] - dir * m, p3[1]];
      } else {
        const dir = b.t > a.b ? 1 : -1;
        p0 = [a.cx, dir > 0 ? a.b : a.t]; p3 = [b.cx, dir > 0 ? b.t : b.b];
        const m = Math.max(24, Math.abs(p3[1] - p0[1]) / 2);
        c1 = [p0[0], p0[1] + dir * m]; c2 = [p3[0], p3[1] - dir * m];
      }
      p.setAttribute('d', `M${p0} C${c1} ${c2} ${p3}`);
    });
  }

  show(st) {
    this.state = st;
    const now = this.host.querySelector('.jmap-now');
    now.querySelector('.jmap-token').innerHTML = cardHtml(st.token, 'fl-card fl-token');
    this.host.classList.toggle('is-managed', !!st.managed);
    this.host.querySelectorAll('.jmap-node').forEach((b) => {
      const id = b.dataset.node;
      b.classList.toggle('is-on', st.node === id);
      b.classList.toggle('is-active', st.node !== id && (st.also || []).includes(id));
      b.querySelectorAll('i[data-n]').forEach((x) => {
        const n = +x.dataset.n;
        x.classList.toggle('is-done', n <= st.done);
        x.classList.toggle('is-now', n === st.cur);
      });
      const all = [...b.querySelectorAll('i[data-n]')];
      b.classList.toggle('is-done', all.length > 0 && all.every((x) => +x.dataset.n <= st.done) && st.node !== id);
    });
    Object.entries(this.paths).forEach(([id, { p }]) => p.classList.toggle('is-on', (st.links || []).includes(id)));
    this.wire();
  }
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
  const map = new JouleMap(stage.querySelector('#ji-flow'));
  let shown = null;
  function useProduct(k) {
    if (shown === k) return;
    map.build(k);
    shown = k;
    code.setCode('list', listing(k));
  }
  const S = Object.fromEntries(Object.entries(SC).map(([key, v]) => [key, simulate(v).steps]));
  let steps = S.pub;
  useProduct('pub');
  async function render(i) {
    const st = steps[i];
    code.show('list', st.code || []);
    map.show(st);
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2400, name: 'Joule integration steps' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    useProduct(SC[b.dataset.sc].product);
    steps = S[b.dataset.sc];
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick the SAP solution and the approach',
    intro: 'Choose the product and how Joule is provisioned. The map lights up each step SAP lists, in order, at the place where it is done.',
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
      useProduct(v.product);
      steps = r.steps;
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
  return { map, player };
}
