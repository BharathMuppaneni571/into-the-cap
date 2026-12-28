// Scene: cds build runs its build tasks (hana, mtx-sidecar, your own plugin, nodejs) and
// writes the deployment layout to gen/. Task types, properties and plugin methods follow
// capire (guides/deploy/build, tools/apis/cds-build). The written file lists were recorded
// by running cds build (@sap/cds-dk 10.2.2, @sap/cds 10.2.3) on a one-entity bookshop.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const GUIDE = 'https://cap.cloud.sap/docs/guides/deploy/build';
const API = 'https://cap.cloud.sap/docs/tools/apis/cds-build';

// recorded: key = production|db in production|sidecar|tasks|my-plugin|.npmrc|.env -> [tasks, file indexes]
const REC = {"files":["gen/db/package.json","gen/db/src/gen/.hdiconfig","gen/db/src/gen/.hdinamespace","gen/db/src/gen/CatalogService.Books.hdbview","gen/db/src/gen/cds.outbox.Messages.hdbtable","gen/db/src/gen/data/sap.capire.bookshop-Books.csv","gen/db/src/gen/data/sap.capire.bookshop-Books.hdbtabledata","gen/db/src/gen/sap.capire.bookshop.Books.hdbtable","gen/db/undeploy.json","gen/mtx/sidecar/.npmrc","gen/mtx/sidecar/_main/package.json","gen/mtx/sidecar/_main/resources.tgz","gen/mtx/sidecar/_main/srv/csn.json","gen/mtx/sidecar/_main/srv/odata/v4/CatalogService.xml","gen/mtx/sidecar/package.json","gen/mtx/sidecar/srv/csn.json","gen/my-plugin/csn.json","gen/srv/.npmrc","gen/srv/package.json","gen/srv/srv/cat-service.js","gen/srv/srv/csn.json","gen/srv/srv/odata/v4/CatalogService.xml"],"r":{"0|sqlite|0|auto|0|0|0":[["nodejs"],[18,19,20,21]],"0|sqlite|0|auto|0|0|1":[["nodejs"],[18,19,20,21]],"0|sqlite|0|auto|0|1|0":[["nodejs"],[17,18,19,20,21]],"0|sqlite|0|auto|0|1|1":[["nodejs"],[17,18,19,20,21]],"0|sqlite|0|auto|1|0|0":[["my-plugin","nodejs"],[16,18,19,20,21]],"0|sqlite|0|auto|1|0|1":[["my-plugin","nodejs"],[16,18,19,20,21]],"0|sqlite|0|auto|1|1|0":[["my-plugin","nodejs"],[16,17,18,19,20,21]],"0|sqlite|0|auto|1|1|1":[["my-plugin","nodejs"],[16,17,18,19,20,21]],"0|sqlite|0|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"0|sqlite|0|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"0|sqlite|0|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"0|sqlite|0|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"0|sqlite|0|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"0|sqlite|0|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"0|sqlite|0|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"0|sqlite|0|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"0|sqlite|0|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|0|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|0|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|sqlite|0|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|sqlite|0|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|0|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|0|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|sqlite|0|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|sqlite|1|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"0|sqlite|1|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"0|sqlite|1|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"0|sqlite|1|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"0|sqlite|1|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"0|sqlite|1|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"0|sqlite|1|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"0|sqlite|1|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"0|sqlite|1|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|1|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|1|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|sqlite|1|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|sqlite|1|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|1|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|sqlite|1|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|sqlite|1|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|0|auto|0|0|0":[["nodejs"],[18,19,20,21]],"0|hana|0|auto|0|0|1":[["nodejs"],[18,19,20,21]],"0|hana|0|auto|0|1|0":[["nodejs"],[17,18,19,20,21]],"0|hana|0|auto|0|1|1":[["nodejs"],[17,18,19,20,21]],"0|hana|0|auto|1|0|0":[["my-plugin","nodejs"],[16,18,19,20,21]],"0|hana|0|auto|1|0|1":[["my-plugin","nodejs"],[16,18,19,20,21]],"0|hana|0|auto|1|1|0":[["my-plugin","nodejs"],[16,17,18,19,20,21]],"0|hana|0|auto|1|1|1":[["my-plugin","nodejs"],[16,17,18,19,20,21]],"0|hana|0|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"0|hana|0|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"0|hana|0|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"0|hana|0|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"0|hana|0|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"0|hana|0|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"0|hana|0|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"0|hana|0|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"0|hana|0|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|0|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|0|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|0|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|0|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|0|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|0|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|0|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|1|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"0|hana|1|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"0|hana|1|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"0|hana|1|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"0|hana|1|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"0|hana|1|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"0|hana|1|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"0|hana|1|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"0|hana|1|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|1|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|1|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|1|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|1|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|1|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"0|hana|1|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"0|hana|1|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|0|auto|0|0|0":[["nodejs"],[18,19,20,21]],"1|sqlite|0|auto|0|0|1":[["nodejs"],[18,19,20,21]],"1|sqlite|0|auto|0|1|0":[["nodejs"],[17,18,19,20,21]],"1|sqlite|0|auto|0|1|1":[["nodejs"],[17,18,19,20,21]],"1|sqlite|0|auto|1|0|0":[["my-plugin","nodejs"],[16,18,19,20,21]],"1|sqlite|0|auto|1|0|1":[["my-plugin","nodejs"],[16,18,19,20,21]],"1|sqlite|0|auto|1|1|0":[["my-plugin","nodejs"],[16,17,18,19,20,21]],"1|sqlite|0|auto|1|1|1":[["my-plugin","nodejs"],[16,17,18,19,20,21]],"1|sqlite|0|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"1|sqlite|0|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"1|sqlite|0|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"1|sqlite|0|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"1|sqlite|0|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"1|sqlite|0|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"1|sqlite|0|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"1|sqlite|0|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"1|sqlite|0|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|0|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|0|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|0|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|0|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|0|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|0|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|0|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|1|auto|0|0|0":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,18,19,20,21]],"1|sqlite|1|auto|0|0|1":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,18,19,20,21]],"1|sqlite|1|auto|0|1|0":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,17,18,19,20,21]],"1|sqlite|1|auto|0|1|1":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,17,18,19,20,21]],"1|sqlite|1|auto|1|0|0":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,18,19,20,21]],"1|sqlite|1|auto|1|0|1":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,18,19,20,21]],"1|sqlite|1|auto|1|1|0":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21]],"1|sqlite|1|auto|1|1|1":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21]],"1|sqlite|1|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"1|sqlite|1|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"1|sqlite|1|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"1|sqlite|1|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"1|sqlite|1|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"1|sqlite|1|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"1|sqlite|1|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"1|sqlite|1|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"1|sqlite|1|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|1|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|1|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|1|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|1|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|1|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|sqlite|1|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|sqlite|1|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|0|auto|0|0|0":[["hana","nodejs"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|0|auto|0|0|1":[["hana","nodejs"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|0|auto|0|1|0":[["hana","nodejs"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|0|auto|0|1|1":[["hana","nodejs"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|0|auto|1|0|0":[["my-plugin","hana","nodejs"],[0,1,2,3,4,5,6,7,8,16,18,19,20,21]],"1|hana|0|auto|1|0|1":[["my-plugin","hana","nodejs"],[0,1,2,3,4,5,6,7,8,16,18,19,20,21]],"1|hana|0|auto|1|1|0":[["my-plugin","hana","nodejs"],[0,1,2,3,4,5,6,7,8,16,17,18,19,20,21]],"1|hana|0|auto|1|1|1":[["my-plugin","hana","nodejs"],[0,1,2,3,4,5,6,7,8,16,17,18,19,20,21]],"1|hana|0|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"1|hana|0|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"1|hana|0|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"1|hana|0|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"1|hana|0|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"1|hana|0|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"1|hana|0|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"1|hana|0|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"1|hana|0|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|0|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|0|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|0|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|0|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|0|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|0|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|0|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|1|auto|0|0|0":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,18,19,20,21]],"1|hana|1|auto|0|0|1":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,18,19,20,21]],"1|hana|1|auto|0|1|0":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,17,18,19,20,21]],"1|hana|1|auto|0|1|1":[["hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,17,18,19,20,21]],"1|hana|1|auto|1|0|0":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,18,19,20,21]],"1|hana|1|auto|1|0|1":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,18,19,20,21]],"1|hana|1|auto|1|1|0":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21]],"1|hana|1|auto|1|1|1":[["my-plugin","hana","mtx-sidecar","nodejs"],[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21]],"1|hana|1|nodejs|0|0|0":[["nodejs"],[18,19,20,21]],"1|hana|1|nodejs|0|0|1":[["nodejs"],[18,19,20,21]],"1|hana|1|nodejs|0|1|0":[["nodejs"],[17,18,19,20,21]],"1|hana|1|nodejs|0|1|1":[["nodejs"],[17,18,19,20,21]],"1|hana|1|nodejs|1|0|0":[["nodejs"],[18,19,20,21]],"1|hana|1|nodejs|1|0|1":[["nodejs"],[18,19,20,21]],"1|hana|1|nodejs|1|1|0":[["nodejs"],[17,18,19,20,21]],"1|hana|1|nodejs|1|1|1":[["nodejs"],[17,18,19,20,21]],"1|hana|1|nodejs+hana|0|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|1|nodejs+hana|0|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|1|nodejs+hana|0|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|1|nodejs+hana|0|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|1|nodejs+hana|1|0|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|1|nodejs+hana|1|0|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,18,19,20,21]],"1|hana|1|nodejs+hana|1|1|0":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]],"1|hana|1|nodejs+hana|1|1|1":[["nodejs","hana"],[0,1,2,3,4,5,6,7,8,17,18,19,20,21]]}};

