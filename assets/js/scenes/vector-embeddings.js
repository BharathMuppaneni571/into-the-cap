// Scene: vector embeddings in the database. A stored calculated element fills
// Incidents.embedding on write; a query compares the embedding of a question with
// cosine_similarity (or l2distance) and returns the close rows. Model, functions, the
// SQLite emulation and PostgreSQL support follow capire (guides/ai/embeddings).
// Semantic vectors here are a toy model with five meanings, labelled as such on the page;
// the SQLite emulation is computed for real as character-trigram hash vectors.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const EM = 'https://cap.cloud.sap/docs/guides/ai/embeddings';
const MODEL = 'SAP_GXY.20250407';

const SCHEMA = `extend Incidents with {
  embedding : Vector = vector_embedding(
    'Title: ' || title || ', Summary: ' || summary,
    'DOCUMENT', 'SAP_GXY.20250407'
  ) stored;
}`;

const queryFor = (o = {}) => {
  const fn = o.fn === 'l2distance' ? 'l2distance' : 'cosine_similarity';
  const op = fn === 'l2distance' ? '<' : '>';
  return `const question = '${String(o.q ?? '').replace(/'/g, "\\'")}'
const incidents = await SELECT.from\`Incidents\`
  .where\`${fn} (embedding,
    vector_embedding (\${question}, 'QUERY', '${MODEL}')
  ) ${op} ${o.t ?? 0.75}\``;
};

const INSTALL = `npm add -D \\
  @cap-js/ai \\
  @cap-js/sqlite \\
  @huggingface/hub \\
  @huggingface/tokenizers \\
  onnxruntime-node`;

const INC = [
  { ID: 1, title: 'Solar inverter overheating', summary: 'Inverter of the rooftop PV array shuts down at noon' },
  { ID: 2, title: 'Inverter fault after storm', summary: 'Solar park inverter tripped, fuse replaced' },
  { ID: 3, title: 'Wind turbine gearbox noise', summary: 'Gearbox bearing worn, replaced' },
  { ID: 4, title: 'Roof leak in warehouse', summary: 'Water dripping near the panels on the roof' },
  { ID: 5, title: 'Printer offline', summary: 'Office printer lost its network connection' },
];
const NEW = { ID: 6, title: 'PV panel cracked', summary: 'Hail damaged a solar panel' };

