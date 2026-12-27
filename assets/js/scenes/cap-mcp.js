// Scene: an AI agent (an MCP client such as OpenCode) uses the three generic tools that
// the @cap-js/mcp plugin serves for an @mcp-annotated CatalogService: describe, query, call.
// Tools, options and log lines follow capire (guides/ai/cap-mcp). The submitOrder action and
// its handler are capire's bookshop (get-started/bookshop#actions). Books are the bookshop's.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MCP = 'https://cap.cloud.sap/docs/guides/ai/cap-mcp';

const cdsFor = (o = {}) => `using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService @(odata:'/browse') {
  @readonly entity Books as projection on my.Books {
    *, // all fields with the following denormalizations:
    author.name as author,
    genre.name as genre,
  } excluding { createdBy, modifiedBy };
}

extend service CatalogService with {
  @requires: 'authenticated-user'
  action submitOrder ( book: Books:ID, quantity : Integer );
}

// Serve via OData, HCQL and REST
annotate CatalogService with @odata @hcql @rest;${o.mcp === 'none' ? '' : '\nannotate CatalogService with @mcp;'}`;

const IMPL = `  // Action handler for submitOrder
  this.on ('submitOrder', async req => {

    // Try to reduce the stock of the ordered book, the good case
    let { book:id, quantity=1 } = req.data
    let { affected } = await UPDATE.entity (Books,id)
      .with \`stock = stock - \${quantity}\`
      .where \`stock >= \${quantity}\`
    if (affected) return //> done, the update was successful

    // The update failed, let's check why, and respond accordingly...
    let exists = await SELECT.one\`stock\`.from(Books,id)
    if (!exists) req.error (404, \`Book #\${id} doesn't exist\`)
    else req.error (409, \`\${quantity} exceeds stock for book #\${id}\`, { id, quantity, ...exists })
  })`;

const configFor = (o = {}) => {
  const m = [];
  if (o.format === 'cqn') m.push('      "format": "cqn"');
  if (o.per_action_tool) m.push('      "per_action_tool": true');
  if (o.prefix) m.push(`      "prefix": "${o.prefix}"`);
  return `{
  "cds": {
    "mcp": {
${m.length ? m.join(',\n') : '      // defaults: format cql, one shared call tool, no prefix'}
    }
  }
}`;
};

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', author: 'Emily Brontë', stock: 12 },
  { ID: 207, title: 'Jane Eyre', author: 'Charlotte Brontë', stock: 11 },
  { ID: 251, title: 'The Raven', author: 'Edgar Allen Poe', stock: 333 },
  { ID: 252, title: 'Eleonora', author: 'Edgar Allen Poe', stock: 555 },
  { ID: 271, title: 'Catweazle', author: 'Richard Carpenter', stock: 22 },
];
const COLS = ['ID', 'title', 'author', 'stock'];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'AI agent', sub: 'MCP client, e.g. OpenCode', outCaption: 'Calls a tool', inCaption: 'Gets the tool result', grow: 1.1, min: 200,
    info: { what: 'An AI agent or LLM-powered tool, for example OpenCode or Claude Code running on your machine. It turns a prompt like <code>list books</code> into calls of the tools your service offers over MCP.',
      like: 'A new assistant who reads the shop\'s menu of services first, then asks for exactly what is needed.',
      capire: 'Simply annotate a CAP service with <code>@mcp</code> to do so. With that it becomes accessible to AI agents and LLM-powered tools without additional implementation work.', href: MCP } },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: '@mcp, served at /mcp/browse', grow: 2.6,
    info: { what: 'Your CAP service, annotated with <code>@mcp</code>. The <code>@cap-js/mcp</code> plugin creates an MCP server for it, with three generic tools.',
      like: 'A shop counter with three windows: one for the catalogue, one for questions, one for orders.',
      capire: 'Given <code>@mcp</code>-annotated service definitions, the plugin automatically creates an MCP server per CAP service, each serving three generic tools, <code>describe</code>, <code>query</code>, and <code>call</code>.', href: `${MCP}#served-out-of-the-box` },
    stations: [
      { id: 'describe', title: 'describe', code: 'tool', does: 'Lists entities, actions and functions',
        info: { what: 'Tells the agent which entities and elements the service exposes, plus its unbound actions and functions. Doc comments from your model are included.',
          like: 'The menu on the wall, with notes on every dish.',
          capire: 'This tool returns information about the entities and their elements exposed by the service. It also returns information about unbound actions and functions.', href: `${MCP}#-describe-service` } },
      { id: 'query', title: 'query', code: 'tool', does: 'Reads data with a CQL query',
        info: { what: 'Reads data. The agent writes the query itself, in CQL, and the plugin runs it on the service.',
          like: 'Asking the clerk to look something up in the catalogue.',
          capire: 'It expects a single parameter <code>cql</code>, which contains the query in CQL syntax to be executed. LLMs can generate this query based on natural language prompts.', href: `${MCP}#-query-entity` } },
      { id: 'call', title: 'call', code: 'tool', does: 'Calls an unbound action or function',
        info: { what: 'Runs one of the service\'s unbound actions or functions, here <code>submitOrder</code>, with the parameters the agent passes.',
          like: 'Handing in an order slip at the order window.',
          capire: 'This tool is used to call unbound actions or functions. The required parameter <code>action</code> is an enum that lists all unbound actions and functions exposed by the service.', code: IMPL.split('\n').slice(0, 9).join('\n'), href: `${MCP}#-call-action` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.5, min: 270, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'The primary database. Queries from the <code>query</code> tool and the action\'s <code>UPDATE</code> end up here.', like: 'The storeroom behind the counter.' },
    table: { name: 'Books', key: 'ID', columns: COLS, rows: BOOKS,
      info: { what: 'The books as <code>CatalogService.Books</code> shows them: <code>author</code> is the author\'s name.', like: 'A shelf of index cards, one per book.' } } },
];

