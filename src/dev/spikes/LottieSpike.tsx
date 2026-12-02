import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import LottieView from 'lottie-react-native';
import { Section, spikeStyles } from './Section';

const BOUNCE = require('../../../assets/spikes/spike-bounce.json');

/** Checks that Lottie renders and loops. The animation is a plain test ball, not artwork. */
export function LottieSpike() {
  const [playing, setPlaying] = useState(true);
  return (
    <Section title="Lottie" note="Expect an orange ball bouncing up and down.">
      {playing ? <LottieView source={BOUNCE} autoPlay loop style={{ width: 120, height: 120 }} /> : null}
      <Pressable style={spikeStyles.button} onPress={() => setPlaying((value) => !value)}>
        <Text style={spikeStyles.buttonText}>{playing ? 'Stop' : 'Play'}</Text>
      </Pressable>
    </Section>
  );
}
