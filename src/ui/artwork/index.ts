import type { ImageSourcePropType } from 'react-native';
import { ARTWORK_REGISTRY } from './registry';

/** Looks an approved asset up by id. Returns undefined for anything not in the registry. */
export function createArtworkLookup(registry: Readonly<Record<string, ImageSourcePropType>>) {
  return (assetId: string): ImageSourcePropType | undefined =>
    Object.prototype.hasOwnProperty.call(registry, assetId) ? registry[assetId] : undefined;
}

/** The image for an approved asset id, or undefined (the screens then show the designed placeholder). */
export const artworkFor = createArtworkLookup(ARTWORK_REGISTRY);