// your plugin: capire's register snippet, with a build() that uses capire's documented methods
const PLUGIN = `// node_modules/my-plugin/cds-plugin.js
const cds = require('@sap/cds')
const { path } = cds.utils
cds.build?.register?.('my-plugin',
  class extends cds.build.Plugin {
    init() {
      this.task.dest = path.join(this.task.dest, 'my-plugin')
    }
    async build() {
      const model = await this.model()
      await this.write(cds.compile.to.json(model)).to('csn.json')
    }
  }
)`;

function pkgFor(o) {
  const cds = {};
  const req = {};
  if (o.sidecar) req.multitenancy = true;
  if (o.db === 'hana') req.db = { '[production]': { kind: 'hana' } };
  if (Object.keys(req).length) cds.requires = req;
  if (o.sidecar) cds.profile = 'with-mtx-sidecar';
  if (o.tasks !== 'auto') cds.build = { target: 'gen', tasks: o.tasks === 'nodejs' ? [{ for: 'nodejs', src: 'srv' }] : [{ for: 'nodejs', src: 'srv' }, { for: 'hana', src: 'db' }] };
  const pkg = { name: 'bookshop', dependencies: { '@sap/cds': '^10', ...(o.sidecar ? { '@sap/cds-mtxs': '^4' } : {}) } };
  if (o.plugin) pkg.devDependencies = { 'my-plugin': '*' };
  if (Object.keys(cds).length) pkg.cds = cds;
  // one-line task objects keep the file short
  return JSON.stringify(pkg, null, 2).replace(/\{\n\s+"for": "(\w+)",\n\s+"src": "(\w+)"\n\s+\}/g, '{ "for": "$1", "src": "$2" }');
}

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Terminal', sub: 'project root', outCaption: 'Runs cds build', inCaption: 'Build log', grow: 1.05, min: 190,
    info: { what: '<code>cds build</code> runs build tasks on your project to prepare it for deployment. For a full production build, <code>cds build --production</code> should be enough for most projects.',
      like: 'Packing the moving boxes before the truck arrives.',
      capire: '<code>cds build</code> runs <em>build tasks</em> on your project to prepare it for deployment.', code: 'cds build --production', href: `${GUIDE}#automatic-build-tasks` } },
  { id: 'build', kind: 'service', title: 'cds build', sub: '@sap/cds-dk', grow: 2.9,
    info: { what: 'The build system. It works out which build tasks to run from your configuration and project context, then each task compiles your CDS sources and writes its part of the deployment layout.',
      like: 'A packing line with one station per kind of box.',
      capire: 'Build tasks compile <em>source files</em> (typically CDS sources) and create required artifacts, for example, EDMX files or SAP HANA design-time artifacts.', href: `${GUIDE}#automatic-build-tasks` },
    stations: [
      { id: 'detect', title: 'tasks', code: 'hasTask()', does: 'Works out which build tasks run',
        info: { what: 'Build tasks are derived from the CDS configuration and project context. If <code>cds.build.tasks</code> is configured, those tasks take precedence. Build plugins are asked through their static <code>hasTask()</code> method.',
          like: 'Reading the packing list before anything goes in a box.',
          capire: 'The CDS build system auto-detects all required build tasks by invoking the static method <code>hasTask</code> on each registered build plugin.', href: `${API}#add-build-logic` } },
      { id: 'my', title: 'my-plugin', code: 'cds.build.Plugin', does: 'Your plugin writes its own output',
        info: { what: 'A build plugin from a package in your <code>devDependencies</code>, registered in its <code>cds-plugin.js</code>. <code>hasTask()</code> returns true by default, so it gets a task with default settings.',
          like: 'A special box you designed yourself, packed by the same line.',
          capire: 'A build plugin is a Node.js module complying to the CDS plugin architecture. It must be registered to the CDS build system inside a top-level cds-plugin.js file.',
          code: "cds.build?.register?.('my-plugin',\n  class extends cds.build.Plugin {\n    async build() { /* ... */ }\n  }\n)", href: `${API}#add-build-logic` } },
      { id: 'hana', title: 'hana', code: "for: 'hana'", does: 'Writes HDI artifacts to gen/db',
        info: { what: 'Generates the HDI artifacts for SAP HANA: <code>.hdbtable</code>, <code>.hdbview</code>, <code>.hdbtabledata</code> for CSV content, and technical files like <code>.hdiconfig</code>.',
          like: 'The box for the storeroom shelves.',
          capire: 'SAP HANA Development Infrastructure (HDI) artifacts', href: `${GUIDE}#build-task-types` } },
      { id: 'sidecar', title: 'mtx-sidecar', code: "for: 'mtx-sidecar'", does: 'Builds the MTX sidecar',
        info: { what: 'For multitenant projects with a sidecar, this task writes a compiled, deployable sidecar to <code>gen/mtx/sidecar</code>, including the main app\'s models in <code>_main</code>.',
          like: 'A second, smaller box that travels with the first.',
          capire: 'MTX-enabled projects <em>with</em> sidecar architecture.', href: `${GUIDE}#build-task-types` } },
      { id: 'nodejs', title: 'nodejs', code: "for: 'nodejs'", does: 'Writes the Node.js app to gen/srv',
        info: { what: 'Builds the Node.js application into <code>gen/srv</code>: the compiled model, your service implementations and a <code>package.json</code>. <em>node_modules</em>, <em>default-env.json</em> and <em>.env</em> are not copied.',
          like: 'The main box: the shop itself, ready to set up somewhere else.',
          capire: 'Relevant source files from <em>db</em> or <em>srv</em> folders are copied into this folder, which makes it self-contained and ready for deployment.', href: `${GUIDE}#build-target-folder` } },
    ] },
  { id: 'gen', kind: 'db', title: 'gen/', sub: 'build target folder', grow: 1.6, min: 270, inCaption: 'Files written', outCaption: 'Ready',
    info: { what: 'The build target folder. Node.js projects use <code>./gen</code> below the project root by default; change it with <code>cds.build.target</code>.',
      like: 'The loading dock where the packed boxes wait.',
      capire: 'Node.js projects use the folder <em>./gen</em> below the project root as build target folder by default.', href: `${GUIDE}#build-target-folder` },
    table: { name: 'gen/', key: 'file', columns: ['file', 'task'], rows: [],
      info: { what: 'The files the build wrote, as recorded from a real <code>cds build</code> run. Long HDI and sidecar folders are folded into one row each.', like: 'The labels on the boxes.' } } },
];

