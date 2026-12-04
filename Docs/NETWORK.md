# Apple One network findings

Scope is limited to Apple TV, Fitness+, Apple Music, and Apple Arcade. Apple
News+ and iCloud+ were not changed or tested.

## Observed baseline

- `play-edge-cdn.itunes.apple.com` → iRingo rewrote the request host to
  `play-edge.itunes.apple.com`; the request used DIRECT.
- `play-edge.itunes.apple.com` QUIC connections used DIRECT.
- `vod-ap-aoc.tv.apple.com` movie media segments used the user's FINAL proxy
  policy, so Apple TV did not meet the all-DIRECT acceptance condition.
- Fitness+ opened, but its content areas stayed blank. The observed
  `amp-api.fitness.apple.com` request used FINAL/the US proxy and took 26.91 s.
- Apple Music initially showed a blank launch view and then loaded its Home and
  Now Playing UI. A complete audio-start assertion was not recorded.
- Apple Arcade loaded its catalogue. `profile.gc.apple.com` and
  `stats.gc.apple.com` used FINAL/the US proxy; QUIC was blocked and TCP fell
  back through that proxy. `apptrailers.itunes.apple.com` was already DIRECT.

## Candidate Apple One rules (historical V6.1.0)

**V6.1.1 integration:** the candidate no longer includes DIRECT rules. Use `Rules/AppleOne.Direct.list` as a separate remote rule subscription with DIRECT; it adds the observed Music API and Arcade init host. DNS remains independent. The observations below describe the older candidate, not newly verified coverage.

The generated candidate uses exact `DOMAIN` rules for UTS, tempo, play, and
HLS hosts plus the service-specific `DOMAIN-SUFFIX,tv.apple.com,DIRECT`. Exact
device-observed rules were also added for `amp-api.fitness.apple.com`,
`profile.gc.apple.com`, and `stats.gc.apple.com`. It does not add broad
Apple/iTunes/iCloud/Game Center suffixes. No Music rule was guessed from an
unclassified request.

## DNS experiment status

Mac resolver pre-screen on 2026-12-01: three A queries each for
`play-edge.itunes.apple.com`, `vod-fa-aoc.tv.apple.com`, and
`amp-api.fitness.apple.com`. The default resolver returned NOERROR 9/9
with a reported 0 ms (local caching may account for this). AliDNS returned
NOERROR 8/9 with a 30–1318 ms successful range. DNSPod returned NOERROR 9/9
in 27–1961 ms. Cloudflare DoH received no HTTP or DNS response on 9 direct
HTTPS attempts (7 connection timeouts and 2 TLS errors). This is a Mac
resolver pre-screen. The iPhone retained its original DNS for playback.

No global DNS setting has been changed. Baseline, system DNS, AliDNS
`223.5.5.5`, Tencent DNSPod `119.29.29.29`, and a verified DoH endpoint remain
candidate groups for a single-variable A/B test. Each global DNS change will
be restored after its three-run sample. DNS cannot establish entitlement or
guarantee bitrate/HDR.

Suggested log columns:

`日期 | 网络 | DNS | 路由 | 服务/内容 | 轮次 | 解析ms | 首帧s | 复播s | 卡顿s | 吞吐Mbps | 观测码率 | 结果/异常`

