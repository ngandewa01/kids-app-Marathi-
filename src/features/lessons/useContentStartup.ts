import { useEffect } from 'react';

/**
 * Loads the learning content once the saved data is ready, and again if the language changes.
 *
 * It runs after the first screen is drawn and nothing waits for it. The content code (which
 * includes the schema library) is loaded here, inside the effect, rather than imported at the top
 * of the file: the bundler evaluates every top-level import when the app starts, and that would
 * delay the first screen. If anything fails, the content store reports an error and the lesson
 * screens say so, while profiles, settings and the parent area carry on.
 */
export function useContentStartup(dataReady: boolean, language: string) {
  useEffect(() => {
    if (!dataReady) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const loaded: typeof import('../../data/content/useContent') = require('../../data/content/useContent');
      void loaded.useContent.getState().init(language);
    } catch {
      // The content could not even be loaded: the lesson screens will show their error state.
    }
  }, [dataReady, language]);
}
