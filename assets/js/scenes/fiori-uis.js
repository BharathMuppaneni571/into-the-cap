// Scene: serving SAP Fiori UIs (the non-draft half of capire's guides/uis/fiori). A Fiori elements app
// reads the service's $metadata, where your annotations arrive as OData annotations, then reads the data.
// Four cases from capire: the Fiori preview of a list page (UI.LineItem, @title), simple value helps
// (@cds.odata.valuelist, @sap/cds/common), tree views (@hierarchy plus the UI5 manifest), and
// role-based visibility (UI.CreateHidden with $edmJson pointing to a singleton).
// Book and genre rows are from capire's bookshop sample data; currency rows from capire's CSV example.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const FI = 'https://cap.cloud.sap/docs/guides/uis/fiori';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', price: '11.11', currency_code: 'GBP' },
  { ID: 207, title: 'Jane Eyre', price: '12.34', currency_code: 'GBP' },
  { ID: 251, title: 'The Raven', price: '13.13', currency_code: 'USD' },
  { ID: 252, title: 'Eleonora', price: '14', currency_code: 'USD' },
  { ID: 271, title: 'Catweazle', price: '150', currency_code: 'JPY' },
];
const CURRENCIES = [
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
];
const GENRES = [
  { ID: '10aa…', name: 'Fiction', parent_ID: '', d: 0 },
  { ID: '11aa…', name: 'Drama', parent_ID: '10aa…', d: 1 },
  { ID: '12aa…', name: 'Poetry', parent_ID: '10aa…', d: 1 },
  { ID: '13aa…', name: 'Fantasy', parent_ID: '10aa…', d: 1 },
  { ID: '131a…', name: 'Fairy Tale', parent_ID: '13aa…', d: 2 },
  { ID: '20aa…', name: 'Non-Fiction', parent_ID: '', d: 0 },
  { ID: '21aa…', name: 'Biography', parent_ID: '20aa…', d: 1 },
  { ID: '22aa…', name: 'Autobiography', parent_ID: '21aa…', d: 2 },
];

/* ---------- code panel ---------- */

