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

// Scene: Localization, i18n. A request's preferred language is determined and normalized,
// then a text is looked up by key in a bundle, with fallback to the default language and
// the default fallback bundle. Sources: capire guides/uis/i18n and node.js/cds-i18n.

const CAP = 'https://cap.cloud.sap/docs/';
const G = `${CAP}guides/uis/i18n`;
const R = `${CAP}node.js/cds-i18n`;

const JS = `srv.before ('submitOrder', async req => {
  let { book:id, quantity } = req.data
  let {stock} = await SELECT \`stock\` .from (Books,id)
  if (stock < quantity)
    req.reject (409, 'ORDER_EXCEEDS_STOCK', { stock, quantity })
})`;
const CDS = `annotate CatalogService.Books with @title: '{i18n>Book}'`;
const FILES0 = `# messages.properties
ORDER_EXCEEDS_STOCK = The order of {quantity} books exceeds available stock {stock}

# messages_de.properties
ORDER_EXCEEDS_STOCK = Die Bestellung von {quantity} Büchern übersteigt den Bestand {stock}

# i18n.properties
Book = Book
Books = Books
foo = Foo

# i18n_de.properties
Book = Buch
Books = Bücher`;

const PRESERVED = ['zh_CN', 'zh_HK', 'zh_TW', 'en_GB', 'fr_CA', 'pt_PT', 'es_CO', 'es_MX'];
const SAPLANG = { '1Q': 'en_US_x_saptrc', '2Q': 'en_US_x_sappsd', '3Q': 'en_US_x_saprigi' };
const ARGS = { quantity: 12, stock: 11 };

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'Whoever calls the service. The browser says which languages the user prefers, in the <code>Accept-Language</code> header, or the URL carries a <code>sap-locale</code> parameter.',
      like: 'A traveller at a hotel desk who says which language they speak.' } },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'Node.js runtime', grow: 2.6,
    info: { what: 'The CAP runtime serving your service. On each request it works out the user\'s locale, and uses it whenever a text is needed: an error message, or a label in <code>$metadata</code>.',
      like: 'A hotel desk that answers each guest in their language, from a binder of prepared phrases.',
      capire: 'Upon incoming requests at runtime, the user\'s preferred language is determined as follows:', href: `${G}#user-locale` },
    stations: [
      { id: 'locale', title: 'locale', code: 'sap-locale, Accept-Language', does: 'Reads the preferred language',
        info: { what: 'CAP reads the preferred language from the first of: the <code>sap-locale</code> URL parameter, the <code>sap-language</code> parameter (only <code>1Q</code>, <code>2Q</code> or <code>3Q</code>), or the first entry of the <code>Accept-Language</code> header.',
          like: 'The desk clerk listening for the first language the guest mentions.',
          capire: 'The value of the <code>sap-locale</code> URL parameter, if present.', href: `${G}#user-locale` } },
      { id: 'norm', title: 'normalize', code: 'de_CH → de', does: 'Narrows it to a normalized locale',
        info: { what: 'Most locales are narrowed to their main language code, so <code>en_US</code> becomes <code>en</code>. A short list of locales is kept as is, for example <code>en_GB</code> or <code>zh_TW</code>. Hyphens become underscores.',
          like: 'Treating "Swiss German" and "Austrian German" as German, so one translation serves both.',
          capire: 'To reduce the number of required translations, most determined locales are normalized by narrowing them to their main language codes only, for example, <code>en_US</code>, <code>en_CA</code>, <code>en_AU</code> → <code>en</code>, except for these preserved language codes', href: `${G}#normalized-locales` } },
      { id: 'use', title: 'needs a text', code: 'req.reject, {i18n>…}', does: 'Asks for a text by its key',
        info: { what: 'Your code or the framework asks for a text by key. <code>req.reject (409, \'ORDER_EXCEEDS_STOCK\', …)</code> looks it up in <code>cds.i18n.messages</code>; <code>{i18n>Book}</code> in an annotation is looked up in <code>cds.i18n.labels</code> when <code>$metadata</code> is generated.',
          like: 'Asking the binder for phrase number 7, instead of writing the sentence out each time.',
          capire: 'The latter, that is <code>cds.i18n.messages</code>, is used automatically for all error or notification messages created through <code>req.reject/error/info/warn(...)</code>, which includes all framework-created error messages, like input validation errors, as well as custom errors.', href: `${R}#localized-messages` } },
    ] },
  { id: 'db', kind: 'db', title: 'cds.i18n', sub: 'bundle', grow: 1.6, min: 270, inCaption: 'Key and locale in', outCaption: 'Text out',
    info: { what: 'The i18n bundle. <code>.at(key, locale)</code> looks a text up in the requested locale first, then in the default language, then in the default fallback file without a language suffix.',
      like: 'A phrase binder with one tab per language, and a master tab at the back.',
      capire: 'This is the central method to look up localized texts for given keys and locales, with <code>at</code> and <code>for</code> being synonyms.', href: `${R}#at-key-` },
    table: { name: '_i18n/', key: 'file', columns: ['file', 'text'], rows: [],
      info: { what: 'The files this lookup checks, in order: the requested language, the default language, then the default fallback. The lit row is the one that answered.',
        like: 'The tabs of the binder the clerk flips through.', capire: 'The <em>default fallback</em> bundle (that is, <em>i18n.properties</em>), then ...', href: `${G}#merging-algorithm` } } },
];

