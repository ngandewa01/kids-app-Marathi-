import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { sha256Hex } from '../../scripts/audio/files';
import { productionPath } from '../../scripts/audio/ids';
import { readM4a } from '../../scripts/audio/m4a';
import { writeJsonFile } from '../../scripts/audio/manifest';
import { renderRegistry } from '../../scripts/audio/registry';
import { emptyManifest, emptyVoices } from '../../scripts/audio/seed';
import {
  plannedRevision,
  type Asset,
  type Manifest,
  type Revision,
  type Voices,
} from '../../scripts/audio/schema';

/** Builders for the A1 tooling tests. Test only: nothing in `src/` may import this folder. */

export const FIXTURE_DIR = 'test-support/audio';
export const GOOD_FIXTURE = `${FIXTURE_DIR}/silent-aac-mono-48k.m4a`;
export const NOISE_FIXTURE = `${FIXTURE_DIR}/quiet-noise-aac-mono-48k.m4a`;
export const STEREO_FIXTURE = `${FIXTURE_DIR}/silent-aac-stereo-48k.m4a`;
export const RATE_44K_FIXTURE = `${FIXTURE_DIR}/silent-aac-mono-44k.m4a`;

/** A voices file in which both speakers are fully licensed (a TEST setup: no real artist exists). */
export function licensedVoices(): Voices {
  const voices = emptyVoices('mr-IN');
  for (const voice of voices.voices) {
    voice.artistCredit = 'Test credit';
    voice.contractRef = 'CONTRACT-TEST-001';
    voice.consentDate = '2026-01-01';
    voice.rights = 'owner-assigned';
    voice.noVoiceTraining = true;
  }
  return voices;
}

/** Every approval a person would have to record, filled in for a TEST. */
export function approvedRevision(
  file: string | null,
  sha: string,
  durationMs: number,
  bytes: number,
  revision = 1,
): Revision {
  const rev = plannedRevision(revision);
  return {
    ...rev,
    status: 'approved',
    file,
    format: { container: 'm4a', codec: 'aac-lc', channels: 1, sampleRate: 48000, bitrateKbps: 64 },
    durationMs,
    bytes,
    sha256: sha,
    recording: { recordedAt: '2026-02-01', batchRef: 'BATCH-TEST-001', masterSha256: 'a'.repeat(64) },
    review: {
      technical: { status: 'approved', checkedAt: '2026-02-02' },
      pronunciation: {
        status: 'approved',
        reviewerRole: 'native-speaker',
        date: '2026-02-03',
        reviewRef: 'REVIEW-TEST-001',
      },
      educator: {
        status: 'approved',
        reviewerRole: 'educator',
        date: '2026-02-04',
        reviewRef: 'REVIEW-TEST-002',
      },
    },
    approval: {
      status: 'approved',
      approvedByRole: 'owner',
      date: '2026-02-05',
      approvalRef: 'APPROVAL-TEST-001',
    },
    rights: { contractRef: 'CONTRACT-TEST-001' },
  };
}

export type Workspace = {
  root: string;
  manifest: Manifest;
  voices: Voices;
  /** Writes the manifest, voices and a freshly built registry. */
  save: () => Promise<void>;
  /** Copies the fixture in as the production file of revision `revision` and returns that revision, approved. */
  addApprovedFile: (asset: Asset, revision: number, fixture?: string) => Revision;
};

/** A temporary repository root with an `audio-src/` holding a seeded-style manifest. */
export async function makeWorkspace(
  assets: Asset[] = [],
  voices: Voices = licensedVoices(),
): Promise<Workspace> {
  const root = mkdtempSync(join(tmpdir(), 'audio-ws-'));
  const manifest = { ...emptyManifest('mr-IN'), assets };
  const ws: Workspace = {
    root,
    manifest,
    voices,
    save: async () => {
      await writeJsonFile(join(root, 'audio-src', 'mr-IN', 'manifest.json'), ws.manifest);
      await writeJsonFile(join(root, 'audio-src', 'voices.json'), ws.voices);
      const registry = join(root, 'src', 'audio', 'generated', 'mr-IN.ts');
      mkdirSync(dirname(registry), { recursive: true });
      writeFileSync(registry, await renderRegistry(ws.manifest, registry));
    },
    addApprovedFile: (asset, revision, fixture = GOOD_FIXTURE) => {
      const file = productionPath(asset.id, revision);
      const target = join(root, 'audio-src', file);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(fixture, target);
      const bytes = readFileSync(target);
      return approvedRevision(file, sha256Hex(bytes), readM4a(bytes).durationMs, bytes.length, revision);
    },
  };
  return ws;
}

export function wordAsset(itemId: string, text: string): Asset {
  return {
    id: `mr-IN.narrator.word.${itemId}`,
    locale: 'mr-IN',
    speaker: 'narrator',
    category: 'word',
    source: { type: 'item', itemId, text },
    transcript: text,
    requiredIn: ['release'],
    currentRevision: null,
    revisions: [plannedRevision()],
    history: [],
  };
}

/** An asset whose revision 1 is approved, promoted and current (a TEST setup). */
export async function liveWorkspace(): Promise<{ ws: Workspace; asset: Asset }> {
  const asset = wordAsset('numbers.1', 'एक');
  const ws = await makeWorkspace([asset]);
  asset.revisions = [ws.addApprovedFile(asset, 1)];
  asset.currentRevision = 1;
  asset.history = [
    { at: '2026-02-05', action: 'approved', revision: 1, byRole: 'owner', ref: 'APPROVAL-TEST-001' },
  ];
  await ws.save();
  return { ws, asset };
}