/* ----- tokens ----- */
const toolNames = (o) => {
  const p = (o.prefix || '').replace('{service.name}', 'CatalogService');
  const base = ['describe', 'query'];
  const list = base.map((t) => p + t);
  if (o.per_action_tool) list.push('(own tool for submitOrder)'); else list.push(`${p}call`);
  return list;
};
const callTok = (tool, rows, o) => ({ title: 'tool call', meta: toolLabel(tool, o), pill: toolLabel(tool, o), lines: rows });
const toolLabel = (tool, o) => {
  const p = (o.prefix || '').replace('{service.name}', 'CatalogService');
  if (tool === 'call' && o.per_action_tool) return 'submitOrder tool';
  return p + tool;
};
const bookLine = (b, cols = COLS) => cols.map((c) => (c === 'ID' ? b.ID : c === 'stock' ? `stock ${b.stock}` : b[c])).join('  ');

/* ----- a tiny CQL reader for SELECTs on Books ----- */
function parseCql(text) {
  const q = String(text || '').trim().replace(/;$/, '');
  if (!q) throw new LabError('Type a CQL query, for example SELECT ID, title FROM Books.');
  if (/^(update|insert|upsert|delete)\b/i.test(q)) throw new LabError('The query tool is for reading data. capire: any data changes need to be implemented via unbound actions for now, so use call with submitOrder.');
  let m = q.match(/^select\s+(.+?)\s+from\s+(\w+)(?:\s+where\s+(.+))?$/i);
  let cols, ent, where;
  if (m && !/^from$/i.test(m[1])) { [, cols, ent, where] = m; } else {
    m = q.match(/^select\s+from\s+(\w+)\s*(?:\{([^}]*)\})?(?:\s+where\s+(.+))?$/i);
    if (!m) throw new LabError('This simulation reads SELECT … FROM Books [WHERE …] or SELECT from Books { … } [where …].');
    [, ent, cols, where] = m;
    cols = cols ?? '*';
  }
  if (ent !== 'Books') throw new LabError(`CatalogService here exposes Books only, not ${ent}.`);
  const list = cols.trim() === '*' ? COLS : cols.split(',').map((c) => c.trim()).filter(Boolean);
  const bad = list.filter((c) => !COLS.includes(c));
  if (bad.length) throw new LabError(`This simulation's Books has ${COLS.join(', ')}, not ${bad.join(', ')}.`);
  const conds = where ? where.split(/\s+and\s+/i).map(parseCond) : [];
  return { cols: list, conds, text: q };
}
function parseCond(c) {
  const m = c.trim().match(/^(\w+)\s*(=|!=|<>|<=|>=|<|>|like)\s*(-?\d+|'[^']*')$/i);
  if (!m) throw new LabError(`This simulation reads simple conditions like stock > 100 or title = 'Jane Eyre', not "${c.trim()}".`);
  const [, col, op, raw] = m;
  if (!COLS.includes(col)) throw new LabError(`There is no element ${col} in this simulation's Books.`);
  const val = raw.startsWith("'") ? raw.slice(1, -1) : Number(raw);
  return { col, op: op.toLowerCase(), val };
}
function fromCqn(json) {
  const s = json?.SELECT;
  if (!s || !Array.isArray(s.from?.ref)) throw new LabError('With format cqn, send a CQN object like { "SELECT": { "from": { "ref": ["Books"] } } }.');
  const ent = s.from.ref[0];
  if (ent !== 'Books') throw new LabError(`CatalogService here exposes Books only, not ${ent}.`);
  const cols = (s.columns || []).map((c) => (c === '*' ? '*' : c?.ref?.[0]));
  const list = !cols.length || cols.includes('*') ? COLS : cols;
  if (list.some((c) => !COLS.includes(c))) throw new LabError(`This simulation's Books has ${COLS.join(', ')}.`);
  let conds = [];
  if (s.where) {
    const w = s.where;
    if (w.length !== 3 || !w[0]?.ref || !('val' in (w[2] || {}))) throw new LabError('This simulation reads one condition in CQN, like "where": [{ "ref": ["stock"] }, ">", { "val": 100 }].');
    conds = [{ col: w[0].ref[0], op: String(w[1]).toLowerCase(), val: w[2].val }];
    if (!COLS.includes(conds[0].col)) throw new LabError(`There is no element ${conds[0].col} in this simulation's Books.`);
  }
  const text = `SELECT ${list.join(', ')} FROM Books${conds.length ? ` WHERE ${conds[0].col} ${conds[0].op} ${typeof conds[0].val === 'string' ? `'${conds[0].val}'` : conds[0].val}` : ''}`;
  return { cols: list, conds, text };
}
const test = (b, { col, op, val }) => {
  const x = b[col];
  if (op === 'like') { const re = new RegExp(`^${String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')}$`); return re.test(String(x)); }
  return { '=': x === val, '!=': x !== val, '<>': x !== val, '<': x < val, '>': x > val, '<=': x <= val, '>=': x >= val }[op];
};

/* ----- simulation: every run, the buttons included ----- */
function simulate(o) {
  const steps = [];
  const rows0 = BOOKS.map((b) => ({ ...b }));
  const T = (extra = {}) => ({ db: { rows: rows0, ...extra } });
  const names = toolNames(o);
  if (o.mcp === 'none') {
    steps.push({ at: 'user', token: { title: 'MCP servers', meta: 'none from CatalogService', pill: 'MCP', lines: ['cds watch serves', "at: [ '/odata/v4/browse', … ]", 'no /mcp/browse'] }, tables: T(), file: 'cds', code: ['annotate CatalogService with @odata @hcql @rest'],
      cap: 'Without <code>@mcp</code>, <code>cds watch</code> serves no MCP endpoint for <code>CatalogService</code>, so there is nothing for the agent to call.',
      simple: 'Nobody put the MCP sign on the shop, so the assistant can\'t find a way in.' });
    return { steps, outcome: 'No MCP endpoint', tone: 'fail', code: cdsFor(o) };
  }
  const intro = { at: 'user', tables: T(), file: 'cds', code: ['annotate CatalogService with @mcp'] };

  if (o.tool === 'describe') {
    const ent = String(o.entities || '').trim();
    if (ent && ent !== 'Books') throw new LabError(`The describe tool's enum lists the service's entities: Books here, not ${ent}.`);
    const lines = ent ? [['entities', "[ 'Books' ]"]] : ['(no parameter)'];
    steps.push({ ...intro, token: callTok('describe', [['tool', toolLabel('describe', o)], ...lines], o),
      cap: `The agent calls <code>${toolLabel('describe', o)}</code>${ent ? ' with <code>entities</code> restricted to <code>Books</code>' : ' without a parameter'}.`, simple: 'The assistant asks to see the menu first.' });
    steps.push({ at: 'describe', token: callTok('describe', lines, o), ghosts: { user: { title: 'tool call', meta: toolLabel('describe', o) } }, notes: { describe: ent ? 'Describes Books only' : 'Describes everything' }, tables: T(), file: 'log', code: ['describe'],
      cap: ent ? 'The optional parameter <code>entities</code> restricts the output to a single entity.' : 'If you do not provide a parameter, the tool describes all exposed entities, actions and functions.',
      simple: 'The service writes down what it has.' });
    const out = ['Books: ID, title, author,', '  genre, stock, price, …', ...(ent ? [] : ['actions: submitOrder'])];
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'tool result', meta: 'describe', pill: 'result', lines: out }, ghosts: { user: { title: 'tool call', meta: toolLabel('describe', o) } }, notes: { describe: 'Described' }, tables: T(), file: 'log', code: [],
      cap: 'The agent gets the description back, with any doc comments and <code>@title</code> or <code>@description</code> from your model. The database isn\'t asked.',
      simple: 'The assistant now knows what it can ask for.' });
    return { steps, outcome: ent ? 'describe: Books' : 'describe: Books, submitOrder', tone: 'ok', code: cdsFor(o), names };
  }

  if (o.tool === 'query') {
    let q;
    const raw = String(o.cql || '').trim();
    if (o.format === 'cqn') {
      if (!raw.startsWith('{')) throw new LabError('cds.mcp.format is cqn, so query expects structured CQN input, like { "SELECT": { "from": { "ref": ["Books"] } } }. Switch the format back to cql to send CQL text.');
      q = fromCqn(parseJson(raw, 'The CQN'));
    } else {
      if (raw.startsWith('{')) throw new LabError('By default, the query tool expects queries in CQL syntax. Set the format to cqn to send CQN objects.');
      q = parseCql(raw);
    }
    const hits = rows0.filter((b) => q.conds.every((c) => test(b, c)));
    const n = hits.length;
    const param = o.format === 'cqn' ? 'cqn' : 'cql';
    steps.push({ ...intro, token: callTok('query', [['tool', toolLabel('query', o)], [param, q.text]], o),
      cap: `The agent calls <code>${toolLabel('query', o)}</code> with a query it wrote itself${o.format === 'cqn' ? ', as CQN because <code>cds.mcp.format</code> is <code>cqn</code>' : ' in CQL'}.`,
      simple: 'The assistant writes down exactly which books it wants to see.' });
    steps.push({ at: 'query', token: callTok('query', [[param, q.text]], o), ghosts: { user: { title: 'tool call', meta: toolLabel('query', o) } }, notes: { query: 'Runs the query' }, tables: T(), file: 'log', code: ['query'],
      cap: `The <code>query</code> tool runs it on <code>CatalogService</code>. The server log shows <code>[mcp] - CatalogService query</code>.`,
      simple: 'The service takes the question.' });
    steps.push({ at: 'db', token: { title: 'query', meta: 'to cds.db', pill: 'SELECT', lines: [q.text] }, ghosts: { user: { title: 'tool call', meta: toolLabel('query', o) } }, active: ['query'], tables: T({ hi: hits.map((b) => b.ID) }), file: 'log', code: ['query'],
      cap: n ? `${n === rows0.length ? 'All five rows match' : `${n} row${n === 1 ? '' : 's'} match`} and light up.` : 'No row matches.', simple: n ? 'The matching books light up in the storeroom.' : 'No book matches.' });
    const lines = n ? hits.map((b) => bookLine(b, q.cols)) : ['(no rows)'];
    steps.push({ at: 'db:back', token: { title: 'rows', meta: `${n} row${n === 1 ? '' : 's'}`, pill: `${n} rows`, lines }, ghosts: { user: { title: 'tool call', meta: toolLabel('query', o) } }, active: ['query'], tables: T(), file: 'log', code: [],
      cap: 'The rows come back out of the database.', simple: 'The books come back out.' });
    steps.push({ at: 'user:back', token: { title: 'tool result', meta: 'query', pill: 'result', lines }, ghosts: { user: { title: 'tool call', meta: toolLabel('query', o) } }, notes: { query: 'Done' }, tables: T(), file: 'log', code: [],
      cap: 'The agent gets the rows and writes its answer from them.', simple: 'The assistant gets the list and can answer you.' });
    return { steps, outcome: `query: ${n} row${n === 1 ? '' : 's'}`, tone: 'ok', code: cdsFor(o), names, rows: hits };
  }

  // call submitOrder
  const p = parseJson(o.params, 'The parameters');
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new LabError('Pass the parameters as one JSON object, like { "book": 201, "quantity": 1 }.');
  const extra = Object.keys(p).filter((k) => !['book', 'quantity'].includes(k));
  if (extra.length) throw new LabError(`submitOrder has the parameters book and quantity, not ${extra.join(', ')}.`);
  if (!Number.isInteger(p.book)) throw new LabError('Pass book as a book ID, a whole number like 201.');
  const qty = p.quantity ?? 1;
  if (!Number.isInteger(qty) || qty < 1) throw new LabError('Make quantity a whole number of 1 or more. Other values aren\'t modelled here.');
  const tl = toolLabel('call', o);
  const prm = [['book', String(p.book)], ['quantity', `${qty}${p.quantity === undefined ? ' (default)' : ''}`]];
  steps.push({ ...intro, token: callTok('call', [['tool', tl], ...(o.per_action_tool ? [] : [['action', 'submitOrder']]), ...prm], o),
    cap: o.per_action_tool ? 'With <code>per_action_tool</code>, <code>submitOrder</code> has a tool of its own, and the agent calls it with the parameters.' : 'The agent calls the shared <code>call</code> tool, with <code>action</code> set to <code>submitOrder</code> and its parameters.',
    simple: 'The assistant hands in an order slip.' });
  const g = { user: { title: 'tool call', meta: tl } };
  steps.push({ at: 'call', token: { title: 'req', meta: 'submitOrder', pill: 'req', lines: [['event', "'submitOrder'"], ['data', JSON.stringify({ book: p.book, quantity: qty })]] }, ghosts: g, notes: { call: o.per_action_tool ? 'Own tool for submitOrder' : 'Calls submitOrder' }, tables: T(), file: 'impl', code: ["this.on ('submitOrder'", 'let { book:id, quantity=1 } = req.data'],
    cap: 'The tool takes these parameters and calls the action on the service. Your <code>submitOrder</code> handler runs. Autowired clients send mock user <code>alice</code>, so <code>@requires: \'authenticated-user\'</code> passes.',
    simple: 'The order goes to your code that handles orders.' });
  const book = rows0.find((b) => b.ID === p.book);
  const sql = { title: 'UPDATE', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', `SET stock = stock - ${qty}`, `WHERE ID = ${p.book}`, `AND stock >= ${qty}`] };
  if (book && book.stock >= qty) {
    const rows = rows0.map((b) => (b.ID === p.book ? { ...b, stock: b.stock - qty } : b));
    steps.push({ at: 'db', token: sql, ghosts: g, active: ['call'], tables: { db: { rows, cells: { [p.book]: ['stock'] }, old: { [p.book]: { stock: book.stock } } } }, file: 'impl', code: ['UPDATE.entity (Books,id)', 'stock = stock - ', 'stock >= '],
      cap: `The update finds book ${p.book} with enough stock: ${book.stock} becomes ${book.stock - qty}.`, simple: `The book's stock goes down from ${book.stock} to ${book.stock - qty}.` });
    steps.push({ at: 'db:back', token: { title: 'result', meta: 'affected 1', pill: 'affected', lines: ['{ affected: 1 }'] }, ghosts: g, active: ['call'], tables: { db: { rows } }, file: 'impl', code: ['if (affected) return'],
      cap: '<code>affected</code> is 1, so the handler returns: done, the update was successful.', simple: 'It worked, so your code is done.' });
    steps.push({ at: 'user:back', token: { title: 'tool result', meta: 'submitOrder', pill: 'done', lines: ['submitOrder done'] }, ghosts: g, notes: { call: 'Done' }, tables: { db: { rows } }, file: 'log', code: ['call submitOrder'],
      cap: 'The agent gets the result and can tell you the order went through.', simple: 'The assistant tells you the order went through.' });
    return { steps, outcome: 'call submitOrder: done', tone: 'ok', code: cdsFor(o), names, rows };
  }
  steps.push({ at: 'db', token: sql, ghosts: g, active: ['call'], tables: T(book ? { hi: [p.book] } : {}), file: 'impl', code: ['UPDATE.entity (Books,id)'],
    cap: book ? `Book ${p.book} has only ${book.stock} in stock, so the update affects no row.` : `There is no book ${p.book}, so the update affects no row.`, simple: 'Nothing changes in the storeroom.' });
  steps.push({ at: 'db:back', token: { title: 'SELECT.one stock', meta: book ? `stock ${book.stock}` : 'no row', pill: 'check', lines: [book ? `{ stock: ${book.stock} }` : 'undefined'] }, ghosts: g, active: ['call'], tables: T(), file: 'impl', code: ['let exists = await SELECT.one'],
    cap: 'The handler checks why: it reads the book\'s stock.', simple: 'Your code checks what went wrong.' });
  const err = book ? `409: ${qty} exceeds stock for book #${p.book}` : `404: Book #${p.book} doesn't exist`;
  steps.push({ at: 'user:back', token: { title: 'tool result', meta: 'error', pill: book ? '409' : '404', lines: [err.replace(/^\d+: /, '')] }, ghosts: g, notes: { call: 'req.error' }, tables: T(), file: 'impl', code: [book ? 'else req.error (409' : "if (!exists) req.error (404"],
    cap: `<code>req.error</code> answers with ${book ? '409' : '404'}: <code>${err.replace(/^\d+: /, '')}</code>. The agent gets the error back as the tool result.`, simple: book ? 'There aren\'t enough copies, so the order is refused.' : 'That book doesn\'t exist, so the order is refused.' });
  return { steps, outcome: err, tone: 'fail', code: cdsFor(o), names };
}

