// Copies a REVIEWED candidate into audio-src/ and records its measured technical facts. It NEVER grants approval.
//   npm run audio:promote -- <assetId> <revision> <candidate-file> [--dry-run]
import { promoteCandidate, PromoteError } from './audio/promote';
import { hasFlag, ROOT } from './audio/cli';
import { parseAssetId } from './audio/ids';

async function main() {
  const args = process.argv.slice(2);
  const [assetId, revision, candidate] = args.filter((a) => !a.startsWith('--'));
  const parsed = assetId ? parseAssetId(assetId) : null;
  if (!parsed || !revision || !candidate) {
    console.error('usage: npm run audio:promote -- <assetId> <revision> <candidate-file> [--dry-run]');
    process.exit(2);
  }
  try {
    const result = await promoteCandidate({
      root: ROOT,
      locale: parsed.locale,
      assetId,
      revision: Number(revision),
      candidatePath: candidate,
      dryRun: hasFlag(args, 'dry-run'),
    });
    console.log(
      `${result.written ? 'Promoted' : 'Would promote'} ${assetId} r${revision}: ${result.file} (${result.durationMs} ms, ${result.bytes} bytes, ${result.bitrateKbps} kbps)`,
    );
    if (result.written)
      console.log(
        'Approvals, status and history were NOT changed. A person must now set currentRevision (with its history entry), then run: npm run audio:build',
      );
  } catch (error) {
    console.error(error instanceof PromoteError ? error.message : error);
    process.exit(1);
  }
}
void main();
