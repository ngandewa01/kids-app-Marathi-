import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Rive, { Alignment, Fit } from 'rive-react-native';
import { Row, Section, spikeStyles } from './Section';
import { colors, radius, space } from '../../ui/theme';

/**
 * Checks the Rive native module. With no file, the check is that the module starts and reports
 * a clean error for a missing resource. To test real rendering, paste the link to any .riv
 * file (for example one from Rive's community files) and press Load.
 */
const ARTBOARDS = ['SOBO-Idle', 'SOBO-Hello', 'SOBO-Listen', 'SOBO-Talk', 'SOBO-Yes'] as const;

/**
 * Bundled test file: "Sobo" by Patgrivet, Rive Community, licensed CC BY (credit the author).
 * Used only to prove a bundled .riv file renders offline. Not part of the product.
 */
export function RiveSpike() {
  const [bundled, setBundled] = useState<(typeof ARTBOARDS)[number] | null>(null);
  const [url, setUrl] = useState('');
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [status, setStatus] = useState('waiting for the native module…');

  return (
    <Section
      title="Rive"
      note="Package: rive-react-native 9.8. A message below means the native module is alive; an animation means it renders."
    >
      <View
        style={{ height: 220, backgroundColor: '#F5F5F5', borderRadius: radius.button, overflow: 'hidden' }}
      >
        {bundled ? (
          <Rive
            key={bundled}
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            source={require('../../../assets/spikes/sobo.riv')}
            artboardName={bundled}
            autoplay
            fit={Fit.Contain}
            alignment={Alignment.Center}
            style={{ flex: 1 }}
            onPlay={(name) => setStatus(`bundled file playing: ${name}`)}
            onError={(error) => setStatus(`bundled file error: ${error.message}`)}
          />
        ) : loadedUrl ? (
          <Rive
            url={loadedUrl}
            autoplay
            fit={Fit.Contain}
            alignment={Alignment.Center}
            style={{ flex: 1 }}
            onPlay={(name) => setStatus(`playing: ${name}`)}
            onError={(error) => setStatus(`error: ${error.message}`)}
          />
        ) : (
          <Rive
            resourceName="spike_missing_file"
            autoplay
            fit={Fit.Contain}
            alignment={Alignment.Center}
            style={{ flex: 1 }}
            onError={(error) => setStatus(`native module answered: ${error.type}`)}
          />
        )}
      </View>
      <Text style={{ color: colors.muted }}>
        Bundled file (works offline): Sobo by Patgrivet, CC BY. Pick an artboard.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {ARTBOARDS.map((name) => (
          <Pressable key={name} style={spikeStyles.button} onPress={() => setBundled(name)}>
            <Text style={spikeStyles.buttonText}>{name.replace('SOBO-', '')}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={url}
        onChangeText={setUrl}
        placeholder="https://… .riv link (optional)"
        autoCapitalize="none"
        autoCorrect={false}
        style={{ borderWidth: 1, borderColor: colors.muted, borderRadius: radius.button, padding: space.sm }}
      />
      <Pressable
        style={spikeStyles.button}
        onPress={() => {
          if (!url.trim()) return;
          setBundled(null);
          setLoadedUrl(url.trim());
        }}
      >
        <Text style={spikeStyles.buttonText}>Load</Text>
      </Pressable>
      <Row label="Status" value={status} />
    </Section>
  );
}