/* ----- the stage's scenarios: prompts from capire's guide ----- */
const DEF = { mcp: '@mcp', tool: 'query', entities: '', cql: 'SELECT ID, title, author, stock FROM Books', params: '{ "book": 201, "quantity": 1 }', format: 'cql', per_action_tool: false, prefix: '' };
function prompt(text, parts) {
  // a prompt is a describe, then the real tool; stitched from two simulations
  const d = simulate({ ...DEF, tool: 'describe', entities: parts[0].tool === 'call' ? '' : 'Books' }).steps;
  const r = simulate({ ...DEF, ...parts[0] }).steps;
  d[0] = { ...d[0], token: { ...d[0].token, lines: [['prompt', text], ...d[0].token.lines] }, cap: `You type <code>${text}</code>. The agent first calls <code>describe</code> to learn what the service offers. ${d[0].cap}`, simple: `You ask the assistant: "${text}". It first looks at the menu.` };
  return [...d, ...r];
}
function scenarios() {
  return {
    list: prompt('list books', [{ tool: 'query', cql: 'SELECT ID, title, author, stock FROM Books' }]),
    over: prompt('list all overstocked books', [{ tool: 'query', cql: 'SELECT from Books { title, stock } where stock > 100' }]),
    order: prompt('order wuthering heights', [{ tool: 'call', params: '{ "book": 201, "quantity": 1 }' }]),
    tooMany: simulate({ ...DEF, tool: 'call', params: '{ "book": 207, "quantity": 20 }' }).steps,
  };
}

