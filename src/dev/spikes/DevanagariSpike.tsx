import { StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { Section } from './Section';
import { colors, space } from '../../ui/theme';

const SAMPLES: { label: string; text: string }[] = [
  { label: 'स्वर', text: 'अ आ इ ई उ ऊ ऋ ए ऐ ओ औ अं अः अॅ ऑ' },
  { label: 'बाराखडी', text: 'क का कि की कु कू के कै को कौ कं कः' },
  { label: 'जोडाक्षरे', text: 'क्ष ज्ञ श्र त्र द्य द्व ह्म ङ्ग त्त क्क श्च ट्ट ऱ्ह ळ' },
  { label: 'शब्द', text: 'मराठी किड्स लर्निंग · ज्ञानेश्वर · क्षत्रिय · पक्षी · प्रश्न · विद्यार्थी · ब्रह्मा · ऑक्टोबर' },
];

const SIZES = [18, 30, 52];

/**
 * Shows the same Marathi text in the phone's own font and in a bundled font, at three sizes,
 * so joined letters and vowel signs can be compared by eye.
 */
export function DevanagariSpike() {
  const [loaded, error] = useFonts({ NotoSansDevanagari_400Regular, NotoSansDevanagari_700Bold });

  return (
    <Section
      title="Devanagari text"
      note="Compare the two blocks. Look for broken joins in क्ष ज्ञ श्र त्र, vowel signs drifting off the letter, or cut-off tops and bottoms."
    >
      {error ? <Text style={styles.error}>Font failed to load: {error.message}</Text> : null}
      <Block title="Phone's own font" fontFamily={undefined} />
      {loaded ? (
        <>
          <Block title="Noto Sans Devanagari (bundled), regular" fontFamily="NotoSansDevanagari_400Regular" />
          <Block title="Noto Sans Devanagari (bundled), bold" fontFamily="NotoSansDevanagari_700Bold" />
        </>
      ) : (
        <Text style={styles.label}>Loading bundled font…</Text>
      )}
    </Section>
  );
}

function Block({ title, fontFamily }: { title: string; fontFamily: string | undefined }) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{title}</Text>
      {SAMPLES.map((sample) => (
        <View key={sample.label}>
          <Text style={styles.sampleLabel}>{sample.label}</Text>
          {SIZES.map((size) => (
            <Text key={size} style={{ fontFamily, fontSize: size, color: colors.ink }}>
              {sample.text}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.xs, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: '#E0E0E0' },
  label: { fontSize: 13, fontWeight: '800', color: colors.brandDark },
  sampleLabel: { fontSize: 12, color: colors.muted, marginTop: space.xs },
  error: { color: colors.danger },
});
