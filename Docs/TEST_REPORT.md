# Test report

Date: 2026-12-01 (Asia/Shanghai)  
Device path: iPhone Mirroring on the user's Mac, same Wi-Fi, Loon enabled.

## Baseline evidence

| ID | Result | Evidence |
|---|---|---|
| R01 | Pass (play/subtitle menu) | V6.0.6 plus iRingo v3.4.4 played `12 Monkeys`; `dualsubs-translate` was present and selected. Protected video rendered black in Mirroring, so picture/subtitle text itself was not judged from the Mac window. |
| R03 | Pass at baseline | Search entry produced the translated track in the subtitle language list. |
| R13 Apple TV | Fail at baseline | `play-edge-cdn`/rewritten `play-edge` subtitle requests were DIRECT, but observed `vod-ap-aoc.tv.apple.com` media segments matched FINAL and used a proxy policy. |
| R13 Fitness+ | Fail at baseline | Fitness+ content stayed blank; `amp-api.fitness.apple.com` matched FINAL/the US proxy and one request took 26.91 s. |
| R13 Music | Partial pass at baseline | Home and Now Playing UI loaded after an initially blank launch view; an audio-start assertion was not recorded. |
| R13 Arcade | Pass at baseline (catalogue) | Arcade catalogue loaded. `profile.gc.apple.com` and `stats.gc.apple.com` still used the US proxy with QUIC-block/TCP fallback, so all-DIRECT acceptance is pending. |
| QUIC control | Pass | The independent AppleAI QUIC fallback plugin showed `资源未启用`; `play-edge.itunes.apple.com` QUIC traffic remained DIRECT. |

The request detail showed iRingo's exact rewrite from
`play-edge-cdn.itunes.apple.com` to `play-edge.itunes.apple.com`. The script
task list for the playback interval contained iRingo UTS work but no fresh
DualSubs Master task at its top, consistent with a player-cache/reuse path.
This does not prove that UTS contains a playable URL, and the candidate does
not rewrite UTS response bodies for that purpose.

## Automated candidate tests

Command: `node src/config/build-candidate.mjs && node --test Tests/*.test.mjs`

- 6 tests passed, 0 failed (rerun after each generated candidate change).
- 259 virtual windows and 262 total subtitle segments preserved.
- Total duration remained 7808.487 seconds and three discontinuities remained.
- A cue spanning a 30-second boundary was selected by both adjacent windows.
- Partial numbered AI output and validated JSON output were retained.
- Formal V6.0.6 files were byte-unmodified by this branch.
- No API key-shaped value was present in the candidate.

## Candidate on iPhone, original DNS

- Loon showed V6.1.0 Candidate enabled and standalone iRingo, V6.0.6, and the
  experimental QUIC fallback disabled. The Master refresh switch was off.
- `12 Monkeys` reopened from its detail page. Playback advanced from 34:56
  to 35:05, then after pause and resume reached 35:31. The subtitle menu
  still listed `dualsubs-translate`. Its global subtitle toggle was off in
  that session. After turning it on, PiP displayed original English cues
  with the Probe interception marker. Chinese AI output remains unverified.
- Loon reported DIRECT for `play-edge.itunes.apple.com` and movie segments
  on `vod-fa-aoc.tv.apple.com`. One 3.58 MB segment took 2.72 s. The sample
  confirms segment delivery over DIRECT for this session.
- Fitness+ loaded the Strength catalogue and `Strength with Kyle` detail.
  Its 38-second preview advanced past 0:06. Full workout, subtitles, and
  end-to-end Fitness+ routing remain unverified.

Music playback and Arcade routing under the candidate, cold-session track
injection, AI coverage, iPhone DNS A/B, and final rollback remain pending.

### Movie subtitle engine comparison

- With global AI mode and the movie engine still set to Google, the player
  initially selected English. `dualsubs-translate` was available. Selecting it
  produced bilingual subtitles at about 37:24, after pause/resume and a
  10-second skip, and after seeking to 1:11:02.
- With the movie engine set to AI and 30-second splitting enabled, the reopened
  player retained `dualsubs-translate`. Playback advanced after seeking to
  1:30:55, but no subtitles were visible in the sampled interval. Loon showed
  DIRECT media GETs and completed iRingo UTS tasks. No matching window or
  playlist task was captured in the inspected task list. The failure point
  and AI versus Google per-cue coverage remain unconfirmed.
- A parser regression test now checks that sparse numbered JSON preserves cue
  indexes and that truncated positional arrays cannot shift translations onto
  the wrong cue. This parser fix has not been verified on the device.
- With experimental splitting off and the movie engine set to AI, the player
  retained the track but had reset its subtitle switch to off. After turning
  it on, playback around minute 37 showed English-only cues. Loon completed
  three legacy translation tasks in 5.28–5.53 s. A task received 236855 bytes
  and logged repeated `MOVIE_DEADLINE` for 1928 cues across 322 batches.
  The candidate now routes large legacy inputs to Google when the movie
  fallback switch is enabled.
- After refreshing the candidate subscription, `12 Monkeys` reopened and
  resumed from 38:01 with the subtitle toggle re-enabled. Picture-in-picture
  displayed Chinese and English together. Loon recorded a completed response
  task from `Translate.AppleOne.Movie.v610.bundle.js` in 5.80 s. This verifies
  the long-track fallback in the sampled session. Windowed AI coverage and
  subtitle toggle persistence across reopen still require verification.

