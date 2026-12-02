import { create } from 'zustand';
import * as db from '../storage/db';
import { recordStars as recordStarsRule, type BestStars } from '../engine/progress';

/** App state shared by the screens. Storage happens in src/storage; rules in src/engine. */
type AppState = {
  ready: boolean;
  profile: db.Profile | null;
  bestStars: BestStars;
  voiceOn: boolean;
  soundOn: boolean;
  init: () => Promise<void>;
  saveProfile: (profile: db.Profile) => Promise<void>;
  recordStars: (topicId: string, stars: number) => Promise<void>;
  resetProgress: () => Promise<void>;
  setSetting: (key: keyof db.Settings, on: boolean) => Promise<void>;
};

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  profile: null,
  bestStars: {},
  voiceOn: true,
  soundOn: true,

  init: async () => {
    const database = await db.openDatabase();
    const [profile, bestStars, settings] = await Promise.all([
      db.loadProfile(database),
      db.loadBestStars(database),
      db.loadSettings(database),
    ]);
    set({ ready: true, profile, bestStars, voiceOn: settings.voiceOn, soundOn: settings.soundOn });
  },

  saveProfile: async (profile) => {
    const database = await db.openDatabase();
    await db.saveProfile(database, profile);
    set({ profile });
  },

  recordStars: async (topicId, stars) => {
    const database = await db.openDatabase();
    await db.recordBestStars(database, topicId, stars);
    set({ bestStars: recordStarsRule(get().bestStars, topicId, stars) });
  },

  resetProgress: async () => {
    const database = await db.openDatabase();
    await db.resetBestStars(database);
    set({ bestStars: {} });
  },

  setSetting: async (key, on) => {
    const database = await db.openDatabase();
    await db.saveSetting(database, key, on);
    set(key === 'voiceOn' ? { voiceOn: on } : { soundOn: on });
  },
}));
