// Scene: the same question asked of different models. A request goes through the service's
// generic handler, which reads a view; the database does the work that view asks for.
// Models, views and advice are capire's (guides/databases/performance). The SQL was compiled
// from capire's CDS with cds compile --to sql (@sap/cds 10.2.3, SQLite dialect). The warning
// signs are the ones capire names; capire gives no numbers, so none are shown.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/guides/databases/performance';
const SQL = {"union": "CREATE VIEW FruitsByVendor AS SELECT\n  Apples_0.ID,\n  Apples_0.createdAt,\n  Apples_0.createdBy,\n  Apples_0.modifiedAt,\n  Apples_0.modifiedBy,\n  Apples_0.description,\n  Apples_0.vendor_ID,\n  Apples_0.appleDetails\nFROM Apples AS Apples_0\nUNION SELECT\n  Bananas_1.ID,\n  Bananas_1.createdAt,\n  Bananas_1.createdBy,\n  Bananas_1.modifiedAt,\n  Bananas_1.modifiedBy,\n  Bananas_1.description,\n  Bananas_1.vendor_ID,\n  Bananas_1.bananaDetails\nFROM Bananas AS Bananas_1\nUNION SELECT\n  Cherries_2.ID,\n  Cherries_2.createdAt,\n  Cherries_2.createdBy,\n  Cherries_2.modifiedAt,\n  Cherries_2.modifiedBy,\n  Cherries_2.description,\n  Cherries_2.vendor_ID,\n  Cherries_2.cherryDetails\nFROM Cherries AS Cherries_2\nUNION SELECT\n  Mangos_3.ID,\n  Mangos_3.description,\n  Mangos_3.vendor_ID\nFROM (Mangos AS Mangos_3 LEFT JOIN Vendor AS vendor_4 ON Mangos_3.vendor_ID = vendor_4.ID)\nWHERE vendor_4.description = 'TopFruitCompany';", "fruit": "CREATE VIEW FruitsByVendor AS SELECT\n  Fruit_0.ID,\n  Fruit_0.description,\n  Fruit_0.vendor_ID\nFROM (Fruit AS Fruit_0 LEFT JOIN Vendor AS vendor_1 ON Fruit_0.vendor_ID = vendor_1.ID)\nWHERE vendor_1.description = 'TopFruitCompany';", "denorm": "CREATE VIEW FruitsByVendor AS SELECT\n  Fruit_0.ID,\n  Fruit_0.description,\n  Fruit_0.vendor_ID\nFROM (Fruit AS Fruit_0 LEFT JOIN Vendor AS vendor_1 ON Fruit_0.vendor_ID = vendor_1.ID)\nWHERE vendor_1.description = 'TopFruitCompany';", "denormTable": "CREATE TABLE Fruit (\n  appleDetails NVARCHAR(255),\n  bananaDetails NVARCHAR(255),\n  cherryDetails NVARCHAR(255),\n  mangoDetails NVARCHAR(255),\n  ID NVARCHAR(36) NOT NULL,\n  createdAt TIMESTAMP_TEXT,\n  createdBy NVARCHAR(255),\n  modifiedAt TIMESTAMP_TEXT,\n  modifiedBy NVARCHAR(255),\n  type NVARCHAR(255),\n  description NVARCHAR(255),\n  vendor_ID NVARCHAR(36),\n  PRIMARY KEY(ID)\n);", "joinAll": "CREATE VIEW OrdersItemsViewJoin AS SELECT\n  OrdersHeaders_0.ID AS Header_ID,\n  OrdersHeaders_0.OrderNo AS OrderNo,\n  OrdersHeaders_0.buyer AS buyer,\n  OrdersHeaders_0.currency_code AS currency_code,\n  OrdersItems_1.ID AS Item_ID,\n  OrdersItems_1.product_ID AS product_ID,\n  OrdersItems_1.quantity AS quantity,\n  OrdersItems_1.title AS title,\n  OrdersItems_1.price AS price\nFROM (OrdersHeaders AS OrdersHeaders_0 INNER JOIN OrdersItems AS OrdersItems_1 ON OrdersHeaders_0.ID = OrdersItems_1.Header_ID);", "joinFilter": "CREATE VIEW FilteredOrdersJoin AS SELECT\n  OrdersHeaders_0.ID AS Header_ID,\n  OrdersHeaders_0.OrderNo AS OrderNo,\n  OrdersHeaders_0.buyer AS buyer,\n  OrdersHeaders_0.currency_code AS currency_code,\n  OrdersItems_1.ID AS Item_ID,\n  OrdersItems_1.product_ID AS product_ID,\n  OrdersItems_1.quantity AS quantity,\n  OrdersItems_1.title AS title,\n  OrdersItems_1.price AS price\nFROM (OrdersHeaders AS OrdersHeaders_0 INNER JOIN OrdersItems AS OrdersItems_1 ON OrdersHeaders_0.ID = OrdersItems_1.Header_ID)\nWHERE OrdersItems_1.price > 100;", "joinSort": "CREATE VIEW SortedOrdersJoin AS SELECT\n  OrdersHeaders_0.ID AS Header_ID,\n  OrdersHeaders_0.OrderNo AS OrderNo,\n  OrdersHeaders_0.buyer AS buyer,\n  OrdersHeaders_0.currency_code AS currency_code,\n  OrdersItems_1.ID AS Item_ID,\n  OrdersItems_1.product_ID AS product_ID,\n  OrdersItems_1.quantity AS quantity,\n  OrdersItems_1.title AS title,\n  OrdersItems_1.price AS price\nFROM (OrdersHeaders AS OrdersHeaders_0 INNER JOIN OrdersItems AS OrdersItems_1 ON OrdersHeaders_0.ID = OrdersItems_1.Header_ID)\nORDER BY title;", "assoc": "CREATE VIEW OrderItemsViewAssoc AS SELECT\n  OrdersHeaders_0.createdAt,\n  OrdersHeaders_0.createdBy,\n  OrdersHeaders_0.modifiedAt,\n  OrdersHeaders_0.modifiedBy,\n  OrdersHeaders_0.ID,\n  OrdersHeaders_0.OrderNo,\n  OrdersHeaders_0.buyer,\n  OrdersHeaders_0.currency_code\nFROM OrdersHeaders AS OrdersHeaders_0;", "assocFilter": "CREATE VIEW FilteredOrdersAssoc AS SELECT\n  __select_2___0.ID AS Flatten_ID,\n  __select_2___0.product_ID AS Flatten_product_ID,\n  __select_2___0.quantity AS Flatten_quantity,\n  __select_2___0.title AS Flatten_title,\n  __select_2___0.price AS Flatten_price,\n  __select_2___0.Header_ID AS Flatten_Header_ID,\n  Header_2.OrderNo AS Flatten_OrderNo,\n  Header_2.buyer AS Flatten_buyer,\n  Header_2.currency_code AS Flatten_currency_code\nFROM ((SELECT\n    OrdersItems_1.ID,\n    OrdersItems_1.product_ID,\n    OrdersItems_1.quantity,\n    OrdersItems_1.title,\n    OrdersItems_1.price,\n    OrdersItems_1.Header_ID\n  FROM OrdersItems AS OrdersItems_1\n  WHERE OrdersItems_1.price > 100) AS __select_2___0 LEFT JOIN OrdersHeaders AS Header_2 ON __select_2___0.Header_ID = Header_2.ID);", "assocSort": "CREATE VIEW SortedOrdersAssoc AS SELECT\n  __select_2___0.ID AS Flatten_ID,\n  __select_2___0.product_ID AS Flatten_product_ID,\n  __select_2___0.quantity AS Flatten_quantity,\n  __select_2___0.title AS Flatten_title,\n  __select_2___0.price AS Flatten_price,\n  __select_2___0.Header_ID AS Flatten_Header_ID,\n  Header_2.OrderNo AS Flatten_OrderNo,\n  Header_2.buyer AS Flatten_buyer,\n  Header_2.currency_code AS Flatten_currency_code\nFROM ((SELECT\n    OrdersItems_1.ID,\n    OrdersItems_1.product_ID,\n    OrdersItems_1.quantity,\n    OrdersItems_1.title,\n    OrdersItems_1.price,\n    OrdersItems_1.Header_ID\n  FROM OrdersItems AS OrdersItems_1\n  ORDER BY OrdersItems_1.title) AS __select_2___0 LEFT JOIN OrdersHeaders AS Header_2 ON __select_2___0.Header_ID = Header_2.ID);", "case": "CREATE VIEW OrdersItemsView AS SELECT\n  OrdersItems_0.ID,\n  OrdersItems_0.product_ID,\n  OrdersItems_0.quantity,\n  OrdersItems_0.title,\n  OrdersItems_0.price,\n  OrdersItems_0.Header_ID,\n  CASE WHEN OrdersItems_0.quantity > 500 THEN 'Large' WHEN OrdersItems_0.quantity > 100 THEN 'Medium' ELSE 'Small' END AS category\nFROM OrdersItems AS OrdersItems_0;", "stored": "CREATE TABLE my_OrdersItems (\n  ID NVARCHAR(36) NOT NULL,\n  quantity INTEGER,\n  title NVARCHAR(255),\n  price DOUBLE,\n  category NVARCHAR(255) GENERATED ALWAYS AS (CASE WHEN quantity > 500 THEN 'Large' WHEN quantity > 100 THEN 'Medium' ELSE 'Small' END) STORED,\n  PRIMARY KEY(ID)\n);"};

