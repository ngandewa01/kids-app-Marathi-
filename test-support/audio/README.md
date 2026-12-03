# Audio test fixtures (test only)

Four one-second files, made once with an AAC encoder. Three are **digital silence** (`ffmpeg -f lavfi -i anullsrc ... -c:a aac -b:a 64k`):

- `silent-aac-mono-48k.m4a`: the valid format (AAC-LC, mono, 48 kHz)
- `silent-aac-stereo-48k.m4a`: wrong channel count
- `silent-aac-mono-44k.m4a`: wrong sample rate

The fourth, `quiet-noise-aac-mono-48k.m4a`, is **very quiet pink noise** (about -54 dB, `anoisesrc ... a=0.002`) in the valid format. Silence compresses to a few kbps, which the promote tool's 48 to 96 kbps check correctly rejects; this one encodes near 64 kbps so the promote tests have a realistic file. Still not voice and not production audio.

They are **not voice, not production audio and never bundled**. They are used only by the A1 tooling tests, and `audio:check` rejects any
file in `audio-src/` whose hash equals one of them. Nothing in `src/` may import from `test-support/`.
