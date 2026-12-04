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

- 11 tests passed, 0 failed.
- 259 virtual windows and 262 total subtitle segments preserved.
- Total duration remained 7808.487 seconds and three discontinuities remained.
- A cue spanning a 30-second boundary was selected by both adjacent windows.
- Partial numbered AI output and validated JSON output were retained.
- Mocked HTTP 429, timeout, empty, truncated and invalid AI replies preserved
  the original cues. Enabling Google fallback filled those cues in each case.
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

### Home and cold-start playback

- R04 failed at 22:36. Home → Continue Watching opened `12 Monkeys` at
  39:07, and playback advanced to 39:31 without seeking. The subtitle switch
  was on. The language menu contained English, English CC and Latin American
  Spanish only. The request list did not expose a matching MZPlay request for
  this interval. This leaves app cache reuse and opaque transport unresolved.
- R05 cold start 1 of 5 failed. The Apple TV app card was dismissed in the
  switcher before launch. Home → Continue Watching advanced to 37:59 and
  showed the same three native options with subtitles enabled.

### Apple One direct routing

| Service | iPhone observation | Outstanding check |
|---|---|---|
| Apple TV | Movie time advanced and bilingual subtitles rendered in the search/detail playback sample. Media CDN and playback requests were DIRECT in sampled sessions. | Restore the translation track in Home resume, then complete the cold-start and pause-duration matrix. |
| Fitness+ | Kyle and Gregg previews advanced. Gregg's preview rendered video and bilingual text. Gregg's 20-minute workout progressed through countdown, displayed changing bilingual cues, and advanced its timer. The mirror showed a black protected video surface. Loon showed DIRECT `hls.itunes.apple.com` for preview, DIRECT `hls-svod.itunes.apple.com` for workout subtitle requests, and an overlapping DIRECT `play.itunes.apple.com` QUIC connection. | Confirm both workouts with full video on the phone display, playback resumption, and the catalogue API route. |
| Music | The active song advanced and the lyrics changed. Two DIRECT `amp-api.music.apple.com` requests took 3.99 and 4.04 s. Artwork requests were DIRECT. | Identify a fresh audio-CDN transfer attributable to Music. The `aod.itunes.apple.com` transfer during the Fitness+ test is insufficient evidence for Music. |
| Arcade | The Arcade landing page and a new game's detail loaded. `stats.gc.apple.com` matched the candidate DIRECT rule (18.03 KB received over TCP), and `init.gc.apple.com` went DIRECT (13.30 KB received). | Verify game launch/entitlement and a fresh `profile.gc.apple.com` request. |

The iPhone's original Wi-Fi resolver logged 8 ms for the Arcade stats hostname
and 15 ms for the init hostname. The device DNS A/B matrix and rollback
verification remain open.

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
  the long-track fallback in the sampled session.
- With 30-second splitting on, re-opening the film again showed the subtitle
  toggle off and retained `dualsubs-translate`. After enabling subtitles, the
  device requested virtual windows 77–79. Windows 78 and 79 returned 8/8 and
  10/10 AI translations respectively, with zero Google fills and zero missing
  cues, in 3.05 s and 3.00 s. Bilingual subtitles were visible in PiP after
  pausing and resuming from 38:57. This establishes sampled AI coverage and
  playback rendering. It does not establish coverage for the entire film.


## 2026-12-04 integration status

The historical iPhone results above describe V6.1.0. V6.1.1 separates DIRECT rules, uses main script URLs and adds JSON parser regression assertions. No new iPhone playback, DNS A/B or all-DIRECT acceptance is claimed by this integration. The formal V6.0.6 entry is preserved. Home resume/cold-start failures remain open.

Integration verification: executed all 11 regression test cases in a JavaScript harness with an in-memory filesystem and mocked timers; 11 passed. Re-executed the build logic using repository inputs and compared all four generated artifacts byte-for-byte; all matched. This was not a native Node CLI or Loon/iPhone run.