/* ----- the mechanism, as capire describes it ----- */
function parseFiles(text) {
  const files = {};
  let cur = null;
  String(text).split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const h = line.match(/^#\s*([\w.]+\.properties)\s*$/);
    if (h) { cur = h[1]; files[cur] = files[cur] || {}; return; }
    if (line.startsWith('#')) return;
    if (!cur) throw new LabError(`Line ${i + 1}: start each file with a header line like "# messages_fr.properties".`);
    const m = line.match(/^([^=\s]+)\s*=\s*(.*)$/);
    if (!m) throw new LabError(`Line ${i + 1}: write entries as "KEY = text".`);
    files[cur][m[1]] = m[2];
  });
  Object.keys(files).forEach((f) => {
    if (!/^(messages|i18n)(_[A-Za-z]{2,3}(_[A-Za-z0-9]+)*)?\.properties$/.test(f)) throw new LabError(`"${f}": this simulation knows the bundles messages and i18n, like messages_de.properties or i18n.properties.`);
    if (/-/.test(f)) throw new LabError('Use underscores in file names, for example i18n_en_GB.properties.');
  });
  return files;
}

function determine({ sapLocale, sapLanguage, accept }) {
  if (String(sapLocale).trim()) return { raw: String(sapLocale).trim(), from: 'sap-locale' };
  const sl = String(sapLanguage).trim();
  if (SAPLANG[sl]) return { raw: SAPLANG[sl], from: 'sap-language', special: true };
  const first = String(accept).split(',')[0].split(';')[0].trim();
  if (first) return { raw: first, from: 'Accept-Language', ignored: sl ? sl : null };
  throw new LabError('Give a sap-locale, a sap-language of 1Q, 2Q or 3Q, or an Accept-Language header. What happens without any of them isn\'t shown here.');
}

function normalize(raw, preserved, special) {
  if (special) return { loc: raw, kept: true };
  if (!/^[A-Za-z]{2,3}([-_][A-Za-z0-9]+)*$/.test(raw)) throw new LabError(`"${raw}" doesn't look like a locale. Use one like de, de-CH or en_GB.`);
  const parts = raw.split(/[-_]/);
  const full = [parts[0].toLowerCase(), ...parts.slice(1).map((p) => (p.length === 2 ? p.toUpperCase() : p))].join('_');
  if (preserved.includes(full)) return { loc: full, kept: true, full };
  return { loc: parts[0].toLowerCase(), kept: false, full };
}

function lookup(files, base, key, loc, def) {
  const chain = [];
  const push = (f, role) => { if (!chain.some((c) => c.file === f)) chain.push({ file: f, role }); };
  push(`${base}_${loc}.properties`, 'requested');
  push(`${base}_${def}.properties`, 'default language');
  push(`${base}.properties`, 'default fallback');
  let hit = null;
  chain.forEach((c) => {
    const f = files[c.file];
    c.text = !f ? '(no file)' : f[key] === undefined ? '(no entry)' : f[key];
    if (!hit && f && f[key] !== undefined) hit = c;
  });
  return { chain, hit };
}

const fill = (t, args) => t.replace(/\{(\w+)\}/g, (m, k) => (k in args ? String(args[k]) : m));

