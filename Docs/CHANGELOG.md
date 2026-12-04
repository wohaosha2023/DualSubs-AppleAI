# Changelog

## 6.1.1-candidate — 2026-12-04

- Integrate the Codex candidate into main; preserve the formal 6.0.6 subscription and rollback path.
- Remove embedded Apple One DIRECT rules; use `Rules/AppleOne.Direct.list` independently. DNS remains separate, and News+/iCloud+ are out of scope.
- Point generated script URLs to main; correct plugin metadata and descriptions.
- Guard missing legacy fallback arguments and reject malformed/truncated JSON translations without affecting valid numbered output.
- Preserve MITM scope and default-off Master refresh. Resume-track loss and full device/network acceptance remain open.

## 6.1.0-candidate — 2026-12-01

- Added a separate `DualSubs.AppleOne.Candidate.plugin`; the formal
  `DualSubs.AppleAI.plugin` and its fixed subscription URL are unchanged.
- Pinned and integrated iRingo TV v3.4.4 request/response bundles. Namespaced
  candidate arguments map back to the upstream setting names without clearing
  the existing `iRingo` persistent store.
- Added service-scoped DIRECT rules for the Apple TV/Fitness hosts observed on
  the test phone. No global `apple.com`, `itunes.apple.com`, or `icloud.com`
  suffix rule was added.
- Added a default-off `AppleOneMasterRefresh` experiment that removes only
  conditional request headers for Apple Master playlists. It does not alter
  URLs, authorization, DRM, media segments, or certificate validation.
- Added validated JSON-array/object handling to the existing partial AI result
  parser. Numbered output, bounded retry, AI priority, Google fallback, and
  English preservation remain unchanged.
- Added deterministic build and Node test coverage for 259 movie windows,
  duration/discontinuity preservation, cross-window cues, partial AI output,
  DIRECT rule scope, rollback files, and secret scanning.

### Rollback

Disable `Apple One Unified V6.1.0 Candidate`, re-enable the existing iRingo TV
v3.4.4 and DualSubs AppleAI V6.0.6 plugins, and leave the independent QUIC
fallback disabled. No persistent store is cleared and `AppleAIKey` does not
need to be re-entered in the original V6.0.6 plugin.

