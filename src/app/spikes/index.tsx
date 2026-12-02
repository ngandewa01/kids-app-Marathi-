import { Redirect } from 'expo-router';
import { SafeAreaView, ScrollView, StyleSheet, Text } from 'react-native';
import { AudioSpike } from '../../spikes/AudioSpike';
import { DeviceInfo } from '../../spikes/DeviceInfo';
import { DevanagariSpike } from '../../spikes/DevanagariSpike';
import { LottieSpike } from '../../spikes/LottieSpike';
import { PerfSpike } from '../../spikes/PerfSpike';
import { RiveSpike } from '../../spikes/RiveSpike';
import { SPIKES_ENABLED } from '../../spikes/enabled';
import { colors, space } from '../../theme';

/** Milestone 0: compatibility checks for libraries and fonts, run on a real phone. Developer only. */
export default function Spikes() {
  if (!SPIKES_ENABLED) return <Redirect href="/" />;
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Milestone 0 · compatibility checks</Text>
        <DeviceInfo />
        <AudioSpike />
        <LottieSpike />
        <RiveSpike />
        <DevanagariSpike />
        <PerfSpike />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.md, gap: space.md },
  heading: { fontSize: 22, fontWeight: '900', color: colors.ink },
});
