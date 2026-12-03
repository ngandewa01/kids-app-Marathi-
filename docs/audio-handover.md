# Audio masters, backup, licensing and handover process (draft for owner approval)

Status: **process document for Milestone 4, decision D9 (approved).** Nothing has been recorded yet. Contracts and legal wording are the owner's to settle
with a qualified adviser; this document describes where files live and who holds what, and is not legal advice.

## 1. The rule

- **Master recordings never enter the application repository.**
- The **studio keeps its original masters**, and the **owner keeps a separate private backup under their own control**.
- The repository contains **only approved, production-ready audio** that the app build needs (the small `.m4a` clips and their metadata), plus the manifest that describes them.

## 2. What lives where

| Item | Where | Who controls it |
|---|---|---|
| Original masters (WAV, 48 kHz, 24-bit, one file per clip) and the studio's raw session files | The studio | The studio, for the retention period agreed in the contract |
| **Private backup of every delivered master**, the take sheets, the checksum list | A storage the owner controls (for example an encrypted drive plus an encrypted cloud copy; the owner chooses) | The owner |
| Contracts, releases, consents, invoices | The owner's private records (not the repository) | The owner |
| Approved production clips (`.m4a`), `voices.json`, `manifest.json`, recording scripts | `audio-src/` in the repository | Engineering, on the owner's approval |
| Native-speaker and educator review records | Recorded in the manifest as status, reviewer role and date; any longer notes in the owner's records | Owner and reviewers |

Personal details of artists (addresses, bank or contract terms) **never** go in the repository. The manifest holds only a **contract reference** and the credit text the artist agreed to.

## 3. Handover process for each recording batch

1. **Before recording:** contract signed (see section 5); scripts approved (educator and native-speaker review, `audio-pronunciation-review.md`); the clip list and ids agreed. Letter clips wait for decision D2.
2. **Recording** follows `audio-recording-brief.md`. The studio labels the chosen take for every clip.
3. **Delivery from the studio** to the owner: masters (WAV), the take sheet, and a **checksum list** (SHA-256 of every file), by a secure transfer the owner approves.
4. **Owner verifies and backs up:** compares the checksums, listens to a sample, and copies the complete batch to the private backup **before anything else happens**. The backup is checked (checksums again).
5. **Conversion:** the production `.m4a` files are produced from the masters (AAC-LC, mono, 48 kHz, about 64 kbps; the bitrate is confirmed after the pilot). Conversion is done by the studio or by engineering from a **working copy**; the masters themselves are not placed in the repository.
6. **Review:** technical check, native-speaker pronunciation review, educator review, owner approval (the workflow in `MILESTONE_4_PLAN.md` section 10). Only clips that pass go on.
7. **Into the repository:** engineering adds, with the `audio:promote` helper (which measures technical facts but **never grants or changes an approval**), only the approved `.m4a` files and their manifest entries (asset id in the form `<locale>.<speaker>.<category>.<key>`, revision, transcript, duration, voice, credit, contract reference, recording date, review status, **the SHA-256 of the master it came from**, so the link to the private backup can always be checked). The audio check (A1) fails if a master-type file (WAV, AIFF, FLAC or similar) appears in the repository.
8. **Release record:** the owner keeps a dated note of which batch and which clip set shipped in which app version.

## 4. Backup requirements (the owner's responsibility)

- At least **two copies on different media**, one of them **not at the same place as the studio's copy**.
- Encrypted at rest; access limited to people the owner names.
- A checksum list stored **separately from the files**, re-verified at agreed intervals (for example yearly) and after every move.
- The studio's retention period and a **handover on closure** clause (the studio returns or transfers all masters if it stops operating) are written into the contract.
- A written note of how to restore (where the files are, how to decrypt), kept by the owner with a trusted second person.

## 5. Licensing and rights checklist (to be completed by the owner before any clip is used)

- [ ] A written agreement per voice artist: perpetual, worldwide, all media, for this app and its updates; assignment or exclusive licence to the owner; moral-rights waiver where applicable.
- [ ] **No use of the recordings or the artist's voice to train, clone or synthesise voices** by anyone without a new agreement.
- [ ] The artist's consent to the Gajju character use (and to being credited, or not).
- [ ] Availability or a stated fee for **later recordings in the same voice**; fees for re-records of corrections.
- [ ] Ownership of the masters stated (the owner owns them; the studio holds them under a retention clause).
- [ ] The studio's own terms checked: it does not claim rights, and it deletes or returns files as agreed.
- [ ] Any sound effect or music (not in M4; later): owner-commissioned or clearly licensed, licence kept with the owner.
- [ ] A contract reference number for every artist and batch, entered in the manifest.
- [ ] Children's-content policy check by a qualified adviser before publication (Play Families, Apple Kids, local law). No claim of compliance is made here.

## 6. Re-records and later updates

A correction or a new line is a **new take under the same contract**: it goes through steps 3 to 8 again, the old clip is replaced by a new manifest version (the old master stays in the private backup), and the clip id keeps its meaning. Adding another language later is a new set with its own artists, contracts and backup.

## 7. What the repository checks (A1, implemented; pending owner acceptance)

`npm run audio:check` and the bundle guard enforce, in CI: no master-type files; every clip has a contract reference, credit, voice, review status and master checksum; every clip is `approved` before it is bundled; the size budget; stale transcripts. See `MILESTONE_4_PLAN.md` section 3.3.
