import { Redirect } from 'expo-router';

/**
 * The route for the parent Sound screen. Loaded on demand (the screen pulls in the audio rules, which must not be
 * evaluated at start-up). While no approved production clip exists the screen is NOT reachable, by link or otherwise: it
 * redirects to the parent home. Developer-tools builds reach the same screen only through the A2 developer panel.
 */
export default function SoundRoute() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { hasApprovedClips } = require('../../audio/productionCatalogue');
  if (!hasApprovedClips()) return <Redirect href="/parent" />;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { SoundScreen } = require('../../features/sound/SoundScreen');
  return <SoundScreen />;
}
