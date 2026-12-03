import { Redirect } from 'expo-router';

/**
 * Milestone 0 developer tools. The check is written against the environment variable itself,
 * inside an `if` block, so when it is not set the bundler removes the block and its require().
 * None of the developer code or test files (such as the 2.6 MB Rive file) are then in the build.
 */
export default function Spikes() {
  if (process.env.EXPO_PUBLIC_ENABLE_SPIKES === '1') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { SpikesScreen } = require('../../dev/spikes/SpikesScreen');
    return <SpikesScreen />;
  }
  return <Redirect href="/" />;
}
