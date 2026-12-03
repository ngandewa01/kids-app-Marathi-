import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { AUDIO_SRC, listFiles, manifestPathFor, registryPathFor, sha256Hex, voicesPathFor } from './files';
import { parseAssetId, NEUTRAL_LOCALE } from './ids';
import { parseManifest, parseVoices, readJson } from './manifest';
import { readM4a, M4aError } from './m4a';
import { parseRegistry, renderRegistry } from './registry';
import type { Asset, Manifest, Revision, Voice } from './schema';

/**
 * `audio:check`: the validations of docs/MILESTONE_4_A1_PLAN.md section 5.2. Each problem names the
 * asset, the rule and the fix. The build fails when this returns anything.
 */

export type Profile = 'pilot' | 'release';

export type CheckOptions = {
  root: string;
  locale: string;
  /** The content, for the stale-transcript and content-link rules. */
  curriculum: Curriculum | null;
  profile?: Profile;
  /** The manifest at a base git ref (parsed JSON), for the immutability rule. `null` or omitted: that rule is skipped. */
  baseManifestRaw?: unknown;
  /** Also compare candidate recordings in `audio-work/` with the manifest. */
  work?: boolean;
};

const MASTER_EXTENSIONS = ['.wav', '.aif', '.aiff', '.flac', '.caf', '.w64'];
/** Places where non-production audio is allowed to exist in the repository. */
const MASTER_ALLOWED = ['assets/spikes/', 'test-support/'];
const SKIP_DIRS = ['node_modules', '.git', 'dist', '.expo', 'android', 'ios', 'coverage', 'audio-work'];
const DURATION_TOLERANCE_MS = 50;
const BITRATE_RANGE_KBPS = [48, 96] as const;

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const URL = /(https?:\/\/|www\.)\S+/i;
const PHONE = /(\+\d[\d\s().-]{7,}\d)|\b\d{10,}\b|\b\d{3,5}[\s.-]\d{3,5}[\s.-]\d{3,5}\b/;
const HASH = /^[0-9a-f]{64}$/;

function privateDataProblems(value: unknown, path: string, out: string[]) {
  if (typeof value === 'string') {
    if (HASH.test(value)) return;
    const kind = EMAIL.test(value)
      ? 'an email address'
      : URL.test(value)
        ? 'a web address'
        : PHONE.test(value)
          ? 'a telephone number'
          : null;
    if (kind)
      out.push(
        `${path}: [rule 21 personal or private data] looks like ${kind}. Keep it in the private records; the repository holds only reference numbers`,
      );
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => privateDataProblems(v, `${path}[${i}]`, out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) privateDataProblems(v, `${path}.${k}`, out);
  }
}

/** Rule 19: an approved revision, the history and the current revision may only grow. */
export function immutabilityProblems(base: Manifest, current: Manifest): string[] {
  const problems: string[] = [];
  const now = new Map(current.assets.map((asset) => [asset.id, asset]));
  for (const before of base.assets) {
    const after = now.get(before.id);
    const protectedAsset =
      before.history.length > 0 ||
      before.revisions.some((r) => r.status === 'approved' || r.status === 'superseded');
    if (!after) {
      if (protectedAsset)
        problems.push(`${before.id}: [rule 19 immutability] an asset with approvals or history was removed`);
      continue;
    }
    // history is append-only: the base history must be an exact prefix of the current one
    before.history.forEach((entry, i) => {
      if (JSON.stringify(after.history[i]) !== JSON.stringify(entry)) {
        problems.push(
          `${before.id}: [rule 19 immutability] history entry ${i + 1} was changed or removed (history is append-only)`,
        );
      }
    });
    for (const rev of before.revisions) {
      if (rev.status !== 'approved' && rev.status !== 'superseded') continue;
      const next = after.revisions.find((r) => r.revision === rev.revision);
      if (!next) {
        problems.push(
          `${before.id} r${rev.revision}: [rule 19 immutability] an approved revision was removed`,
        );
        continue;
      }
      const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
      if (!same(rev.sha256, next.sha256))
        problems.push(
          `${before.id} r${rev.revision}: [rule 19 immutability] the hash of an approved revision changed. Never replace a production asset silently: add a new revision`,
        );
      if (
        !same(rev.approval, next.approval) ||
        !same(rev.review, next.review) ||
        !same(rev.recording, next.recording) ||
        !same(rev.rights, next.rights)
      ) {
        problems.push(
          `${before.id} r${rev.revision}: [rule 19 immutability] the approval, review, recording or rights record of an approved revision changed`,
        );
      }
      if (rev.status === 'approved' && next.status !== 'approved' && next.status !== 'superseded') {
        problems.push(
          `${before.id} r${rev.revision}: [rule 19 immutability] an approved revision can only become superseded`,
        );
      }
      if (rev.file !== null && next.file !== null && rev.file !== next.file) {
        problems.push(
          `${before.id} r${rev.revision}: [rule 19 immutability] the file of an approved revision changed`,
        );
      }
    }
    if (before.currentRevision !== after.currentRevision && after.currentRevision !== null) {
      const logged = after.history
        .slice(before.history.length)
        .some((h) => h.action === 'current-changed' && h.revision === after.currentRevision);
      if (!logged)
        problems.push(
          `${after.id}: [rule 19 immutability] currentRevision changed from ${before.currentRevision} to ${after.currentRevision} without a "current-changed" history entry (with its approval reference)`,
        );
    }
  }
  return problems;
}