function files(o) {
  const lbl = o.label === '@Common.Label' ? '@Common.Label' : '@title';
  if (o.scenario === 'valuehelp') {
    const own = o.currency === 'own';
    return {
      anno: own
        ? `${o.valuelist ? '@cds.odata.valuelist\n' : ''}entity Currencies { key code ... }

service BookshopService {
   entity Books { //...
      currency : Association to Currencies;
   }
}`
        : `using { Currency } from '@sap/cds/common';
entity Books { //...
  currency : Currency;
}`,
      gen: own && !o.valuelist
        ? '<!-- no Common.ValueList annotation is generated\n     for Books/currency_code -->'
        : `<Annotations Target="AdminService.Books/currency_code">
  <Annotation Term="Common.ValueList">
    <Record Type="Common.ValueListType">
      <PropertyValue Property="CollectionPath" String="Currencies"/>
      <PropertyValue Property="Label" String="Currency"/>
      <PropertyValue Property="Parameters">
        <Collection>
          <Record Type="Common.ValueListParameterInOut">
            <PropertyValue Property="ValueListProperty" String="code"/>
            <PropertyValue Property="LocalDataProperty" PropertyPath="currency_code"/>
          </Record>
          <Record Type="Common.ValueListParameterDisplayOnly">
            <PropertyValue Property="ValueListProperty" String="name"/>
          </Record>
        </Collection>
      </PropertyValue>
    </Record>
  </Annotation>
</Annotations>`,
      more: `// @sap/cds/common, effective excerpt
type Currencies : Association to sap.common.Currencies;

context sap.common {
  entity Currencies : CodeList {...};
  entity CodeList { name : localized String; ... }
}

annotate sap.common.CodeList with @(
   UI.Identification: [name],
   cds.odata.valuelist,
);`,
    };
  }
  if (o.scenario === 'tree') {
    const h = o.hierarchy === 'none' ? '// no @hierarchy annotation' : `annotate AdminService.Genres with ${o.hierarchy};`;
    return {
      anno: `// db/schema.cds
entity Genres : cuid { //...
  parent : Association to Genres;
}

// app/genres/fiori-service.cds
${h}`,
      gen: o.hierarchy === 'none' ? '// nothing generated without @hierarchy' : `// declare a hierarchy with the qualifier "GenresHierarchy"
annotate AdminService.Genres with @Aggregation.RecursiveHierarchy #GenresHierarchy: {
  NodeProperty             : ID,    // identifies a node, usually the key
  ParentNavigationProperty : parent // navigates to a node's parent
};

extend AdminService.Genres with @(
  // The computed properties expected by Fiori to be present in hierarchy entities
  Hierarchy.RecursiveHierarchy #GenresHierarchy: {
    LimitedDescendantCount : LimitedDescendantCount,
    DistanceFromRoot       : DistanceFromRoot,
    DrillState             : DrillState,
    LimitedRank            : LimitedRank
  },
  // Disallow filtering on these properties from Fiori UIs
  Capabilities.FilterRestrictions.NonFilterableProperties: [
    'LimitedDescendantCount', 'DistanceFromRoot', 'DrillState', 'LimitedRank'
  ],
  // Disallow sorting on these properties from Fiori UIs
  Capabilities.SortRestrictions.NonSortableProperties: [
    'LimitedDescendantCount', 'DistanceFromRoot', 'DrillState', 'LimitedRank'
  ],
) columns { // Ensure we can query these columns from the database
  null as LimitedDescendantCount : Int16,
  null as DistanceFromRoot       : Int16,
  null as DrillState             : String,
  null as LimitedRank            : Int16
};`,
      more: o.manifest ? `  "sap.ui5": { ...
    "routing": { ...
      "targets": { ...
        "GenresList": { ...
          "options": {
            "settings": { ...
              "controlConfiguration": {
                "@com.sap.vocabularies.UI.v1.LineItem": {
                  "tableSettings": {
                    "hierarchyQualifier": "${o.qualifier}",
                    "type": "TreeTable"
                  }
                }
              }
            }
          }
        },
      },
    },` : '// manifest.json: no TreeTable configured',
    };
  }
  if (o.scenario === 'roles') {
    const p = o.path === 'short' ? '/Configuration/isAdmin' : '/CatalogService.EntityContainer/Configuration/isAdmin';
    return {
      anno: `@odata.singleton @cds.persistence.skip
entity Configuration {
    key ID: String;
    isAdmin : Boolean;
}

annotate service.Books with @(
    UI.CreateHidden : { $edmJson: {$Not: { $Path: '${p}'} } },
    UI.UpdateHidden : { $edmJson: {$Not: { $Path: '${p}'} } },
);`,
      gen: `// mock users, from cds.requires.auth
"alice": { "tenant": "t1", "roles": [ "admin" ] },
"bob":   { "tenant": "t1", "roles": [ "cds.ExtensionDeveloper" ] },`,
      more: `srv.on('READ', 'Configuration', async req => {
    req.reply({
        isAdmin: req.user.is('admin') //admin is the role, which for example is also used in @requires annotation
    });
});`,
    };
  }
  return {
    anno: `// app/browse/fiori-service.cds
annotate CatalogService.Books with @(
  UI: {
    SelectionFields: [ ID, price, currency_code ],
    LineItem: [
      {Value: title},
      {Value: author, Label:'{i18n>Author}'},
      {Value: genre.name},
      {Value: price},
      {Value: currency.symbol, Label:' '},
    ]
  }
);

annotate my.Books with { //...
   title ${lbl}: 'Book Title';
}`,
    gen: `// CDS            JSON Schema    OData
// @title         title          @Common.Label
// @description   description    @Core.Description`,
    more: o.previewFlag ? `{
  "cds": {
    "fiori": { "preview": true }
  }
}` : `// package.json: cds.fiori.preview not set
// the preview is automatically disabled in production`,
  };
}

/* ---------- the flow, one per scenario ---------- */

function actorsFor(o) {
  const tree = o.scenario === 'tree', vh = o.scenario === 'valuehelp', roles = o.scenario === 'roles';
  const table = vh
    ? { name: o.currency === 'own' ? 'Currencies' : 'sap.common.Currencies', key: 'code', columns: ['code', 'symbol', 'name'], rows: CURRENCIES,
      info: { what: 'The currencies code list. Rows from capire\'s CSV example for <code>sap.common.Currencies</code>.', like: 'The list of choices in a drop-down.' } }
    : tree
      ? { name: 'Genres', key: 'ID', columns: ['ID', 'name', 'parent_ID'], rows: GENRES,
        info: { what: 'Genres from capire\'s bookshop sample, with the recursive association <code>parent</code> stored as <code>parent_ID</code>. IDs are shortened here.', like: 'Index cards that each name their parent card.' } }
      : { name: 'Books', key: 'ID', columns: ['ID', 'title', 'price', 'currency_code'], rows: BOOKS,
        info: { what: 'The bookshop\'s books, from capire\'s sample data.', like: 'A shelf of index cards, one per book.' } };
  return [
    { id: 'user', kind: 'browser', title: 'Fiori app', sub: tree ? 'Browse Genres' : 'SAP Fiori elements', outCaption: 'Requests', inCaption: 'Renders', grow: 1.05, min: 200,
      info: { what: 'An SAP Fiori elements app in the browser. It renders its pages from the annotated metadata, then reads the data.',
        like: 'A form printer that lays out the page from a description instead of a hand-drawn design.',
        capire: 'SAP Fiori elements apps are generic front ends that construct and render pages and controls based on annotated metadata documents.', href: `${FI}#fiori-annotations` } },
    { id: 'srv', kind: 'service', title: tree ? 'AdminService' : 'CatalogService', sub: 'served via OData V4', grow: 2,
      info: { what: 'Your service, served via OData V4. CAP generates its <code>$metadata</code> document, including the annotations, and serves the data with generic handlers.',
        like: 'A shop that hands out both its catalogue layout and its goods.',
        capire: 'CAP provides out-of-the-box support for SAP Fiori elements.', href: FI },
      stations: [
        { id: 'meta', title: '$metadata', code: 'EDMX', does: 'Delivers annotations as OData terms',
          info: { what: 'The OData metadata document. Your CDS annotations, and the ones CAP derives for you, arrive here as OData annotations.',
            like: 'The page layout, written down for the printer.',
            capire: 'The annotations provide the semantic information needed to render that content, for example:', href: `${FI}#fiori-annotations` } },
        { id: 'on', title: 'on', code: roles ? "READ Configuration" : 'READ, generic', does: roles ? 'Replies isAdmin for this user' : 'Reads the rows',
          info: roles
            ? { what: 'Your <code>on</code> handler for the singleton. It replies with <code>isAdmin</code>, computed from the user\'s roles.', like: 'A clerk who checks your badge and says yes or no.',
              capire: 'Then, define an <code>on</code> handler to serve the request:', href: `${FI}#role-based-visibility` }
            : { what: 'CAP\'s generic handler serves the read from the database.', like: 'The clerk fetching the cards from the shelf.' } },
      ] },
    { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.6, min: 270, inCaption: 'Query in', outCaption: 'Rows out',
      info: { what: 'The primary database with your data.', like: 'The storeroom.' }, table },
  ];
}

