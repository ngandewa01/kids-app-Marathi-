import { create } from 'zustand';
import type { LanguageTag } from '../content/packs';
import type { LessonEngine, LessonRun } from '../domain/lessonRun';
import { useLanguage } from '../i18n';
import type { Database } from './db';
import { continueLesson, startLesson, type LessonSession, type StartedLesson } from './lessonRunner';
import { listChildSettings, setChildSetting, type ChildSettingRow } from './repositories/childSettings';
import { getFamily, setLanguage as saveLanguage } from './repositories/family';
import { listLessonProgress, type LessonProgress } from './repositories/lessonProgress';
import {
  createProfile,
  deleteProfile,
  listProfiles,
  setActiveChild,
  updateProfile,
  type ChildProfile,
  type ProfileInput,
} from './repositories/profiles';
import { openUserDatabase } from './openUserDatabase';

export type DataState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  profiles: ChildProfile[];
  activeChildId: string | null;
  /** The active child's lesson progress, by lesson id. Other children's progress is not loaded. */
  progress: Record<string, LessonProgress>;
  language: LanguageTag;
  /** Opens and updates the database, then loads everything. Safe to call again to retry. */
  init: () => Promise<void>;
  addProfile: (input: ProfileInput) => Promise<ChildProfile>;
  editProfile: (id: string, input: ProfileInput) => Promise<ChildProfile>;
  removeProfile: (id: string) => Promise<void>;
  chooseChild: (id: string | null) => Promise<void>;
  changeLanguage: (tag: string) => Promise<void>;
  /** One child's stored preferences (generic keys and values; the meaning belongs to the feature). Not loaded at start-up. */
  readChildSettings: (childId: string) => Promise<ChildSettingRow[]>;
  /** Saves one preference for one child. Throws if it could not be saved. */
  writeChildSetting: (childId: string, key: string, value: string) => Promise<void>;
  /**
   * Starts, resumes or replays a lesson. Saved for `session.childId`, the child who is starting it,
   * whoever is the active child by the time later steps are saved.
   */
  startLesson: (session: LessonSession, engine: LessonEngine) => Promise<StartedLesson>;
  /** Moves a lesson on and saves it. Throws if it could not be saved, so the screen must not advance. */
  continueLesson: (session: LessonSession, engine: LessonEngine, run: LessonRun) => Promise<LessonRun>;
};

/**
 * Builds the app's data store. It owns the database, keeps the screens' copy of the data in step
 * with what is saved, and keeps the interface language in step with the saved choice. The
 * database is passed in as a function so tests can use a throwaway one.
 */
export function createDataStore(open: () => Promise<Database>) {
  let database: Database | null = null;

  return create<DataState>((set, get) => {
    const need = (): Database => {
      if (!database) throw new Error('The database is not open yet');
      return database;
    };
    const reload = async () => {
      const db = need();
      const [profiles, family] = await Promise.all([listProfiles(db), getFamily(db)]);
      const rows = family.activeChildId ? await listLessonProgress(db, family.activeChildId) : [];
      set({
        profiles,
        activeChildId: family.activeChildId,
        progress: Object.fromEntries(rows.map((row) => [row.lessonId, row])),
        language: family.language,
      });
      useLanguage.getState().setLanguage(family.language);
    };

    return {
      status: 'idle',
      error: null,
      profiles: [],
      activeChildId: null,
      progress: {},
      language: useLanguage.getState().language,

      init: async () => {
        if (get().status === 'loading') return;
        set({ status: 'loading', error: null });
        try {
          database ??= await open();
          await reload();
          set({ status: 'ready' });
        } catch (error) {
          database = null;
          set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
        }
      },

      addProfile: async (input) => {
        const profile = await createProfile(need(), input);
        await reload();
        return profile;
      },

      editProfile: async (id, input) => {
        const profile = await updateProfile(need(), id, input);
        await reload();
        return profile;
      },

      removeProfile: async (id) => {
        await deleteProfile(need(), id);
        await reload();
      },

      chooseChild: async (id) => {
        await setActiveChild(need(), id);
        await reload();
      },

      changeLanguage: async (tag) => {
        await saveLanguage(need(), tag);
        await reload();
      },

      readChildSettings: (childId) => listChildSettings(need(), childId),

      writeChildSetting: (childId, key, value) => setChildSetting(need(), childId, key, value),

      startLesson: async (session, engine) => {
        const started = await startLesson(need(), session, engine);
        await reload();
        return started;
      },

      continueLesson: async (session, engine, run) => {
        const next = await continueLesson(need(), session, engine, run);
        await reload();
        return next;
      },
    };
  });
}

/** The app's data store, backed by the real database file. */
export const useData = createDataStore(openUserDatabase);
