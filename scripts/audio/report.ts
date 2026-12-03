import type { Curriculum } from '../../src/content/curriculumSchema';
import type { Manifest } from './schema';

/** `audio:report`: what is planned, in review and approved; bytes against the provisional cap; lesson coverage. Deterministic text. */
export function coverageReport(manifest: Manifest, curriculum: Curriculum | null): string[] {
  const lines: string[] = [`Audio coverage for ${manifest.locale}`, ''];
  const state = (asset: Manifest['assets'][number]) => {
    const current = asset.revisions.find((r) => r.revision === asset.currentRevision);
    if (current?.status === 'approved' && current.file) return 'approved';
    const best = asset.revisions.some((r) => r.status === 'approved')
      ? 'approved (not current or not promoted)'
      : asset.revisions.some((r) => r.status === 'in-review')
        ? 'in review'
        : asset.revisions.some((r) => r.status === 'recorded')
          ? 'recorded'
          : 'planned';
    return best;
  };
  const categories = [...new Set(manifest.assets.map((a) => a.category))].sort();
  lines.push('By category (assets: planned / recorded / in review / approved-not-live / live):');
  for (const category of categories) {
    const group = manifest.assets.filter((a) => a.category === category);
    const count = (s: string) => group.filter((a) => state(a) === s).length;
    lines.push(
      `  ${category.padEnd(9)} ${group.length} total: ${count('planned')} / ${count('recorded')} / ${count('in review')} / ${count('approved (not current or not promoted)')} / ${count('approved')}`,
    );
  }
  for (const profile of ['pilot', 'release'] as const) {
    const required = manifest.assets.filter((a) => a.requiredIn.includes(profile));
    const live = required.filter((a) => state(a) === 'approved').length;
    lines.push(
      `Required in the ${profile} profile: ${required.length}, live: ${live}${required.length === 0 ? ' (none marked yet)' : ''}`,
    );
  }
  let total = 0;
  for (const asset of manifest.assets) {
    const current = asset.revisions.find((r) => r.revision === asset.currentRevision);
    if (current?.status === 'approved' && current.bytes) total += current.bytes;
  }
  lines.push(
    '',
    `Approved audio: ${total} bytes of the ${manifest.budget.maxTotalBytes} byte cap (provisional, not a confirmed guarantee).`,
  );
  lines.push(`Letters (D2): ${manifest.decisions.letters.status}`);

  if (curriculum) {
    lines.push('', 'Lessons (item words live / items):');
    for (const lesson of curriculum.lessons) {
      const live = lesson.itemIds.filter((itemId) => {
        const asset = manifest.assets.find((a) => a.id === `${manifest.locale}.narrator.word.${itemId}`);
        return asset ? state(asset) === 'approved' : false;
      }).length;
      lines.push(`  ${lesson.id.padEnd(16)} ${live} / ${lesson.itemIds.length}`);
    }
  }
  return lines;
}