function assetProblems(opts: CheckOptions, manifest: Manifest, asset: Asset, voices: Voice[], out: string[]) {
  const fail = (rule: string, text: string) => out.push(`${asset.id}: [rule ${rule}] ${text}`);
  const parsed = parseAssetId(asset.id);

  // 2: id grammar and consistency
  if (!parsed) fail('2 id grammar', 'the id does not match <locale>.<speaker>.<category>.<key>');
  else {
    if (parsed.locale !== asset.locale)
      fail('2 id grammar', `the id says locale ${parsed.locale} but the asset says ${asset.locale}`);
    if (parsed.speaker !== asset.speaker)
      fail('2 id grammar', `the id says speaker ${parsed.speaker} but the asset says ${asset.speaker}`);
    if (parsed.category !== asset.category)
      fail('2 id grammar', `the id says category ${parsed.category} but the asset says ${asset.category}`);
    if (asset.source.type === 'item' && asset.source.itemId !== parsed.key)
      fail('2 id grammar', `the key ${parsed.key} is not the item id ${asset.source.itemId}`);
    if (asset.source.type === 'lesson' && asset.source.lessonId !== parsed.key)
      fail('2 id grammar', `the key ${parsed.key} is not the lesson id ${asset.source.lessonId}`);
  }
  if (asset.locale !== manifest.locale)
    fail('2 id grammar', `the asset locale ${asset.locale} is not the manifest locale ${manifest.locale}`);
  const voice = voices.find((v) => v.id === asset.speaker && v.locale === asset.locale);
  if (!voice) fail('2 id grammar', `speaker ${asset.speaker} (${asset.locale}) is not in voices.json`);

  // 20: zxx is reserved for language-neutral effects with no spoken transcript
  if (asset.locale === NEUTRAL_LOCALE && (asset.category !== 'effect' || asset.transcript !== null)) {
    fail(
      '20 zxx reserved',
      'locale zxx is only for genuinely language-neutral effects with no spoken transcript',
    );
  }

  // 10 and 11: content link and stale transcript
  if (opts.curriculum && asset.source.type === 'item') {
    const item = opts.curriculum.items.find((i) => i.id === (asset.source as { itemId: string }).itemId);
    if (!item) fail('11 content link', `item ${asset.source.itemId} no longer exists in the content`);
    else {
      if (item.name !== asset.source.text)
        fail(
          '10 stale transcript',
          `the item's name is now "${item.name}" but this asset was prepared for "${asset.source.text}". Record a new revision`,
        );
      if (asset.category === 'word' && asset.transcript !== asset.source.text)
        fail('10 stale transcript', 'the transcript of a word asset must equal the item name');
    }
  }
  if (opts.curriculum && asset.source.type === 'lesson') {
    const lesson = opts.curriculum.lessons.find(
      (l) => l.id === (asset.source as { lessonId: string }).lessonId,
    );
    if (!lesson) fail('11 content link', `lesson ${asset.source.lessonId} no longer exists in the content`);
    else if (lesson.title !== asset.source.title)
      fail(
        '10 stale transcript',
        `the lesson's title is now "${lesson.title}" but this asset was prepared for "${asset.source.title}". Record a new revision`,
      );
  }

  // revisions
  const numbers = asset.revisions.map((r) => r.revision);
  if (new Set(numbers).size !== numbers.length || numbers.some((n, i) => i > 0 && n <= numbers[i - 1])) {
    fail('1 schema', 'revision numbers must be unique and ascending');
  }
  const decision = manifest.decisions.letters;
  for (const rev of asset.revisions)
    revisionProblems(opts, manifest, asset, rev, voice, decision.status, out);

  // 15: current revision
  const current = asset.revisions.find((r) => r.revision === asset.currentRevision);
  if (asset.currentRevision !== null && !current)
    fail(
      '15 current revision',
      `currentRevision ${asset.currentRevision} is not one of the asset's revisions`,
    );
  if (current && current.status !== 'approved')
    fail('15 current revision', `currentRevision ${current.revision} is "${current.status}", not approved`);
  if (current && current.status === 'approved' && !current.file)
    fail(
      '4 missing file',
      `the current revision ${current.revision} is approved but its file is not in the repository. Run audio:promote`,
    );
  if (asset.currentRevision === null && asset.revisions.some((r) => r.status === 'approved'))
    fail(
      '15 current revision',
      'an approved revision exists but currentRevision is null: record the change (with its history entry) so the registry can use it',
    );

  // 16: required profiles
  if (
    opts.profile &&
    asset.requiredIn.includes(opts.profile) &&
    !(current && current.status === 'approved' && current.file)
  ) {
    fail(
      '16 required asset',
      `required in the ${opts.profile} profile but there is no approved current revision with its file`,
    );
  }
}

