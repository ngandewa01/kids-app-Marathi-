import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { AUDIO_SRC, sha256Hex } from './files';
import { productionPath } from './ids';
import { loadManifestFile, parseManifest, writeManifest } from './manifest';
import { readM4a } from './m4a';
import type { Revision } from './schema';

/**
 * `audio:promote`: copies a REVIEWED candidate recording into `audio-src/` and writes the technical
 * facts it can measure (file path, format, duration, size). THAT IS ALL.
 *
 * It never grants approval and never changes any review, approval, status, history, recording, rights
 * or currentRevision value. Those must ALREADY have been recorded by a person (a reviewed commit), and
 * it refuses if they have not: promoting is packaging, not approving. The candidate must be exactly the
 * file that was reviewed (its SHA-256 equals the hash recorded in the manifest).
 */

export class PromoteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PromoteError';
  }
}

/** What a person must already have recorded before a file may be promoted. Empty means complete. */
export function missingApprovals(rev: Revision): string[] {
  const gaps: string[] = [];
  if (rev.status !== 'approved') gaps.push(`the revision status is "${rev.status}", not approved`);
  if (rev.review.technical.status !== 'approved') gaps.push('technical validation not approved');
  const p = rev.review.pronunciation;
  if (p.status !== 'approved' || p.reviewerRole !== 'native-speaker' || !p.date || !p.reviewRef)
    gaps.push('native-speaker pronunciation approval incomplete');
  const e = rev.review.educator;
  if (e.status !== 'approved' || e.reviewerRole !== 'educator' || !e.date || !e.reviewRef)
    gaps.push('educator approval incomplete');
  const a = rev.approval;
  if (a.status !== 'approved' || a.approvedByRole !== 'owner' || !a.date || !a.approvalRef)
    gaps.push('production approval incomplete');
  if (!rev.rights.contractRef) gaps.push('contract reference missing');
  if (!rev.recording) gaps.push('recording record missing');
  if (!rev.sha256) gaps.push("the reviewed candidate's hash is not recorded");
  return gaps;
}

export type PromoteInput = {
  root: string;
  locale: string;
  assetId: string;
  revision: number;
  candidatePath: string;
  dryRun?: boolean;
};

export async function promoteCandidate(input: PromoteInput) {
  const { manifest } = parseManifest(loadManifestFile(input.root, input.locale));
  if (!manifest) throw new PromoteError('the manifest is invalid: run audio:check first');
  const asset = manifest.assets.find((a) => a.id === input.assetId);
  if (!asset) throw new PromoteError(`unknown asset ${input.assetId}`);
  const rev = asset.revisions.find((r) => r.revision === input.revision);
  if (!rev) throw new PromoteError(`${input.assetId} has no revision ${input.revision}`);
  if (rev.file)
    throw new PromoteError(
      `revision ${rev.revision} already has a file (${rev.file}). An approved revision is immutable: add a new revision instead`,
    );

  const gaps = missingApprovals(rev);
  if (gaps.length > 0) {
    throw new PromoteError(
      `refusing to promote: approvals must already be recorded by a person (promote never grants them). Missing: ${gaps.join('; ')}`,
    );
  }
  if (!existsSync(input.candidatePath))
    throw new PromoteError(`candidate file not found: ${input.candidatePath}`);
  const bytes = readFileSync(input.candidatePath);
  const hash = sha256Hex(bytes);
  if (hash !== rev.sha256) {
    throw new PromoteError(
      'refusing to promote: this file is not the one that was reviewed (its SHA-256 differs from the hash recorded in the manifest)',
    );
  }
  if (bytes.length > manifest.budget.maxClipBytes)
    throw new PromoteError(
      `${bytes.length} bytes is over the ${manifest.budget.maxClipBytes} byte per-clip cap (provisional)`,
    );

  const info = readM4a(bytes);
  if (
    info.codec !== 'aac-lc' ||
    info.channels !== manifest.format.channels ||
    info.sampleRate !== manifest.format.sampleRate
  ) {
    throw new PromoteError(
      `unsupported format: ${info.codec}, ${info.channels} channel(s), ${info.sampleRate} Hz (need AAC-LC, mono, ${manifest.format.sampleRate} Hz)`,
    );
  }
  const bitrateKbps = Math.round((bytes.length * 8) / info.durationMs);
  if (bitrateKbps < 48 || bitrateKbps > 96)
    throw new PromoteError(`the bitrate is about ${bitrateKbps} kbps; the accepted range is 48 to 96`);

  const file = productionPath(asset.id, rev.revision);
  const result = { file, durationMs: info.durationMs, bytes: bytes.length, sha256: hash, bitrateKbps };
  if (input.dryRun) return { ...result, written: false };

  const target = join(input.root, AUDIO_SRC, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(input.candidatePath, target);
  // ONLY the measurable technical facts. Nothing about approval, status, history or the current revision.
  rev.file = file;
  rev.format = { container: 'm4a', codec: 'aac-lc', channels: 1, sampleRate: 48000, bitrateKbps };
  rev.durationMs = info.durationMs;
  rev.bytes = bytes.length;
  await writeManifest(input.root, manifest);
  return { ...result, written: true };
}