function simulate(o) {
  const preserved = String(o.preserved).split(',').map((s) => s.trim()).filter(Boolean);
  const def = String(o.def).trim();
  if (!/^[a-z]{2,3}(_[A-Za-z0-9]+)*$/.test(def)) throw new LabError('Give the default language as a locale code with underscores, like en or fr.');
  const files = parseFiles(o.files);
  const isMsg = o.key === 'ORDER_EXCEEDS_STOCK';
  const base = isMsg ? 'messages' : 'i18n';
  const d = determine(o);
  const n = normalize(d.raw, preserved, d.special);
  const { chain, hit } = lookup(files, base, o.key, n.loc, def);
  if (!hit) throw new LabError(`No file in the chain has ${o.key}. What CAP returns then isn't shown on capire, so the picture stops here.`);
  const text = isMsg ? fill(hit.text, ARGS) : hit.text;
  const rows = chain.map((c) => ({ file: c.file, text: c.text }));
  const q = String(o.sapLocale).trim() ? `?sap-locale=${String(o.sapLocale).trim()}` : String(o.sapLanguage).trim() ? `?sap-language=${String(o.sapLanguage).trim()}` : '';
  const head = String(o.accept).trim() ? [`Accept-Language: ${String(o.accept).trim()}`] : [];
  const reqTok = isMsg
    ? { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: [`POST …/submitOrder${q}`, ...head, '{ "book": 207, "quantity": 12 }'] }
    : { title: 'HTTP request', meta: 'GET', pill: 'GET $metadata', lines: [`GET …/catalog/$metadata${q}`, ...head] };
  const g = { user: { ...reqTok, title: 'Sent' } };
  const steps = [];
  steps.push({ at: 'user', token: reqTok, tables: { db: { rows: [], empty: 'No lookup yet' } }, file: isMsg ? 'js' : 'cds', code: [],
    cap: isMsg ? `The browser calls <code>submitOrder</code> for 12 copies of a book with stock 11${head.length ? `, with <code>${esc(head[0])}</code>` : ''}${q ? ` and <code>${esc(q)}</code> in the URL` : ''}.` : `A Fiori app fetches <code>$metadata</code>${head.length ? ` with <code>${esc(head[0])}</code>` : ''}${q ? ` and <code>${esc(q)}</code>` : ''}.`,
    simple: isMsg ? 'The browser asks to order 12 books, but only 11 are in stock.' : 'The app asks the service to describe itself, labels included.' });
  steps.push({ at: 'locale', token: { title: 'preferred language', meta: d.from, pill: d.raw, lines: [['from', d.from], ['value', d.raw], ...(d.ignored ? [['ignored', `sap-language=${d.ignored}`]] : [])], em: [1] }, ghosts: g, notes: { locale: `From ${d.from}` }, tables: { db: { rows: [], empty: 'No lookup yet' } }, code: [],
    cap: d.from === 'sap-locale' ? `The <code>sap-locale</code> URL parameter is present, so it wins: <code>${esc(d.raw)}</code>${head.length ? '. The header isn\'t used' : ''}.` : d.from === 'sap-language' ? `There is no <code>sap-locale</code>, and <code>sap-language=${esc(o.sapLanguage)}</code> is one of <code>1Q</code>, <code>2Q</code>, <code>3Q</code>, so it gives <code>${esc(d.raw)}</code>.` : `No <code>sap-locale</code>${d.ignored ? `, and <code>sap-language=${esc(d.ignored)}</code> only counts for <code>1Q</code>, <code>2Q</code> or <code>3Q</code>` : ''}, so CAP takes the first entry of <code>Accept-Language</code>: <code>${esc(d.raw)}</code>.`,
    simple: `The service picks the language to use: ${d.raw}.` });
  steps.push({ at: 'norm', token: { title: 'locale', meta: n.kept ? 'preserved' : 'narrowed', pill: n.loc, lines: [['in', d.raw], ['out', n.loc]], em: [1] }, ghosts: g, notes: { norm: n.kept ? 'Kept as is' : `Narrowed to ${n.loc}` }, tables: { db: { rows: [], empty: 'No lookup yet' } }, code: [],
    cap: d.special ? `<code>${esc(n.loc)}</code> is one of the preserved SAP language codes, so it stays.` : n.kept ? `<code>${esc(n.full)}</code> is in the list of preserved locales, so it stays as is${n.full !== d.raw ? ', with an underscore instead of a hyphen' : ''}.` : `<code>${esc(n.full)}</code> isn't a preserved locale, so it is narrowed to its main language code: <code>${esc(n.loc)}</code>.`,
    simple: n.kept ? `${n.loc} is on the short list of kept locales, so it stays.` : `${d.raw} is narrowed down to plain ${n.loc}.` });
  steps.push({ at: 'use', token: isMsg ? { title: 'req.reject', meta: '409', pill: 'ORDER_EXCEEDS_STOCK', lines: [['code', '409'], ['key', "'ORDER_EXCEEDS_STOCK'"], ['args', '{ stock: 11, quantity: 12 }']], em: [1] } : { title: 'annotation', meta: '@title', pill: `{i18n>${o.key}}`, lines: [['value', `'{i18n>${o.key}}'`], ['bundle', 'cds.i18n.labels']], em: [0] },
    ghosts: g, notes: { use: isMsg ? 'Rejects with a key' : 'Needs a label' }, tables: { db: { rows: [], empty: 'No lookup yet' } }, file: isMsg ? 'js' : 'cds', code: isMsg ? ['req.reject'] : ['{i18n>Book}'],
    cap: isMsg ? 'Stock 11 is below 12, so the handler calls <code>req.reject (409, \'ORDER_EXCEEDS_STOCK\', { stock, quantity })</code>. The key refers to an entry in <code>messages</code> files.' : `Generating <code>$metadata</code>, CAP finds <code>{i18n>${esc(o.key)}}</code> and looks the key up in <code>cds.i18n.labels</code>.`,
    simple: isMsg ? 'The order is too big, so the code says "use the message called ORDER_EXCEEDS_STOCK".' : `The model says "use the label called ${o.key}".` });
  steps.push({ at: 'db', token: { title: `${base}.at()`, meta: n.loc, pill: `at(${o.key})`, lines: [['key', o.key], ['locale', n.loc], ['found in', hit.file]], em: [2] }, ghosts: g, active: ['use'],
    notes: { use: 'Waits for the text' }, tables: { db: { rows, hi: [hit.file], struck: [] } }, file: 'files', code: [`# ${hit.file}`],
    cap: hit.role === 'requested' ? `<code>${esc(hit.file)}</code> has the key, so the requested language answers.` : `${chain.filter((c) => c !== hit && chain.indexOf(c) < chain.indexOf(hit)).map((c) => `<code>${esc(c.file)}</code> ${c.text === '(no file)' ? 'doesn\'t exist' : 'has no entry'}`).join(', ')}, so the lookup falls back to the ${hit.role}: <code>${esc(hit.file)}</code>.`,
    simple: hit.role === 'requested' ? `The ${n.loc} file has the text.` : `There is no ${n.loc} text, so the next file down answers.` });
  steps.push({ at: 'db:back', token: { title: 'text', meta: hit.file, pill: 'text', lines: [text] }, ghosts: g, active: ['use'], tables: { db: { rows, hi: [hit.file] } }, file: 'files', code: [`# ${hit.file}`],
    cap: isMsg ? 'The <code>{quantity}</code> and <code>{stock}</code> placeholders are filled from the arguments.' : 'The label text comes back.', simple: 'The text comes back, ready to use.' });
  const res = isMsg
    ? { title: 'HTTP response', meta: '409 Conflict', pill: '409', lines: ['{ "error": {', '  "code": "ORDER_EXCEEDS_STOCK",', `  "message": "${text}"`, '} }'], em: [2] }
    : { title: 'HTTP response', meta: '200 OK', pill: '$metadata', lines: ['…Books…', ['title label', text]], em: [1] };
  steps.push({ at: 'user:back', token: res, ghosts: g, tables: { db: { rows, hi: [hit.file] } }, file: 'files', code: [],
    cap: isMsg ? `The user gets the error message from <code>${esc(hit.file)}</code>.` : `<code>$metadata</code> carries the label <code>${esc(text)}</code>.`,
    simple: `The user reads: "${text}".` });
  return { steps, outcome: `Text from ${hit.file}`, files: { files: o.files }, summary: `Locale ${n.loc}.` };
}