const TASK_STATION = { 'my-plugin': 'my', hana: 'hana', 'mtx-sidecar': 'sidecar', nodejs: 'nodejs' };
const ORDER = ['my', 'hana', 'sidecar', 'nodejs'];
const ownerOf = (f) => (f.startsWith('gen/db/') ? 'hana' : f.startsWith('gen/mtx/') ? 'mtx-sidecar' : f.startsWith('gen/my-plugin/') ? 'my-plugin' : 'nodejs');
// fold the long HDI and sidecar listings into one row each
function rowsFor(files) {
  const rows = [];
  const fold = (prefix, label) => {
    const inside = files.filter((f) => f.startsWith(prefix));
    if (inside.length) rows.push({ file: `${label} (${inside.length} files)`, task: ownerOf(inside[0]) });
    return inside;
  };
  const folded = [...fold('gen/db/src/gen/', 'db/src/gen/*'), ...fold('gen/mtx/sidecar/_main/', 'mtx/sidecar/_main/*')];
  files.filter((f) => !folded.includes(f)).forEach((f) => rows.push({ file: f.replace(/^gen\//, ''), task: ownerOf(f) }));
  return rows;
}

function simulate(o) {
  if (o.sidecar && !o.production) throw new LabError('The mtx-sidecar build was only recorded with --production here. Switch on --production, or switch off the sidecar.');
  const key = [o.production ? 1 : 0, o.db, o.sidecar ? 1 : 0, o.tasks, o.plugin ? 1 : 0, o.npmrc ? 1 : 0, o.env ? 1 : 0].join('|');
  const rec = REC.r[key];
  if (!rec) throw new LabError('This combination wasn\'t recorded. Change one setting and run again.');
  const tasks = rec[0], files = rec[1].map((i) => REC.files[i]);
  const cmd = `cds build${o.production ? ' --production' : ''}`;
  const steps = [];
  const all = rowsFor(files);
  let shown = [];
  const tbl = (fresh = []) => ({ gen: { rows: shown.map((r) => ({ ...r })), fresh, empty: 'Nothing written yet' } });
  const tok = { title: 'command', meta: o.production ? 'production profile' : 'development', pill: 'cds build', lines: [cmd] };
  const g = { term: { ...tok, title: 'Ran' } };
  const custom = o.tasks !== 'auto';
  steps.push({ at: 'term', token: tok, tables: tbl(), code: [], file: 'pkg',
    cap: `<code>${cmd}</code> starts the build in the project root.${o.production ? ' <code>--production</code> builds with the production profile.' : ''}`,
    simple: 'You start the build from the terminal.' });
  const why = {
    hana: custom ? 'Not run: not in your task list' : o.db !== 'hana' ? 'Not run: no HANA configured' : 'Not run: HANA is for production',
    sidecar: custom ? 'Not run: not in your task list' : 'Not run: no sidecar',
    my: custom && o.plugin ? 'Not run: not in your task list' : 'Not run: not installed',
    nodejs: 'Not run',
  };
  const notes = {};
  ORDER.forEach((s) => { if (!tasks.some((t) => TASK_STATION[t] === s)) notes[s] = why[s]; });
  steps.push({ at: 'detect', token: { title: 'build tasks', meta: custom ? 'from cds.build.tasks' : 'auto-detected', pill: `${tasks.length} task${tasks.length === 1 ? '' : 's'}`, lines: tasks.map((t) => `{ for: '${t}' }`) },
    ghosts: g, notes: { ...notes, detect: custom ? 'From your config' : 'Auto-detected' }, tables: tbl(), code: custom ? ['"tasks": ['] : [], file: 'pkg',
    cap: custom ? 'Custom build tasks are configured in <code>cds.build.tasks</code>, so those take precedence: only the listed tasks run.'
      : `Build tasks are derived from the CDS configuration and project context: ${tasks.map((t) => `<code>${t}</code>`).join(', ')}.${o.plugin ? ' <code>my-plugin</code> is registered and its <code>hasTask()</code> returns true by default.' : ''}`,
    simple: custom ? 'The build reads your own list of tasks and runs only those.' : 'The build looks at your project and decides which boxes to pack.' });
  ORDER.forEach((s) => {
    const t = tasks.find((x) => TASK_STATION[x] === s);
    if (!t) return;
    const mine = all.filter((r) => r.task === t);
    shown = [...shown, ...mine];
    const extra = s === 'nodejs' ? [o.npmrc && '.npmrc copied', o.env && '.env not copied'].filter(Boolean) : [];
    steps.push({ at: s, token: { title: `${t} task`, meta: `${mine.length} entr${mine.length === 1 ? 'y' : 'ies'}`, pill: t, lines: mine.map((r) => r.file).slice(0, 6).concat(mine.length > 6 ? ['…'] : []) },
      ghosts: g, notes: { ...notes, [s]: 'Writes output' }, tables: tbl(mine.map((r) => r.file)), code: s === 'my' ? ['async build()', "to('csn.json')"] : [], file: s === 'my' ? 'plugin' : 'pkg',
      cap: {
        my: '<code>my-plugin</code> runs: <code>init()</code> moves its <code>dest</code> to <code>gen/my-plugin</code>, and <code>build()</code> writes the compiled model with <code>this.write(...).to(...)</code>.',
        hana: 'The <code>hana</code> task writes HDI artifacts to <code>gen/db</code>: tables, views, table data for the CSV file and technical files like <code>.hdiconfig</code>.',
        sidecar: 'The <code>mtx-sidecar</code> task writes a deployable sidecar to <code>gen/mtx/sidecar</code>, with the main app\'s models in <code>_main</code>.',
        nodejs: `The <code>nodejs</code> task writes the app to <code>gen/srv</code>: <code>package.json</code>, the service implementation, the compiled <code>csn.json</code> and the EDMX.${extra.length ? ` ${o.npmrc ? '<code>.npmrc</code> from the root is copied.' : ''}${o.env ? ' <code>.env</code> is not copied, for security reasons.' : ''}` : ''}`,
      }[s],
      simple: { my: 'Your own plugin packs its own box.', hana: 'The database box gets the table and view files.', sidecar: 'A second box gets the sidecar.', nodejs: 'The main box gets the app, ready to start somewhere else.' }[s] });
  });
  steps.push({ at: 'term:back', token: { title: 'done > wrote output to:', meta: `${files.length} files`, pill: `${files.length} files`, lines: files.slice(0, 5).concat(files.length > 5 ? [`… ${files.length - 5} more`] : []) },
    ghosts: g, notes, tables: tbl(), code: [], file: 'pkg',
    cap: `The build log lists all ${files.length} files written to <code>gen/</code>. To test it as it runs on the cloud: <code>cd gen/srv &amp;&amp; npm start</code>.`,
    simple: `Done: ${files.length} files are packed and ready to deploy.` });
  return { steps, outcome: `${tasks.join(', ')}: ${files.length} files`, code: pkgFor(o), files };
}

const DEF = { production: false, db: 'sqlite', sidecar: false, tasks: 'auto', plugin: false, npmrc: false, env: false };
const SCEN = {
  dev: { ...DEF },
  prod: { ...DEF, production: true, db: 'hana', npmrc: true, env: true },
  custom: { ...DEF, production: true, db: 'hana', tasks: 'nodejs' },
  plugin: { ...DEF, plugin: true },
  mtx: { ...DEF, production: true, db: 'hana', sidecar: true },
};

const SIMPLE_NOTE = '';

export function mountCdsBuild(stage) {
  const choices = stage.querySelector('#cb-choices');
  const flow = new Flow(stage.querySelector('#cb-flow'), { actors: ACTORS, label: 'cds build running its build tasks into gen/' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#cb-code'), [
    { id: 'pkg', label: 'package.json', lang: 'js', code: S.dev.code },
    { id: 'plugin', label: 'my-plugin/cds-plugin.js', lang: 'js', code: PLUGIN },
  ], { label: 'Project configuration and build plugin' });
  let run = S.dev;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'pkg', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Build flow' });
  const load = (r) => { run = r; code.setCode('pkg', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the profile, the database, the tasks and the plugins',
    intro: 'Set up the project, then run <code>cds build</code>. The file lists come from real runs of <code>cds build</code> on a small bookshop.',
    simulated: 'The outputs were recorded with @sap/cds-dk 10.2.2. Your browser replays them; it does not run CAP.',
    fields: [
      { id: 'production', label: 'Run with <code>--production</code>', type: 'toggle' },
      { id: 'db', label: 'Database in production', type: 'select', options: [['sqlite', 'SQLite (nothing configured)'], ['hana', "SAP HANA: [production] kind 'hana'"]] },
      { id: 'tasks', label: '<code>cds.build.tasks</code>', type: 'select', options: [['auto', 'not configured: auto-detect'], ['nodejs', "[ { for: 'nodejs' } ]"], ['nodejs+hana', "[ { for: 'nodejs' }, { for: 'hana' } ]"]] },
      { id: 'sidecar', label: 'Multitenant with an MTX sidecar', type: 'toggle' },
      { id: 'plugin', label: 'Install <code>my-plugin</code> (a build plugin) in devDependencies', type: 'toggle' },
      { id: 'npmrc', label: 'Project has an <code>.npmrc</code>', type: 'toggle' },
      { id: 'env', label: 'Project has an <code>.env</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: [
      { label: 'Development build', values: {}, expect: 'nodejs: 4 files', note: 'Nothing configured for production, so only the Node.js app is built.' },
      { label: 'Production with SAP HANA', values: { production: true, db: 'hana' }, expect: 'hana, nodejs: 13 files', note: 'With HANA configured for production, <code>--production</code> adds the <code>hana</code> task.' },
      { label: 'HANA, but no --production', values: { db: 'hana' }, expect: 'nodejs: 4 files', note: 'The HANA setting is for the <code>[production]</code> profile only.' },
      { label: 'Custom task list wins', values: { production: true, db: 'hana', tasks: 'nodejs' }, expect: 'nodejs: 4 files', note: 'If custom build tasks are configured, those properties have precedence.' },
      { label: '.env stays home', values: { npmrc: true, env: true }, expect: 'nodejs: 5 files', note: '<code>.npmrc</code> is copied to <code>gen/srv</code>; <code>.env</code> is not, for security reasons.' },
      { label: 'Your build plugin', values: { plugin: true }, expect: 'my-plugin, nodejs: 5 files', note: '<code>hasTask()</code> returns true by default, so the plugin gets a task.' },
      { label: 'Sidecar in production', values: { production: true, db: 'hana', sidecar: true }, expect: 'hana, mtx-sidecar, nodejs: 19 files', note: 'The sidecar is built into <code>gen/mtx/sidecar</code>.' },
    ],
    challenges: [
      { id: 'cb-hana-dev', title: 'HDI artifacts without --production',
        task: 'HANA is configured for production. Get the <code>hana</code> task to run without switching on <code>--production</code>.',
        start: { db: 'hana' }, outcome: 'nodejs, hana: 13 files',
        check: (v) => (!v.production ? true : 'Keep --production off.'),
        hint: 'Build tasks can also be listed explicitly in <code>cds.build.tasks</code>.', solution: { db: 'hana', tasks: 'nodejs+hana' },
        done: 'A configured task list runs exactly the listed tasks, whatever the profile.' },
      { id: 'cb-only-node', title: 'Only the app, nothing else',
        task: 'This production build runs three tasks. Make it build only the Node.js app, keeping HANA, --production and the plugin installed.',
        start: { production: true, db: 'hana', plugin: true }, outcome: 'nodejs: 4 files',
        check: (v) => (v.production && v.db === 'hana' && v.plugin ? true : 'Keep --production, HANA and the plugin.'),
        hint: 'Which setting takes precedence over the derived tasks?', solution: { production: true, db: 'hana', plugin: true, tasks: 'nodejs' },
        done: 'If custom build tasks are configured, those properties have precedence, so neither <code>hana</code> nor the plugin\'s task is added.' },
      { id: 'cb-plugin-prod', title: 'Your plugin in a production build',
        task: 'Make a production build with SAP HANA that also writes <code>my-plugin</code>\'s output.',
        start: { production: true, db: 'hana' }, outcome: 'my-plugin, hana, nodejs: 14 files',
        check: (v) => (v.production && v.db === 'hana' ? true : 'Keep --production and HANA.'),
        hint: 'Build plugins come from packages in your dependencies.', solution: { production: true, db: 'hana', plugin: true },
        done: 'The plugin package in <code>devDependencies</code> registers itself in <code>cds-plugin.js</code>, and <code>hasTask()</code> adds its task.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="dev"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You configured <code>cds.build.tasks</code> with only a <code>nodejs</code> task. What happens to the auto-detected <code>hana</code> task?', options: ['It still runs', 'It doesn\'t run'], answer: 1,
      why: 'If custom build tasks are configured, those properties have precedence: only the listed tasks run.' },
    { q: 'Which of these files is copied into <code>gen/srv</code>?', options: ['.env', '.npmrc', 'node_modules'], answer: 1,
      why: 'Project files like <code>.cdsrc.json</code> or <code>.npmrc</code> are copied. <code>node_modules</code> is not, and <code>default-env.json</code> and <code>.env</code> are not copied for security reasons.' },
    { q: 'Which method of a build plugin decides whether it runs at all?', options: ['init()', 'static hasTask()', 'async build()'], answer: 1,
      why: 'The CDS build system auto-detects all required build tasks by invoking the static method <code>hasTask</code> on each registered build plugin. It returns true by default.' },
    { q: 'Why does capire write <code>cds.build?.register?.(...)</code> with question marks?', options: ['cds.build is undefined outside build scenarios or without @sap/cds-dk', 'It makes the build faster'], answer: 0,
      why: '<code>cds.build</code> will be <code>undefined</code> in non-build CLI scenarios or if the <code>@sap/cds-dk</code> package isn\'t installed.' },
    { q: 'Your plugin needs a CSN model <em>without</em> toggled features, to pass on to <code>to.edmx</code>. Which method gives it?', options: ['this.model()', 'this.baseModel()'], answer: 1,
      why: 'If feature toggles are enabled, <code>model()</code> also includes any toggled feature enhancements. To get a CSN model without features, use the method <code>baseModel()</code> instead.' },
  ], { href: GUIDE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cb-flow'));
  }
  return { flow, player };
}
