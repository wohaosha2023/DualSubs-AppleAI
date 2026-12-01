# Apple One network findings

Scope is limited to Apple TV, Fitness+, Apple Music, and Apple Arcade. Apple
News+ and iCloud+ were not changed or tested.

## Observed baseline

- `play-edge-cdn.itunes.apple.com` → iRingo rewrote the request host to
  `play-edge.itunes.apple.com`; the request used DIRECT.
- `play-edge.itunes.apple.com` QUIC connections used DIRECT.
- `vod-ap-aoc.tv.apple.com` movie media segments used the user's FINAL proxy
  policy, so Apple TV did not meet the all-DIRECT acceptance condition.

## Candidate TV/Fitness rules

The generated candidate uses exact `DOMAIN` rules for UTS, tempo, play, and
HLS hosts plus the service-specific `DOMAIN-SUFFIX,tv.apple.com,DIRECT`. It
does not add broad Apple/iTunes/iCloud suffixes. Music and Arcade domains are
not guessed into the candidate; they will be added only after request-log
classification on the device.

## DNS experiment status

No global DNS setting has been changed. Baseline, system DNS, AliDNS
`223.5.5.5`, Tencent DNSPod `119.29.29.29`, and a verified DoH endpoint remain
candidate groups for a single-variable A/B test. Each global DNS change will
be restored after its three-run sample. DNS cannot establish entitlement or
guarantee bitrate/HDR.

Suggested log columns:

`日期 | 网络 | DNS | 路由 | 服务/内容 | 轮次 | 解析ms | 首帧s | 复播s | 卡顿s | 吞吐Mbps | 观测码率 | 结果/异常`