function revisionProblems(
  opts: CheckOptions,
  manifest: Manifest,
  asset: Asset,
  rev: Revision,
  voice: Voice | undefined,
  lettersStatus: string,
  out: string[],
) {
  const tag = `${asset.id} r${rev.revision}`;
  const fail = (rule: string, text: string) => out.push(`${tag}: [rule ${rule}] ${text}`);
  const beyondPlanned = rev.status !== 'planned';

  // 13: letters wait for the educator's decision (D2)
  if (asset.category === 'letter' && beyondPlanned && lettersStatus !== 'approved') {
    fail(
      '13 letters (D2)',
      'letter assets cannot go past "planned" until the educator\'s letter convention is approved in the manifest decisions',
    );
  }
  // 12: rights
  if (beyondPlanned && voice) {
    const missing = [
      !voice.artistCredit && 'artistCredit',
      !voice.contractRef && 'contractRef',
      !voice.consentDate && 'consentDate',
      !voice.rights && 'rights',
      !voice.noVoiceTraining && 'noVoiceTraining',
    ].filter(Boolean);
    if (missing.length > 0)
      fail(
        '12 rights',
        `speaker ${voice.id} lacks ${missing.join(', ')} in voices.json, so nothing may go past "planned"`,
      );
  }

  if (rev.status === 'planned') {
    if (rev.file || rev.sha256 || rev.recording)
      fail('9 unapproved', 'a planned revision has no recording, file or hash');
    if (rev.approval.status !== 'pending')
      fail('9 unapproved', 'a planned revision cannot carry an approval');
    return;
  }

  if (rev.status !== 'approved') {
    if (rev.file)
      fail(
        '9 unapproved',
        `a file is present for a revision that is "${rev.status}". Only approved production files belong in the repository`,
      );
    if (rev.approval.status === 'approved')
      fail('9 unapproved', `the approval says approved but the revision is "${rev.status}"`);
  }

  if (rev.status === 'approved') {
    const need = (ok: boolean, text: string) => {
      if (!ok) fail('9 unapproved', text);
    };
    need(
      rev.review.technical.status === 'approved' && !!rev.review.technical.checkedAt,
      'the technical validation is not recorded as approved with a date',
    );
    need(
      rev.review.pronunciation.status === 'approved' &&
        rev.review.pronunciation.reviewerRole === 'native-speaker' &&
        !!rev.review.pronunciation.date &&
        !!rev.review.pronunciation.reviewRef,
      'the native-speaker pronunciation approval is incomplete (needs status approved, role native-speaker, a date and a review reference)',
    );
    need(
      rev.review.educator.status === 'approved' &&
        rev.review.educator.reviewerRole === 'educator' &&
        !!rev.review.educator.date &&
        !!rev.review.educator.reviewRef,
      'the educator approval is incomplete (needs status approved, role educator, a date and a review reference)',
    );
    need(
      rev.approval.status === 'approved' &&
        rev.approval.approvedByRole === 'owner' &&
        !!rev.approval.date &&
        !!rev.approval.approvalRef,
      'the production approval is incomplete (needs status approved, role owner, a date and an approval reference)',
    );
    need(!!rev.rights.contractRef, 'the contract reference is missing');
    need(!!rev.recording, 'the recording record (date, batch reference, master hash) is missing');
    need(!!rev.sha256, 'the hash is missing');
    if (
      [
        rev.review.technical.status,
        rev.review.pronunciation.status,
        rev.review.educator.status,
        rev.approval.status,
      ].includes('rejected')
    ) {
      fail('9 unapproved', 'a review or approval is recorded as rejected');
    }
  }

  if (!rev.file) return;
  if (rev.status === 'superseded')
    fail(
      '5 unreferenced',
      'a superseded revision keeps its record but its file must be removed from the repository',
    );

  // 4, 6, 7, 8: the production file
  const path = join(opts.root, AUDIO_SRC, rev.file);
  if (!existsSync(path)) {
    fail('4 missing file', `${rev.file} does not exist`);
    return;
  }
  const bytes = readFileSync(path);
  if (bytes.length === 0) fail('8 size', 'the file is empty');
  if (rev.sha256 && sha256Hex(bytes) !== rev.sha256)
    fail(
      '6 hash',
      "the file's SHA-256 differs from the manifest. An approved file must never change: add a new revision",
    );
  if (rev.bytes !== null && rev.bytes !== bytes.length)
    fail('6 hash', `the manifest says ${rev.bytes} bytes but the file has ${bytes.length}`);
  if (bytes.length > manifest.budget.maxClipBytes)
    fail(
      '8 size',
      `${bytes.length} bytes is over the ${manifest.budget.maxClipBytes} byte per-clip cap (provisional)`,
    );
  if (
    rev.format &&
    (rev.format.bitrateKbps < BITRATE_RANGE_KBPS[0] || rev.format.bitrateKbps > BITRATE_RANGE_KBPS[1])
  ) {
    fail(
      '7 format',
      `the declared bitrate ${rev.format.bitrateKbps} kbps is outside ${BITRATE_RANGE_KBPS[0]} to ${BITRATE_RANGE_KBPS[1]}`,
    );
  }
  try {
    const info = readM4a(bytes);
    if (info.codec !== 'aac-lc') fail('7 format', `the codec is ${info.codec}, not AAC-LC`);
    if (info.channels !== manifest.format.channels)
      fail('7 format', `${info.channels} channel(s); must be mono`);
    if (info.sampleRate !== manifest.format.sampleRate)
      fail('7 format', `${info.sampleRate} Hz; must be ${manifest.format.sampleRate} Hz`);
    if (rev.durationMs === null) fail('8 duration', 'the manifest has no duration for this file');
    else if (Math.abs(info.durationMs - rev.durationMs) > DURATION_TOLERANCE_MS)
      fail(
        '8 duration',
        `the file is ${info.durationMs} ms but the manifest says ${rev.durationMs} ms (more than ${DURATION_TOLERANCE_MS} ms apart)`,
      );
  } catch (error) {
    fail('7 format', error instanceof M4aError ? error.message : String(error));
  }
}