const listLines = (rows) => rows.map((b) => `${b.title.padEnd(18)} ${b.price}`);

function simulate(o) {
  const steps = [];
  const fl = files(o);
  const res = (outcome, tone) => ({ steps, outcome, tone, files: fl });
  const T = (extra = {}, rows) => ({ db: { ...(rows ? { rows } : {}), ...extra } });

  if (o.scenario === 'preview') {
    const on = o.profile === 'development' || o.previewFlag;
    steps.push({ at: 'user', token: { title: 'index page', meta: o.profile, pill: 'index', lines: [['link', on ? 'Fiori preview, Books' : 'no Fiori preview'], ['profile', o.profile]] }, tables: T(), file: 'more', code: [on && o.previewFlag ? '"preview": true' : 'cds.fiori.preview'],
      cap: on ? 'For entities exposed via OData V4, a Fiori preview link appears on the index page. You click it for <code>Books</code>: it dynamically serves an SAP Fiori elements list page.' : 'The preview is meant for quick tests during development, not for production, and hence automatically disabled in production.',
      simple: on ? 'You click a link to see a ready-made list of books.' : 'In production, the quick preview link is switched off.' });
    if (!on) {
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'no preview', meta: 'production', pill: 'off', lines: ['set cds.fiori.preview: true', 'for test or demo purposes'] }, dim: ['meta', 'on'], tables: T(), file: 'more', code: ['disabled in production'],
        cap: 'To also enable it in cloud deployments for test or demo purposes, set <code>cds.fiori.preview: true</code> for Node.js apps.', simple: 'There is a switch if you want it anyway, for a demo.' });
      return res('no Fiori preview: production', 'fail');
    }
    steps.push({ at: 'meta', token: { title: 'GET $metadata', meta: 'EDMX', pill: '$metadata', lines: [['UI.SelectionFields', 'ID, price, currency_code'], ['UI.LineItem', 'title, author, genre.name, price, currency.symbol'], ['title', '@Common.Label: Book Title']], em: [2] }, tables: T(), file: 'anno', code: ['SelectionFields', 'LineItem: [', `title ${o.label}`],
      cap: `The list page first reads the service's metadata. Your annotations arrive as OData annotations; <code>${o.label}</code> on <code>title</code> arrives as <code>@Common.Label</code>.`, simple: 'The app reads the description of the page: which filters, which columns, which headings.' });
    steps.push({ at: 'user:back', token: { title: 'list page', meta: 'built from metadata', pill: 'layout', lines: [['filters', 'ID, price, currency'], ['columns', 'Book Title, Author, …, price']] }, tables: T(), file: o.label === '@title' ? 'gen' : 'anno', code: ['@Common.Label'],
      cap: o.label === '@title' ? 'Fiori elements constructs the page from the metadata. <code>@title</code> is mapped to <code>@Common.Label</code>, so the column is headed Book Title.' : 'Fiori elements constructs the page from the metadata. <code>@Common.Label</code> works the same, but capire recommends <code>@title</code> in protocol-agnostic models.',
      simple: 'The page gets its filter fields and column headings.' });
    steps.push({ at: 'user', token: { title: 'GET Books', meta: 'OData', pill: 'GET', lines: ['GET …/Books'] }, tables: T(), file: 'anno', code: ['LineItem: ['],
      cap: 'Then it reads the books.', simple: 'Then it asks for the books.' });
    steps.push({ at: 'on', token: { title: 'READ Books', meta: 'generic handler', pill: 'READ', lines: [['event', "'READ'"], ['entity', 'Books']] }, tables: T(), file: 'anno', code: [],
      cap: 'CAP\'s generic handler serves the read.', simple: 'CAP fetches the books for you.' });
    steps.push({ at: 'db', token: { title: 'SELECT', meta: 'Books', pill: 'SELECT', lines: ['SELECT … from Books'] }, active: ['on'], tables: T({ hi: BOOKS.map((b) => b.ID) }), file: 'anno', code: [],
      cap: 'All five books match.', simple: 'All the books light up.' });
    steps.push({ at: 'db:back', token: { title: 'rows', meta: '5 rows', pill: '5 rows', lines: BOOKS.map((b) => `${b.ID}  ${b.title}`) }, active: ['on'], tables: T(), file: 'anno', code: [],
      cap: 'The rows go back.', simple: 'The books come back.' });
    steps.push({ at: 'user:back', token: { title: 'list page', meta: '5 books', pill: '5 books', lines: ['Book Title         price', ...listLines(BOOKS)], em: [0] }, tables: T(), file: 'anno', code: ['{Value: title}', '{Value: price}'],
      cap: 'The list page shows the books in the columns from <code>UI.LineItem</code>. You can change an annotation and see its effect without creating a UI application first.', simple: 'You see a list of books, laid out by your annotations.' });
    return res('list page: 5 books', 'ok');
  }

  if (o.scenario === 'valuehelp') {
    const own = o.currency === 'own';
    const has = !own || o.valuelist;
    steps.push({ at: 'user', token: { title: 'value help', meta: 'Currency field', pill: 'value help', lines: [['field', 'currency_code'], ['entity', 'Books']] }, tables: T(), file: 'anno', code: [own ? 'currency : Association to Currencies' : 'currency : Currency'],
      cap: 'In the Fiori app you open the value help of a book\'s currency field.', simple: 'You click the little button next to the currency field.' });
    steps.push({ at: 'meta', token: has
      ? { title: 'Common.ValueList', meta: 'in $metadata', pill: 'ValueList', lines: [['Target', 'Books/currency_code'], ['CollectionPath', 'Currencies'], ['InOut', 'code -> currency_code'], ['DisplayOnly', 'name']] }
      : { title: 'no ValueList', meta: 'in $metadata', pill: 'none', lines: ['no Common.ValueList', 'for currency_code'] },
    tables: T(), file: has ? 'gen' : 'anno', code: has ? ['Common.ValueList', 'CollectionPath'] : ['entity Currencies'],
    cap: has
      ? (own ? 'Because <code>Currencies</code> has <code>@cds.odata.valuelist</code>, every managed association targeting it gets a Value List: the compiler expands it to <code>Common.ValueList</code> in the EDMX.' : 'The reuse types in <code>@sap/cds/common</code> already have <code>@cds.odata.valuelist</code>, on <code>sap.common.CodeList</code>, so <code>currency : Currency</code> automatically gets a Value List in the EDMX.')
      : 'Your own <code>Currencies</code> entity has no <code>@cds.odata.valuelist</code>, so no Value List is generated for the association.',
    simple: has ? 'The page description says: pick currencies from the Currencies list.' : 'The page description says nothing about a list to pick from.' });
    if (!has) {
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'no value list', meta: 'currency_code', pill: 'none', lines: ['add @cds.odata.valuelist', 'to Currencies'] }, dim: ['on'], tables: T(), file: 'anno', code: ['entity Currencies'],
        cap: 'Simply add the <code>@cds.odata.valuelist</code> annotation to the entity, or use <code>Currency</code> from <code>@sap/cds/common</code>, which already has it.', simple: 'Add one annotation and the list appears.' });
      return res('no value list: currency_code', 'fail');
    }
    steps.push({ at: 'user', route: 'direct', token: { title: 'GET Currencies', meta: 'CollectionPath', pill: 'GET', lines: ['GET …/Currencies'] }, tables: T(), file: 'gen', code: ['CollectionPath'],
      cap: 'The app reads the entity named in <code>CollectionPath</code>.', simple: 'The app asks for the list of currencies.' });
    steps.push({ at: 'on', token: { title: 'READ Currencies', meta: 'generic handler', pill: 'READ', lines: [['entity', 'Currencies']] }, tables: T(), file: 'gen', code: [],
      cap: 'CAP\'s generic handler serves the read.', simple: 'CAP fetches them.' });
    steps.push({ at: 'db', token: { title: 'SELECT', meta: 'Currencies', pill: 'SELECT', lines: ['SELECT … from Currencies'] }, active: ['on'], tables: T({ hi: CURRENCIES.map((c) => c.code) }), file: 'gen', code: [],
      cap: 'Both currencies match.', simple: 'The currencies light up.' });
    steps.push({ at: 'db:back', token: { title: 'rows', meta: '2 rows', pill: '2 rows', lines: CURRENCIES.map((c) => `${c.code}  ${c.name}`) }, active: ['on'], tables: T(), file: 'gen', code: [],
      cap: 'The rows go back.', simple: 'The list comes back.' });
    steps.push({ at: 'user:back', token: { title: 'value help', meta: '2 currencies', pill: '2 currencies', lines: ['code  name', ...CURRENCIES.map((c) => `${c.code}   ${c.name}`)], em: [0] }, tables: T(), file: 'gen', code: ['ValueListParameterInOut', 'ValueListParameterDisplayOnly'],
      cap: 'The value help lists each <code>code</code>, with <code>name</code> displayed only. Picking one writes its code into <code>currency_code</code>.', simple: 'You pick a currency from the list.' });
    return res('value help: 2 currencies', 'ok');
  }

  if (o.scenario === 'tree') {
    const q = String(o.qualifier ?? '').trim();
    steps.push({ at: 'user', token: { title: 'Browse Genres', meta: 'TreeTable', pill: 'open', lines: o.manifest ? [['type', 'TreeTable'], ['hierarchyQualifier', q || '(empty)']] : ['no TreeTable in', 'manifest.json'] }, tables: T(), file: 'more', code: o.manifest ? ['"hierarchyQualifier"', '"type": "TreeTable"'] : ['no TreeTable'],
      cap: 'You open the <em>Browse Genres</em> app. Its <em>manifest.json</em> configures the table.', simple: 'You open the genres app.' });
    if (o.hierarchy === 'none') {
      steps.push({ at: 'meta', token: { title: '$metadata', meta: 'no hierarchy', pill: 'none', lines: ['no RecursiveHierarchy', 'annotation for Genres'] }, tables: T(), file: 'anno', code: ['no @hierarchy'],
        cap: 'Without <code>@hierarchy</code>, the metadata declares no hierarchy for <code>Genres</code>.', simple: 'The page description doesn\'t mention any tree.' });
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'not as in capire', meta: 'no @hierarchy', pill: 'no tree', lines: ['annotate AdminService.Genres', 'with @hierarchy'] }, dim: ['on'], tables: T(), file: 'anno', code: ['no @hierarchy'],
        cap: 'To get a Tree View in SAP Fiori clients, annotate the entity with <code>@hierarchy</code>.', simple: 'One annotation is missing.' });
      return res('not as in capire: no @hierarchy', 'fail');
    }
    steps.push({ at: 'meta', token: { title: '$metadata', meta: '#GenresHierarchy', pill: 'hierarchy', lines: [['RecursiveHierarchy', '#GenresHierarchy'], ['NodeProperty', 'ID'], ['ParentNavigationProperty', 'parent'], ['computed', 'DistanceFromRoot, DrillState, …']] }, tables: T(), file: 'gen', code: ['RecursiveHierarchy #GenresHierarchy: {', 'NodeProperty', 'ParentNavigationProperty'],
      cap: `<code>${o.hierarchy}</code> is a shortcut: the compiler expands it to the <code>annotate</code> and <code>extend</code> statements you'd otherwise write, with the qualifier <code>GenresHierarchy</code>${o.hierarchy.includes('parent') ? ', using <code>parent</code> as the parent association' : ''}.`, simple: 'The page description now says: this is a tree, and each genre knows its parent.' });
    if (!o.manifest) {
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'not as in capire', meta: 'manifest.json', pill: 'no tree', lines: ['configure the TreeTable', 'in manifest.json'] }, dim: ['on'], tables: T(), file: 'more', code: ['no TreeTable'],
        cap: 'In addition to the annotation, you need to configure the TreeTable in UI5\'s <em>manifest.json</em>.', simple: 'The app itself also has to be told to draw a tree.' });
      return res('not as in capire: TreeTable not configured', 'fail');
    }
    if (q !== 'GenresHierarchy') {
      steps.push({ at: 'user:back', route: 'direct', token: { title: 'not as in capire', meta: 'hierarchyQualifier', pill: 'mismatch', lines: [['manifest', q || '(empty)'], ['metadata', 'GenresHierarchy']] }, dim: ['on'], tables: T(), file: 'more', code: ['"hierarchyQualifier"'],
        cap: 'Construct the <code>hierarchyQualifier</code> with the pattern <code>&lt;entity name in service&gt;Hierarchy</code>: here <code>GenresHierarchy</code>, the qualifier of the generated annotations.', simple: 'The app asks for a tree by the wrong name.' });
      return res('not as in capire: qualifier must be GenresHierarchy', 'fail');
    }
    steps.push({ at: 'user', token: { title: 'GET Genres', meta: 'tree table', pill: 'GET', lines: ['GET …/Genres'] }, tables: T(), file: 'more', code: ['"hierarchyQualifier"'],
      cap: 'With the qualifier matching, the TreeTable reads the genres.', simple: 'The app asks for the genres.' });
    steps.push({ at: 'on', token: { title: 'READ Genres', meta: 'generic handler', pill: 'READ', lines: [['entity', 'Genres']] }, tables: T(), file: 'gen', code: [],
      cap: 'CAP serves the read.', simple: 'CAP fetches them.' });
    steps.push({ at: 'db', token: { title: 'SELECT', meta: 'Genres', pill: 'SELECT', lines: ['SELECT … from Genres'] }, active: ['on'], tables: T({ hi: GENRES.map((g) => g.ID) }), file: 'anno', code: ['parent : Association to Genres'],
      cap: 'Each row points to its parent through <code>parent_ID</code>, the recursive association.', simple: 'Each genre card names its parent card.' });
    steps.push({ at: 'db:back', token: { title: 'rows', meta: `${GENRES.length} rows`, pill: `${GENRES.length} rows`, lines: GENRES.map((g) => `${g.name}${g.parent_ID ? ` < ${GENRES.find((x) => x.ID === g.parent_ID).name}` : ''}`) }, active: ['on'], tables: T(), file: 'anno', code: [],
      cap: 'The rows go back.', simple: 'The genres come back.' });
    steps.push({ at: 'user:back', token: { title: 'tree view', meta: `${GENRES.length} genres`, pill: 'tree', lines: GENRES.map((g) => `${'  '.repeat(g.d)}${g.name}`) }, tables: T(), file: 'more', code: ['"type": "TreeTable"'],
      cap: 'The app shows the genres as a hierarchical tree view.', simple: 'You see the genres as a tree you can open and close.' });
    return res(`tree view: ${GENRES.length} genres`, 'ok');
  }

  if (o.scenario === 'roles') {
    const admin = o.user === 'alice';
    steps.push({ at: 'user', token: { title: 'open Books', meta: `as ${o.user}`, pill: o.user, lines: [['user', o.user], ['roles', admin ? "[ 'admin' ]" : "[ 'cds.ExtensionDeveloper' ]"]] }, tables: T(), file: 'gen', code: [`"${o.user}"`],
      cap: `You open the Books list page, logged in as the mock user ${o.user}, who has the role${admin ? ' <code>admin</code>' : ' <code>cds.ExtensionDeveloper</code> but not <code>admin</code>'}.`, simple: `${o.user} opens the list of books.` });
    steps.push({ at: 'meta', token: { title: '$metadata', meta: 'dynamic expression', pill: '$edmJson', lines: [['UI.CreateHidden', '$Not isAdmin'], ['UI.UpdateHidden', '$Not isAdmin'], ['$Path', o.path === 'short' ? '/Configuration/isAdmin' : '/CatalogService.EntityContainer/…']] }, tables: T(), file: 'anno', code: ['UI.CreateHidden', 'UI.UpdateHidden'],
      cap: o.path === 'short' ? 'The annotations point to the singleton with a dynamic expression. SAP Fiori elements also allows to leave the entity container out of the path.' : 'The annotations point to the singleton with a dynamic expression. The entity container refers to the OData <code>$metadata</code>, where all accessible entities are registered.',
      simple: 'The page description says: hide Create and Edit unless the user is an admin.' });
    steps.push({ at: 'user', route: 'direct', token: { title: 'GET Configuration', meta: 'singleton', pill: 'GET', lines: ['GET …/Configuration'] }, tables: T(), file: 'anno', code: ['@odata.singleton'],
      cap: 'To evaluate the path, the app reads the <code>Configuration</code> singleton.', simple: 'The app asks: is this user an admin?' });
    steps.push({ at: 'on', token: { title: 'on READ', meta: 'Configuration', pill: 'isAdmin', lines: [["req.user.is('admin')", String(admin)]] }, dim: [], notes: { on: `isAdmin: ${admin}` }, tables: T(), file: 'more', code: ["req.user.is('admin')"],
      cap: `Your <code>on</code> handler replies with <code>isAdmin: req.user.is('admin')</code>, which is <code>${admin}</code> for ${o.user}. With <code>@cds.persistence.skip</code>, no database artifact exists for the singleton.`, simple: admin ? 'CAP checks the badge: yes, an admin.' : 'CAP checks the badge: not an admin.' });
    steps.push({ at: 'user:back', token: { title: 'Configuration', meta: '200 OK', pill: `isAdmin ${admin}`, lines: [['isAdmin', String(admin)], ['CreateHidden', String(!admin)], ['UpdateHidden', String(!admin)]] }, notes: { on: `isAdmin: ${admin}` }, tables: T(), file: 'anno', code: ['UI.CreateHidden', 'UI.UpdateHidden'],
      cap: admin ? '<code>$Not true</code> is false: nothing is hidden, so alice can create and edit books.' : '<code>$Not false</code> is true: the create and update elements are hidden for bob. The service restrictions are a separate matter.',
      simple: admin ? 'alice sees the Create and Edit buttons.' : 'bob doesn\'t see the Create and Edit buttons.' });
    return res(`${o.user}: create and update ${admin ? 'shown' : 'hidden'}`, 'ok');
  }
  throw new LabError('Pick one of the four cases.');
}

