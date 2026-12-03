/**
 * A small, dependency-free reader for the header of an M4A (MP4 audio) file.
 *
 * It reads what the plan's checks need: that this really is an MP4 with one audio track, the codec
 * (AAC-LC), channel count, sample rate and duration. It CANNOT prove the audio decodes: a damaged
 * sample stream with an intact header passes. Decoding failures are handled at run time by the audio
 * manager (A2) and verified on a phone with the real pilot clips (A3).
 */

export class M4aError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'M4aError';
  }
}

export type M4aInfo = {
  container: 'm4a';
  codec: 'aac-lc' | string;
  channels: number;
  sampleRate: number;
  durationMs: number;
};

type Box = { type: string; start: number; body: number; end: number };

const ASC_SAMPLE_RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350,
];

function u32(b: Uint8Array, o: number): number {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}
const u16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u64 = (b: Uint8Array, o: number) => u32(b, o) * 2 ** 32 + u32(b, o + 4);
const fourcc = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

function boxes(b: Uint8Array, start: number, end: number): Box[] {
  const out: Box[] = [];
  let pos = start;
  while (pos < end) {
    if (pos + 8 > end) throw new M4aError('truncated or damaged file (a box header is cut off)');
    let size = u32(b, pos);
    const type = fourcc(b, pos + 4);
    let header = 8;
    if (size === 1) {
      if (pos + 16 > end) throw new M4aError('truncated or damaged file (a 64-bit box header is cut off)');
      size = u64(b, pos + 8);
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) {
      throw new M4aError(`truncated or damaged file (box "${type}" runs past the end)`);
    }
    out.push({ type, start: pos, body: pos + header, end: pos + size });
    pos += size;
  }
  return out;
}

const child = (b: Uint8Array, parent: Box, type: string, skip = 0) =>
  boxes(b, parent.body + skip, parent.end).find((box) => box.type === type);

/** MPEG-4 descriptor length: 1 to 4 bytes, 7 bits each, top bit says "more". */
function descriptorLength(b: Uint8Array, pos: number): { length: number; next: number } {
  let length = 0;
  let next = pos;
  for (let i = 0; i < 4; i += 1) {
    const byte = b[next];
    next += 1;
    length = (length << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) break;
  }
  return { length, next };
}

/** Reads the AudioSpecificConfig out of an `esds` box body (after its version and flags). */
function audioSpecificConfig(b: Uint8Array, start: number, end: number) {
  let pos = start;
  while (pos < end) {
    const tag = b[pos];
    const { length, next } = descriptorLength(b, pos + 1);
    if (tag === 0x03) {
      pos = next + 3; // ES_ID (2) and flags (1); descriptors follow
      continue;
    }
    if (tag === 0x04) {
      pos = next + 13; // objectType, streamType, bufferSize, max and average bitrate; descriptors follow
      continue;
    }
    if (tag === 0x05) {
      const first = b[next];
      const second = b[next + 1];
      const objectType = first >> 3;
      const frequencyIndex = ((first & 0x07) << 1) | (second >> 7);
      const channelConfiguration = (second >> 3) & 0x0f;
      return { objectType, frequencyIndex, channelConfiguration };
    }
    pos = next + length;
  }
  return null;
}

export function readM4a(bytes: Uint8Array): M4aInfo {
  if (bytes.length < 16) throw new M4aError('not an M4A file (too short)');
  const top = boxes(bytes, 0, bytes.length);
  if (!top.some((box) => box.type === 'ftyp')) throw new M4aError('not an M4A file (no "ftyp" box)');
  const moov = top.find((box) => box.type === 'moov');
  if (!moov) throw new M4aError('no "moov" box: not a complete M4A file');

  const traks = boxes(bytes, moov.body, moov.end).filter((box) => box.type === 'trak');
  if (traks.length !== 1) throw new M4aError(`expected exactly one track, found ${traks.length}`);
  const mdia = child(bytes, traks[0], 'mdia');
  const hdlr = mdia && child(bytes, mdia, 'hdlr');
  if (!mdia || !hdlr || fourcc(bytes, hdlr.body + 8) !== 'soun')
    throw new M4aError('the track is not an audio track');

  const mdhd = child(bytes, mdia, 'mdhd');
  if (!mdhd) throw new M4aError('no media header: cannot read the duration');
  const version = bytes[mdhd.body];
  const timescale = version === 1 ? u32(bytes, mdhd.body + 20) : u32(bytes, mdhd.body + 12);
  const duration = version === 1 ? u64(bytes, mdhd.body + 24) : u32(bytes, mdhd.body + 16);
  if (timescale === 0) throw new M4aError('the media header has a zero timescale');
  const durationMs = Math.round((duration / timescale) * 1000);

  const minf = child(bytes, mdia, 'minf');
  const stbl = minf && child(bytes, minf, 'stbl');
  const stsd = stbl && child(bytes, stbl, 'stsd');
  if (!stsd) throw new M4aError('no sample description: cannot read the codec');
  const entry = boxes(bytes, stsd.body + 8, stsd.end)[0];
  if (!entry) throw new M4aError('the sample description is empty');
  if (entry.type !== 'mp4a') {
    return { container: 'm4a', codec: entry.type, channels: 0, sampleRate: 0, durationMs };
  }
  // AudioSampleEntry: 6 reserved, 2 data reference, 8 reserved, channels, sample size, 2 + 2 reserved, sample rate (16.16)
  const channelCount = u16(bytes, entry.body + 16);
  const entryRate = u32(bytes, entry.body + 24) >>> 16;
  const esds = boxes(bytes, entry.body + 28, entry.end).find((box) => box.type === 'esds');
  const config = esds ? audioSpecificConfig(bytes, esds.body + 4, esds.end) : null;
  if (!config) throw new M4aError('no AAC decoder configuration (esds)');
  const codec = config.objectType === 2 ? 'aac-lc' : `aac-object-type-${config.objectType}`;
  const sampleRate = ASC_SAMPLE_RATES[config.frequencyIndex] ?? entryRate;
  const channels = config.channelConfiguration || channelCount;
  return { container: 'm4a', codec, channels, sampleRate, durationMs };
}
