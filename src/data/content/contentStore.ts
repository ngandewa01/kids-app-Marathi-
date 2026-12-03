import { create } from 'zustand';
import type { Curriculum } from '../../content/curriculumSchema';
import { lessonAvailabilities, type Availability } from '../../domain/lessonAvailability';
import type { ContentDb } from './contentDb';
import { loadCurriculum } from './curriculumRepository';
import type { InstallResult } from './installer';

export type ContentState = {
  /**
   * idle:        nothing loaded yet
   * loading:     opening and reading
   * ready:       the curriculum is available
   * unavailable: this language has no learning content (English today). Not an error.
   * error:       the content could not be installed or read. Profiles and settings are unaffected.
   */
  status: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
  error: string | null;
  curriculum: Curriculum | null;
  contentVersion: string | null;
  lessonHashes: ReadonlyMap<string, string>;
  availability: ReadonlyMap<string, Availability>;
  install: InstallResult | null;
  /** Installs (if needed), reads and checks the content for a language. Safe to call again to retry. */
  init: (language: string) => Promise<void>;
};

export type OpenContent = (language: string) => Promise<{ db: ContentDb; install: InstallResult } | null>;

/**
 * The content store. Separate from the user-data store on purpose: a content problem (a damaged
 * file, a newer layout) must never stop profiles, settings or the parent area from working.
 * `open` returns null for a language that has no content. Not connected to app start-up in C1.
 */
export function createContentStore(open: OpenContent) {
  return create<ContentState>((set, get) => ({
    status: 'idle',
    error: null,
    curriculum: null,
    contentVersion: null,
    lessonHashes: new Map(),
    availability: new Map(),
    install: null,

    init: async (language) => {
      if (get().status === 'loading') return;
      set({ status: 'loading', error: null });
      try {
        const opened = await open(language);
        if (!opened) {
          set({
            status: 'unavailable',
            curriculum: null,
            contentVersion: null,
            availability: new Map(),
            install: null,
          });
          return;
        }
        try {
          const loaded = await loadCurriculum(opened.db);
          set({
            status: 'ready',
            curriculum: loaded.curriculum,
            contentVersion: loaded.contentVersion,
            lessonHashes: loaded.lessonHashes,
            availability: lessonAvailabilities(loaded.curriculum),
            install: opened.install,
          });
        } finally {
          await opened.db.close(); // everything is in memory now; hold no file open
        }
      } catch (error) {
        set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
      }
    },
  }));
}