const DEF = { key: 'ORDER_EXCEEDS_STOCK', sapLocale: '', sapLanguage: '', accept: 'de-CH,de;q=0.9,en;q=0.8', files: FILES0, def: 'en', preserved: PRESERVED.join(', ') };
const SC = {
  dech: { accept: 'de-CH,de;q=0.9,en;q=0.8' },
  saplocale: { accept: 'de', sapLocale: 'fr' },
  tw: { accept: 'zh-TW' },
  label: { key: 'Book', accept: 'de-DE' },
};
const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate({ ...DEF, ...v }).steps]));

const PRESETS = [
  { label: 'Accept-Language de-CH', values: {}, expect: 'Text from messages_de.properties', note: '<code>de_CH</code> isn\'t preserved, so it is narrowed to <code>de</code>.' },
  { label: 'sap-locale=fr, header de', values: SC.saplocale, expect: 'Text from messages.properties', note: 'The URL parameter wins. There is no French text and no <code>messages_en</code>, so the default fallback answers.' },
  { label: 'sap-language=fr is ignored', values: { accept: 'de', sapLanguage: 'fr' }, expect: 'Text from messages_de.properties', note: '<code>sap-language</code> only counts when it is <code>1Q</code>, <code>2Q</code> or <code>3Q</code>.' },
  { label: 'sap-language=2Q', values: { accept: 'de', sapLanguage: '2Q' }, expect: 'Text from messages.properties', note: '<code>2Q</code> stands for <code>en_US_x_sappsd</code>, SAP pseudo translations.' },
  { label: 'en-GB is preserved', values: { accept: 'en-GB' }, expect: 'Text from messages.properties', note: '<code>en_GB</code> stays as is. With no file for it and none for <code>en</code>, the fallback answers.' },
  { label: 'Label Book in de-DE', values: SC.label, expect: 'Text from i18n_de.properties', note: 'Labels come from the <code>i18n</code> files.' },
  { label: 'Label foo in de', values: { key: 'foo', accept: 'de' }, expect: 'Text from i18n.properties', note: '<code>i18n_de</code> has no <code>foo</code>, so the default fallback bundle answers.' },
];