const DEF = { scenario: 'preview', profile: 'development', previewFlag: false, label: '@title', currency: 'common', valuelist: true, hierarchy: '@hierarchy', manifest: true, qualifier: 'GenresHierarchy', user: 'bob', path: 'full' };
const SC = { preview: DEF, valuehelp: { ...DEF, scenario: 'valuehelp' }, tree: { ...DEF, scenario: 'tree' }, roles: { ...DEF, scenario: 'roles' } };
const PRESETS = [
  { label: 'Fiori preview of Books', values: {}, expect: 'list page: 5 books', note: 'Columns from <code>UI.LineItem</code>, heading from <code>@title</code>.' },
  { label: 'Production, no preview', values: { profile: 'production' }, expect: 'no Fiori preview: production', note: 'Automatically disabled in production.' },
  { label: 'Production with cds.fiori.preview', values: { profile: 'production', previewFlag: true }, expect: 'list page: 5 books', note: 'For test or demo purposes.' },
  { label: '@Common.Label instead of @title', values: { label: '@Common.Label' }, expect: 'list page: 5 books', note: 'Same result; capire prefers <code>@title</code>.' },
  { label: 'Value help from @sap/cds/common', values: SC.valuehelp, expect: 'value help: 2 currencies', note: '<code>sap.common.CodeList</code> carries <code>@cds.odata.valuelist</code>.' },
  { label: 'Own Currencies, no @cds.odata.valuelist', values: { ...SC.valuehelp, currency: 'own', valuelist: false }, expect: 'no value list: currency_code', note: 'No <code>Common.ValueList</code> is generated.' },
  { label: 'Genres tree view', values: SC.tree, expect: 'tree view: 8 genres', note: '<code>@hierarchy</code> plus the TreeTable in <em>manifest.json</em>.' },
  { label: '@hierarchy: parent', values: { ...SC.tree, hierarchy: '@hierarchy: parent' }, expect: 'tree view: 8 genres', note: 'Names the parent association explicitly.' },
  { label: 'Wrong hierarchyQualifier', values: { ...SC.tree, qualifier: 'Genres' }, expect: 'not as in capire: qualifier must be GenresHierarchy', note: 'The pattern is &lt;entity name in service&gt;Hierarchy.' },
  { label: 'bob, not an admin', values: SC.roles, expect: 'bob: create and update hidden', note: '<code>isAdmin</code> is false.' },
  { label: 'alice, admin', values: { ...SC.roles, user: 'alice' }, expect: 'alice: create and update shown', note: '<code>req.user.is(\'admin\')</code> is true.' },
];

