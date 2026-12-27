# Into the CAP

An interactive visual guide to the SAP Cloud Application Programming Model (CAP).

Live site: https://bharathmuppaneni571.github.io/into-the-cap/

Pick or search any CAP concept, such as an aspect, an annotation, a service, an event handler or `cds.spawn`, and watch it work step by step: fields flowing in from aspects, requests travelling through handlers, rows landing in a database table.

Status: in progress.

## What's here

| Topic | Page | Follows capire |
| --- | --- | --- |
| Common Types and Aspects | `topics/common-types/` | [cds/common](https://cap.cloud.sap/docs/cds/common), [Managed Data](https://cap.cloud.sap/docs/guides/domain/#managed-data) |
| Event handlers | `topics/event-handlers/` | [Class cds.Service](https://cap.cloud.sap/docs/node.js/core-services#srv-on-before-after), [cds.Request](https://cap.cloud.sap/docs/node.js/events#cds-request) |
| Querying with cds.ql | `topics/cds-ql/` | [cds.Queries](https://cap.cloud.sap/docs/node.js/cds-ql), [CQN](https://cap.cloud.sap/docs/cds/cqn) |
| Define Provided Services | `topics/providing-services/` | [Define Provided Services](https://cap.cloud.sap/docs/guides/services/providing-services), [cds.serve()](https://cap.cloud.sap/docs/node.js/cds-serve) |
| cds.spawn and background jobs | `topics/cds-spawn/` | placeholder |

Content follows capire for CAP release October 2026 (`@sap/cds` 10.2, CAP Java 5.2).

## Accuracy

Terms, code samples, option names and defaults come from capire. Where capire doesn't show a detail, the shipped `@sap/cds` 10.2 package is the source, and the page says so. Where a picture simplifies, a line under it says what.

This is an unofficial learning aid, not affiliated with or endorsed by SAP.

## Running it

It's a static site with no build step: HTML, CSS and vanilla JavaScript modules. Serve the folder with any static file server, or publish it with GitHub Pages. ES modules don't load from `file://`, so opening `index.html` directly won't run the stages.

```
assets/css/site.css        design tokens and all styles
assets/js/site.js          theme, search, table of contents
assets/js/search-index.js  everything the search can find
assets/js/player.js        play, pause and step controls
assets/js/code.js          code panels with the highlighted line
assets/js/motion.js        travel and appear animations
assets/js/scenes/          one module per stage
topics/<slug>/index.html   one page per topic
```
