import * as Speech from 'expo-speech';
import type { SpeechPart } from '../engine/speech';

/** Says each part in order, pausing where the part says so. Silent when voice is off. */
export async function speakParts(parts: SpeechPart[], language: string, enabled: boolean): Promise<void> {
  if (!enabled) return;
  Speech.stop();
  for (const part of parts) {
    if ('pauseMs' in part) {
      await new Promise((resolve) => setTimeout(resolve, part.pauseMs));
    } else {
      await new Promise<void>((resolve) => {
        Speech.speak(part.say, {
          language,
          rate: 0.85,
          onDone: () => resolve(),
          onStopped: () => resolve(),
          onError: () => resolve(),
        });
      });
    }
  }
}