export function mountFioriUis(stage) {
  const choices = stage.querySelector('#fu-choices');
  const host = stage.querySelector('#fu-flow');
  let flow = null, kind = null, o = DEF;
  const code = codePanel(stage.querySelector('#fu-code'), [
    { id: 'anno', label: 'annotations and model', lang: 'cds', code: files(DEF).anno },
    { id: 'gen', label: 'generated or given', lang: 'text', code: files(DEF).gen },
    { id: 'more', label: 'config and code', lang: 'js', code: files(DEF).more },
  ], { label: 'Annotations, what CAP generates, and configuration' });
  const tkind = (v) => (v.scenario === 'valuehelp' ? `vh-${v.currency}` : v.scenario === 'tree' ? 'tree' : v.scenario === 'roles' ? 'roles' : 'books');
  function makeFlow(v) {
    const k = tkind(v);
    if (flow && k === kind) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    kind = k;
    flow = new Flow(host, { actors: actorsFor(v), label: 'A Fiori elements app reading metadata and data from a CAP service' });
  }
  let steps = [];
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'anno', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  let player = null;
  function load(v, r, play) {
    o = v;
    makeFlow(v);
    const f = r.files;
    code.setCode('anno', f.anno); code.setCode('gen', f.gen); code.setCode('more', f.more);
    steps = r.steps;
    flow.reserve(steps);
    flow.state = null;
    if (!player) player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Fiori flow' });
    else player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }
  load(DEF, simulate(DEF), false);
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const v = SC[b.dataset.sc];
    load(v, simulate(v), true);
  });

  mountLab(stage, {
    summary: 'Change the annotations, the profile and the user',
    intro: 'Pick a case, then change what drives it: the profile and preview switch, <code>@title</code> or <code>@Common.Label</code>, the currency type and <code>@cds.odata.valuelist</code>, <code>@hierarchy</code> and the manifest, or the user.',
    fields: [
      { id: 'scenario', label: 'Case', type: 'select', options: [['preview', 'Fiori preview, list page'], ['valuehelp', 'Simple value help'], ['tree', 'Tree view'], ['roles', 'Role-based visibility']] },
      { id: 'profile', label: 'Preview: profile', type: 'select', options: [['development', 'development'], ['production', 'production']] },
      { id: 'label', label: 'Preview: label on title', type: 'select', options: [['@title', '@title'], ['@Common.Label', '@Common.Label']] },
      { id: 'currency', label: 'Value help: currency type', type: 'select', options: [['common', 'Currency from @sap/cds/common'], ['own', 'Association to own Currencies']] },
      { id: 'hierarchy', label: 'Tree: annotation', type: 'select', options: [['@hierarchy', '@hierarchy'], ['@hierarchy: parent', '@hierarchy: parent'], ['none', 'none']] },
      { id: 'qualifier', label: 'Tree: hierarchyQualifier', type: 'text', hint: 'in manifest.json' },
      { id: 'user', label: 'Roles: user', type: 'select', options: [['bob', 'bob'], ['alice', 'alice (admin)']] },
      { id: 'path', label: 'Roles: $Path', type: 'select', options: [['full', 'with EntityContainer'], ['short', 'short form']] },
      { id: 'previewFlag', label: 'Preview: set <code>cds.fiori.preview: true</code>', type: 'toggle' },
      { id: 'valuelist', label: 'Value help: <code>@cds.odata.valuelist</code> on own Currencies', type: 'toggle' },
      { id: 'manifest', label: 'Tree: TreeTable in <em>manifest.json</em>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'fu-demo', title: 'Demo the preview in the cloud',
        task: 'Your app runs in production. Get the Fiori preview of Books for a demo anyway.',
        start: { profile: 'production' }, outcome: 'list page: 5 books',
        check: (v) => (v.profile === 'production' ? true : 'Keep the production profile.'),
        hint: 'One config option, for Node.js apps.', solution: { previewFlag: true },
        done: 'To also enable it in cloud deployments for test or demo purposes, set <code>cds.fiori.preview: true</code>.' },
      { id: 'fu-vh', title: 'Give currency a value help',
        task: 'Books point to your own <code>Currencies</code> entity, and the currency field has no value help. Add it without switching to <code>@sap/cds/common</code>.',
        start: { scenario: 'valuehelp', currency: 'own', valuelist: false }, outcome: 'value help: 2 currencies',
        check: (v) => (v.currency === 'own' ? true : 'Keep your own Currencies entity.'),
        hint: 'One annotation on the target entity.', solution: { valuelist: true },
        done: 'All managed associations targeting an entity with <code>@cds.odata.valuelist</code> automatically receive Value Lists in SAP Fiori clients.' },
      { id: 'fu-tree', title: 'Grow the tree',
        task: 'Show the genres as a Tree View in the <em>Browse Genres</em> app.',
        start: { scenario: 'tree', hierarchy: 'none', manifest: false, qualifier: '' }, outcome: `tree view: ${GENRES.length} genres`,
        hint: 'An annotation on the entity, and the TreeTable in the manifest with the right qualifier.', solution: { hierarchy: '@hierarchy', manifest: true, qualifier: 'GenresHierarchy' },
        done: '<code>@hierarchy</code> declares the hierarchy with the qualifier <code>GenresHierarchy</code>; the manifest\'s TreeTable refers to it.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(v, r, true);
    },
    onReset() { choices.querySelector('[data-sc="preview"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Where does capire recommend putting Fiori annotations?', options: ['Inside the service definitions in srv/', 'In separate .cds files in the app/* folders', 'In manifest.json'], answer: 1,
      why: 'capire recommends placing them in separate .cds files in your ./app/* folders, so that service definitions stay clean, following separation of concerns.' },
    { q: 'Which OData annotation does <code>@title</code> map to?', options: ['@Common.Label', '@Core.Description', '@UI.Hidden'], answer: 0,
      why: '@title maps to @Common.Label and @description to @Core.Description; capire recommends the CDS ones in protocol-agnostic models.' },
    { q: 'Why does <code>currency : Currency</code> from <code>@sap/cds/common</code> get a value help without any annotation of yours?', options: ['Fiori guesses it', 'sap.common.CodeList is already annotated with @cds.odata.valuelist', 'Every association gets one'], answer: 1,
      why: 'The reuse types in @sap/cds/common already have this added to base types and entities, so all uses automatically benefit from it.' },
    { q: 'Which hierarchyQualifier goes into manifest.json for <code>AdminService.Genres</code>?', options: ['Genres', 'GenresHierarchy', 'parent'], answer: 1,
      why: 'Construct the hierarchyQualifier with the pattern &lt;entity name in service&gt;Hierarchy, the qualifier @hierarchy generates.' },
    { q: 'Is the Fiori preview available in production?', options: ['Always', 'Only with cds.fiori.preview: true', 'Never'], answer: 1,
      why: 'It is automatically disabled in production; set cds.fiori.preview: true to enable it in cloud deployments for test or demo purposes.' },
  ], { href: FI });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(host);
  }
  return { get flow() { return flow; }, player, get o() { return o; } };
}