function masterFileProblems(root: string, inAudioSrc: string[], referenceHashes: Set<string>, out: string[]) {
  for (const file of listFiles(root, SKIP_DIRS)) {
    const lower = file.toLowerCase();
    if (!MASTER_EXTENSIONS.some((ext) => lower.endsWith(ext))) continue;
    if (MASTER_ALLOWED.some((prefix) => file.startsWith(prefix))) continue;
    out.push(
      `${file}: [rule 14 masters banned] a master-type recording file is in the repository. Masters stay outside it (docs/audio-handover.md)`,
    );
  }
  for (const file of inAudioSrc) {
    const path = join(root, AUDIO_SRC, file);
    if (referenceHashes.has(sha256Hex(readFileSync(path)))) {
      out.push(
        `${AUDIO_SRC}/${file}: [rule 14 test audio banned] this file is a developer tone or a test fixture. They must never be production assets`,
      );
    }
  }
}

/** Hashes of the developer tones and test fixtures that may never appear as production assets. */
export function referenceAudioHashes(root: string): Set<string> {
  const hashes = new Set<string>();
  for (const dir of ['assets/spikes', 'test-support/audio']) {
    for (const file of listFiles(join(root, dir))) {
      if (/\.(wav|m4a|mp3|ogg|aac|caf|aiff?)$/i.test(file))
        hashes.add(sha256Hex(readFileSync(join(root, dir, file))));
    }
  }
  return hashes;
}