const CHALLENGES = [
  { id: 'i18n-fr', title: 'Answer the French user in French',
    task: 'A user sends <code>?sap-locale=fr</code> and reads English. Make them read the order message from a French file, without changing the request.',
    start: SC.saplocale, outcome: 'Text from messages_fr.properties',
    check: (v) => (String(v.sapLocale).trim() === 'fr' ? true : 'Keep sap-locale=fr: change the files, not the request.'),
    hint: 'The requested file comes first. Which file would that be for fr?',
    solution: { ...SC.saplocale, files: `${FILES0}\n\n# messages_fr.properties\nORDER_EXCEEDS_STOCK = La commande de {quantity} livres dépasse le stock disponible {stock}` },
    done: 'The lookup tries <code>messages_fr.properties</code> first. With the key in it, French answers. The text is a sample translation.' },
  { id: 'i18n-ptbr', title: 'Keep Brazilian Portuguese apart',
    task: 'There is a <code>messages_pt_BR.properties</code> file, but a user with <code>Accept-Language: pt-BR</code> still reads English. Make that file answer, without changing the request or the files.',
    start: { accept: 'pt-BR', files: `${FILES0}\n\n# messages_pt_BR.properties\nORDER_EXCEEDS_STOCK = O pedido de {quantity} livros excede o estoque disponível {stock}` }, outcome: 'Text from messages_pt_BR.properties',
    check: (v) => (/pt-BR/i.test(v.accept) && /messages_pt_BR/.test(v.files) ? true : 'Keep the request and the pt_BR file as they are.'),
    hint: 'pt_BR isn\'t in the default list of preserved locales, so it is narrowed to pt.',
    solution: { accept: 'pt-BR', files: `${FILES0}\n\n# messages_pt_BR.properties\nORDER_EXCEEDS_STOCK = O pedido de {quantity} livros excede o estoque disponível {stock}`, preserved: 'en_GB, fr_CA, pt_PT, pt_BR, zh_CN, zh_HK, zh_TW' },
    done: 'This is capire\'s own example for <code>cds.i18n.preserved_locales</code>: remove <code>es_CO</code> and <code>es_MX</code>, add <code>pt_BR</code>. Make sure there are translations for every preserved locale.' },
  { id: 'i18n-default', title: 'Fall back to French instead of English',
    task: 'A Spanish user (<code>Accept-Language: es</code>) gets English. There is a French file. Make the Spanish user get the French text, without touching the request or the files.',
    start: { accept: 'es', files: `${FILES0}\n\n# messages_fr.properties\nORDER_EXCEEDS_STOCK = La commande de {quantity} livres dépasse le stock disponible {stock}` }, outcome: 'Text from messages_fr.properties',
    check: (v) => (v.accept.trim() === 'es' && /messages_fr/.test(v.files) ? true : 'Keep Accept-Language: es and the French file.'),
    hint: 'The second file in the chain is the default language.',
    solution: { accept: 'es', files: `${FILES0}\n\n# messages_fr.properties\nORDER_EXCEEDS_STOCK = La commande de {quantity} livres dépasse le stock disponible {stock}`, def: 'fr' },
    done: '<code>cds.i18n.default_language</code> sets the first-level fallback. capire warns not to switch it without proper evaluation: it affects reuse packages and CAP\'s own bundles too.' },
];

