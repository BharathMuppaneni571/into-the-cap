// Glossary of CAP terms: plain words plus capire's own wording. Keys match the exact
// text inside <code> on topic pages. Each part file is written from capire; a term is
// left out rather than guessed.
import { A } from './glossary-parts/a.js';
import { B } from './glossary-parts/b.js';
import { C } from './glossary-parts/c.js';
import { D } from './glossary-parts/d.js';
import { E } from './glossary-parts/e.js';
import { F } from './glossary-parts/f.js';
import { G } from './glossary-parts/g.js';
import { H } from './glossary-parts/h.js';
import { I } from './glossary-parts/i.js';
import { J } from './glossary-parts/j.js';
import { K } from './glossary-parts/k.js';
import { L } from './glossary-parts/l.js';
import { M } from './glossary-parts/m.js';
import { N } from './glossary-parts/n.js';
import { JOULE } from './glossary-parts/joule.js';

export const GLOSSARY = { ...JOULE, ...N, ...M, ...L, ...K, ...J, ...I, ...H, ...G, ...F, ...E, ...D, ...C, ...B, ...A };