export async function checkAudio(opts: CheckOptions): Promise<string[]> {
  const out: string[] = [];
  const manifestPath = manifestPathFor(opts.root, opts.locale);
  const voicesPath = voicesPathFor(opts.root);
  if (!existsSync(manifestPath))
    return [`${manifestPath}: [rule 1 schema] the manifest does not exist. Run: npm run audio:seed`];
  if (!existsSync(voicesPath))
    return [`${voicesPath}: [rule 1 schema] voices.json does not exist. Run: npm run audio:seed`];

  const rawManifest = readJson(manifestPath);
  const rawVoices = readJson(voicesPath);
  const { manifest, problems: manifestProblems } = parseManifest(rawManifest);
  const { voices, problems: voiceProblems } = parseVoices(rawVoices);
  const schemaProblems = [...manifestProblems, ...voiceProblems].map(
    (p) => `${p.split(':')[0]}: [rule 1 schema]${p.slice(p.indexOf(':') + 1)}`,
  );
  if (!manifest || !voices) return schemaProblems;
  if (manifest.locale !== opts.locale)
    out.push(
      `manifest: [rule 2 id grammar] the manifest locale is ${manifest.locale}, expected ${opts.locale}`,
    );

  // 21: no personal or private data anywhere in the metadata
  privateDataProblems(rawManifest, 'manifest', out);
  privateDataProblems(rawVoices, 'voices', out);

  // 3: duplicate ids
  const seen = new Set<string>();
  for (const asset of manifest.assets) {
    if (seen.has(asset.id)) out.push(`${asset.id}: [rule 3 duplicate id] this id appears more than once`);
    seen.add(asset.id);
  }

  for (const asset of manifest.assets) assetProblems(opts, manifest, asset, voices.voices, out);

  // letters decision gate: an approved decision must be complete (the schema already requires its fields)
  // 5: unreferenced files
  const referenced = new Set(
    manifest.assets.flatMap((a) => a.revisions.map((r) => r.file).filter((f): f is string => !!f)),
  );
  const inAudioSrc = listFiles(join(opts.root, AUDIO_SRC)).filter(
    (file) => !file.endsWith('.gitkeep') && file !== 'voices.json' && !/^[^/]+\/manifest\.json$/.test(file),
  );
  for (const file of inAudioSrc) {
    if (!referenced.has(file))
      out.push(`${AUDIO_SRC}/${file}: [rule 5 unreferenced file] no manifest revision refers to this file`);
  }

  // 8: total size of the approved clips the app would bundle
  let total = 0;
  for (const asset of manifest.assets) {
    const current = asset.revisions.find((r) => r.revision === asset.currentRevision);
    if (current?.status === 'approved' && current.bytes) total += current.bytes;
  }
  if (total > manifest.budget.maxTotalBytes)
    out.push(
      `manifest: [rule 8 size] the approved clips total ${total} bytes, over the ${manifest.budget.maxTotalBytes} byte per-pack cap (provisional)`,
    );

  // 14: masters and test audio
  masterFileProblems(opts.root, inAudioSrc, referenceAudioHashes(opts.root), out);

  // 17: the registry is deterministic and current
  const registryPath = registryPathFor(opts.root, opts.locale);
  if (!existsSync(registryPath))
    out.push(`${registryPath}: [rule 17 registry] the registry does not exist. Run: npm run audio:build`);
  else {
    const committed = readFileSync(registryPath, 'utf8');
    const expected = await renderRegistry(manifest, registryPath);
    if (committed !== expected)
      out.push(
        `${registryPath}: [rule 17 registry] the registry is out of date or edited by hand. Run: npm run audio:build`,
      );
    const parsed = parseRegistry(committed);
    for (const clip of parsed.clips) {
      const asset = manifest.assets.find((a) => a.id === clip.id);
      const rev = asset?.revisions.find((r) => r.revision === asset.currentRevision);
      if (!rev || rev.status !== 'approved')
        out.push(
          `${clip.id}: [rule 17 registry] the registry lists a clip that is not an approved current revision`,
        );
    }
  }

  // 19: immutability against the base ref
  if (opts.baseManifestRaw) {
    const base = parseManifest(opts.baseManifestRaw).manifest;
    if (base) out.push(...immutabilityProblems(base, manifest));
  }

  // --work: candidates kept outside the repository must be known to the manifest
  if (opts.work) {
    const known = new Set(
      manifest.assets.flatMap((a) => a.revisions.map((r) => r.sha256).filter((h): h is string => !!h)),
    );
    const workDir = join(opts.root, 'audio-work');
    for (const file of listFiles(workDir).filter((f) => !f.endsWith('.gitkeep'))) {
      const full = join(workDir, file);
      if (statSync(full).isFile() && !known.has(sha256Hex(readFileSync(full)))) {
        out.push(
          `audio-work/${file}: [rule 6 hash] this candidate's hash is not recorded in any manifest revision`,
        );
      }
    }
  }

  return [...new Set([...schemaProblems, ...out])].sort();
}
