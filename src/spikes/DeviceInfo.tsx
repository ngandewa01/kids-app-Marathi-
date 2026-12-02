import { Dimensions, PixelRatio, Platform } from 'react-native';
import { Row, Section } from './Section';
import { timings } from './startup';

/** Facts about the phone and the JavaScript runtime, to put test results in context. */
export function DeviceInfo() {
  const constants = Platform.constants as unknown as Record<string, unknown>;
  const { width, height } = Dimensions.get('window');
  const g = globalThis as Record<string, unknown>;
  const text = (key: string) => (constants[key] === undefined ? '—' : String(constants[key]));

  return (
    <Section title="Device and runtime" note="Send these values with your results.">
      <Row label="Platform" value={`${Platform.OS} ${Platform.Version}`} />
      <Row label="Phone" value={`${text('Brand')} ${text('Model')}`} />
      <Row label="Screen" value={`${Math.round(width)}×${Math.round(height)} dp, density ${PixelRatio.get()}`} />
      <Row label="Hermes engine" value={g.HermesInternal ? 'yes' : 'no'} />
      <Row label="New architecture (Fabric)" value={g.nativeFabricUIManager ? 'yes' : 'no'} />
      <Row label="JS loaded after runtime start" value={`${Math.round(timings.moduleLoadedMs)} ms`} />
      <Row label="First screen rendered at" value={`${Math.round(timings.firstRenderMs)} ms`} />
    </Section>
  );
}
