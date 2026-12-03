import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AudioA0Check } from './AudioA0Check';
import { AudioA2Check } from './AudioA2Check';
import { AudioA3Check } from './AudioA3Check';
import { AudioSpike } from './AudioSpike';
import { ContentC1Check } from './ContentC1Check';
import { ProgressC2Check } from './ProgressC2Check';
import { ContentDbSpike } from './ContentDbSpike';
import { DeviceInfo } from './DeviceInfo';
import { DevanagariSpike } from './DevanagariSpike';
import { LottieSpike } from './LottieSpike';
import { PerfSpike } from './PerfSpike';
import { RiveSpike } from './RiveSpike';
import { TimingCheck } from './TimingCheck';
import { colors, space } from '../../ui/theme';

/** Milestone 0: compatibility checks for libraries and fonts, run on a real phone. Developer only. */
export function SpikesScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Milestone 0 · compatibility checks</Text>
        <DeviceInfo />
        <TimingCheck />
        <AudioA3Check />
        <AudioA2Check />
        <AudioA0Check />
        <ProgressC2Check />
        <ContentC1Check />
        <ContentDbSpike />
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