const PRESETS = [
  { label: 'list books', values: {}, expect: 'query: 5 rows', note: 'capire\'s log: <code>[mcp] - CatalogService query { cql: \'SELECT … FROM Books\' }</code>.' },
  { label: 'Overstocked books', values: { cql: 'SELECT from Books { title, stock } where stock > 100' }, expect: 'query: 2 rows', note: 'Postfix projection with <code>{ … }</code> is CQL too.' },
  { label: 'describe everything', values: { tool: 'describe' }, expect: 'describe: Books, submitOrder', note: 'Without a parameter, all entities, actions and functions are described.' },
  { label: 'order wuthering heights', values: { tool: 'call' }, expect: 'call submitOrder: done', note: 'The handler\'s <code>UPDATE</code> reduces the stock from 12 to 11.' },
  { label: 'Order 20 of book 207', values: { tool: 'call', params: '{ "book": 207, "quantity": 20 }' }, expect: '409: 20 exceeds stock for book #207', note: 'The bookshop handler answers with <code>req.error (409, …)</code>.' },
  { label: 'Same read as CQN', values: { format: 'cqn', cql: '{ "SELECT": { "from": { "ref": ["Books"] } } }' }, expect: 'query: 5 rows', note: 'With <code>cds.mcp.format: cqn</code>, query takes structured CQN input instead of CQL.' },
  { label: 'Without @mcp', values: { mcp: 'none' }, expect: 'No MCP endpoint', note: 'No annotation, no MCP server for this service.' },
];


