import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AudioSpike } from '../../dev/spikes/AudioSpike';
import { DeviceInfo } from '../../dev/spikes/DeviceInfo';
import { DevanagariSpike } from '../../dev/spikes/DevanagariSpike';
import { LottieSpike } from '../../dev/spikes/LottieSpike';
import { PerfSpike } from '../../dev/spikes/PerfSpike';
import { RiveSpike } from '../../dev/spikes/RiveSpike';
import { SPIKES_ENABLED } from '../../dev/spikes/enabled';
import { colors, space } from '../../ui/theme';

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
