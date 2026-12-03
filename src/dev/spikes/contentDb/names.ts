/**
 * The C0 spike installs into its own file so it can never touch the production content database
 * (content.<language>.db, see src/data/content/packNames.ts). A test keeps the two names apart.
 */
export const SPIKE_CONTENT_FILE = 'content.spike.db';
