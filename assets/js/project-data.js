// The bookshop you build along the learning path: each topic adds one piece to one file.
// Pieces follow capire's bookshop sample (get-started/bookshop), Node.js only. { slug, file, title, code, note }
// Code is copied from capire; where a piece is an excerpt of a longer file, the note says so.

export const PROJECT = [
  { slug: 'in-a-nutshell', file: 'cap/bookshop/', title: 'Jumpstart the project',
    code: `cds init cap/bookshop
code cap/bookshop
cds watch`,
    note: '<code>cds init</code> creates the folders <code>app/</code>, <code>srv/</code> and <code>db/</code> and a <code>readme.md</code>. <code>cds watch</code> then waits for content to arrive.' },

  { slug: 'bookshop', file: 'db/schema.cds', title: 'A first, rudimentary domain model',
    code: `entity Authors {
  name   : String;
  books  : Association to many Books;
}
entity Books {
  title  : String;
  author : Association to Authors;
  genre  : Association to Genres;
}
entity Genres {
  name   : String;
  parent : Association to Genres;
}`,
    note: 'Entities for the core concepts, and associations for the relationships between them. The next topics turn it into the complete model.' },

  { slug: 'cdl', file: 'db/schema.cds', title: 'A namespace for the complete model',
    code: `namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title  : localized String;
  descr  : localized String;
  ...
}`,
    note: 'Excerpt. The <code>namespace</code> prefixes every definition, so the table for <code>Books</code> becomes <code>sap_capire_bookshop_Books</code>.' },

  { slug: 'builtin-types', file: 'db/schema.cds', title: 'Typed elements for stock and price',
    code: `entity Books : managed {
  ...
  stock  : Integer;
  price  : Decimal;
  ...
}`,
    note: 'Excerpt. <code>cds compile db/schema.cds --to sql</code> shows them as <code>stock INTEGER</code> and <code>price DECIMAL(9, 2)</code>.' },

  { slug: 'common-types', file: 'db/schema.cds', title: 'Reuse types and aspects from @sap/cds/common',
    code: `using { Currency, managed, sap } from '@sap/cds/common';

entity Books : managed {
  ...
  currency : Currency;
}

entity Genres : sap.common.CodeList {
  key ID : Integer;
  parent : Association to Genres;
}`,
    note: 'Excerpt. <code>managed</code> adds the created and modified fields, <code>Currency</code> a foreign key <code>currency_code</code>, and <code>CodeList</code> a localized <code>name</code> and <code>descr</code>.' },

  { slug: 'domain-entities', file: 'db/schema.cds', title: 'Primary keys for every entity',
    code: `entity Authors : managed {
  key ID : Integer;
  name   : String;
  books  : Association to many Books on books.author = $self;
}`,
    note: 'Excerpt. <code>Books</code> and <code>Genres</code> get <code>key ID : Integer</code> the same way.' },

  { slug: 'associations', file: 'db/schema.cds', title: 'Associations with an on condition',
    code: `entity Books : managed {
  ...
  author : Association to Authors;
  genre  : Association to Genres;
}

entity Authors : managed {
  ...
  books  : Association to many Books on books.author = $self;
}`,
    note: 'Excerpt. The managed to-one associations add foreign keys <code>author_ID</code> and <code>genre_ID</code>; the to-many association needs its on condition.' },

  { slug: 'providing-services', file: 'srv/admin-service.cds', title: 'A service for administrators',
    code: `using { sap.capire.bookshop as my } from '../db/schema';
service AdminService @(odata:'/admin') {
  entity Authors as projection on my.Authors;
  entity Books as projection on my.Books;
  entity Genres as projection on my.Genres;
}`,
    note: 'Exposes all entities as-is, for administrators to maintain master data.' },

  { slug: 'providing-services', file: 'srv/cat-service.cds', title: 'A read-only service for browsing',
    code: `using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService @(odata:'/browse') {
  @readonly entity Books as projection on my.Books {
    *, // all fields with the following denormalizations:
    author.name as author,
    genre.name as genre,
  } excluding { createdBy, modifiedBy };
}`,
    note: 'Denormalized, read-only <code>Books</code> for visitors who browse and order books.' },

  { slug: 'served-ootb', file: 'test/requests.http', title: 'Requests served out of the box',
    code: `### CatalogService.read Books
GET http://localhost:4004/browse/Books?
&$select=ID,title,author
&$filter=contains(author,'Bro')

### AdminService.read Authors
GET http://localhost:4004/admin/Authors?
&$select=ID,name
&$expand=books($select=ID,title)
Authorization: Basic alice:`,
    note: 'No code needed: generic providers parse the OData requests and run them as queries on the primary database. <code>cds add http</code> can create such a file.' },

  { slug: 'constraints', file: 'srv/admin-constraints.cds', title: 'Declarative constraints for AdminService',
    code: `using { AdminService } from './admin-service.cds';
annotate AdminService.Books with {
  title @mandatory;
  author @assert: (case
    when not exists author then 'Specified Author does not exist'
  end);
  genre @mandatory @assert: (case
    when not exists genre then 'Specified Genre does not exist'
  end);
  price @assert.range: [1,111]; // 1 ... 111 inclusive
  stock @assert.range: [(0),_]; // positive numbers only
}`,
    note: 'In a separate file next to the service definition, to keep the base definitions clean. The runtime enforces them by queries sent to the database.' },

  { slug: 'actions-functions', file: 'srv/cat-service.cds', title: 'A custom action to submit orders',
    code: `extend service CatalogService with {
  @requires: 'authenticated-user'
  action submitOrder ( book: Books:ID, quantity : Integer );
}`,
    note: 'Actions can\'t be handled by generic providers, so it needs a custom handler.' },

  { slug: 'event-handlers', file: 'srv/cat-service.js', title: 'The handler for submitOrder',
    code: `  // Action handler for submitOrder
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
  })`,
    note: 'Excerpt, as capire shows it. Run <code>cds add nodejs</code> and <code>npm install</code> first.' },

  { slug: 'application-service', file: 'srv/admin-service.js', title: 'A service class with a before handler',
    code: `import cds from '@sap/cds'
export class AdminService extends cds.ApplicationService { init() {

  /** Auto-fill integer primary keys, if necessary */
  this.before ('CREATE', 'Books', async req => {
    if (req.data.ID) return // skip if ID is already set
    let {id} = await SELECT.one\`max(ID) as id\`.from(req.target)
    req.data.ID = id + 4 // not safe, but ok for demo purposes
  })

  return super.init()
}}`,
    note: 'In an equally named <code>.js</code> file next to <code>srv/admin-service.cds</code>.' },

  { slug: 'databases', file: 'db/data/sap.capire.bookshop-Books.csv', title: 'Initial data',
    code: `ID  , title             , author_ID , genre_ID , stock
201 , Wuthering Heights ,       101 ,       11 ,    12
207 , Jane Eyre         ,       107 ,       11 ,    11
251 , The Raven         ,       150 ,       16 ,   333
252 , Eleonora          ,       150 ,       15 ,   555
271 , Catweazle         ,       170 ,       13 ,    22`,
    note: 'One CSV file per entity, named after it; Authors and Genres get files of their own. <code>cds add data</code> can help you create them.' },

  { slug: 'security', file: 'test/requests.http', title: 'An order sent as a mock user',
    code: `### CatalogService.submitOrder()
POST http://localhost:4004/browse/submitOrder
Content-Type: application/json
Authorization: Basic bob:

{
  "book": 201,
  "quantity": 3
}`,
    note: '<code>submitOrder</code> requires an authenticated user. Mock users require basic authentication; capire\'s request sends <code>bob</code> with no password.' },
];