const FRUIT_BAD = `entity Apples : cuid, managed {
  description  : String;
  vendor       : Association to one Vendor;
  appleDetails : appleDetailsType;
}
entity Bananas : cuid, managed { … bananaDetails … }
entity Cherries : cuid, managed { … cherryDetails … }
entity Mangos : cuid, managed { … mangoDetails … }

view FruitsByVendor as
select from Apples   UNION
select from Bananas  UNION
select from Cherries UNION
select from Mangos
{ID, description, vendor}
where vendor.description = 'TopFruitCompany';`;
const FRUIT_NORM = `entity Fruit : cuid, managed {
    type          : String enum { apple; banana; cherry; mango };
    description   : String;
    vendor        : Association to one Vendor;
    appleDetails  : Composition of AppleDetails;
    bananaDetails : Composition of BananaDetails;
    cherryDetails : Composition of CherryDetails;
    mangoDetails  : Composition of MangoDetails;
}

view FruitsByVendor as select from Fruit {
  ID, description, vendor
} where vendor.description = 'TopFruitCompany';`;
const FRUIT_DENORM = `aspect apple  { appleDetails  : appleDetailsType; };
aspect banana { bananaDetails : bananaDetailsType;};
aspect cherry { cherryDetails : cherryDetailsType;};
aspect mango  { mangoDetails  : mangoDetailsType; };
entity Fruit : apple, banana, cherry, mango, cuid, managed {
    type        : String enum { apple; banana; cherry; mango };
    description : String;
    vendor      : Association to one Vendor;
}

view FruitsByVendor as select from Fruit {
  ID, description, vendor
} where vendor.description = 'TopFruitCompany';`;
const COLS = `    OrdersHeaders.ID        as Header_ID,
    OrdersHeaders.OrderNo   as OrderNo,
    …
    OrdersItems.title       as title,
    OrdersItems.price       as price`;