/* ----- the toy semantic model: five meanings ----- */
const DIMS = ['solar', 'power', 'wind', 'building', 'IT'];
const VOCAB = {
  solar: [1, 0, 0, 0, 0], pv: [1, 0, 0, 0, 0], photovoltaic: [1, 0, 0, 0, 0], sun: [0.8, 0, 0, 0, 0], panel: [0.7, 0, 0, 0.2, 0], panels: [0.7, 0, 0, 0.2, 0], array: [0.5, 0.2, 0, 0, 0],
  inverter: [0.4, 1, 0, 0, 0], inverters: [0.4, 1, 0, 0, 0], fuse: [0, 0.8, 0, 0, 0], power: [0.1, 0.9, 0.1, 0, 0], electric: [0, 0.9, 0, 0, 0], electrical: [0, 0.9, 0, 0, 0], voltage: [0, 1, 0, 0, 0], tripped: [0, 0.6, 0, 0, 0], overheating: [0, 0.5, 0, 0, 0.1], outage: [0, 0.8, 0, 0.1, 0.1],
  wind: [0, 0.1, 1, 0, 0], turbine: [0, 0.2, 1, 0, 0], turbines: [0, 0.2, 1, 0, 0], gearbox: [0, 0, 0.8, 0, 0], blade: [0, 0, 0.9, 0, 0], bearing: [0, 0, 0.6, 0, 0],
  roof: [0.1, 0, 0, 1, 0], leak: [0, 0, 0, 0.9, 0], water: [0, 0, 0, 0.8, 0], warehouse: [0, 0, 0, 0.8, 0], window: [0, 0, 0, 1, 0], door: [0, 0, 0, 1, 0], hail: [0.1, 0, 0, 0.6, 0], storm: [0, 0.2, 0.3, 0.4, 0],
  printer: [0, 0, 0, 0, 1], network: [0, 0, 0, 0, 0.9], laptop: [0, 0, 0, 0, 1], wifi: [0, 0, 0, 0, 0.9], email: [0, 0, 0, 0, 0.9], offline: [0, 0.1, 0, 0, 0.7], password: [0, 0, 0, 0, 1],
};
const words = (t) => String(t).toLowerCase().match(/[a-z]+/g) || [];
const norm = (v) => { const l = Math.hypot(...v); return l ? v.map((x) => x / l) : v; };
function semantic(text) {
  const v = [0, 0, 0, 0, 0];
  words(text).forEach((w) => { const d = VOCAB[w]; if (d) d.forEach((x, i) => { v[i] += x; }); });
  return norm(v);
}
/* ----- the SQLite emulation: lexical character-trigram hash vectors ----- */
function lexical(text) {
  const v = new Array(256).fill(0);
  const s = ` ${String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  for (let i = 0; i + 3 <= s.length; i++) {
    let h = 2166136261;
    for (const ch of s.slice(i, i + 3)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    v[h % 256] += 1;
  }
  return norm(v);
}
const cos = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const l2 = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
const docText = (r) => `Title: ${r.title}, Summary: ${r.summary}`;
const short = (v, lex) => `[${v.slice(0, 3).map((x) => x.toFixed(2)).join(', ')}, …]${lex ? '' : ''}`;
const f2 = (x) => x.toFixed(2);

const DBS = {
  hana: { title: 'SAP HANA', sub: 'REAL_VECTOR, NLP model' },
  ai: { title: 'SQLite + @cap-js/ai', sub: 'local ONNX model' },
  sqlite: { title: 'SQLite', sub: 'emulated, lexical' },
  postgres: { title: 'PostgreSQL', sub: 'pgvector' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'srv/incidents.js', outCaption: 'Sends a query', inCaption: 'Gets the rows', grow: 1.1, min: 200,
    info: { what: 'Your service code. It writes incidents, and asks the database for incidents that are close in meaning to a user\'s question, for example to ground an LLM prompt with facts.',
      like: 'Asking a librarian for "books like this one" instead of an exact title.', href: `${EM}#query-for-similarity` } },
  { id: 'fn', kind: 'service', title: 'Vector functions', sub: 'run in the database', grow: 2.2,
    info: { what: 'Functions you use in CQL. Their behavior is based on the implementations from SAP HANA, and CAP supports them across all supported databases.',
      like: 'A translator that turns sentences into map coordinates, and a ruler that measures how far apart two points are.',
      capire: 'Use vector functions documented below in CQL statements to perform similarity searches and other operations on embeddings.', href: `${EM}#using-embeddings` },
    stations: [
      { id: 'embed', title: 'vector_embedding', code: "text, 'QUERY' | 'DOCUMENT'", does: 'Turns text into a vector',
        info: { what: 'Creates a vector embedding of a text with an embedding model. Rows are embedded as <code>DOCUMENT</code>, questions as <code>QUERY</code>.',
          like: 'Turning a sentence into a point on a map of meanings.',
          capire: 'Creates a vector embedding of the given <code>text</code> using the <code>embedding_model</code>.', code: 'function vector_embedding (text, text_type, embedding_model) => Vector', href: `${EM}#vector_embedding` } },
      { id: 'compare', title: 'compare', code: 'cosine_similarity, l2distance', lane: 'out', does: 'Keeps rows close to the question',
        info: { what: 'Compares two vectors. <code>cosine_similarity</code> is near 1 for a semantic match; <code>l2distance</code> is near 0. The <code>where</code> clause keeps rows past the threshold.',
          like: 'Measuring which points on the map are near yours.',
          capire: 'Computes the cosine of the angle between <code>vector1</code> and <code>vector2</code>, comparing the direction of the vectors. Both vectors must have the same dimension.', code: 'function cosine_similarity (vector1, vector2) => Double in [-1,1]\nfunction l2distance (vector1, vector2) => Double >= 0', href: `${EM}#cosine_similarity` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'Incidents', grow: 2, min: 320, inCaption: 'Vector in', outCaption: 'Rows out',
    info: { what: 'The database that stores the incidents with their <code>embedding</code> column. On SAP HANA, <code>cds.Vector</code> maps to <code>REAL_VECTOR</code>; on PostgreSQL to the native <code>vector</code> type of pgvector.', like: 'The archive of incident reports, each with its map coordinates pinned on.', href: `${EM}#sap-hana` },
    table: { name: 'Incidents', key: 'ID', columns: ['ID', 'title', 'embedding', 'score'], rows: INC.map((r) => ({ ...r, embedding: '…', score: '' })),
      info: { what: 'Incidents with an <code>embedding : Vector</code> element. <code>score</code> isn\'t a column: it shows what the compare function computes for each row during a query.', like: 'Index cards, each with a coordinate sticker, and a pencil note of how close it is to your question.' } } },
];

/* ----- the simulation ----- */
function simulate(o) {
  const q = String(o.q ?? '').trim();
  const t = o.t;
  if (t === '' || !Number.isFinite(t)) throw new LabError('Give the threshold a number, like 0.75.');
  const fn = o.fn;
  const steps = [];
  const lex = o.db === 'sqlite';
  const embedOf = (txt) => (lex ? lexical(txt) : semantic(txt));
  const rowsWith = (extra = {}) => INC.map((r) => ({ ...r, embedding: short(embedOf(docText(r))), score: '', ...(extra[r.ID] || {}) }));
  const T = (x = {}, rows = rowsWith()) => ({ db: { rows, ...x } });
  if (!q) throw new LabError('Type a question to search for.');
  const qTok = { title: 'SELECT', meta: 'Incidents', pill: 'SELECT', lines: [['where', `${fn} (embedding,`], ['', `vector_embedding (question, 'QUERY', …)`], ['', `) ${fn === 'l2distance' ? '<' : '>'} ${t}`], ['question', `'${q.length > 34 ? `${q.slice(0, 34)}…` : q}'`]] };
  steps.push({ at: 'app', token: qTok, tables: T(), file: 'js', code: ['const question', `${fn === 'l2distance' ? 'l2distance' : 'cosine_similarity'} (embedding`],
    cap: 'Your code asks for incidents whose embedding is close to the embedding of a question.', simple: 'Your code asks: which incidents are about the same thing as this question?' });
  const g = { app: { title: 'SELECT', meta: 'sent' } };
  if (o.db === 'postgres') {
    steps.push({ at: 'embed', token: { title: 'vector_embedding', meta: 'PostgreSQL', pill: 'embed', lines: ['no built-in', 'implementation'] }, ghosts: g, notes: { embed: 'Not built in' }, tables: T({}, INC.map((r) => ({ ...r, embedding: '…', score: '' }))), file: 'js', code: ["vector_embedding (${question}"],
      cap: 'On PostgreSQL, CAP provides no built-in <code>vector_embedding</code> implementation. Compute embeddings in your application layer, or define your own <code>vector_embedding</code> database function.',
      simple: 'This database has no ready-made translator from text to vectors.' });
    steps.push({ at: 'app:back', route: 'direct', token: { title: 'not supported', meta: 'PostgreSQL', pill: 'error', lines: ['vector_embedding is', 'not supported on', 'PostgreSQL'] }, ghosts: g, dim: ['compare'], notes: { compare: 'Not run' }, tables: T({}, INC.map((r) => ({ ...r, embedding: '…', score: '' }))), file: 'js', code: [],
      cap: 'The query can\'t run as written. capire doesn\'t give the exact error, so the picture only says it isn\'t supported.', simple: 'The question can\'t be answered this way here.' });
    return { steps, outcome: 'Not supported on PostgreSQL', tone: 'fail', code: queryFor(o) };
  }
  const qv = embedOf(q);
  if (!lex && qv.every((x) => x === 0)) throw new LabError(`The toy model in this simulation only knows words about ${DIMS.join(', ')}, such as solar, inverter, wind, turbine, roof, leak, printer, network. A real embedding model understands any text.`);
  steps.push({ at: 'embed', token: { title: 'vector_embedding', meta: lex ? 'lexical hash' : 'QUERY', pill: 'embed', lines: [['text_type', "'QUERY'"], ['model', o.db === 'ai' ? 'local model (name ignored)' : lex ? 'emulated (name ignored)' : `'${MODEL}'`], ['vector', short(qv)]] }, ghosts: g, notes: { embed: lex ? 'Character hashes' : 'Embeds the question' }, tables: T(), file: 'js', code: ["vector_embedding (${question}, 'QUERY'"],
    cap: lex ? 'On SQLite, <code>vector_embedding</code> is emulated using lexical character-hash vectors by default. These capture surface (character-n-gram) overlap, not meaning.'
      : o.db === 'ai' ? 'With <code>@cap-js/ai</code>, SQLite generates semantic embeddings locally. On SQLite the model-name argument is ignored and the locally configured model is used.'
        : `SAP HANA computes the embedding of the question with the <code>${MODEL}</code> model from its NLP extension.`,
    simple: lex ? 'The question is turned into numbers by its letters, not its meaning.' : 'The question is turned into a point on the map of meanings.' });
  const scored = INC.map((r) => { const v = embedOf(docText(r)); const s = fn === 'l2distance' ? l2(v, qv) : cos(v, qv); return { r, s }; });
  const keep = scored.filter(({ s }) => (fn === 'l2distance' ? s < t : s > t));
  const scoreRows = rowsWith(Object.fromEntries(scored.map(({ r, s }) => [r.ID, { score: f2(s) }])));
  steps.push({ at: 'db', token: { title: fn, meta: 'per row', pill: fn === 'l2distance' ? 'l2' : 'cosine', lines: scored.map(({ r, s }) => `${r.ID}  ${f2(s)}`) }, ghosts: g, active: ['embed'], tables: T({ hi: keep.map((x) => x.r.ID), cells: Object.fromEntries(scored.map(({ r }) => [r.ID, ['score']])) }, scoreRows), file: 'js', code: [`${fn === 'l2distance' ? 'l2distance' : 'cosine_similarity'} (embedding`],
    cap: `Each row's stored embedding is compared with the question's: ${fn === 'l2distance' ? 'the closer the result to 0, the higher the semantic similarity' : 'with modern embedding models, the result is between 0 (no similarity) and 1 (semantic match)'}.${lex ? ' Here the scores only reflect shared letter groups.' : ''}`,
    simple: 'Every incident gets a score for how close it is to the question.' });
  steps.push({ at: 'db:back', token: { title: 'scores', meta: `${scored.length} rows`, pill: 'scores', lines: scored.map(({ r, s }) => `${r.ID}  ${f2(s)}`) }, ghosts: g, active: ['compare'], tables: T({}, scoreRows), file: 'js', code: [],
    cap: 'The scores come back to the comparison in the <code>where</code> clause.', simple: 'The scores are checked against the limit.' });
  const n = keep.length;
  steps.push({ at: 'compare', token: { title: 'where', meta: `${fn === 'l2distance' ? '<' : '>'} ${t}`, pill: `${n} kept`, lines: n ? keep.map(({ r, s }) => `${r.ID}  ${f2(s)}  ${r.title}`) : ['(none pass)'], em: [] }, ghosts: g, notes: { compare: `${n} of 5 pass` }, tables: T({ hi: keep.map((x) => x.r.ID) }, scoreRows), file: 'js', code: [`) ${fn === 'l2distance' ? '<' : '>'} `],
    cap: `${n ? `${n} row${n === 1 ? '' : 's'} ${fn === 'l2distance' ? 'are closer than' : 'score above'} ${t}` : `No row ${fn === 'l2distance' ? 'is closer than' : 'scores above'} ${t}`}.`, simple: n ? 'Only the close ones are kept.' : 'None is close enough.' });
  steps.push({ at: 'app:back', token: { title: 'incidents', meta: `${n} row${n === 1 ? '' : 's'}`, pill: `${n} rows`, lines: n ? keep.map(({ r }) => `${r.ID}  ${r.title}`) : ['[]'] }, ghosts: g, notes: { compare: `${n} of 5 pass` }, tables: T({}, scoreRows), file: 'js', code: [],
    cap: n ? 'Your code gets the matching incidents, ready to enhance an LLM prompt with factual context (grounding).' : 'Your code gets an empty result.', simple: n ? 'Your code gets the incidents that match the question.' : 'Your code gets nothing back.' });
  return { steps, outcome: `${n} incident${n === 1 ? '' : 's'}`, tone: n ? 'ok' : 'fail', code: queryFor(o), ids: keep.map((x) => x.r.ID) };
}

function insertSteps() {
  const v = semantic(docText(NEW));
  const rows = [...INC.map((r) => ({ ...r, embedding: short(semantic(docText(r))), score: '' })), { ...NEW, embedding: short(v), score: '' }];
  const g = { app: { title: 'INSERT', meta: 'sent' } };
  return [
    { at: 'app', token: { title: 'INSERT', meta: 'Incidents', pill: 'INSERT', lines: [['title', `'${NEW.title}'`], ['summary', `'${NEW.summary}'`]] }, tables: { db: { rows: rows.slice(0, 5) } }, file: 'cds', code: ['extend Incidents with'],
      cap: 'Your code creates a new incident. It doesn\'t send an embedding: the model has a stored calculated element for it.', simple: 'Your code adds a new incident report.' },
    { at: 'embed', token: { title: 'vector_embedding', meta: 'DOCUMENT', pill: 'embed', lines: [['text', `'Title: ${NEW.title}, …'`], ['text_type', "'DOCUMENT'"], ['vector', short(v)]] }, ghosts: g, notes: { embed: 'Embeds the new row', compare: 'Not used on write' }, tables: { db: { rows: rows.slice(0, 5) } }, file: 'cds', code: ["'Title: ' || title", "'DOCUMENT', 'SAP_GXY.20250407'"],
      cap: 'Using <code>stored</code> calculated elements ensures that the embedding is persisted in the database, and recalculated whenever the source data changes through <em>CREATE</em> or <em>UPDATE</em> operations.', simple: 'The database works out the new report\'s point on the map.' },
    { at: 'db', token: { title: 'row', meta: 'stored', pill: 'row', lines: [`6  ${NEW.title}`, `embedding ${short(v)}`] }, ghosts: g, active: ['embed'], tables: { db: { rows, fresh: [6] } }, file: 'cds', code: [') stored;'],
      cap: 'The row is stored together with its embedding.', simple: 'The new report is saved with its coordinates.' },
    { at: 'db:back', token: { title: 'result', meta: 'created', pill: 'created', lines: ['1 row inserted'] }, ghosts: g, tables: { db: { rows } }, file: 'cds', code: [],
      cap: 'The insert is done.', simple: 'Saved.' },
    { at: 'app:back', token: { title: 'result', meta: 'created', pill: 'created', lines: ['{ ID: 6, … }'] }, ghosts: g, tables: { db: { rows } }, file: 'cds', code: [],
      cap: 'Incident 6 can now be found by similarity, with no extra code.', simple: 'The new report can now be found by meaning.' },
  ];
}

const QUESTION = 'Fetch incidents with solar inverters. How were they resolved?';
const DEF = { q: QUESTION, db: 'hana', fn: 'cosine_similarity', t: 0.75 };
const PRESETS = [
  { label: 'capire\'s question on SAP HANA', values: {}, expect: '2 incidents', note: 'Both inverter incidents score above 0.75.' },
  { label: 'Same on SQLite with @cap-js/ai', values: { db: 'ai' }, expect: '2 incidents', note: 'The same query runs unchanged on SAP HANA and SQLite.' },
  { label: 'Same on SQLite, emulated', values: { db: 'sqlite' }, expect: '0 incidents', note: 'Lexical character-hash vectors capture surface overlap, not meaning.' },
  { label: 'Same on PostgreSQL', values: { db: 'postgres' }, expect: 'Not supported on PostgreSQL', note: 'CAP provides no built-in <code>vector_embedding</code> implementation there.' },
  { label: 'l2distance below 0.7', values: { fn: 'l2distance', t: 0.7 }, expect: '2 incidents', note: 'For L2-normalized vectors, a small distance means a high cosine.' },
  { label: 'Ask about wind turbines', values: { q: 'Problems with wind turbines' }, expect: '1 incident', note: 'Only the gearbox incident is about wind.' },
  { label: 'Lower threshold 0.1', values: { t: 0.1 }, expect: '3 incidents', note: 'The roof leak near the panels comes in as a weaker match.' },
];

function scenarios() {
  return {
    insert: insertSteps(),
    search: simulate(DEF).steps,
    lexical: simulate({ ...DEF, db: 'sqlite' }).steps,
    postgres: simulate({ ...DEF, db: 'postgres' }).steps,
  };
}

export function mountVectorEmbeddings(stage) {
  const choices = stage.querySelector('#ve-choices');
  const flow = new Flow(stage.querySelector('#ve-flow'), { actors: ACTORS, label: 'Vector embeddings from text to similar rows' });
  const code = codePanel(stage.querySelector('#ve-code'), [
    { id: 'js', label: 'srv/incidents.js', lang: 'js', code: queryFor(DEF) },
    { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: SCHEMA },
    { id: 'sh', label: 'terminal', lang: 'text', code: INSTALL },
  ], { label: 'Query, model and setup' });
  const S = scenarios();
  const DEFS = { insert: DEF, search: DEF, lexical: DEF, postgres: DEF };
  let steps = S.search;
  flow.reserve(Object.values(S).flat());
  const dbHead = stage.querySelector('[data-actor="db"] .fl-name small');
  const setDb = (k) => { if (dbHead) dbHead.textContent = `${DBS[k].title}, Incidents`; };
  setDb('hana');
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'js', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Embedding flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const k = b.dataset.sc;
    steps = S[k];
    setDb(k === 'lexical' ? 'sqlite' : k === 'postgres' ? 'postgres' : 'hana');
    code.setCode('js', queryFor(DEFS[k]));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Type a question, pick the database, function and threshold',
    intro: 'Search the incidents by meaning. Change the question, the database, the function and the threshold, then run it.',
    fields: [
      { id: 'q', label: 'Question', type: 'text', wide: true, hint: 'The toy model knows words about solar, power, wind, buildings and IT.' },
      { id: 'db', label: 'Database', type: 'select', options: [['hana', 'SAP HANA'], ['ai', 'SQLite with @cap-js/ai'], ['sqlite', 'SQLite, emulated (default)'], ['postgres', 'PostgreSQL']] },
      { id: 'fn', label: 'Function', type: 'select', options: [['cosine_similarity', 'cosine_similarity (keep >)'], ['l2distance', 'l2distance (keep <)']] },
      { id: 't', label: 'Threshold', type: 'number' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 've-wind', title: 'Only the turbine',
        task: 'Change the question so that only incident 3, the wind turbine, comes back.',
        start: {}, outcome: '1 incident',
        check: (v, r) => (r.ids?.[0] === 3 ? true : 'The one incident must be number 3.'),
        hint: 'Ask about something only incident 3 is about.', solution: { q: 'Noise from the wind turbine gearbox' },
        done: 'The embeddings of question and row point the same way, so the cosine is close to 1.' },
      { id: 've-l2', title: 'Same answer, other ruler',
        task: 'Get exactly the two inverter incidents, 1 and 2, using <code>l2distance</code> instead of <code>cosine_similarity</code>.',
        start: { fn: 'l2distance', t: 1.5 }, outcome: '2 incidents',
        check: (v, r) => (v.fn === 'l2distance' && r.ids?.join() === '1,2' ? true : 'Use l2distance, and get incidents 1 and 2 only.'),
        hint: 'With l2distance, smaller is closer. Lower the threshold.', solution: { fn: 'l2distance', t: 0.7 },
        done: 'Most modern embedding models produce L2-normalized vectors, for which <code>l2distance</code> is between 0 and 2: the closer to 0, the more similar.' },
      { id: 've-lex', title: 'Find it on plain SQLite',
        task: 'On SQLite without <code>@cap-js/ai</code>, get the printer incident (5) back.',
        start: { db: 'sqlite', q: 'computer trouble' }, outcome: '1 incident',
        check: (v, r) => (v.db === 'sqlite' && r.ids?.[0] === 5 ? true : 'Stay on SQLite, emulated, and get incident 5 only.'),
        hint: 'The emulation compares letter groups, not meaning. Use the incident\'s own words.', solution: { db: 'sqlite', q: 'Office printer lost its network connection' },
        done: 'Character-hash vectors only find surface overlap. For meaning, capire points to local ONNX models via <code>@cap-js/ai</code>.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setDb(v.db);
      code.setCode('js', r.code);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="search"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'How do you keep an <code>embedding</code> element up to date with <code>title</code> and <code>summary</code>?', options: ['A stored calculated element', 'An after READ handler', 'A virtual element'], answer: 0,
      why: 'capire: using <code>stored</code> calculated elements ensures that the embedding is persisted in the database, and recalculated whenever the source data changes through CREATE or UPDATE.' },
    { q: 'With modern embedding models, which <code>cosine_similarity</code> result means a semantic match?', options: ['Close to 0', 'Close to 1', 'Close to -1'], answer: 1,
      why: 'The result is between 0 (no similarity) and 1 (semantic match).' },
    { q: 'What does SQLite do for <code>vector_embedding</code> without <code>@cap-js/ai</code>?', options: ['Calls SAP AI Core', 'Emulates it with lexical character-hash vectors', 'Throws an error'], answer: 1,
      why: 'On SQLite and H2, the function is emulated using lexical character-hash vectors by default. These capture surface overlap, not meaning.' },
    { q: 'Which database has no built-in <code>vector_embedding</code> in CAP?', options: ['SAP HANA', 'SQLite', 'PostgreSQL'], answer: 2,
      why: 'For PostgreSQL, CAP provides no built-in implementation: compute embeddings in your application layer or define your own database function.' },
    { q: 'Why use <code>l2normalize</code> on a vector?', options: ['It upper-bounds l2distance to 2.0 and improves floating-point precision', 'It reduces the number of dimensions', 'It converts the vector to text'], answer: 0,
      why: 'capire: it normalizes the length of the vector to 1.0 while preserving the direction, which improves floating-point precision and upper-bounds the resulting <code>l2distance</code> to 2.0.' },
  ], { href: EM });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ve-flow'));
  }
  return { flow, player };
}
