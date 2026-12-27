// Scene: a CQL query with a path expression travels from your code (cds.ql) to the
// database service, unfolds into plain SQL with joins (or a semi join), runs on two
// real tables, and the matching rows travel back.
// Queries and their plain SQL counterparts are capire's (cds/cql, Path Expressions).
// cds.ql tagged templates and `await q` are from capire (node.js/cds-ql).
// CQN shapes follow capire's CQN spec (cds/cqn: ref with { id, where } segments, orderBy).
// The lab varies the comparison operator, the value and an order by clause; capire says
// path expressions work the same way in order by.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sq = (v) => String(v).replace(/'/g, "''");
const CAP = 'https://cap.cloud.sap/docs/';

const MODEL = `entity Books {
  key ID : Integer;
  title  : String;
  genre  : String;
  stock  : Integer;
  author : Association to Authors;
}
entity Authors {
  key ID  : Integer;
  name    : String;
  books   : Association to many Books on books.author = $self;
}`;

// sample data (not from capire)
const AUTHORS = [
  { ID: 101, name: 'Emily Brontë' },
  { ID: 107, name: 'Charlotte Brontë' },
  { ID: 150, name: 'Edgar Allen Poe' },
  { ID: 180, name: 'Agatha Christie' },
];
const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', genre: 'Drama', stock: 12, author_ID: 101 },
  { ID: 207, title: 'Jane Eyre', genre: 'Drama', stock: 11, author_ID: 107 },
  { ID: 251, title: 'The Raven', genre: 'Mystery', stock: 333, author_ID: 150 },
  { ID: 261, title: 'Death on the Nile', genre: 'Mystery', stock: 11, author_ID: 180 },
  { ID: 263, title: 'Absent in the Spring', genre: 'Romance', stock: 7, author_ID: 180 },
];
const authorOf = (b) => AUTHORS.find((a) => a.ID === b.author_ID);
const ids = (rows) => rows.map((r) => r.ID);
const bookLine = (b) => `${b.ID}  ${b.title}`;
const JOIN_A = ['LEFT JOIN', '  Authors author', '  ON author.ID =', '  Books.author_ID'];
const count = (n) => `${n} row${n === 1 ? '' : 's'}`;
const OPS = { '=': (a, b) => a === b, '<>': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b };
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0); // SQLite's default BINARY collation compares like this
// order by: a ref and how to sort a row by it
const ORDER = { title: { ref: "{ref:['title']}", sql: 'Books.title', key: (b) => b.title }, 'author.name': { ref: "{ref:['author','name']}", sql: 'author.name', key: (b) => authorOf(b).name } };
const sortRows = (rows, c) => (c.order ? [...rows].sort((x, y) => cmp(ORDER[c.order].key(x), ORDER[c.order].key(y))) : rows);
const orderCql = (c) => (c.order ? ` order by ${c.order}` : '');
const is = (op) => (op === '=' ? 'is' : 'is not');

