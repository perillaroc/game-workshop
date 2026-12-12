import { isolatedProject } from './guide-copy.mjs';
import { locations } from '../scripts/guides/files.mjs';
import { syncGuide } from '../scripts/guides/sync.mjs';
import { skyDraft } from '../scripts/guides/sky.mjs';
const base = isolatedProject();
syncGuide('sky', { base, compile: skyDraft, migrate: true, env: { SKY_GUIDE_SOURCE: locations('sky').source } });
console.log(base);