export function mountCapMcp(stage) {
  const choices = stage.querySelector('#mcp-choices');
  const flow = new Flow(stage.querySelector('#mcp-flow'), { actors: ACTORS, label: 'An AI agent calling MCP tools of CatalogService' });
  const files = { cds: 'srv/cat-service.cds', impl: 'srv/cat-service.js', cfg: 'package.json', log: 'server log' };
  const LOG = `[cds] - serving CatalogService {
  at: [ ..., '/mcp/browse' ],
  ...
}
[mcp] - CatalogService describe { entities: [ 'Books' ] }
[mcp] - CatalogService query {
  cql: 'SELECT ID, title, author, genre, stock, price, currency_code FROM Books'
}
[mcp] - CatalogService - call submitOrder {
  book: 201, quantity: 1
}`;
  const code = codePanel(stage.querySelector('#mcp-code'), [
    { id: 'cds', label: files.cds, lang: 'cds', code: cdsFor(DEF) },
    { id: 'impl', label: files.impl, lang: 'js', code: IMPL },
    { id: 'cfg', label: files.cfg, lang: 'js', code: configFor(DEF) },
    { id: 'log', label: files.log, lang: 'text', code: LOG },
  ], { label: 'Service definition, handler, configuration and log' });
  const S = scenarios();
  let steps = S.list;
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'cds', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'MCP flow' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    code.setCode('cds', cdsFor(DEF)); code.setCode('cfg', configFor(DEF));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick a tool, write the query or parameters, change the options',
    intro: 'Choose the tool the agent calls and what it sends, and change the <code>cds.mcp</code> options. The flow, the code and the tool names follow what you set.',
    fields: [
      { id: 'mcp', label: 'Service annotation', type: 'select', options: [['@mcp', 'annotate CatalogService with @mcp'], ['none', 'no @mcp annotation']] },
      { id: 'tool', label: 'Tool the agent calls', type: 'select', options: [['describe', 'describe'], ['query', 'query'], ['call', 'call (submitOrder)']] },
      { id: 'cql', label: 'query: cql (or CQN JSON)', type: 'textarea', rows: 2, wide: true, hint: 'For query. Books has ID, title, author, stock.' },
      { id: 'params', label: 'call: parameters (JSON)', type: 'json', rows: 2, hint: 'For call. submitOrder takes book and quantity.' },
      { id: 'entities', label: 'describe: entities', type: 'text', hint: 'Optional, for describe. Empty describes everything.' },
      { id: 'format', label: 'cds.mcp.format', type: 'select', options: [['cql', 'cql (default)'], ['cqn', 'cqn']] },
      { id: 'prefix', label: 'cds.mcp.prefix', type: 'text', hint: 'For example {service.name}-' },
      { id: 'per_action_tool', label: '<code>cds.mcp.per_action_tool: true</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'mcp-one', title: 'Read exactly one book',
        task: 'Make the <code>query</code> tool return only Wuthering Heights, book 201.',
        start: {}, outcome: 'query: 1 row',
        check: (v, r) => (v.tool === 'query' && r.rows?.length === 1 && r.rows[0].ID === 201 ? true : 'One row, and it must be book 201.'),
        hint: 'Add a where clause on ID or title.', solution: { cql: 'SELECT ID, title, stock FROM Books WHERE ID = 201' },
        done: 'The agent wrote the filter into the CQL itself, and only that row lit up.' },
      { id: 'mcp-prefix', title: 'Unique tool names',
        task: 'Some MCP clients need unique tool names across all MCP servers. Make the describe tool be called <code>CatalogService-describe</code>.',
        start: { tool: 'describe' }, outcome: 'describe: Books, submitOrder',
        check: (v, r) => (r.names?.includes('CatalogService-describe') ? true : `The tools are called ${r.names?.join(', ')}.`),
        hint: 'cds.mcp.prefix takes a placeholder for the service\'s name.', solution: { tool: 'describe', prefix: '{service.name}-' },
        done: 'capire: the placeholder <code>{service.name}</code> is replaced by the service\'s fully qualified name, giving <code>CatalogService-describe</code>.' },
      { id: 'mcp-last', title: 'Order the last copies',
        task: 'Use <code>call</code> to order every copy of Jane Eyre (book 207, stock 11), so its stock ends at 0.',
        start: { tool: 'call', params: '{ "book": 207, "quantity": 1 }' }, outcome: 'call submitOrder: done',
        check: (v, r) => (r.rows?.find((b) => b.ID === 207)?.stock === 0 ? true : 'Book 207 still has stock left.'),
        hint: 'The handler subtracts quantity where stock >= quantity.', solution: { tool: 'call', params: '{ "book": 207, "quantity": 11 }' },
        done: '<code>stock >= 11</code> holds, so the update runs and leaves 0. One more order would get the 409 error.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('cds', r.code); code.setCode('cfg', configFor(v));
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { code.setCode('cds', cdsFor(DEF)); code.setCode('cfg', configFor(DEF)); choices.querySelector('[data-sc="list"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which three tools does the plugin serve for each <code>@mcp</code> service?', options: ['describe, query, call', 'create, read, delete', 'get, post, patch'], answer: 0,
      why: 'capire: the plugin automatically creates an MCP server per CAP service, each serving three generic tools, <code>describe</code>, <code>query</code>, and <code>call</code>.' },
    { q: 'In which language does the <code>query</code> tool expect its query by default?', options: ['OData URL', 'CQL', 'GraphQL'], answer: 1,
      why: 'By default, the query tool expects queries in CQL syntax. <code>cds.mcp.format: cqn</code> switches it to structured CQN.' },
    { q: 'An agent should change data, for example place an order. How?', options: ['Send an UPDATE through query', 'Call an unbound action through call', 'It can\'t at all'], answer: 1,
      why: 'The tools focus on reading data and calling unbound actions and functions only. Data changes need to be implemented via unbound actions for now.' },
    { q: 'What does <code>cds.mcp.per_action_tool: true</code> change?', options: ['Each action gets its own dedicated tool', 'Actions are hidden', 'query can write'], answer: 0,
      why: 'By default, actions share the generic <code>call</code> tool, which keeps the number of tools down. With the option, each action gets its own tool.' },
    { q: 'Does the adapter protect against prompt injection?', options: ['Yes, it validates input and output', 'No, that is up to your deployment'], answer: 1,
      why: 'capire: the MCP adapter does not perform any input validation or output validation to prevent prompt injection attacks.' },
  ], { href: MCP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#mcp-flow'));
  }
  return { flow, player };
}