/* ----- the five queries; c = { v, op, order, num } ----- */
const Q = {
  select: {
    keys: 'from, columns', path: 'author.name',
    value: null,
    cql: (c) => [`SELECT title, author.name from Books${orderCql(c)}`],
    plain: (c) => `-- plain SQL
SELECT Books.title, author.name from Books
LEFT JOIN Authors author ON author.ID = Books.author_ID${c.order ? `\nORDER BY ${ORDER[c.order].sql}` : ''};`,
    cqn: (c) => ({ lines: ['{ SELECT: {', "  from: {ref:['Books']},", '  columns: [', "   {ref:['title']},", "   {ref:['author','name']}", '  ],', ...(c.order ? [`  orderBy: [${ORDER[c.order].ref}]`] : []), '} }'], em: [4] }),
    cqnCap: 'The path <code>author.name</code> is a <code>ref</code> with two segments: the association <code>author</code>, then the element <code>name</code>.',
    tables: ['Books', 'Authors'],
    sql: () => [
      { lines: ['SELECT Books.title,', '  author.name', 'from Books'], em: [0, 2], plain: ['SELECT Books.title'],
        cap: 'The query reads from <code>Books</code>. All column references get qualified: <code>title</code> becomes <code>Books.title</code>.',
        simple: 'The question starts with the Books table. Every column gets its table name in front, so nothing is mixed up.' },
      { lines: ['SELECT Books.title,', '  author.name', 'from Books', ...JOIN_A], em: [3, 4, 5, 6], plain: ['LEFT JOIN'],
        cap: '<code>author</code> is an association. The prefix resolves to a table alias from a corresponding <code>LEFT OUTER JOIN</code>, and <code>name</code> is read as <code>author.name</code>.',
        simple: '<code>author</code> is a link to another table, so the Authors table is joined in, matching each book to its author.' },
    ],
    run: (c) => ({
      hi: { first: ids(BOOKS), second: ids(AUTHORS) },
      head: 'title, author.name',
      out: sortRows(BOOKS, c).map((b) => `${b.title}, ${authorOf(b).name}`),
      cap: 'The join pairs each row of <code>Books</code> with the row of <code>Authors</code> whose <code>ID</code> equals its <code>author_ID</code>. Every book has an author here, so all rows light up.',
      simple: 'Each book is paired with its author. Every book has one, so all of them light up.',
    }),
  },
  where: {
    keys: 'from, where', path: 'author.name',
    value: { label: 'Author name', def: 'Emily Brontë' },
    cql: (c) => [`SELECT from Books where author.name${c.op}'${sq(c.v)}'${orderCql(c)}`],
    plain: (c) => `-- plain SQL
SELECT Books.* from Books
LEFT JOIN Authors author ON author.ID = Books.author_ID
WHERE author.name${c.op}'${sq(c.v)}'${c.order ? `\nORDER BY ${ORDER[c.order].sql}` : ''}`,
    cqn: (c) => ({ lines: ['{ SELECT: {', "  from: {ref:['Books']},", '  where: [', "    {ref:['author','name']},", `    '${c.op}',`, `    {val:'${c.v}'}`, '  ],', ...(c.order ? [`  orderBy: [${ORDER[c.order].ref}]`] : []), '} }'], em: [3] }),
    cqnCap: 'Path expressions work in <code>where</code> clauses too: <code>author.name</code> is a <code>ref</code> with two segments, the typed name a <code>val</code>.',
    tables: ['Books', 'Authors'],
    sql: (c) => [
      { lines: ['SELECT Books.*', 'from Books'], em: [0, 1], plain: ['SELECT Books.*'],
        cap: 'The query reads from <code>Books</code>, qualified as <code>Books.*</code>.',
        simple: 'The question starts with all columns of the Books table.' },
      { lines: ['SELECT Books.*', 'from Books', ...JOIN_A], em: [2, 3, 4, 5], plain: ['LEFT JOIN'],
        cap: '<code>author</code> in the condition adds the same <code>LEFT JOIN</code> as in a select clause.',
        simple: 'To check the author\'s name, the Authors table is joined in.' },
      { lines: ['SELECT Books.*', 'from Books', ...JOIN_A, `WHERE author.name ${c.op}`, `  '${sq(c.v)}'`], em: [6, 7], plain: ['WHERE'],
        cap: `The condition is applied to the joined alias: <code>author.name${esc(c.op)}'${esc(sq(c.v))}'</code>. The same is valid for <code>group by</code>, <code>having</code>, and <code>order by</code>.`,
        simple: `Only books whose author's name ${is(c.op)} <code>${esc(c.v)}</code> are kept.` },
    ],
    run: (c) => {
      const as = AUTHORS.filter((a) => OPS[c.op](a.name, c.v));
      const bs = BOOKS.filter((b) => OPS[c.op](authorOf(b).name, c.v));
      return {
        hi: { first: ids(bs), second: ids(as) },
        head: 'ID, title',
        out: sortRows(bs, c).map(bookLine),
        cap: bs.length
          ? `Only books whose joined author row has <code>name ${esc(c.op)} '${esc(c.v)}'</code> match: ${count(bs.length)}.`
          : `No row of <code>Authors</code> has <code>name ${esc(c.op)} '${esc(c.v)}'</code>, so no book matches.`,
        simple: bs.length ? `${bs.length} book${bs.length === 1 ? '' : 's'} pass the test and light up.` : 'No author passes the test, so no book is kept.',
      };
    },
  },
  infix: {
    keys: 'from, columns, where', path: 'books[genre=…].title',
    value: { label: 'Genre in the filter', def: 'Mystery' },
    cql: (c) => [`SELECT books[genre${c.op}'${sq(c.v)}'].title from Authors`, "WHERE name='Agatha Christie'"],
    plain: (c) => `SELECT books.title from Authors
LEFT JOIN Books books ON ( books.author_ID = Authors.ID )
  AND ( books.genre ${c.op} '${sq(c.v)}' )  //--> from Infix Filter
WHERE Authors.name='Agatha Christie';`,
    cqn: (c) => ({ lines: ['{ SELECT: {', "  from: {ref:['Authors']},", '  columns: [{ref:[', "    {id:'books', where:[", `      {ref:['genre']}, '${c.op}',`, `      {val:'${c.v}'}]},`, "    'title'", '  ]}],', '  where: [ … ]', '} }'], em: [3, 4, 5] }),
    cqnCap: 'The infix filter travels inside the path: the segment <code>books</code> becomes <code>{id, where}</code>.',
    tables: ['Authors', 'Books'],
    sql: (c) => {
      const sel = ['SELECT books.title', 'from Authors'];
      const wh = ['WHERE Authors.name =', "  'Agatha Christie'"];
      const join = ['LEFT JOIN', '  Books books', '  ON books.author_ID', '     = Authors.ID'];
      const filt = [`  AND books.genre ${c.op}`, `  '${sq(c.v)}'`];
      return [
        { lines: [...sel, ...wh], em: [1, 2, 3], plain: ['SELECT books.title', 'WHERE Authors.name'],
          cap: 'The query reads from <code>Authors</code>, qualified as <code>Authors.name</code> in the where clause.',
          simple: 'The question starts with the Authors table and keeps only Agatha Christie.' },
        { lines: [...sel, ...join, ...wh], em: [2, 3, 4, 5], plain: ['LEFT JOIN'],
          cap: 'The association <code>books</code> unfolds to a <code>LEFT JOIN</code>.',
          simple: 'Her books are joined in from the Books table.' },
        { lines: [...sel, ...join, ...filt, ...wh], em: [6, 7], plain: ['AND ( books.genre'],
          cap: `The infix filter <code>[genre${esc(c.op)}'${esc(sq(c.v))}']</code> narrows the resulting join: it is added to the join's <code>ON</code> condition.`,
          simple: `The filter in square brackets is added to the join, so only books whose genre ${is(c.op)} <code>${esc(c.v)}</code> are joined.` },
      ];
    },
    run: (c) => {
      const ac = AUTHORS.find((a) => a.name === 'Agatha Christie');
      const bs = BOOKS.filter((b) => b.author_ID === ac.ID && OPS[c.op](b.genre, c.v));
      return {
        hi: { first: [ac.ID], second: ids(bs) },
        head: 'books.title',
        out: bs.length ? bs.map((b) => b.title) : ['null'],
        cap: bs.length
          ? `The author row matches the where clause, and only books with <code>genre ${esc(c.op)} '${esc(c.v)}'</code> pass the narrowed join.`
          : `No book of that author has <code>genre ${esc(c.op)} '${esc(c.v)}'</code>. It's a <code>LEFT</code> join, so the author row still comes back, with <code>null</code> for the title.`,
        simple: bs.length ? `${bs.length} of her books pass the filter.` : 'None of her books pass the filter. Because it is a LEFT join, she still comes back once, with an empty title.',
      };
    },
  },
  from: {
    keys: 'from', path: 'Authors[name=…].books',
    value: { label: 'Author name', def: 'Emily Brontë' },
    cql: (c) => [`SELECT from Authors[name${c.op}'${sq(c.v)}'].books`],
    plain: (c) => `-- plain SQL
SELECT * from Books WHERE EXISTS (
  SELECT 1 from Authors WHERE Authors.ID = Books.author_ID
    AND Authors.name${c.op}'${sq(c.v)}'
);`,
    cqn: (c) => ({ lines: ['{ SELECT: {', '  from: {ref:[', "    {id:'Authors', where:[", `      {ref:['name']}, '${c.op}',`, `      {val:'${c.v}'}]},`, "    'books'", '  ]}', '} }'], em: [2, 3, 4, 5] }),
    cqnCap: 'The path sits in <code>from</code>: first the parent <code>Authors</code> with its filter, then the association <code>books</code>.',
    tables: ['Books', 'Authors'],
    sql: (c) => {
      const head = ['SELECT * from Books'];
      const semi = ['WHERE EXISTS (', '  SELECT 1 from Authors', '  WHERE Authors.ID =', '    Books.author_ID'];
      return [
        { lines: head, em: [0], plain: ['SELECT * from Books'],
          cap: 'Path expressions in <code>from</code> clauses fetch only those entries from a target entity which are associated to a parent entity. The target here is <code>Books</code>.',
          simple: 'The answer will be books: the last step of the path.' },
        { lines: [...head, ...semi], em: [1, 2, 3, 4], plain: ['SELECT 1 from Authors'],
          cap: 'The path unfolds to a <em>semi join</em>: <code>WHERE EXISTS (SELECT 1 from Authors …)</code>, correlated with each book.',
          simple: 'For each book, the database asks: does a matching author exist?' },
        { lines: [...head, ...semi, `    AND Authors.name ${c.op}`, `    '${sq(c.v)}'`, ')'], em: [5, 6], plain: ['AND Authors.name'],
          cap: `The infix filter restricts the parents to <code>name${esc(c.op)}'${esc(sq(c.v))}'</code>.`,
          simple: `Only authors whose name ${is(c.op)} <code>${esc(c.v)}</code> count.` },
      ];
    },
    run: (c) => {
      const as = AUTHORS.filter((a) => OPS[c.op](a.name, c.v));
      const bs = BOOKS.filter((b) => as.some((a) => a.ID === b.author_ID));
      return {
        hi: { first: ids(bs), second: ids(as) },
        head: 'ID, title',
        out: bs.map(bookLine),
        cap: bs.length
          ? `A book is kept if a matching author row exists. Only <code>Books</code> columns come back: ${count(bs.length)}.`
          : `No row of <code>Authors</code> has <code>name ${esc(c.op)} '${esc(c.v)}'</code>, so no book is kept.`,
        simple: bs.length ? `${bs.length} book${bs.length === 1 ? ' has' : 's have'} a matching author and ${bs.length === 1 ? 'is' : 'are'} kept.` : 'No author matches, so no book is kept.',
      };
    },
  },
  exists: {
    keys: 'from, columns, where', path: 'exists books[stock=…]',
    value: { label: 'Stock in the filter', def: '11', num: true },
    cql: (c) => [`SELECT FROM Authors {name} WHERE EXISTS books[stock ${c.op} ${c.v}]`],
    plain: (c) => `-- plain SQL
SELECT name FROM Authors
WHERE EXISTS (
        SELECT 1 FROM Books
        WHERE Books.author_id = Authors.id
            AND   Books.stock ${c.op} ${c.v}
    )`,
    cqn: (c) => ({ lines: ['{ SELECT: {', "  from: {ref:['Authors']},", "  columns: [{ref:['name']}],", "  where: ['exists', {ref:[", "    {id:'books', where:[", `      {ref:['stock']}, '${c.op}',`, `      {val:${c.v}}]}`, '  ]}]', '} }'], em: [3, 4, 5, 6] }),
    cqnCap: 'The filtered path <code>books[stock …]</code> follows <code>exists</code> in the where clause.',
    tables: ['Authors', 'Books'],
    sql: (c) => {
      const head = ['SELECT name', 'FROM Authors'];
      const sub = ['WHERE EXISTS (', '  SELECT 1 FROM Books', '  WHERE Books.author_id', '    = Authors.id'];
      return [
        { lines: head, em: [0, 1], plain: ['SELECT name FROM Authors'],
          cap: 'Use a filtered path expression to test if any element of the associated collection matches the given filter. The query reads <code>name</code> from <code>Authors</code>.',
          simple: 'The question asks for author names.' },
        { lines: [...head, ...sub], em: [2, 3, 4, 5], plain: ['WHERE EXISTS', 'SELECT 1 FROM Books', 'WHERE Books.author_id'],
          cap: '<code>EXISTS books</code> unfolds to an <code>EXISTS</code> subquery over <code>Books</code>, correlated with the author.',
          simple: 'For each author, the database asks: does this author have at least one book like this?' },
        { lines: [...head, ...sub, `    AND Books.stock ${c.op} ${c.v}`, ')'], em: [6], plain: ['AND   Books.stock'],
          cap: `The filter <code>[stock ${esc(c.op)} ${esc(c.v)}]</code> becomes part of the subquery's condition.`,
          simple: `A book only counts if its stock is ${{ '=': '', '<>': 'not ', '<': 'below ', '>': 'above ', '<=': 'at most ', '>=': 'at least ' }[c.op]}${esc(c.v)}.` },
      ];
    },
    run: (c) => {
      const n = Number(c.v);
      const bs = BOOKS.filter((b) => OPS[c.op](b.stock, n));
      const as = AUTHORS.filter((a) => bs.some((b) => b.author_ID === a.ID));
      return {
        hi: { first: ids(as), second: ids(bs) },
        head: 'name',
        out: as.map((a) => a.name),
        cap: as.length
          ? `Books with <code>stock ${esc(c.op)} ${esc(c.v)}</code> light up, and every author with at least one of them is kept: ${count(as.length)}.`
          : `No book has <code>stock ${esc(c.op)} ${esc(c.v)}</code>, so no author passes the <code>EXISTS</code> test.`,
        simple: as.length ? `${as.length} author${as.length === 1 ? ' has' : 's have'} at least one such book.` : 'No book is like that, so no author is kept.',
      };
    },
  },
};

