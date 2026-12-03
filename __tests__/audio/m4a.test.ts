import { readFileSync } from 'node:fs';
import { M4aError, readM4a } from '../../scripts/audio/m4a';
import { GOOD_FIXTURE, RATE_44K_FIXTURE, STEREO_FIXTURE } from '../../test-support/audio/workspace';

/** The header reader against a REAL encoder's output (silent fixtures) and against damaged files. */

const bytes = (path: string) => new Uint8Array(readFileSync(path));

describe('the M4A header reader', () => {
  it('reads a real AAC-LC mono 48 kHz file: codec, channels, rate, duration', () => {
    const info = readM4a(bytes(GOOD_FIXTURE));
    expect(info).toMatchObject({ container: 'm4a', codec: 'aac-lc', channels: 1, sampleRate: 48000 });
    expect(info.durationMs).toBeGreaterThan(950);
    expect(info.durationMs).toBeLessThan(1100);
  });

  it('reports the wrong channel count and the wrong sample rate rather than hiding them', () => {
    expect(readM4a(bytes(STEREO_FIXTURE)).channels).toBe(2);
    expect(readM4a(bytes(RATE_44K_FIXTURE)).sampleRate).toBe(44100);
  });

  it('refuses a file that is not an MP4 at all', () => {
    expect(() => readM4a(new Uint8Array(200).fill(7))).toThrow(M4aError);
    expect(() => readM4a(new TextEncoder().encode('RIFF....WAVEfmt this is a wav file, not an m4a'))).toThrow(
      /not an M4A|truncated/,
    );
  });

  it('refuses a file that is too short, or cut off part-way', () => {
    expect(() => readM4a(new Uint8Array(4))).toThrow(/too short/);
    const whole = bytes(GOOD_FIXTURE);
    expect(() => readM4a(whole.slice(0, Math.floor(whole.length / 2)))).toThrow(M4aError);
    expect(() => readM4a(whole.slice(0, 30))).toThrow(M4aError);
  });

  it('refuses a file with no movie box (header incomplete)', () => {
    const whole = bytes(GOOD_FIXTURE);
    const ftypSize = new DataView(whole.buffer, whole.byteOffset).getUint32(0);
    expect(() => readM4a(whole.slice(0, ftypSize + 16))).toThrow(M4aError);
  });

  it('is deterministic and does not modify its input', () => {
    const input = bytes(GOOD_FIXTURE);
    const copy = input.slice();
    expect(readM4a(input)).toEqual(readM4a(copy));
    expect(input).toEqual(copy);
  });
});
