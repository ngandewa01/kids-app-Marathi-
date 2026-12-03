import { z } from 'zod';
import { CATEGORIES } from './ids';

/**
 * The audio manifest and voices schemas (docs/MILESTONE_4_A1_PLAN.md section 3). Everything is strict:
 * an unknown or misspelt field is an error. There is deliberately no free-text note field and no
 * place for a name, address or contract term: only roles, dates, reference numbers and hashes.
 * Defaults are never approvals: a new entry is `planned` / `pending`.
 */

export const Sha256 = z.string().regex(/^[0-9a-f]{64}$/, 'a lower-case SHA-256 (64 hex characters)');
/** A reference to a record kept OUTSIDE the repository (a contract, a batch, an approval record). */
export const Ref = z
  .string()
  .regex(/^[A-Z0-9][A-Z0-9._-]{2,39}$/, 'a reference number such as BATCH-2026-001');
const DateText = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}Z)?$/, 'an ISO date such as 2026-12-03');
export const Role = z.enum(['native-speaker', 'educator', 'owner', 'engineer']);
export const ReviewStatus = z.enum(['pending', 'approved', 'rejected']);

const Locale = z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/);
const Speaker = z.string().regex(/^[a-z][a-z0-9-]*$/);

export const RevisionStatus = z.enum([
  'planned',
  'recorded',
  'in-review',
  'approved',
  'rejected',
  'superseded',
]);

const ReviewEntry = z.strictObject({
  status: ReviewStatus,
  reviewerRole: Role.nullable(),
  date: DateText.nullable(),
  reviewRef: Ref.nullable(),
});

export const RevisionSchema = z.strictObject({
  revision: z.number().int().min(1),
  status: RevisionStatus,
  /** Relative to `audio-src/`. Present only for production files that are in the repository. */
  file: z.string().min(1).nullable(),
  format: z
    .strictObject({
      container: z.literal('m4a'),
      codec: z.literal('aac-lc'),
      channels: z.literal(1),
      sampleRate: z.literal(48000),
      bitrateKbps: z.number().int().min(1),
    })
    .nullable(),
  durationMs: z.number().int().min(1).nullable(),
  bytes: z.number().int().min(1).nullable(),
  sha256: Sha256.nullable(),
  recording: z.strictObject({ recordedAt: DateText, batchRef: Ref, masterSha256: Sha256 }).nullable(),
  review: z.strictObject({
    technical: z.strictObject({ status: ReviewStatus, checkedAt: DateText.nullable() }),
    pronunciation: ReviewEntry,
    educator: ReviewEntry,
  }),
  approval: z.strictObject({
    status: ReviewStatus,
    approvedByRole: Role.nullable(),
    date: DateText.nullable(),
    approvalRef: Ref.nullable(),
  }),
  rights: z.strictObject({ contractRef: Ref.nullable() }),
});

export const SourceSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('item'), itemId: z.string().min(1), text: z.string().min(1) }),
  z.strictObject({ type: z.literal('lesson'), lessonId: z.string().min(1), title: z.string().min(1) }),
  z.strictObject({ type: z.literal('free') }),
]);

export const HistorySchema = z.strictObject({
  at: DateText,
  action: z.enum(['approved', 'current-changed', 'superseded', 'rejected']),
  revision: z.number().int().min(1),
  byRole: Role,
  ref: Ref,
});

export const AssetSchema = z.strictObject({
  id: z.string().min(1),
  locale: Locale,
  speaker: Speaker,
  category: z.enum(CATEGORIES),
  source: SourceSchema,
  transcript: z.string().min(1).nullable(),
  requiredIn: z.array(z.enum(['pilot', 'release'])),
  currentRevision: z.number().int().min(1).nullable(),
  revisions: z.array(RevisionSchema).min(1),
  history: z.array(HistorySchema),
});

const LettersDecision = z.union([
  z.strictObject({ status: z.literal('deferred') }),
  z.strictObject({
    status: z.literal('approved'),
    convention: z.enum(['name', 'sound', 'both']),
    approvedByRole: Role,
    date: DateText,
    approvalRef: Ref,
  }),
]);

export const ManifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  locale: Locale,
  format: z.strictObject({
    container: z.literal('m4a'),
    codec: z.literal('aac-lc'),
    channels: z.literal(1),
    sampleRate: z.literal(48000),
  }),
  /** Provisional engineering caps, not confirmed production guarantees (confirmed after the A3 pilot). */
  budget: z.strictObject({ maxClipBytes: z.number().int().min(1), maxTotalBytes: z.number().int().min(1) }),
  decisions: z.strictObject({ letters: LettersDecision }),
  assets: z.array(AssetSchema),
});

export const VoiceSchema = z.strictObject({
  id: Speaker,
  role: z.enum(['narrator', 'character', 'effects']),
  locale: Locale,
  /** The credit text the artist agreed to; null until cast. */
  artistCredit: z.string().min(1).nullable(),
  contractRef: Ref.nullable(),
  consentDate: DateText.nullable(),
  rights: z.enum(['owner-assigned', 'exclusive-licence']).nullable(),
  noVoiceTraining: z.boolean(),
});

export const VoicesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  voices: z.array(VoiceSchema),
});

export type Manifest = z.infer<typeof ManifestSchema>;
export type Asset = z.infer<typeof AssetSchema>;
export type Revision = z.infer<typeof RevisionSchema>;
export type Voice = z.infer<typeof VoiceSchema>;
export type Voices = z.infer<typeof VoicesSchema>;

/** A new revision, as seeded: planned, everything pending, nothing approved. */
export function plannedRevision(revision = 1): Revision {
  return {
    revision,
    status: 'planned',
    file: null,
    format: null,
    durationMs: null,
    bytes: null,
    sha256: null,
    recording: null,
    review: {
      technical: { status: 'pending', checkedAt: null },
      pronunciation: { status: 'pending', reviewerRole: null, date: null, reviewRef: null },
      educator: { status: 'pending', reviewerRole: null, date: null, reviewRef: null },
    },
    approval: { status: 'pending', approvedByRole: null, date: null, approvalRef: null },
    rights: { contractRef: null },
  };
}

export function formatZodError(prefix: string, error: z.ZodError): string[] {
  return error.issues.map((issue) => `${prefix}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
}
