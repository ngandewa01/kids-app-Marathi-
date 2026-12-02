import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Row, Section, spikeStyles } from './Section';

const NARRATOR = require('../../../assets/spikes/spike-narrator.wav');
const SFX = require('../../../assets/spikes/spike-sfx.wav');

/**
 * Checks expo-audio on a real phone: two separate players (a "narrator" clip and an effect) that
 * can play on top of each other, and how long a tap takes to start sound.
 */
export function AudioSpike() {
  const narrator = useAudioPlayer(NARRATOR);
  const sfx = useAudioPlayer(SFX);
  const narratorStatus = useAudioPlayerStatus(narrator);
  const sfxStatus = useAudioPlayerStatus(sfx);
  const pressedAt = useRef<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  // Time from the tap to the player reporting that it is playing.
  useEffect(() => {
    if (narratorStatus.playing && pressedAt.current !== null) {
      setLatencyMs(Math.round(performance.now() - pressedAt.current));
      pressedAt.current = null;
    }
  }, [narratorStatus.playing]);

  const playNarrator = async () => {
    await narrator.seekTo(0);
    pressedAt.current = performance.now();
    narrator.play();
  };
  const playSfx = async () => {
    await sfx.seekTo(0);
    sfx.play();
  };

  return (
    <Section
      title="Audio (expo-audio)"
      note="Press 'Both' and check that the effect is heard on top of the longer low tone."
    >
      <View style={spikeStyles.buttons}>
        <Pressable style={spikeStyles.button} onPress={() => void playNarrator()}>
          <Text style={spikeStyles.buttonText}>Narrator tone</Text>
        </Pressable>
        <Pressable style={spikeStyles.button} onPress={() => void playSfx()}>
          <Text style={spikeStyles.buttonText}>Effect tone</Text>
        </Pressable>
        <Pressable
          style={spikeStyles.button}
          onPress={() => {
            void playNarrator();
            setTimeout(() => void playSfx(), 400);
          }}
        >
          <Text style={spikeStyles.buttonText}>Both (overlap)</Text>
        </Pressable>
      </View>
      <Row label="Narrator loaded" value={narratorStatus.isLoaded ? 'yes' : 'no'} />
      <Row label="Effect loaded" value={sfxStatus.isLoaded ? 'yes' : 'no'} />
      <Row label="Narrator duration" value={`${narratorStatus.duration.toFixed(2)} s`} />
      <Row label="Tap to sound" value={latencyMs === null ? '—' : `${latencyMs} ms`} />
    </Section>
  );
}
