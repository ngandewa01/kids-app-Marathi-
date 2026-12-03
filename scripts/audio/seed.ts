import type { Curriculum } from '../../src/content/curriculumSchema';
import { makeAssetId } from './ids';
import { plannedRevision, type Asset, type Manifest, type Voices } from './schema';

/** The provisional caps (A1 plan, decision 7): engineering limits, NOT confirmed production guarantees. */
export const PROVISIONAL_BUDGET = { maxClipBytes: 150_000, maxTotalBytes: 4_000_000 } as const;

export function emptyManifest(locale: string): Manifest {
  return {
    schemaVersion: 1,
    locale,
    format: { container: 'm4a', codec: 'aac-lc', channels: 1, sampleRate: 48000 },
    budget: { ...PROVISIONAL_BUDGET },
    decisions: { letters: { status: 'deferred' } },
    assets: [],
  };
}

/** Two voices that exist as roles only. Nobody is cast, nothing is licensed, so nothing can go past `planned`. */
export function emptyVoices(locale: string): Voices {
  const base = {
    locale,
    artistCredit: null,
    contractRef: null,
    consentDate: null,
    rights: null,
    noVoiceTraining: false,
  };
  return {
    schemaVersion: 1,
    voices: [
      { id: 'narrator', role: 'narrator', ...base },
      { id: 'gajju', role: 'character', ...base },
    ],
  };
}

const bySortedId = (a: Asset, b: Asset) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Metadata-only seeding (decision 8): one `planned` asset for each item word and each lesson title
 * found in the content. It creates NO recording, NO file and NO approval, no letter assets (D2) and
 * no invented prompt wording. It only ADDS missing assets: an existing asset is never changed and nothing
 * is ever removed, so running it again changes nothing.
 */
export function seedManifest(
  manifest: Manifest,
  curriculum: Curriculum,
): { manifest: Manifest; added: number } {
  const have = new Set(manifest.assets.map((asset) => asset.id));
  const added: Asset[] = [];
  const locale = manifest.locale;

  for (const item of curriculum.items) {
    const id = makeAssetId(locale, 'narrator', 'word', item.id);
    if (have.has(id)) continue;
    added.push({
      id,
      locale,
      speaker: 'narrator',
      category: 'word',
      source: { type: 'item', itemId: item.id, text: item.name },
      transcript: item.name,
      requiredIn: ['release'],
      currentRevision: null,
      revisions: [plannedRevision()],
      history: [],
    });
  }
  for (const lesson of curriculum.lessons) {
    const id = makeAssetId(locale, 'narrator', 'title', lesson.id);
    if (have.has(id)) continue;
    added.push({
      id,
      locale,
      speaker: 'narrator',
      category: 'title',
      source: { type: 'lesson', lessonId: lesson.id, title: lesson.title },
      // The spoken form of a title ("स्वर एक" for "स्वर १") is the educator's to write: not invented here.
      transcript: null,
      requiredIn: ['release'],
      currentRevision: null,
      revisions: [plannedRevision()],
      history: [],
    });
  }
  return {
    manifest: { ...manifest, assets: [...manifest.assets, ...added].sort(bySortedId) },
    added: added.length,
  };
}