const JOIN = {
  all: `view OrdersItemsViewJoin as select\n${COLS}\nfrom OrdersHeaders JOIN OrdersItems on OrdersHeaders.ID = OrdersItems.Header.ID;`,
  filter: `view FilteredOrdersJoin as select\n${COLS}\nfrom OrdersHeaders JOIN OrdersItems on OrdersHeaders.ID = OrdersItems.Header.ID\nwhere price > 100;`,
  sort: `view SortedOrdersJoin as select\n${COLS}\nfrom OrdersHeaders JOIN OrdersItems on OrdersHeaders.ID = OrdersItems.Header.ID\norder by title;`,
};
const ASSOC = {
  all: 'entity OrderItemsViewAssoc as projection on OrdersHeaders;',
  expand: 'entity OrderItemsViewAssoc as projection on OrdersHeaders;',
  filter: "view FilteredOrdersAssoc as select {*, Header.OrderNo, Header.buyer, Header.currency } as Flatten\nfrom (\n  select from OrdersItems {*}\n  where OrdersItems.price > 100\n);",
  sort: 'view SortedOrdersAssoc as select {*, Header.OrderNo, Header.buyer, Header.currency } as Flatten\nfrom (\n  select from OrdersItems {*} order by OrdersItems.title\n);',
};
const CASE = "entity OrdersItemsView as projection on OrdersItems {\n    *,\n    case\n       when quantity > 500 then 'Large'\n       when quantity > 100 then 'Medium'\n       else 'Small'\n    end as category : String\n};";
const STORED = "extend my.OrdersItems with {\n    category: String = case\n       when quantity > 500 then 'Large'\n       when quantity > 100 then 'Medium'\n       else 'Small'\n     end stored;\n}";

