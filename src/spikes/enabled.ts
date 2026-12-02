/**
 * The Milestone 0 spike screens are developer tools. They are off in normal builds and are
 * turned on by setting EXPO_PUBLIC_ENABLE_SPIKES=1 when the app is bundled.
 */
export const SPIKES_ENABLED = process.env.EXPO_PUBLIC_ENABLE_SPIKES === '1';