/* ----- two tables in one database ----- */
const TBL_INFO = {
  Books: { what: 'Sample books. <code>author_ID</code> is the foreign key that the managed association <code>author</code> adds.', like: 'A shelf of book cards, each with the number of its author written on it.' },
  Authors: { what: 'Sample authors. Their <code>ID</code> is what <code>Books.author_ID</code> points to.', like: 'A second box of cards, one per author, each with its own number.' },
};
const T_AUTHORS = { name: 'Authors', key: 'ID', columns: ['ID', 'name'], rows: AUTHORS, info: TBL_INFO.Authors };
const T_BOOKS = {
  select: ['ID', 'title', 'author_ID'], where: ['ID', 'title', 'author_ID'], from: ['ID', 'title', 'author_ID'],
  infix: ['ID', 'title', 'genre', 'author_ID'], exists: ['ID', 'title', 'stock', 'author_ID'],
};

// A Flow whose database holds a second table under the first one.
class JoinFlow extends Flow {
  build() {
    super.build();
    const a = this.actors.find((x) => x.kind === 'db');
    if (!a?.extra) return;
    const t = a.extra;
    const first = this.host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-table`);
    const d = document.createElement('div');
    d.className = 'fl-table';
    d.dataset.table = `${a.id}:${t.name}`;
    const name = t.info
      ? `<button type="button" class="fl-tap fl-table-btn" data-info="${a.id}:${t.name}:table" aria-haspopup="dialog" aria-label="Table ${esc(t.name)}: what it holds"><code>${esc(t.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>`
      : `<code>${esc(t.name)}</code>`;
    d.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
      <table><thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
    first.after(d);
    if (t.info) this.info[`${a.id}:${t.name}:table`] = { title: t.name, sub: 'table', ...t.info };
    this.extra = { id: `${a.id}:${t.name}`, table: t };
    this.layout();
  }

  set(state) {
    super.set(state);
    if (this.extra) this.renderTable(this.extra, state.tables?.[this.extra.id]);
  }
}

function actorsFor(id) {
  const books = { name: 'Books', key: 'ID', columns: T_BOOKS[id], rows: BOOKS, info: TBL_INFO.Books };
  const [f] = Q[id].tables;
  return [
    { id: 'app', kind: 'app', title: 'Your code', sub: 'query.js', outCaption: 'Sends the query', inCaption: 'Gets the rows', grow: 1.1, min: 200,
      info: { what: 'Your code writes a query in CQL with <code>cds.ql</code>. CQL is SQL plus path expressions, which follow associations like <code>author.name</code>.',
        like: 'Asking a librarian for "books by the author named Emily" instead of looking up her number first.',
        capire: 'Use path expressions to navigate along associations and/or struct elements in any of the SQL clauses', href: `${CAP}cds/cql#path-expressions` } },
    { id: 'srv', kind: 'service', title: 'cds.db', sub: 'database service', grow: 2.45,
      info: { what: 'The primary database service. It receives the query as a CQN object and translates the paths into joins the database understands.',
        like: 'A librarian who knows which shelves are linked and fetches from both.',
        capire: 'All column references get qualified → in contrast to plain SQL joins there\'s no risk of ambiguous or conflicting column names.', href: `${CAP}cds/cql#path-expressions-in-all-other-clauses` },
      stations: [
        { id: 'run', title: 'run', code: 'cds.db.run (q)', does: 'Hands the query to the database service',
          info: { what: 'Awaiting the query passes it to <code>cds.db.run()</code>. Until then, <code>q</code> is just an object describing the question.',
            like: 'Handing the question slip over the counter.',
            capire: 'Alternatively, you can just <code>await</code> a constructed query, which by default passes the query to <code>cds.db.run()</code>.', href: `${CAP}node.js/cds-ql` } },
        { id: 'sql', title: 'unfold', code: 'paths to plain SQL', does: 'Unfolds paths into joins or EXISTS',
          info: { what: 'Each association in a path becomes a join. In <code>from</code> clauses and after <code>exists</code>, it becomes a semi join: <code>WHERE EXISTS (SELECT 1 …)</code>.',
            like: 'Turning "Emily\'s books" into "find Emily\'s number, then every book with that number".',
            capire: 'CQL essentially extends the standard behavior to paths with multiple prefixes, each resolving to a table alias from a corresponding <code>LEFT OUTER JOIN</code>.', href: `${CAP}cds/cql#path-expressions-in-all-other-clauses` } },
      ] },
    { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.65, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
      info: { what: 'The database runs the plain SQL over both tables and returns only the rows that match.', like: 'The storeroom with two linked card boxes.' },
      table: f === 'Books' ? books : T_AUTHORS, extra: f === 'Books' ? T_AUTHORS : books },
  ];
}

function codeFor(q, c) {
  const l = q.cql(c);
  const tpl = l.length === 1 ? `let q = cds.ql \`${l[0]}\`` : `let q = cds.ql \`\n  ${l.join('\n  ')}\``;
  return `${tpl}\nlet rows = await q`;
}

function buildSteps(id, c) {
  const q = Q[id];
  const second = q.tables[1];
  const k2 = `db:${second}`;
  const plainTables = () => ({ db: {}, [k2]: {} });
  const cqn = q.cqn(c);
  const sql = q.sql(c);
  if (c.order) {
    const prev = sql[sql.length - 1];
    sql.push({ lines: [...prev.lines, 'ORDER BY', `  ${ORDER[c.order].sql}`], em: [prev.lines.length, prev.lines.length + 1], plain: ['ORDER BY'],
      cap: `Path expressions work in <code>order by</code> too. ${c.order === 'author.name' ? 'It uses the joined alias: <code>author.name</code>.' : 'The column is qualified: <code>Books.title</code>.'}`,
      simple: `The rows are sorted by ${c.order === 'author.name' ? 'the author\'s name' : 'title'}.` });
  }
  const res = q.run(c);
  const qGhost = { title: 'q', meta: 'CQN', lines: cqn.lines, tree: true };
  const last = sql[sql.length - 1];
  const sqlGhost = { title: 'plain SQL', lines: last.lines };
  const nullRow = id === 'infix' && res.out[0] === 'null';
  const n = nullRow ? 1 : res.out.length;
  const rowsTok = (title, meta) => ({ title, meta, pill: n ? count(n) : 'no rows', lines: n ? [res.head, ...res.out] : ['[ ]'], em: [] });
  const S = [];
  S.push({ at: 'app', token: { title: 'CQL', meta: 'string', pill: 'CQL', lines: q.cql(c) }, tables: plainTables(), file: 'js', code: ['let q'],
    cap: 'Your code writes the query in CQL inside a <code>cds.ql</code> tagged template.',
    simple: 'Your code writes a question for the database in CQL.' });
  S.push({ at: 'app', token: { title: 'q', meta: 'CQN object', pill: 'q', lines: cqn.lines, em: cqn.em, tree: true }, tables: plainTables(), file: 'js', code: ['let q'],
    cap: `<code>cds.ql</code> turns it into a CQN object, <code>q</code>. Nothing runs yet. ${q.cqnCap}`,
    simple: '<code>cds.ql</code> turns the text into an object. Nothing has been asked yet.' });
  S.push({ at: 'run', token: { title: 'q', meta: 'CQN', pill: 'await q', lines: ['{ SELECT: {', `  ${q.keys}${c.order ? ', orderBy' : ''}`, '} }', ['path', q.path]], em: [3] }, ghosts: { app: qGhost }, notes: { run: 'Receives q' }, tables: plainTables(), file: 'js', code: ['await q'],
    cap: 'Awaiting <code>q</code> passes it to <code>cds.db.run()</code>, the primary database service.',
    simple: 'Waiting for the answer sends the question to the database service.' });
  sql.forEach((s) => {
    S.push({ at: 'sql', token: { title: 'plain SQL', meta: 'unfolding', pill: 'SQL', lines: s.lines, em: s.em }, ghosts: { app: qGhost }, notes: { sql: 'Unfolds the path' }, tables: plainTables(), file: 'sql', code: s.plain, cap: s.cap, simple: s.simple });
  });
  S.push({ at: 'db', token: { title: 'plain SQL', meta: 'executes', pill: 'SQL', lines: last.lines }, ghosts: { app: qGhost, sql: sqlGhost }, active: ['sql'],
    tables: { db: { hi: res.hi.first }, [k2]: { hi: res.hi.second } }, file: 'sql', code: [], cap: res.cap, simple: res.simple });
  S.push({ at: 'db:back', token: rowsTok('result', 'rows'), ghosts: { app: qGhost, sql: sqlGhost }, tables: plainTables(), file: 'js', code: ['await q'],
    cap: n ? `The result rows come back out of the database${c.order ? `, sorted by <code>${esc(c.order)}</code>` : ''}.` : 'An empty result comes back.',
    simple: n ? 'The matching rows come back.' : 'No rows come back.' });
  S.push({ at: 'app:back', token: rowsTok('rows', 'array'), ghosts: { app: qGhost, sql: sqlGhost }, tables: plainTables(), file: 'js', code: ['await q'],
    cap: '<code>await q</code> resolves: <code>rows</code> holds the result as plain JavaScript objects. The tables are unchanged.',
    simple: 'Your code gets the rows as plain objects. Nothing in the tables changed.' });
  return { steps: S, outcome: `OK: ${count(n)}${nullRow ? ', title null' : ''}` };
}

/* ----- the lab ----- */
function check(v) {
  const id = v.form;
  if (!Q[id]) throw new LabError('Pick one of the five queries.');
  const q = Q[id];
  const op = v.op;
  if (!OPS[op]) throw new LabError('Pick a comparison operator from the list.');
  const order = v.order === 'none' ? '' : v.order;
  if (order && !ORDER[order]) throw new LabError('Pick an order by column from the list.');
  if (order && !['select', 'where'].includes(id)) throw new LabError('This page models order by only for the two queries that read Books with a join: path in select and path in where.');
  if (!q.value) {
    if (op !== '=') throw new LabError('Path in select has no condition, so there is nothing to compare. Set the comparison back to =.');
    return { id, c: { v: '', op, order } };
  }
  const raw = String(v.value).trim();
  if (q.value.num) {
    if (!/^-?\d{1,6}$/.test(raw)) throw new LabError('The stock filter compares numbers: enter a whole number, like 11.');
    return { id, c: { v: raw, op, order, num: true } };
  }
  if (!raw || raw.length > 40) throw new LabError('Enter a value of 1 to 40 characters.');
  if (!['=', '<>'].includes(op)) throw new LabError('Names and genres are text. This page compares text only with = and <>, because ordering text depends on the database\'s collation.');
  return { id, c: { v: raw, op, order } };
}

const LAB_DEFAULTS = { form: 'where', value: 'Emily Brontë', op: '=', order: 'none' };
const PRESETS = [
  { label: "Emily Brontë's books", values: {}, expect: 'OK: 1 row', note: 'One book has an author row named Emily Brontë.' },
  { label: 'Unknown author', values: { value: 'Jane Austen' }, expect: 'OK: 0 rows', note: 'No author row matches, so no book passes the where clause.' },
  { label: 'Not Agatha Christie', values: { value: 'Agatha Christie', op: '<>' }, expect: 'OK: 3 rows', note: 'The condition on the joined alias keeps the three books by other authors.' },
  { label: 'Order by author.name', values: { form: 'select', value: '', order: 'author.name' }, expect: 'OK: 5 rows', note: 'Path expressions work in order by too: all five books, sorted by the joined author\'s name.' },
  { label: 'Infix filter, no match', values: { form: 'infix', value: 'Drama' }, expect: 'OK: 1 row, title null', note: 'No Drama by Agatha Christie, but the LEFT JOIN still returns her row, with null for the title.' },
  { label: 'Path in from', values: { form: 'from', value: 'Agatha Christie' }, expect: 'OK: 2 rows', note: 'The semi join keeps both of her books.' },
  { label: 'Exists stock > 100', values: { form: 'exists', value: '100', op: '>' }, expect: 'OK: 1 row', note: 'Only The Raven has more than 100 in stock, so only its author passes EXISTS.' },
  { label: 'Exists stock = 11', values: { form: 'exists', value: '11' }, expect: 'OK: 2 rows', note: 'capire\'s query: two authors have a book with stock 11.' },
];

export function mountCql(stage) {
  const choices = stage.querySelector('#cql-choices');
  const host = stage.querySelector('#cql-flow');
  const valWrap = stage.querySelector('#cql-val-field');
  const valLabel = stage.querySelector('#cql-val-l');
  const valInput = stage.querySelector('#cql-val');
  const valHint = stage.querySelector('#cql-val-hint');
  let id = 'select', flow, flowId, code, player, steps;

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function load(qid, c, built, autoplay) {
    const q = Q[qid];
    if (!flow || flowId !== qid) {
      if (flow) { flow.ro.disconnect(); host.innerHTML = ''; }
      flow = new JoinFlow(host, { actors: actorsFor(qid), label: 'A CQL query travelling from your code to two database tables and back' });
      flowId = qid;
    }
    steps = built.steps;
    flow.state = null;
    flow.reserve(steps);
    const f = [
      { id: 'js', label: 'query.js', lang: 'js', code: codeFor(q, c) },
      { id: 'sql', label: 'plain.sql', lang: 'sql', code: q.plain(c), caption: 'The plain SQL counterpart, as capire shows it.' },
      { id: 'model', label: 'schema.cds', lang: 'cds', code: MODEL, caption: 'An assumed model with the associations that capire\'s examples navigate.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#cql-code'), f, { label: 'Query, SQL and model' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = steps.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2400, name: 'CQL query' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  function setup({ rebuild, autoplay }) {
    const q = Q[id];
    if (rebuild) {
      if (q.value) {
        valWrap.hidden = false;
        valLabel.textContent = q.value.label;
        if (valInput.dataset.for !== id) { valInput.value = q.value.def; valInput.dataset.for = id; valInput.removeAttribute('aria-invalid'); valHint.textContent = ''; }
        valInput.inputMode = q.value.num ? 'numeric' : 'text';
      } else valWrap.hidden = true;
    }
    const c = { v: q.value ? valInput.value.trim() : '', op: '=', order: '', num: !!q.value?.num };
    load(id, c, buildSteps(id, c), autoplay);
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-q]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    id = b.dataset.q;
    setup({ rebuild: true, autoplay: true });
  });

  let timer;
  valInput.addEventListener('input', () => {
    const raw = valInput.value.trim();
    const q = Q[id];
    let ok = raw.length > 0 && raw.length <= 40;
    if (q.value?.num) ok = /^-?\d{1,6}$/.test(raw);
    valInput.setAttribute('aria-invalid', String(!ok));
    valHint.textContent = ok ? '' : q.value?.num ? 'Enter a whole number.' : 'Enter up to 40 characters.';
    clearTimeout(timer);
    if (ok) timer = setTimeout(() => setup({ rebuild: false, autoplay: false }), 350);
  });

  setup({ rebuild: true, autoplay: false });

  mountLab(stage, {
    summary: 'Change the query, the comparison, the value and the order',
    intro: 'Pick a query, change its comparison and value, or sort it. Run it to see the CQN, the plain SQL with its joins, and which rows come back.',
    fields: [
      { id: 'form', label: 'Query', type: 'select', options: [['select', 'Path in select'], ['where', 'Path in where'], ['infix', 'Infix filter'], ['from', 'Path in from'], ['exists', 'Exists predicate']] },
      { id: 'op', label: 'Comparison', type: 'select', options: ['=', '<>', '<', '>', '<=', '>='] },
      { id: 'value', label: 'Value', type: 'text', hint: 'A name, a genre, or a stock number' },
      { id: 'order', label: 'order by', type: 'select', options: [['none', 'none'], ['title', 'title'], ['author.name', 'author.name']] },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'cql-order', title: 'Books by author name', task: 'List every book with its author\'s name, sorted by the author\'s name.',
        start: { form: 'select', value: '' }, outcome: 'OK: 5 rows',
        check: (v) => v.order === 'author.name' || 'Sort by the author\'s name, not the title.',
        hint: 'A path expression can go where a column name goes, in more clauses than select and where.',
        solution: { order: 'author.name' },
        done: 'Path expressions work in any of the SQL clauses: the same is valid for <code>group by</code>, <code>having</code>, and <code>order by</code>. <code>author.name</code> sorts by the joined alias.' },
      { id: 'cql-exists', title: 'Authors with big stock', task: 'Find the authors who have at least one book with more than 300 copies in stock.',
        start: { form: 'exists', value: '11', op: '=' }, outcome: 'OK: 1 row',
        check: (v) => (v.form === 'exists' && v.op === '>' && String(v.value).trim() === '300') || 'Use the exists predicate with stock > 300.',
        hint: 'Keep the exists predicate and change only its filter.',
        solution: { op: '>', value: '300' },
        done: 'Use a filtered path expression to test if any element of the associated collection matches the given filter: <code>EXISTS books[stock &gt; 300]</code> unfolds to an <code>EXISTS</code> subquery.' },
      { id: 'cql-infix', title: 'Narrow the join', task: 'With the infix filter, get the title of Agatha Christie\'s Romance book.',
        start: { form: 'infix', value: 'Mystery', op: '=' }, outcome: 'OK: 1 row',
        check: (v) => (v.form === 'infix' && v.op === '=' && String(v.value).trim() === 'Romance') || 'Filter books by genre Romance.',
        hint: 'The filter in the brackets decides which books the join keeps.',
        solution: { value: 'Romance' },
        done: 'Append infix filters to associations in path expressions to narrow the resulting joins: the filter goes into the <code>LEFT JOIN</code>\'s <code>ON</code> condition.' },
    ],
    run: (v) => { const { id: qid, c } = check(v); return buildSteps(qid, c); },
    onRun(r, v) {
      const { id: qid, c } = check(v);
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(qid, c, r, true);
    },
    onReset() { choices.querySelector('[data-q="select"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: '<code>SELECT title, author.name from Books</code>: what does <code>author</code> become in plain SQL?', options: ['A subquery', 'A table alias from a LEFT OUTER JOIN', 'A new column in Books'], answer: 1,
      why: 'Path expressions in all other clauses resolve each prefix to a table alias from a corresponding <code>LEFT OUTER JOIN</code>.' },
    { q: 'What does a path in a <code>from</code> clause, like <code>Authors[name=\'…\'].books</code>, unfold to?', options: ['A LEFT JOIN', 'A semi join with EXISTS', 'A UNION'], answer: 1,
      why: 'Path expressions in from clauses fetch only entries associated to a parent entity. They unfold to <em>SEMI JOINS</em> in plain SQL queries.' },
    { q: 'An infix filter <code>books[genre=\'Mystery\']</code> sits in the select list. Where does the filter go in SQL?', options: ['Into the join\'s ON condition', 'Into the outer WHERE clause'], answer: 0,
      why: 'Infix filters narrow the resulting joins: capire\'s plain SQL adds <code>AND ( books.genre = \'Mystery\' )</code> to the join\'s ON condition.' },
    { q: 'Do path expressions work in <code>order by</code>?', options: ['Yes', 'No, only in select and where'], answer: 0,
      why: 'capire: the same is valid for <code>group by</code>, <code>having</code>, and <code>order by</code>.' },
  ], { href: `${CAP}cds/cql#path-expressions` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