const MODELS = {
  union: { label: 'UNION of 4 entities', group: 'fruit' },
  fruit: { label: 'normalized Fruit', group: 'fruit' },
  denorm: { label: 'de-normalized Fruit', group: 'fruit' },
  join: { label: 'static JOIN view', group: 'orders' },
  assoc: { label: 'projection with association', group: 'orders' },
  case: { label: 'case on read', group: 'calc' },
  stored: { label: 'stored on write', group: 'calc' },
};

// shorten real SQL for the travelling card: keep the structure, fold column lists
function shortSql(s) {
  const out = [];
  s.split('\n').forEach((l) => {
    const t = l.trim();
    if (/^(CREATE|FROM|WHERE|ORDER|UNION|\(SELECT|\) AS)/.test(t) || /GENERATED|CASE/.test(t)) out.push(t.replace(/^CREATE VIEW (\w+) AS SELECT$/, 'SELECT … ($1)').replace(/^UNION SELECT$/, 'UNION SELECT …').slice(0, 64) + (t.length > 64 ? '…' : ''));
    else if (out[out.length - 1] !== '  …') out.push('  …');
  });
  return out.filter((l, i, a) => !(l === '  …' && i === a.length - 1));
}

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Client', sub: 'Fiori UI or browser', outCaption: 'Asks for data', inCaption: 'Gets the data', grow: 1, min: 190,
    info: { what: 'A UI asking the service for a list. The question stays the same; only the model behind it changes.', like: 'A customer asking for the same list in different shops.' } },
  { id: 'srv', kind: 'service', title: 'Service', sub: 'generic handlers', grow: 2.4,
    info: { what: 'A CAP service serving the views and projections. Its generic handler turns the request into a query on the view, so the view\'s definition decides what the database has to do.',
      like: 'The clerk who passes your question to the storeroom as written in the catalog.',
      capire: 'Find here some considerations and advice for CDS modeling with performance focus.', href: CAPIRE },
    stations: [
      { id: 'view', title: 'model', code: 'view / projection', does: 'The CDS definition being read',
        info: { what: 'The view, projection or calculated field behind the request. This is where performance is decided: capire\'s advice is about the model, not the code.',
          like: 'How the catalog is organized.',
          capire: 'Polymorphism might be the root cause for severe performance issues due to the usage of UNIONs, CASEs and complex JOINs.', href: `${CAPIRE}#polymorphism` } },
      { id: 'gen', title: 'on', code: 'generic handler', does: 'Sends the query to the database',
        info: { what: 'CAP\'s generic handler reads the view. The SQL card shows the view as compiled from the model with <code>cds compile --to sql</code>.',
          like: 'The clerk reads the catalog page and fetches what it says.',
          capire: 'UNIONs in views come with a performance penalty and complex modelling.', href: `${CAPIRE}#avoid-union` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'what it has to do', grow: 1.7, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database executes the SQL. The table lists the work the query asks for, step by step, and marks the ones capire warns about.',
      like: 'The storeroom: how many shelves it has to walk to.',
      capire: 'Filtering beforehand prevents the full join from being materialized and then reduced to a smaller subset.', href: `${CAPIRE}#filtering` },
    table: { name: 'work for this query', key: 'step', columns: ['step', 'capire warns'], rows: [],
      info: { what: 'The work the SQL asks the database for, read from the compiled SQL, with the warning signs capire names. It is not a measured query plan: optimizers may do better.', like: 'A checklist of the storeroom trips.' } } },
];

const PATH = '/odata/v4/catalog';
function plan(o) {
  const g = MODELS[o.model].group;
  const q = o.query;
  const ok = { fruit: ['all'], orders: o.model === 'join' ? ['all', 'filter', 'sort'] : ['all', 'expand', 'filter', 'sort'], calc: ['all', 'category', 'write'] }[g];
  if (!ok.includes(q)) {
    if (g === 'fruit') throw new LabError('FruitsByVendor already filters by vendor. Pick "read the view" for the fruit models.');
    if (q === 'expand') throw new LabError('The static JOIN view has no Items association to expand: its columns are flat. Pick the projection with association.');
    if (g === 'orders') throw new LabError('Pick read, filter price > 100, sort by title or $expand for the orders models.');
    throw new LabError('Pick read, filter by category or write an item for the calculated field models.');
  }
  let url, cds, sql, work, signs, rows;
  if (g === 'fruit') {
    url = `${PATH}/FruitsByVendor`;
    cds = { union: FRUIT_BAD, fruit: FRUIT_NORM, denorm: FRUIT_DENORM }[o.model];
    sql = o.model === 'denorm' ? `${SQL.denorm}\n\n-- the single, sparsely populated table:\n${SQL.denormTable}` : SQL[o.model];
    if (o.model === 'union') {
      work = [['read Apples', ''], ['read Bananas', ''], ['read Cherries', ''], ['read Mangos', ''], ['UNION the 4 selects', 'UNION'], ['join Vendor, filter', '']];
      signs = ['UNION ×3'];
      rows = ['4 entities, 4 associations to Vendor'];
    } else {
      work = [['read Fruit', o.model === 'denorm' ? 'sparse table: not an issue' : ''], ['join Vendor, filter', '']];
      signs = [];
      rows = ['1 entity, 1 association to Vendor'];
    }
  } else if (g === 'orders') {
    if (o.model === 'join') {
      url = `${PATH}/${{ all: 'OrdersItemsViewJoin', filter: 'FilteredOrdersJoin', sort: 'SortedOrdersJoin' }[q]}`;
      cds = JOIN[q];
      sql = SQL[{ all: 'joinAll', filter: 'joinFilter', sort: 'joinSort' }[q]];
      work = [['JOIN OrdersHeaders, OrdersItems', 'static JOIN']];
      signs = ['JOIN on every read'];
      if (q === 'filter') { work.push(['filter price > 100', 'after the JOIN']); signs.push('filter after the JOIN'); }
      if (q === 'sort') { work.push(['sort by title', 'after the JOIN']); signs.push('sort after the JOIN'); }
    } else {
      url = q === 'expand' ? `${PATH}/OrderItemsViewAssoc?$expand=Items&$select=OrderNo,Items/title` : `${PATH}/${{ all: 'OrderItemsViewAssoc', filter: 'FilteredOrdersAssoc', sort: 'SortedOrdersAssoc' }[q]}`;
      cds = ASSOC[q];
      sql = SQL[{ all: 'assoc', expand: 'assoc', filter: 'assocFilter', sort: 'assocSort' }[q]];
      work = { all: [['read OrdersHeaders', '']], expand: [['read OrdersHeaders', ''], ['follow Items, on demand', '']], filter: [['filter OrdersItems price > 100', ''], ['join Header to the result', '']], sort: [['sort OrdersItems by title', ''], ['join Header to the result', '']] }[q];
      signs = [];
    }
  } else {
    const isCase = o.model === 'case';
    url = q === 'write' ? `POST ${PATH}/OrdersItems` : `${PATH}/${isCase ? 'OrdersItemsView' : 'OrdersItems'}${q === 'category' ? "?$filter=category eq 'Large'" : ''}`;
    cds = isCase ? CASE : STORED;
    sql = isCase ? SQL.case : SQL.stored;
    if (q === 'write') { work = [['insert the item', ''], [isCase ? 'nothing calculated' : 'CASE computed once', isCase ? '' : 'on write']]; signs = []; }
    else if (isCase) {
      work = [['read OrdersItems', ''], ['CASE for every row', 'calculated on read']];
      signs = ['CASE on every read'];
      if (q === 'category') { work.push(['filter on the CASE result', 'full table scan']); signs.push('full table scan'); }
    } else {
      work = [['read OrdersItems', ''], ...(q === 'category' ? [['filter on stored category', '']] : [['category is a stored column', '']])];
      signs = [];
    }
  }
  return { url: url.startsWith('POST') ? url : `GET ${url}`, cds, sql, work, signs };
}

function simulate(o) {
  const p = plan(o);
  const steps = [];
  const shown = [];
  const tbl = (fresh = []) => ({ db: { rows: shown.map(([step, w]) => ({ step, 'capire warns': w })), fresh, hi: [], empty: 'No work yet' } });
  const [method, ...rest] = p.url.split(' ');
  const path = rest.join(' ');
  const req = { title: 'HTTP request', meta: method, pill: `${method} ${path.replace(PATH, '').split('?')[0]}`, lines: [`${method} ${path.replace(PATH, '')}`] };
  const g = { user: { ...req, title: 'Sent' } };
  const m = MODELS[o.model];
  steps.push({ at: 'user', token: req, tables: tbl(), code: [], file: 'cds', cap: `The client sends <code>${method} ${path.replace(PATH, '')}</code>. Behind it: the ${m.label}.`, simple: 'The screen asks for a list.' });
  const keyCds = { union: ['UNION'], fruit: ['view FruitsByVendor'], denorm: ['entity Fruit :'], join: ['JOIN OrdersItems', 'where price', 'order by title'], assoc: o.query === 'all' || o.query === 'expand' ? ['projection on OrdersHeaders'] : ['select from OrdersItems', 'where OrdersItems.price', 'order by OrdersItems.title'], case: ['case'], stored: ['end stored'] }[o.model];
  steps.push({ at: 'view', token: { title: 'CDS model', meta: m.label, pill: o.model, lines: p.cds.split('\n').filter((l) => keyCds.some((k) => l.includes(k))).slice(0, 4).map((l) => l.trim()) }, ghosts: g, tables: tbl(), code: keyCds, file: 'cds',
    cap: {
      union: 'The view merges four semantically related entities with <code>UNION</code>. capire: UNIONs in views come with a performance penalty and complex modelling.',
      fruit: 'One normalized <code>Fruit</code> entity: <code>Fruit</code> is like an interface to all children, with only one association to <code>Vendor</code>.',
      denorm: 'A completely de-normalized <code>Fruit</code>: the details come in through aspects, into a single, sparsely populated table.',
      join: 'A static view, using a <code>JOIN</code> of headers and items.',
      assoc: o.query === 'all' || o.query === 'expand' ? 'A dynamic entity: a projection on <code>OrdersHeaders</code> that keeps the association to <code>Items</code>.' : `The items are ${o.query === 'filter' ? 'filtered' : 'sorted'} first, then joined back to the headers with the help of an association.`,
      case: 'A <code>case</code> statement in the projection, computed when the data is read.',
      stored: 'The same <code>case</code>, as a redundant attribute filled at write: <code>stored</code>.',
    }[o.model], simple: 'This is how the list is described in the model.' });
  const sqlHi = { union: ['UNION SELECT'], fruit: ['FROM'], denorm: ['FROM (Fruit'], join: ['INNER JOIN', 'WHERE', 'ORDER BY'], assoc: ['FROM', 'WHERE OrdersItems_1.price', 'ORDER BY OrdersItems_1.title'], case: ['CASE WHEN'], stored: ['GENERATED ALWAYS'] }[o.model];
  steps.push({ at: 'gen', token: { title: 'SQL', meta: 'compiled from the model', pill: 'SQL', lines: shortSql(p.sql.split('\n\n')[0]).slice(0, 7) }, ghosts: g, tables: tbl(), code: sqlHi, file: 'sql',
    cap: o.query === 'write' ? 'The generic handler inserts the new item.' : 'The generic handler reads the view. The database gets the SQL compiled from it.', simple: 'The clerk passes the question on to the storeroom.' });
  p.work.forEach((w) => shown.push(w));
  steps.push({ at: 'db', token: { title: 'database work', meta: `${p.work.length} steps`, pill: 'work', lines: p.work.map(([s, w]) => (w ? `${s}  (${w})` : s)) }, ghosts: g, active: ['gen'], tables: tbl(p.work.map((w) => w[0])), code: [], file: 'sql',
    cap: p.signs.length ? `The database does what the SQL asks. capire warns about: ${p.signs.join(', ')}.` : 'The database does what the SQL asks. None of the steps is one capire warns about.',
    simple: p.signs.length ? 'The storeroom has to do extra trips.' : 'The storeroom goes straight to the right shelf.' });
  steps.push({ at: 'db:back', token: { title: 'rows', meta: o.query === 'write' ? '1 row written' : 'result', pill: 'rows', lines: [o.query === 'write' ? 'inserted' : o.query === 'expand' ? 'headers with their Items' : 'the matching rows'] }, ghosts: g, active: ['gen'], tables: { db: { rows: shown.map(([step, w]) => ({ step, 'capire warns': w })), hi: p.work.filter((w) => w[1] && !/not an issue|on write/.test(w[1])).map((w) => w[0]) } }, code: [], file: 'sql',
    cap: 'The result comes back. The steps capire warns about stay marked.', simple: 'The answer comes back.' });
  const meter = p.signs.length ? `${p.signs.length} warning sign${p.signs.length === 1 ? '' : 's'}` : 'no warning signs';
  steps.push({ at: 'user:back', token: { title: 'Response', meta: meter, pill: meter, lines: p.signs.length ? p.signs.map((s) => `! ${s}`) : ['nothing capire warns about'] }, ghosts: g, tables: { db: { rows: shown.map(([step, w]) => ({ step, 'capire warns': w })), hi: p.work.filter((w) => w[1] && !/not an issue|on write/.test(w[1])).map((w) => w[0]) } }, code: [], file: 'cds',
    cap: {
      union: 'Same answer, but with UNIONs. Starting a new model, you should never need to use UNION: re-model as in Polymorphism.',
      fruit: 'Less associations to be built and no UNIONs in your queries.',
      denorm: 'A single, sparsely populated table is not an issue using modern databases with variable page sizes. The optimizer will take care of it.',
      join: o.query === 'filter' ? 'This query needs to identify that prices can be filtered before the join. Filtering beforehand prevents the full join from being materialized and then reduced to a smaller subset.' : o.query === 'sort' ? 'Sorting on the right table after a JOIN can lead to performance issues.' : 'The static view joins headers and items on every read, whether the UI needs the items or not.',
      assoc: o.query === 'all' ? 'You get only the <code>OrdersHeaders</code> without the corresponding <code>Items</code> by default.' : o.query === 'expand' ? 'A JOIN will not be executed until you explicitly use the OData feature <code>$expand</code> to get the Items as well.' : `${o.query === 'filter' ? 'Filtering' : 'Sorting'} happens on <code>OrdersItems</code> first, then the result is joined back to the headers.`,
      case: o.query === 'write' ? 'Writing computes nothing, but every later read computes the CASE again.' : o.query === 'category' ? 'Case statements can\'t leverage indices; sorting or filtering forces a full table scan and expression materialization.' : 'Database operations on calculated fields cannot leverage any DB indexes.',
      stored: o.query === 'write' ? 'The CASE is computed once, on write, and stored with the row.' : 'Pre-calculate on write (once) instead of on read (many times): reads just use the stored column.',
    }[o.model], simple: p.signs.length ? 'You get your list, but the model made the storeroom work harder than needed.' : 'You get your list, the easy way.' });
  return { steps, outcome: p.signs.length ? p.signs.join(', ') : 'no warning signs', p };
}

const DEF = { model: 'union', query: 'all' };
const SCEN = {
  union: { ...DEF },
  fruit: { model: 'fruit', query: 'all' },
  joinFilter: { model: 'join', query: 'filter' },
  expand: { model: 'assoc', query: 'expand' },
  caseFilter: { model: 'case', query: 'category' },
};

export function mountPerformance(stage) {
  const choices = stage.querySelector('#pf-choices');
  const flow = new Flow(stage.querySelector('#pf-flow'), { actors: ACTORS, label: 'One request, different models, and the work the database does' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#pf-code'), [
    { id: 'cds', label: 'model.cds', lang: 'cds', code: S.union.p.cds },
    { id: 'sql', label: 'compiled SQL', lang: 'sql', code: S.union.p.sql },
  ], { label: 'Model and compiled SQL' });
  let run = S.union;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'cds', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2800, name: 'Query flow' });
  const load = (r) => { run = r; code.setCode('cds', r.p.cds); code.setCode('sql', r.p.sql); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Rewrite the model and watch the warning signs',
    intro: 'Pick a model and what the UI does with it. The SQL comes from compiling capire\'s CDS; the warning signs are the ones capire names.',
    fields: [
      { id: 'model', label: 'Model', type: 'select', options: [['union', 'Fruits: UNION of 4 entities'], ['fruit', 'Fruits: normalized Fruit'], ['denorm', 'Fruits: de-normalized Fruit'], ['join', 'Orders: static JOIN view'], ['assoc', 'Orders: projection with association'], ['case', 'Items: case on read'], ['stored', 'Items: category stored on write']] },
      { id: 'query', label: 'The UI', type: 'select', options: [['all', 'reads the view'], ['filter', 'filters price > 100'], ['sort', 'sorts by title'], ['expand', 'uses $expand=Items'], ['category', "filters category eq 'Large'"], ['write', 'writes a new item']] },
    ],
    defaults: DEF,
    presets: [
      { label: 'UNION', values: {}, expect: 'UNION ×3', note: 'UNIONs in views come with a performance penalty.' },
      { label: 'Normalized', values: { model: 'fruit' }, expect: 'no warning signs', note: 'No UNIONs in your queries.' },
      { label: 'De-normalized', values: { model: 'denorm' }, expect: 'no warning signs', note: 'A sparsely populated table is not an issue.' },
      { label: 'JOIN, then filter', values: { model: 'join', query: 'filter' }, expect: 'JOIN on every read, filter after the JOIN', note: 'The full join may be materialized and then reduced.' },
      { label: 'Filter, then join', values: { model: 'assoc', query: 'filter' }, expect: 'no warning signs', note: 'Filter on the items first, then join back.' },
      { label: '$expand on demand', values: { model: 'assoc', query: 'expand' }, expect: 'no warning signs', note: 'A JOIN only when you ask for the Items.' },
      { label: 'Filter on CASE', values: { model: 'case', query: 'category' }, expect: 'CASE on every read, full table scan', note: 'Calculated fields cause full table scans.' },
      { label: 'Filter on stored', values: { model: 'stored', query: 'category' }, expect: 'no warning signs', note: 'Computed once, on write.' },
    ],
    challenges: [
      { id: 'pf-sort', title: 'Sort without the JOIN penalty',
        task: 'The UI sorts the order items by title through the static JOIN view. Rewrite the model so sorting raises no warning sign.',
        start: { model: 'join', query: 'sort' }, outcome: 'no warning signs',
        check: (v) => (v.query === 'sort' ? true : 'Keep sorting by title.'),
        hint: 'capire\'s good example sorts the items first and joins back with an association.', solution: { model: 'assoc', query: 'sort' },
        done: 'First sort on the <code>OrdersItems</code> and then join back to the <code>OrdersHeaders</code> with the help of an association.' },
      { id: 'pf-category', title: 'Filter on the category, cheaply',
        task: 'Filtering on <code>category</code> forces a full table scan. Change the model so the same filter raises no warning sign.',
        start: { model: 'case', query: 'category' }, outcome: 'no warning signs',
        check: (v) => (v.query === 'category' ? true : 'Keep filtering on category.'),
        hint: 'Pre-calculate once instead of on every read.', solution: { model: 'stored', query: 'category' },
        done: 'If re-modelling to avoid case statements isn\'t possible, the best optimization is to pre-calculate on write (once) instead on read (many times).' },
      { id: 'pf-union', title: 'Get rid of the UNION',
        task: 'Answer <em>FruitsByVendor</em> without any UNION, with only one association to <code>Vendor</code>.',
        start: { model: 'union', query: 'all' }, outcome: 'no warning signs',
        check: (v) => (MODELS[v.model].group === 'fruit' ? true : 'Stay with the fruit models.'),
        hint: 'capire shows two good ways: normalized and de-normalized.', solution: { model: 'fruit', query: 'all' },
        done: 'The normalized or de-normalized <code>Fruit</code> entities have the advantage that there is only one association to <code>Vendor</code> to be provided.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="union"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You start a new model with several kinds of fruit. Do you need a UNION?', options: ['Yes, one per kind', 'No'], answer: 1,
      why: 'Starting a new model, you should never need to use UNION. Model one general <code>Fruit</code>, normalized or de-normalized.' },
    { q: 'Why are calculated fields slow to filter on?', options: ['They can\'t leverage DB indexes', 'They are stored twice'], answer: 0,
      why: 'Database operations on calculated fields cannot leverage any DB indexes, which causes full table scans.' },
    { q: 'With <code>entity OrderItemsViewAssoc as projection on OrdersHeaders</code>, when is the JOIN to Items executed?', options: ['On every read', 'Only with $expand'], answer: 1,
      why: 'You get only the <code>OrdersHeaders</code> by default. A JOIN will not be executed until you explicitly use <code>$expand</code>.' },
    { q: 'A document has thousands of composed children and users edit one at a time in drafts. What does capire suggest?', options: ['Keep the composition', 'Decouple with associations'], answer: 1,
      why: 'Large documents with compositions are copied entirely into draft state, even when only one little part is changed. Decouple the document using associations instead.' },
    { q: 'Which option comes first for a string concatenation like a printed name?', options: ['Do the calculation on the UI', 'An event handler on read', 'A CASE in a view'], answer: 0,
      why: 'capire\'s order: do the calculation on the UI with field controls or custom controls (this applies to all kinds of string concatenation and formatting), then on-write, then on-read calculated fields, and event handlers on read only as a very last resort.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#pf-flow'));
  }
  return { flow, player };
}
