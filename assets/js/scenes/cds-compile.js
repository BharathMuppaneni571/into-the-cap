// Scene: your code calls cds.compile (or cds.parse + cds.compile.to...) on an in-memory
// CDL source; the model is parsed to CSN, compiled to the inferred flavor, optionally
// minified, and rendered for a target. The output lands as rows in the result table.
// Sources, options and calls are capire's (node.js/cds-compile). Every output on this
// page was produced by @sap/cds 10.2.3 (cds-compiler 7.2.1) and is embedded as data.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/node.js/cds-compile';
const DATA = {"sources":{"extend":"entity Foo { foo:String }\nentity Bar as projection on Foo;\nextend Foo with { bar:String }","service":"entity Foo { key foo:String; date:Date }\nservice CatalogService { entity Bar as projection on Foo; }","docs":"/** A comment about */\n/** entity Foo */\nentity Foo { foo:String }\nentity Bar as projection on Foo;\ntype T { e:String }","cuid":"using { cuid } from '@sap/cds/common';\nentity Foo : cuid { foo:String }"},"r":{"extend|csn|inferred|0|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","bar"],null,null],["Bar","entity",["foo","bar"],null,null]],"ext":[],"msgs":[]},"extend|csn|inferred|0|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","bar"],null,null],["Bar","entity",["foo","bar"],null,null]],"ext":[],"msgs":[]},"extend|csn|inferred|1|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","bar"],null,null],["Bar","entity",["foo","bar"],null,null]],"ext":[],"msgs":[]},"extend|csn|inferred|1|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        },\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","bar"],null,null],["Bar","entity",["foo","bar"],null,null]],"ext":[],"msgs":[]},"extend|csn|parsed|0|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"extensions\": [\n    {\n      \"extend\": \"Foo\",\n      \"elements\": {\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  ],\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",null,null,null]],"ext":["Foo"],"msgs":[]},"extend|csn|parsed|0|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"extensions\": [\n    {\n      \"extend\": \"Foo\",\n      \"elements\": {\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  ],\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",null,null,null]],"ext":["Foo"],"msgs":[]},"extend|csn|parsed|1|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"extensions\": [\n    {\n      \"extend\": \"Foo\",\n      \"elements\": {\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  ],\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",null,null,null]],"ext":["Foo"],"msgs":[]},"extend|csn|parsed|1|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"extensions\": [\n    {\n      \"extend\": \"Foo\",\n      \"elements\": {\n        \"bar\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  ],\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",null,null,null]],"ext":["Foo"],"msgs":[]},"extend|sql|sqlite|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(255),\n  bar NVARCHAR(255)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.bar\nFROM Foo AS Foo_0;"]},"extend|sql|sqlite|quoted":{"error":"sqlDialect “sqlite” can't be combined with sqlMapping ‘quoted’"},"extend|sql|hana|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(5000),\n  bar NVARCHAR(5000)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.bar\nFROM Foo AS Foo_0;"]},"extend|sql|hana|quoted":{"stmts":["CREATE TABLE \"Foo\" (\n  \"foo\" NVARCHAR(5000),\n  \"bar\" NVARCHAR(5000)\n);","CREATE VIEW \"Bar\" AS SELECT\n  \"Foo_0\".\"foo\",\n  \"Foo_0\".\"bar\"\nFROM \"Foo\" AS \"Foo_0\";"]},"extend|sql|postgres|plain":{"stmts":["CREATE TABLE Foo (\n  foo VARCHAR(255),\n  bar VARCHAR(255)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.bar\nFROM Foo AS Foo_0;"]},"extend|sql|postgres|quoted":{"error":"sqlDialect “postgres” can't be combined with sqlMapping ‘quoted’"},"extend|sql|plain|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(255),\n  bar NVARCHAR(255)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.bar\nFROM Foo AS Foo_0;"]},"extend|sql|plain|quoted":{"error":"sqlDialect “plain” can't be combined with sqlMapping ‘quoted’"},"extend|edmx":{"error":"There are no service definitions found at all in given model(s)."},"extend|cdl":{"text":"entity Foo {\n  foo : String;\n};\n\nentity Bar as projection on Foo;\n\nextend Foo with {\n  bar : String;\n};\n"},"extend|yaml":{"text":"definitions:\n  Foo:\n    kind: entity\n    elements:\n      foo:\n        type: cds.String\n      bar:\n        type: cds.String\n  Bar:\n    kind: entity\n    projection:\n      from:\n        ref:\n          - Foo\n    elements:\n      foo:\n        type: cds.String\n      bar:\n        type: cds.String\nmeta:\n  creator: CDS Compiler v7.2.1\n  compilerCsnFlavor: inferred\n  flavor: inferred\n$version: \"2.0\"\n"},"service|csn|inferred|0|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    },\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","date"],null,null],["CatalogService","service",null,null,null],["CatalogService.Bar","entity",["foo","date"],null,null]],"ext":[],"msgs":[]},"service|csn|inferred|0|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    },\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","date"],null,null],["CatalogService","service",null,null,null],["CatalogService.Bar","entity",["foo","date"],null,null]],"ext":[],"msgs":[]},"service|csn|inferred|1|0":{"text":"{\n  \"definitions\": {\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    },\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["CatalogService","service",null,null,null],["CatalogService.Bar","entity",["foo","date"],null,null],["Foo","entity",["foo","date"],null,null]],"ext":[],"msgs":[]},"service|csn|inferred|1|1":{"text":"{\n  \"definitions\": {\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    },\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["CatalogService","service",null,null,null],["CatalogService.Bar","entity",["foo","date"],null,null],["Foo","entity",["foo","date"],null,null]],"ext":[],"msgs":[]},"service|csn|parsed|0|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    },\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","date"],null,null],["CatalogService","service",null,null,null],["CatalogService.Bar","entity",null,null,null]],"ext":[],"msgs":[]},"service|csn|parsed|0|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    },\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo","date"],null,null],["CatalogService","service",null,null,null],["CatalogService.Bar","entity",null,null,null]],"ext":[],"msgs":[]},"service|csn|parsed|1|0":{"text":"{\n  \"definitions\": {\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    },\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["CatalogService","service",null,null,null],["CatalogService.Bar","entity",null,null,null],["Foo","entity",["foo","date"],null,null]],"ext":[],"msgs":[]},"service|csn|parsed|1|1":{"text":"{\n  \"definitions\": {\n    \"CatalogService\": {\n      \"kind\": \"service\"\n    },\n    \"CatalogService.Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    },\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"key\": true,\n          \"type\": \"cds.String\"\n        },\n        \"date\": {\n          \"type\": \"cds.Date\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["CatalogService","service",null,null,null],["CatalogService.Bar","entity",null,null,null],["Foo","entity",["foo","date"],null,null]],"ext":[],"msgs":[]},"service|sql|sqlite|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(255) NOT NULL,\n  date DATE_TEXT,\n  PRIMARY KEY(foo)\n);","CREATE VIEW CatalogService_Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.date\nFROM Foo AS Foo_0;"]},"service|sql|sqlite|quoted":{"error":"sqlDialect “sqlite” can't be combined with sqlMapping ‘quoted’"},"service|sql|hana|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(5000) NOT NULL,\n  \"DATE\" DATE,\n  PRIMARY KEY(foo)\n);","CREATE VIEW CatalogService_Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.\"DATE\"\nFROM Foo AS Foo_0;"]},"service|sql|hana|quoted":{"stmts":["CREATE TABLE \"Foo\" (\n  \"foo\" NVARCHAR(5000) NOT NULL,\n  \"date\" DATE,\n  PRIMARY KEY(\"foo\")\n);","CREATE VIEW \"CatalogService.Bar\" AS SELECT\n  \"Foo_0\".\"foo\",\n  \"Foo_0\".\"date\"\nFROM \"Foo\" AS \"Foo_0\";"]},"service|sql|postgres|plain":{"stmts":["CREATE TABLE Foo (\n  foo VARCHAR(255) NOT NULL,\n  date DATE,\n  PRIMARY KEY(foo)\n);","CREATE VIEW CatalogService_Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.date\nFROM Foo AS Foo_0;"]},"service|sql|postgres|quoted":{"error":"sqlDialect “postgres” can't be combined with sqlMapping ‘quoted’"},"service|sql|plain|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(255) NOT NULL,\n  date DATE,\n  PRIMARY KEY(foo)\n);","CREATE VIEW CatalogService_Bar AS SELECT\n  Foo_0.foo,\n  Foo_0.date\nFROM Foo AS Foo_0;"]},"service|sql|plain|quoted":{"error":"sqlDialect “plain” can't be combined with sqlMapping ‘quoted’"},"service|edmx":{"text":"<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<edmx:Edmx Version=\"4.0\" xmlns:edmx=\"http://docs.oasis-open.org/odata/ns/edmx\">\n  <edmx:Reference Uri=\"https://sap.github.io/odata-vocabularies/vocabularies/Common.xml\">\n    <edmx:Include Alias=\"Common\" Namespace=\"com.sap.vocabularies.Common.v1\"/>\n  </edmx:Reference>\n  <edmx:Reference Uri=\"https://oasis-tcs.github.io/odata-vocabularies/vocabularies/Org.OData.Core.V1.xml\">\n    <edmx:Include Alias=\"Core\" Namespace=\"Org.OData.Core.V1\"/>\n  </edmx:Reference>\n  <edmx:DataServices>\n    <Schema Namespace=\"CatalogService\" xmlns=\"http://docs.oasis-open.org/odata/ns/edm\">\n      <Annotation Term=\"Core.Links\">\n        <Collection>\n          <Record>\n            <PropertyValue Property=\"rel\" String=\"author\"/>\n            <PropertyValue Property=\"href\" String=\"https://cap.cloud.sap\"/>\n          </Record>\n        </Collection>\n      </Annotation>\n      <EntityContainer Name=\"EntityContainer\">\n        <EntitySet Name=\"Bar\" EntityType=\"CatalogService.Bar\"/>\n      </EntityContainer>\n      <EntityType Name=\"Bar\">\n        <Key>\n          <PropertyRef Name=\"foo\"/>\n        </Key>\n        <Property Name=\"foo\" Type=\"Edm.String\" Nullable=\"false\"/>\n        <Property Name=\"date\" Type=\"Edm.Date\"/>\n      </EntityType>\n    </Schema>\n  </edmx:DataServices>\n</edmx:Edmx>"},"service|cdl":{"text":"entity Foo {\n  key foo : String;\n  date : Date;\n};\n\nservice CatalogService {\n  entity Bar as projection on Foo;\n};\n\n"},"service|yaml":{"text":"definitions:\n  Foo:\n    kind: entity\n    elements:\n      foo:\n        key: true\n        type: cds.String\n      date:\n        type: cds.Date\n  CatalogService:\n    kind: service\n  CatalogService.Bar:\n    kind: entity\n    projection:\n      from:\n        ref:\n          - Foo\n    elements:\n      foo:\n        key: true\n        type: cds.String\n      date:\n        type: cds.Date\nmeta:\n  creator: CDS Compiler v7.2.1\n  compilerCsnFlavor: inferred\n  flavor: inferred\n$version: \"2.0\"\n"},"docs|csn|inferred|0|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"T\": {\n      \"kind\": \"type\",\n      \"elements\": {\n        \"e\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",["foo"],null,null],["T","type",["e"],null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|csn|inferred|0|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"doc\": \"entity Foo\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"T\": {\n      \"kind\": \"type\",\n      \"elements\": {\n        \"e\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],"entity Foo",null],["Bar","entity",["foo"],null,null],["T","type",["e"],null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|csn|inferred|1|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",["foo"],null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|csn|inferred|1|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"doc\": \"entity Foo\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      },\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],"entity Foo",null],["Bar","entity",["foo"],null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|csn|parsed|0|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    },\n    \"T\": {\n      \"kind\": \"type\",\n      \"elements\": {\n        \"e\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",null,null,null],["T","type",["e"],null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|csn|parsed|0|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"doc\": \"entity Foo\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    },\n    \"T\": {\n      \"kind\": \"type\",\n      \"elements\": {\n        \"e\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],"entity Foo",null],["Bar","entity",null,null,null],["T","type",["e"],null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|csn|parsed|1|0":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,null],["Bar","entity",null,null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|csn|parsed|1|1":{"text":"{\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"doc\": \"entity Foo\",\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Bar\": {\n      \"kind\": \"entity\",\n      \"projection\": {\n        \"from\": {\n          \"ref\": [\n            \"Foo\"\n          ]\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],"entity Foo",null],["Bar","entity",null,null,null]],"ext":[],"msgs":["Doc comment is overwritten by another one below"]},"docs|sql|sqlite|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(255)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo\nFROM Foo AS Foo_0;"]},"docs|sql|sqlite|quoted":{"error":"sqlDialect “sqlite” can't be combined with sqlMapping ‘quoted’"},"docs|sql|hana|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(5000)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo\nFROM Foo AS Foo_0;"]},"docs|sql|hana|quoted":{"stmts":["CREATE TABLE \"Foo\" (\n  \"foo\" NVARCHAR(5000)\n);","CREATE VIEW \"Bar\" AS SELECT\n  \"Foo_0\".\"foo\"\nFROM \"Foo\" AS \"Foo_0\";"]},"docs|sql|postgres|plain":{"stmts":["CREATE TABLE Foo (\n  foo VARCHAR(255)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo\nFROM Foo AS Foo_0;"]},"docs|sql|postgres|quoted":{"error":"sqlDialect “postgres” can't be combined with sqlMapping ‘quoted’"},"docs|sql|plain|plain":{"stmts":["CREATE TABLE Foo (\n  foo NVARCHAR(255)\n);","CREATE VIEW Bar AS SELECT\n  Foo_0.foo\nFROM Foo AS Foo_0;"]},"docs|sql|plain|quoted":{"error":"sqlDialect “plain” can't be combined with sqlMapping ‘quoted’"},"docs|edmx":{"error":"There are no service definitions found at all in given model(s)."},"docs|cdl":{"text":"entity Foo {\n  foo : String;\n};\n\nentity Bar as projection on Foo;\n\ntype T {\n  e : String;\n};\n\n"},"docs|yaml":{"text":"definitions:\n  Foo:\n    kind: entity\n    elements:\n      foo:\n        type: cds.String\n  Bar:\n    kind: entity\n    projection:\n      from:\n        ref:\n          - Foo\n    elements:\n      foo:\n        type: cds.String\n  T:\n    kind: type\n    elements:\n      e:\n        type: cds.String\nmeta:\n  creator: CDS Compiler v7.2.1\n  compilerCsnFlavor: inferred\n  flavor: inferred\n$version: \"2.0\"\n"},"cuid|csn|inferred|0|0":{"error":"Artifact “cuid” has not been found (in entity:“Foo”)"},"cuid|csn|inferred|0|1":{"error":"Artifact “cuid” has not been found (in entity:“Foo”)"},"cuid|csn|inferred|1|0":{"error":"Artifact “cuid” has not been found (in entity:“Foo”)"},"cuid|csn|inferred|1|1":{"error":"Artifact “cuid” has not been found (in entity:“Foo”)"},"cuid|csn|parsed|0|0":{"text":"{\n  \"requires\": [\n    \"@sap/cds/common\"\n  ],\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"includes\": [\n        \"cuid\"\n      ],\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,["cuid"]]],"ext":[],"msgs":[]},"cuid|csn|parsed|0|1":{"text":"{\n  \"requires\": [\n    \"@sap/cds/common\"\n  ],\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"includes\": [\n        \"cuid\"\n      ],\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,["cuid"]]],"ext":[],"msgs":[]},"cuid|csn|parsed|1|0":{"text":"{\n  \"requires\": [\n    \"@sap/cds/common\"\n  ],\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"includes\": [\n        \"cuid\"\n      ],\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,["cuid"]]],"ext":[],"msgs":[]},"cuid|csn|parsed|1|1":{"text":"{\n  \"requires\": [\n    \"@sap/cds/common\"\n  ],\n  \"definitions\": {\n    \"Foo\": {\n      \"kind\": \"entity\",\n      \"includes\": [\n        \"cuid\"\n      ],\n      \"elements\": {\n        \"foo\": {\n          \"type\": \"cds.String\"\n        }\n      }\n    }\n  },\n  \"$version\": \"2.0\"\n}","defs":[["Foo","entity",["foo"],null,["cuid"]]],"ext":[],"msgs":[]},"cuid|sql|sqlite|plain":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|sql|sqlite|quoted":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|sql|hana|plain":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|sql|hana|quoted":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|sql|postgres|plain":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|sql|postgres|quoted":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|sql|plain|plain":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|sql|plain|quoted":{"error":"Module “to.sql” expects a client/inferred CSN, or a parsed CSN without dependencies, but found ‘requires’ property"},"cuid|edmx":{"error":"There are no service definitions found at all in given model(s)."},"cuid|cdl":{"text":"using from '@sap/cds/common';\n\nusing { cuid };\n\nentity Foo : cuid {\n  foo : String;\n};\n\n"},"cuid|yaml":{"error":"Artifact “cuid” has not been found (in entity:“Foo”)"}}};

const SOURCE_LABEL = {
  extend: 'Foo, Bar and an extend',
  service: 'Foo with a CatalogService',
  docs: 'doc comments and a type T',
  cuid: "using { cuid } from '@sap/cds/common'",
};

const INFO = {
  app: { what: 'Your JavaScript, for example in <code>server.js</code> or <code>cds repl</code>. It hands a CDL string to <code>cds.compile()</code>, or parses it and calls one of the <code>cds.compile.to</code> processors.',
    like: 'Handing a handwritten recipe to a print shop and saying which format you want back.',
    capire: 'This is the central function to compile models from files or in-memory sources to CSN.', href: `${CAP}#cds-compile-` },
  srv: { what: 'The compile API of the <code>cds</code> facade. A model goes in as CDL, it becomes CSN, and the processors render it for a target.',
    like: 'A print shop: it reads the recipe, fills in what was only referenced, and prints it in the format you asked for.',
    capire: 'Depending on the variants, the method returns a Promise or a sync value.', href: `${CAP}#cds-compile-` },
  parse: { what: 'The CDL text is parsed into a model in CSN, the object notation. Nothing is resolved yet: an <code>extend</code> stays an extension, a projection has no elements of its own.',
    like: 'Typing up the handwritten recipe exactly as it is, without cooking anything yet.',
    capire: 'Parses a source string in CDL syntax and returns it as a parsed model according to the CSN spec.', code: 'let csn = cds.parse.cdl (`entity Foo{}`)', href: `${CAP}#parse-cdl` },
  infer: { what: 'With the default flavor, the compiler applies all extensions and works out the elements of every view and projection. With <code>flavor:\'parsed\'</code> this is left out. With <code>min:true</code>, <code>cds.minify()</code> then drops definitions nothing uses.',
    like: 'Filling in every "same as above" in the recipe, so each step can be read on its own.',
    capire: 'By default the returned CSN is in <code>\'inferred\'</code> flavor, which is an effective model, with all aspects, includes, extensions and redirects applied and all views and projections inferred.', href: `${CAP}#additional-options` },
  minify: { what: 'With <code>min:true</code>, definitions that nothing uses are dropped, like a type that no entity refers to.',
    like: 'Leaving out the pages of the recipe book that no dish needs.',
    capire: 'Minifies a given CSN model by removing all unused types and aspects, as well as all entities tagged with <code>@cds.persistence.skip:\'if-unused\'</code>.', code: "let csn = await cds.load('*').then(cds.minify)", href: `${CAP}#cds-minify` },
  to: { what: 'A model processor: it takes CSN and renders SQL DDL, an EDMX document, CDL source, or YAML.',
    like: 'The printer that prints the same recipe as a poster, a booklet or a card.',
    capire: 'Following are a collection of model processors which take a CSN as input and compile it to a target output.', code: "cds.compile(csn).to.sql ({dialect:'sqlite'}) //> fluent\ncds.compile.to.sql (csn, {dialect:'sqlite'}) //> direct", href: `${CAP}#cds-compile-to-` },
  out: { what: 'What your code gets back: a CSN object, an array of SQL statements, or a string.', like: 'The printed copy you collect at the counter.' },
  table: { what: 'One row per definition, statement or section in the output. The full output is in the <code>output</code> tab of the code panel.', like: 'The table of contents of the printed copy.' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'server.js or cds repl', outCaption: 'Calls cds.compile', inCaption: 'Gets the output', grow: 1.05, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds.compile', sub: '@sap/cds 10.2', grow: 3.0, info: INFO.srv, stations: [
    { id: 'parse', title: 'parse', code: 'CDL to CSN', does: 'Reads the CDL into a parsed model', info: INFO.parse },
    { id: 'infer', title: 'compile', code: 'flavor, min', does: 'Infers the model, minifies if asked', info: INFO.infer },
    { id: 'to', title: 'to', code: '.sql .edmx .cdl .yaml', does: 'Renders the model for one target', info: INFO.to },
  ] },
  { id: 'out', kind: 'db', title: 'Output', sub: 'the returned value', grow: 1.5, min: 250, inCaption: 'Written out', outCaption: 'Returned', info: INFO.out,
    table: { name: 'result', key: 'name', columns: ['name', 'what'], rows: [], info: INFO.table } },
];

/* ----- keys into the generated data ----- */
const keyOf = (o) => (o.call === 'csn' ? `${o.source}|csn|${o.flavor}|${o.min ? 1 : 0}|${o.docs ? 1 : 0}`
  : o.call === 'sql' ? `${o.source}|sql|${o.dialect}|${o.names}` : `${o.source}|${o.call}`);

const srcLines = (k) => DATA.sources[k].split('\n');

function jsFor(o) {
  const body = srcLines(o.source).map((l) => `  ${l}`);
  if (o.call === 'csn') {
    const opts = [o.flavor === 'parsed' && "flavor:'parsed'", o.min && 'min:true', o.docs && 'docs:true', 'messages'].filter(Boolean);
    return ["const cds = require('@sap/cds')", 'let messages = []', 'let csn = cds.compile (`', ...body, `\`, { ${opts.join(', ')} })`].join('\n');
  }
  if (o.call === 'yaml') return ["const cds = require('@sap/cds')", 'let csn = cds.compile (`', ...body, '`)', 'cds.compile.to.yaml (csn)'].join('\n');
  const call = o.call === 'sql' ? `cds.compile(csn).to.sql ({dialect:'${o.dialect}'${o.names === 'quoted' ? ", names:'quoted'" : ''}})`
    : o.call === 'edmx' ? 'cds.compile.to.edmx (csn)' : 'cds.compile(csn).to.cdl()';
  return ["const cds = require('@sap/cds')", 'let csn = cds.parse (`', ...body, '`)', call].join('\n');
}

const shorten = (s, n = 26) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
function rowsFor(o, R) {
  if (R.error) return [];
  if (o.call === 'csn' || o.call === 'yaml') {
    const defs = R.defs || DATA.r[`${o.source}|csn|inferred|0|0`].defs;
    const rows = defs.map(([n, kind, els, doc, inc]) => ({ name: n, what: `${kind}${els ? (els.length ? `: ${els.join(', ')}` : ', no elements') : ''}${inc ? ` : ${inc.join(', ')}` : ''}${doc ? ', doc' : ''}` }));
    (R.ext || []).forEach((x) => rows.push({ name: `extend ${x}`, what: 'extension, kept' }));
    return rows.map((r) => ({ ...r, what: shorten(r.what) }));
  }
  if (o.call === 'sql') {
    return R.stmts.map((s) => { const m = s.match(/^CREATE (TABLE|VIEW) ("[^"]+"|\S+)/); return { name: m[2], what: `CREATE ${m[1]}` }; });
  }
  if (o.call === 'edmx') {
    const rows = [];
    const t = R.text;
    (t.match(/<Schema Namespace="([^"]+)"/g) || []).forEach((x) => rows.push({ name: x.match(/"([^"]+)"/)[1], what: 'Schema' }));
    (t.match(/<EntitySet Name="([^"]+)"/g) || []).forEach((x) => rows.push({ name: `${x.match(/"([^"]+)"/)[1]} set`, what: 'EntitySet' }));
    (t.match(/<EntityType Name="([^"]+)"/g) || []).forEach((x) => rows.push({ name: `${x.match(/"([^"]+)"/)[1]} type`, what: 'EntityType' }));
    return rows;
  }
  // cdl: one row per top-level statement
  return R.text.split('\n').filter((l) => /^(using|entity|service|extend|type|aspect)\b/.test(l))
    .map((l) => { const m = l.match(/^(\w+) (\{[^}]*\}|[\w.]+)/); return { name: shorten(m[2], 22), what: m[1] }; });
}

function outcomeOf(o, R) {
  if (R.error) return `Error: ${R.error}`;
  const n = rowsFor(o, R).length;
  if (o.call === 'csn') { const d = R.defs.length; return `CSN: ${d} definition${d === 1 ? '' : 's'}`; }
  if (o.call === 'sql') return `SQL: ${n} statement${n === 1 ? '' : 's'}`;
  if (o.call === 'edmx') return 'EDMX: 1 service';
  if (o.call === 'cdl') return `CDL: ${n} statement${n === 1 ? '' : 's'}`;
  return `YAML: ${DATA.r[`${o.source}|csn|inferred|0|0`].defs.length} definitions`;
}
const outText = (o, R) => (R.error ? `// ${R.error}` : o.call === 'sql' ? R.stmts.join('\n\n') : R.text);
const outLang = { csn: 'js', sql: 'sql', edmx: 'text', cdl: 'cds', yaml: 'text' };

function simulate(o) {
  const key = keyOf(o);
  const R = DATA.r[key];
  if (!R) throw new LabError('This combination isn\'t in the recorded outputs.');
  const parsedR = DATA.r[`${o.source}|csn|parsed|0|0`];
  const inferredR = DATA.r[`${o.source}|csn|inferred|0|0`];
  const toCall = o.call !== 'csn';
  const steps = [];
  const short = { csn: 'cds.compile()', sql: '.to.sql()', edmx: '.to.edmx()', cdl: '.to.cdl()', yaml: '.to.yaml()' }[o.call];
  const call = { title: o.call === 'csn' ? 'cds.compile (`…`)' : o.call === 'yaml' ? 'cds.compile, then .to.yaml' : `cds.parse, then ${short}`, meta: 'CDL string', pill: short,
    lines: srcLines(o.source).map((l) => shorten(l, 34)) };
  const g = { app: { ...call, title: 'Sent' } };
  const outcome = outcomeOf(o, R);
  const empty = { out: { rows: [], empty: 'Nothing yet' } };
  steps.push({ at: 'app', token: call, tables: empty, code: [o.call === 'csn' || o.call === 'yaml' ? 'let csn = cds.compile' : 'let csn = cds.parse'],
    cap: o.call === 'csn' ? 'A single string, not starting with <code>file:</code>, is interpreted as a CDL source string and compiled to CSN synchronously.'
      : o.call === 'yaml' ? 'Your code compiles the CDL string to CSN, then hands the CSN to <code>cds.compile.to.yaml</code>.'
        : `Your code parses the CDL string with <code>cds.parse</code>, then hands the CSN to <code>${short.replace('()', '')}</code>, as in capire's examples.`,
    simple: 'Your code hands a small model, written as text, to CAP.' });

  // parse
  const pDefs = parsedR.defs ? parsedR.defs.map(([n, k, els, , inc]) => `${k} ${n}${inc ? ` : ${inc.join(',')}` : ''}${k === 'entity' && !els ? ' (no elements)' : ''}`) : [];
  const pLines = [...(o.source === 'cuid' ? ['requires @sap/cds/common'] : []), ...pDefs, ...(parsedR.ext || []).map((x) => `extend ${x} (kept)`)];
  let cur = { title: 'parsed CSN', meta: "flavor 'parsed'", pill: 'CSN', lines: pLines.map((l) => shorten(l, 34)) };
  steps.push({ at: 'parse', token: cur, ghosts: g, notes: { parse: 'Parsed' }, tables: empty,
    code: [o.call === 'csn' || o.call === 'yaml' ? 'let csn = cds.compile' : 'let csn = cds.parse'],
    cap: `The CDL is parsed into CSN. ${o.source === 'cuid' ? '<code>using from</code> is only recorded as <code>requires</code>: it isn\'t resolved in this usage.' : (parsedR.ext || []).length ? 'The <code>extend</code> is kept as an extension, and <code>Bar</code> has no elements yet.' : 'Projections have no elements of their own yet.'}`,
    simple: 'CAP reads the text and turns it into a model it can work with. Nothing is filled in yet.' });

  // compile (infer)
  const inferRuns = (o.call === 'csn' && o.flavor === 'inferred') || o.call === 'yaml';
  if (inferRuns) {
    const err = (o.call === 'csn' ? R.error : DATA.r[`${o.source}|yaml`].error);
    if (err) {
      steps.push({ at: 'infer', token: { title: 'Error', meta: 'cds-compiler', pill: 'error', lines: [shorten(err, 60)] }, ghosts: g, notes: { infer: 'Fails' }, tables: empty, code: [o.call === 'csn' ? '`, {' : 'let csn = cds.compile'],
        cap: `Compiling resolves every reference. <code>cuid</code> isn't defined in the string, and <code>using from</code> clauses are not resolved in this usage, so the compiler fails: <code>${err}</code>.`,
        simple: 'CAP tries to fill in <code>cuid</code>, but it was never given, so it stops with an error.' });
      steps.push({ at: 'app:back', route: 'direct', token: { title: 'Thrown', meta: 'error', pill: 'error', lines: ['CDS compilation failed', shorten(err, 60)] }, ghosts: g, dim: ['to'], notes: { infer: 'Failed', to: 'Not run' }, tables: { out: { rows: [], empty: 'No output: compilation failed' } }, code: [],
        cap: 'The error is thrown back to your code. Pass an object with several named sources, including <code>@sap/cds/common</code>, to have <code>using from</code> resolved.',
        simple: 'Your code gets an error instead of a model.' });
      return { steps, outcome, code: jsFor(o), out: outText(o, R), lang: outLang[o.call] };
    }
    const iR = o.call === 'csn' ? DATA.r[`${o.source}|csn|inferred|0|${o.docs ? 1 : 0}`] : inferredR;
    const iLines = iR.defs.map(([n, k, els, doc]) => shorten(`${k} ${n}${els ? ` { ${els.join(', ')} }` : ''}${doc ? ' + doc' : ''}`, 34));
    const extApplied = (parsedR.ext || []).length;
    cur = { title: 'inferred CSN', meta: 'effective model', pill: 'CSN', lines: iLines, em: iR.defs.map(([n], i) => (n.endsWith('Bar') ? i : -1)).filter((i) => i >= 0) };
    steps.push({ at: 'infer', token: cur, ghosts: g, notes: { infer: extApplied ? 'Applies the extend' : 'Infers Bar' }, tables: empty, code: [o.call === 'csn' ? '`, {' : 'let csn = cds.compile'],
      cap: `The default flavor is <code>'inferred'</code>: ${extApplied ? '<code>extend Foo</code> adds <code>bar</code> to <code>Foo</code>, and ' : ''}<code>Bar</code>'s elements are inferred from <code>Foo</code>.${o.docs && iR.defs.some((d) => d[3]) ? ' With <code>docs:true</code>, the doc comment is captured as <code>doc</code>.' : ''}`,
      simple: 'CAP fills in everything: the extra field is added, and Bar copies its fields from Foo.' });
  } else {
    steps.push({ at: 'infer', token: { ...cur, em: [] }, ghosts: g, active: [], notes: { infer: toCall ? 'Not called, skipped' : "flavor 'parsed', skipped" }, tables: empty, code: [o.call === 'csn' ? '`, {' : 'let csn = cds.parse'],
      cap: toCall ? `<code>cds.parse</code> only parses, so the CSN handed to <code>${short.replace('()', '')}</code> is the parsed model.` : 'With <code>flavor:\'parsed\'</code>, only single models are parsed: extensions are not applied and <code>Bar</code>\'s elements are not resolved from <code>Foo</code>.',
      simple: toCall ? 'Nothing is filled in here: the model goes on as it was read.' : 'You asked for the model as it was read, so nothing is filled in.' });
  }

  // minify
  if (o.call === 'csn' && o.min && !R.error) {
    const before = DATA.r[`${o.source}|csn|${o.flavor}|0|${o.docs ? 1 : 0}`].defs.map((d) => d[0]);
    const after = R.defs.map((d) => d[0]);
    const gone = before.filter((n) => !after.includes(n));
    cur = { title: 'minified CSN', meta: gone.length ? `${gone.length} dropped` : 'nothing dropped', pill: 'min', lines: [...after.map((n) => `keep ${n}`), ...gone.map((n) => `drop ${n}`)], em: gone.map((_, i) => after.length + i) };
    steps.push({ at: 'infer', token: cur, ghosts: g, notes: { infer: gone.length ? `min: drops ${gone.join(', ')}` : 'min: drops nothing' }, tables: empty, code: ['min:true'],
      cap: gone.length ? `<code>min:true</code> applies <code>cds.minify()</code>: the unused type <code>${gone.join(', ')}</code> is discarded.` : '<code>min:true</code> applies <code>cds.minify()</code>, but every definition here is an entity or service, so nothing is unused.',
      simple: gone.length ? `Nothing uses <code>${gone.join(', ')}</code>, so it is left out.` : 'Everything is used, so nothing is left out.' });
  }

  // to
  if (toCall) {
    if (R.error) {
      steps.push({ at: 'to', token: { title: 'Error', meta: short, pill: 'error', lines: [shorten(R.error, 70)] }, ghosts: g, notes: { to: 'Fails' }, tables: empty, code: [o.call === 'sql' ? '.to.sql' : o.call === 'edmx' ? '.to.edmx' : o.call === 'cdl' ? '.to.cdl' : '.to.yaml'],
        cap: `<code>${short}</code> refuses the input: <code>${R.error}</code>.${o.call === 'edmx' ? ' The model is expected to contain at least one service definition.' : ''}`,
        simple: o.call === 'edmx' ? 'An EDMX document describes a service, and this model has none, so there is nothing to print.' : 'The printer can\'t print this combination and stops with an error.' });
      steps.push({ at: 'app:back', route: 'direct', token: { title: 'Thrown', meta: 'error', pill: 'error', lines: [shorten(R.error, 70)] }, ghosts: g, dim: [], notes: { to: 'Failed' }, tables: { out: { rows: [], empty: 'No output' } }, code: [],
        cap: 'The error is thrown back to your code.', simple: 'Your code gets an error back.' });
      return { steps, outcome, code: jsFor(o), out: outText(o, R), lang: outLang[o.call] };
    }
    const rows = rowsFor(o, R);
    steps.push({ at: 'to', token: { title: short, meta: o.call === 'sql' ? `dialect '${o.dialect}'` : o.call, pill: short, lines: rows.map((r) => `${r.what} ${r.name}`.slice(0, 34)) }, ghosts: g, notes: { to: o.call === 'sql' ? `Renders ${o.dialect} DDL` : `Renders ${o.call.toUpperCase()}` }, tables: empty,
      code: [o.call === 'sql' ? '.to.sql' : o.call === 'edmx' ? '.to.edmx' : o.call === 'cdl' ? '.to.cdl' : '.to.yaml'],
      cap: { sql: `<code>.to.sql()</code> generates SQL DDL statements for the model${o.names === 'quoted' ? ', with quoted names' : ''}: tables for entities, views for projections.`, edmx: '<code>.to.edmx()</code> compiles an OData v4 EDMX document for the service definition.', cdl: '<code>.to.cdl()</code> reconstructs CDL source code for the given CSN.', yaml: '<code>.to.yaml()</code> renders the model to a formatted YAML string.' }[o.call],
      simple: { sql: 'CAP writes database commands that create the tables.', edmx: 'CAP writes the service description that OData clients read.', cdl: 'CAP writes the model back as CDL text.', yaml: 'CAP writes the model out as YAML text.' }[o.call] });
  } else {
    steps.push({ at: 'to', token: { ...cur, em: [] }, active: [], ghosts: g, notes: { to: 'Not called, skipped' }, tables: empty, code: [],
      cap: '<code>cds.compile()</code> returns CSN; no <code>.to</code> processor is called.', simple: 'You want the model itself, so nothing is printed in another format.' });
  }

  // output
  const rows = rowsFor(o, R);
  const sum = { title: o.call === 'csn' ? 'csn' : o.call === 'sql' ? 'statements' : 'string', meta: outcome.replace(/^\w+: /, ''), pill: outcome.split(':')[0], lines: rows.map((r) => `${r.name}  ${r.what}`.slice(0, 34)) };
  steps.push({ at: 'out', token: sum, ghosts: g, active: [toCall ? 'to' : inferRuns || o.min ? 'infer' : 'parse'], tables: { out: { rows, fresh: rows.map((r) => r.name) } }, code: [], file: 'output',
    cap: `The output has ${rows.length} ${o.call === 'sql' ? 'statements' : 'entries'}${o.call === 'csn' && R.msgs?.length ? `, and <code>messages</code> collected a compiler warning: <code>${R.msgs[0]}</code>` : ''}. The full text is in the <code>output</code> tab.`,
    simple: 'The result is ready. Each row is one part of it.' });
  steps.push({ at: 'out:back', token: { ...sum, title: 'returned' }, ghosts: g, tables: { out: { rows } }, code: [], file: 'output',
    cap: o.call === 'csn' ? 'The CSN object is returned synchronously.' : o.call === 'sql' ? 'The default returns an array with the generated statements.' : 'The processor returns the output as a string.',
    simple: 'The result goes back to your code.' });
  steps.push({ at: 'app:back', token: { ...sum, title: o.call === 'csn' ? 'let csn' : 'result' }, ghosts: g, tables: { out: { rows } }, code: [], file: 'output',
    cap: `Your code has the result: ${outcome}.`, simple: 'Your code has the result.' });
  return { steps, outcome, code: jsFor(o), out: outText(o, R), lang: outLang[o.call] };
}

const BASE = { source: 'extend', call: 'csn', flavor: 'inferred', min: false, docs: false, dialect: 'sqlite', names: 'plain' };
const SCENARIOS = {
  inferred: { ...BASE },
  parsed: { ...BASE, flavor: 'parsed' },
  options: { ...BASE, source: 'docs', min: true, docs: true },
  sql: { ...BASE, source: 'service', call: 'sql' },
  edmx: { ...BASE, source: 'service', call: 'edmx' },
  using: { ...BASE, source: 'cuid' },
};

const PRESETS = [
  { label: 'Default flavor', values: {}, expect: 'CSN: 2 definitions', note: 'The extension is applied and <code>Bar</code> gets <code>foo</code> and <code>bar</code>.' },
  { label: "flavor 'parsed'", values: { flavor: 'parsed' }, expect: 'CSN: 2 definitions', note: 'The extension is kept separately, and <code>Bar</code> has no elements.' },
  { label: 'min drops T', values: { source: 'docs', min: true }, expect: 'CSN: 2 definitions', note: '<code>min:true</code> discards the unused type <code>T</code>.' },
  { label: 'Keep T', values: { source: 'docs' }, expect: 'CSN: 3 definitions', note: 'Without <code>min</code>, the type stays.' },
  { label: 'using in one string', values: { source: 'cuid' }, expect: 'Error: Artifact “cuid” has not been found (in entity:“Foo”)', note: '<code>using from</code> clauses are not resolved in this usage.' },
  { label: 'SQLite DDL', values: { source: 'service', call: 'sql' }, expect: 'SQL: 2 statements', note: 'A table for <code>Foo</code> and a view for <code>CatalogService.Bar</code>.' },
  { label: 'HANA, quoted names', values: { source: 'service', call: 'sql', dialect: 'hana', names: 'quoted' }, expect: 'SQL: 2 statements', note: 'Quoted names keep the dots: <code>"CatalogService.Bar"</code>.' },
  { label: 'SQLite, quoted names', values: { source: 'service', call: 'sql', names: 'quoted' }, expect: 'Error: sqlDialect “sqlite” can\'t be combined with sqlMapping ‘quoted’', note: 'The compiler rejects quoted names for this dialect.' },
  { label: 'EDMX for the service', values: { source: 'service', call: 'edmx' }, expect: 'EDMX: 1 service', note: 'The model contains one service definition.' },
  { label: 'EDMX, no service', values: { call: 'edmx' }, expect: 'Error: There are no service definitions found at all in given model(s).', note: 'EDMX needs at least one service definition.' },
];

function quiz() {
  return [
    { q: 'You call <code>cds.compile(`entity Foo {…}`)</code> with a plain CDL string. What do you get?', options: ['A Promise', 'CSN, synchronously'], answer: 1,
      why: 'capire: a single string, not starting with <code>file:</code>, is interpreted as a CDL source string and compiled to CSN synchronously. File names and arrays are read asynchronously.' },
    { q: 'Which option keeps <code>Bar</code> without inferred elements?', options: ["flavor:'parsed'", 'min:true', 'docs:true'], answer: 0,
      why: "Specify <code>'parsed'</code> to only have single models parsed. The default <code>'inferred'</code> flavor applies extensions and infers all views and projections." },
    { q: 'A single CDL string has <code>using { cuid } from \'@sap/cds/common\'</code>. What happens with the default flavor?', options: ['cuid is loaded from @sap/cds', 'An error: cuid is not found'], answer: 1,
      why: '<code>using from</code> clauses are not resolved in this usage. Pass an object with multiple named sources to have them resolved.' },
    { q: 'What does <code>cds.minify()</code> remove?', options: ['All views', 'Unused types and aspects, and entities tagged @cds.persistence.skip:\'if-unused\'', 'Doc comments'], answer: 1,
      why: 'It removes all unused types and aspects, as well as all entities tagged with <code>@cds.persistence.skip:\'if-unused\'</code>.' },
    { q: 'You want to add custom Fiori annotations to the model before it is compiled to EDMX. Which lifecycle event do you handle?', options: ['compile.for.runtime', 'compile.to.dbx', 'compile.to.edmx'], answer: 2,
      why: '<code>compile.to.edmx</code> is emitted every time before the model is compiled to edmx. This is the right place to add custom transformations to the model, for example, to add custom Fiori annotations.' },
  ];
}

export function mountCdsCompile(stage) {
  const choices = stage.querySelector('#cc-choices');
  const flow = new Flow(stage.querySelector('#cc-flow'), { actors: ACTORS, label: 'cds.compile, from CDL to output' });
  const first = simulate(SCENARIOS.inferred);
  const code = codePanel(stage.querySelector('#cc-code'), [
    { id: 'impl', label: 'your code', lang: 'js', code: first.code },
    { id: 'output', label: 'output', lang: first.lang, code: first.out, caption: 'Produced by @sap/cds 10.2.3 for this input.' },
  ], { label: 'Your code and its output' });
  const S = Object.fromEntries(Object.entries(SCENARIOS).map(([k, v]) => [k, simulate(v)]));
  let run = S.inferred;
  let steps = run.steps;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  function load(r) {
    run = r; steps = r.steps;
    code.setCode('impl', r.code);
    code.setCode('output', r.out);
  }
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.file === 'output') code.show('output', []); else code.show('impl', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Compile flow' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick a source, a call and the options',
    intro: 'Choose one of capire\'s sample sources, the call and its options, then run it. Every output was recorded from <code>@sap/cds</code> 10.2.3.',
    simulated: 'The outputs were recorded from @sap/cds 10.2.3 and are replayed in your browser. CAP does not run here.',
    fields: [
      { id: 'source', label: 'CDL source', type: 'select', options: Object.entries(SOURCE_LABEL) },
      { id: 'call', label: 'Call', type: 'select', options: [['csn', 'cds.compile(), CSN'], ['sql', 'cds.compile.to.sql()'], ['edmx', 'cds.compile.to.edmx()'], ['cdl', 'cds.compile.to.cdl()'], ['yaml', 'cds.compile.to.yaml()']] },
      { id: 'flavor', label: 'flavor', type: 'select', options: [['inferred', "'inferred' (default)"], ['parsed', "'parsed'"]], hint: 'cds.compile() only' },
      { id: 'dialect', label: 'dialect', type: 'select', options: ['sqlite', 'hana', 'postgres', 'plain'], hint: 'to.sql only' },
      { id: 'names', label: 'names', type: 'select', options: ['plain', 'quoted'], hint: 'to.sql only' },
      { id: 'min', label: '<code>min:true</code>', type: 'toggle' },
      { id: 'docs', label: '<code>docs:true</code>', type: 'toggle' },
    ],
    defaults: BASE,
    presets: PRESETS,
    challenges: [
      { id: 'cc-no-t', title: 'Drop the unused type',
        task: 'Compile the source with doc comments and the type <code>T</code> so that the CSN has only <code>Foo</code> and <code>Bar</code>.',
        start: { source: 'docs' }, outcome: 'CSN: 2 definitions',
        check: (v) => (v.source === 'docs' && v.call === 'csn' ? true : 'Keep the source with the type T, and call cds.compile().'),
        hint: 'Which option removes definitions nothing uses?', solution: { source: 'docs', min: true },
        done: '<code>min:true</code> has <code>cds.minify()</code> applied after compiling: <code>T</code> isn\'t reachable from any entity or service.' },
      { id: 'cc-cuid', title: 'Get CSN for the cuid model',
        task: 'The source with <code>using { cuid }</code> fails. Get a CSN for it with <code>cds.compile()</code>, without changing the source.',
        start: { source: 'cuid' }, outcome: 'CSN: 1 definition',
        check: (v) => (v.source === 'cuid' && v.call === 'csn' ? true : 'Keep the cuid source and cds.compile().'),
        hint: 'The error comes from resolving <code>cuid</code>. Which flavor doesn\'t resolve anything?', solution: { source: 'cuid', flavor: 'parsed' },
        done: "With <code>flavor:'parsed'</code>, single models are only parsed: <code>Foo</code> keeps <code>includes: ['cuid']</code> and <code>requires</code> lists <code>@sap/cds/common</code>." },
      { id: 'cc-quoted', title: 'Quoted names that work',
        task: 'Generate SQL DDL for the service source with <code>names:\'quoted\'</code>.',
        start: { source: 'service', call: 'sql', names: 'quoted' }, outcome: 'SQL: 2 statements',
        check: (v) => (v.call === 'sql' && v.names === 'quoted' ? true : 'Keep to.sql with quoted names.'),
        hint: 'Only one dialect here accepts quoted names. Try them one by one.', solution: { source: 'service', call: 'sql', names: 'quoted', dialect: 'hana' },
        done: 'capire\'s own example uses <code>{dialect:\'hana\', names:\'quoted\'}</code>; the other dialects reject quoted names in this version.' },
    ],
    run: (v) => {
      if (v.call !== 'csn' && (v.min || v.docs || v.flavor !== 'inferred')) throw new LabError('flavor, min and docs are options of cds.compile() on this page. Set them back to their defaults for a .to call, which gets the parsed model as in capire\'s examples.');
      if (v.call !== 'sql' && (v.dialect !== 'sqlite' || v.names !== 'plain')) throw new LabError('dialect and names are options of .to.sql(). Set them back to sqlite and plain for this call.');
      return simulate(v);
    },
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(r);
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="inferred"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), quiz(), { href: CAP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cc-flow'));
  }
  return { flow, player };
}