export function mountI18n(stage) {
  return runStage(stage, {
    ns: 'in', actors: ACTORS, label: 'A text looked up in the user\'s language', name: 'Localization flow', first: 'dech', S,
    files: [
      { id: 'js', label: 'srv/cat-service.js', lang: 'js', code: JS },
      { id: 'cds', label: 'app/fiori-annotations.cds', lang: 'cds', code: CDS },
      { id: 'files', label: '_i18n/', lang: 'text', code: FILES0 },
    ],
    lab: {
      summary: 'Change the language, the files and the config',
      intro: 'Set what the request carries, edit the <code>_i18n</code> files (each starts with a <code># file.properties</code> line), then run it. The flow shows which file answers.',
      fields: [
        { id: 'key', label: 'Text to look up', type: 'select', options: [['ORDER_EXCEEDS_STOCK', 'Message ORDER_EXCEEDS_STOCK'], ['Book', 'Label Book'], ['Books', 'Label Books'], ['foo', 'Label foo']] },
        { id: 'accept', label: 'Accept-Language header', type: 'text', hint: 'For example de-CH,de;q=0.9 or en-GB' },
        { id: 'sapLocale', label: 'sap-locale URL parameter', type: 'text', hint: 'Leave empty if none' },
        { id: 'sapLanguage', label: 'sap-language URL parameter', type: 'text', hint: 'Counts only as 1Q, 2Q or 3Q' },
        { id: 'files', label: '_i18n files', type: 'textarea', rows: 9, wide: true, hint: '# messages_fr.properties starts a file; KEY = text adds an entry' },
        { id: 'def', label: 'cds.i18n.default_language', type: 'text' },
        { id: 'preserved', label: 'cds.i18n.preserved_locales', type: 'text', wide: true, hint: 'Comma-separated' },
      ],
      defaults: DEF, presets: PRESETS, challenges: CHALLENGES,
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'A request has <code>?sap-locale=fr</code> and <code>Accept-Language: de</code>. Which locale is used?', options: ['de', 'fr', 'en'], answer: 1,
        why: 'The value of the <code>sap-locale</code> URL parameter comes first, before the <code>Accept-Language</code> header.' },
      { q: 'What does <code>de-CH</code> become with the default settings?', options: ['de_CH', 'de', 'en'], answer: 1,
        why: 'Most locales are narrowed to their main language code. <code>de_CH</code> isn\'t one of the preserved locales.' },
      { q: 'There is no <code>messages_fr.properties</code>. Where does a French user\'s message come from?', options: ['Nowhere, it fails', 'The default language file, then messages.properties', 'A random file'], answer: 1,
        why: 'The bundle\'s <code>.defaults</code> (the default language) are the first-level fallback, and the file without a language suffix is the second.' },
      { q: 'Which bundle holds the texts for <code>{i18n>Book}</code> in a Fiori annotation?', options: ['cds.i18n.messages', 'cds.i18n.labels'], answer: 1,
        why: '<code>cds.i18n.labels</code> is used automatically when generating <code>$metadata</code> to look up translations for <code>{i18n>...}</code> placeholders.' },
    ],
    quizHref: G,
  });
}
