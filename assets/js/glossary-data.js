// Glossary of CAP terms: plain words plus capire's own wording. Keys match the exact
// text inside <code> on topic pages. Each part file is written from capire; a term is
// left out rather than guessed.
import { A } from './glossary-parts/a.js';
import { B } from './glossary-parts/b.js';
import { C } from './glossary-parts/c.js';
import { D } from './glossary-parts/d.js';
import { E } from './glossary-parts/e.js';
import { F } from './glossary-parts/f.js';

export const GLOSSARY = { ...F, ...E, ...D, ...C, ...B, ...A };
