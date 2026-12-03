import type { ImageSourcePropType } from 'react-native';

/**
 * Approved artwork, by asset id. This is the only place an approved illustration is connected to
 * its image file. It is EMPTY on purpose: no artwork has been approved yet, so every object lesson
 * stays hidden (see docs/content-authoring.md).
 *
 * To add approved artwork (all three steps, or `npm run content:build` fails):
 *   1. put the image in content-src/<language>/assets/
 *   2. in that language's assets.json set the asset to "status": "approved" with its "file"
 *   3. add one line between the markers below, with the path of the SAME file:
 *        'img.fruits.apple': require('../../../content-src/mr-IN/assets/apple.webp'),
 *
 * The lines must keep exactly this shape: the build reads them as text (it cannot load images).
 * `require` must name the file literally, because the app bundler needs to see it.
 */
export const ARTWORK_REGISTRY: Readonly<Record<string, ImageSourcePropType>> = {
  // BEGIN ARTWORK ENTRIES
  // END ARTWORK ENTRIES
};
