// Keep hyphens significant. Onigiri and Oni-Giri are different aliases.
export const normalizeTerm = word => word.normalize('NFKC').toLowerCase()
  .replace(/[’‘]/gu, "'").replace(/\s+/gu, ' ').trim();
export const bucketCount = 64;
export function shard(term) {
  let n = 0;
  for (const char of normalizeTerm(term)) n = Math.imul(n, 31) + char.codePointAt(0);
  return n & (bucketCount - 1);
}
export const protectedTitle = path => /\/(?:postgame\/|teams\/t20\/|story\/(?:sanctums|ravine|dragon-tomb|citadel|finale|credits)\/)/.test(path);
