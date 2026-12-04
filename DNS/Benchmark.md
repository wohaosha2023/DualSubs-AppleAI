# DNS 测试记录

## 已有证据（2026-12-01，Mac 初筛）

来源：[Codex 网络报告](https://github.com/wohaosha2023/DualSubs-AppleAI/blob/codex/feature-appleone-unified/Docs/NETWORK.md)。每个解析器对三个域名各做三次 A 查询：play-edge.itunes.apple.com、vod-fa-aoc.tv.apple.com、amp-api.fitness.apple.com。

| 解析器 | 成功 | 耗时 / 备注 |
| --- | --- | --- |
| 系统默认 | 9/9 | 报告 0 ms，可能命中本地缓存 |
| AliDNS 223.5.5.5 | 8/9 | 成功请求 30–1318 ms |
| DNSPod 119.29.29.29 | 9/9 | 27–1961 ms |
| Cloudflare DoH | 0/9 | 7 次连接超时、2 次 TLS 错误 |

以上并非 iPhone 播放 A/B 测试，不足以选出最优 DNS。iPhone 保持原 DNS。

## 待执行的 iPhone 测试

每种 DNS 至少三轮；保持其他变量一致。无法观察的指标写 N/A，不编造码率或清晰度；视频镜像黑屏时以手机屏幕和日志交叉确认。

| 日期/网络 | DNS | 服务/内容 | 轮次 | 冷/热缓存 | 解析 ms / 地址 | 实际路由 | 首帧 s | 恢复 s | 卡顿 s | 吞吐 Mbps | 码率/清晰度 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 待测 | 原始 DNS | Apple TV | — | — | — | — | — | — | — | — | — | 待测 |
| 待测 | 原始 DNS | Fitness+ | — | — | — | — | — | — | — | — | — | 待测 |
| 待测 | 原始 DNS | Apple Music | — | — | — | — | — | — | — | — | — | 待测 |
| 待测 | 原始 DNS | Apple Arcade | — | — | — | — | — | — | — | — | — | 待测 |

对比组：原始 DNS、AliDNS、DNSPod、经验证可达的 DoH。完整记录失败和恢复原配置后的结果。只有在实际播放或游戏体验改善且路由要求满足时，才推荐替换 DNS。
