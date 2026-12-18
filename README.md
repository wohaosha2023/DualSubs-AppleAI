# DualSubs-AppleAI

## 当前版本

- 正式订阅 V6.0.6（稳定基线，尚未切换至候选版）：
  `https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Loon/DualSubs.AppleAI.plugin`
- 合并候选版 V6.1.6（iRingo TV + DualSubs，测试入口）：
  `https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Loon/DualSubs.AppleOne.Candidate.plugin`
- 独立直连规则（远程规则，策略 DIRECT）：
  `https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/AppleOne.Direct.list`
- Google / Google AI / YouTube / GitHub 独立远程规则（代理策略）：[Google](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/Google.list) · [Google AI](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/GoogleAI.list) · [YouTube](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/YouTube.list) · [GitHub](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/GitHub.list)，详见 [规则说明](Rules/README.md)。
- 微信独立直连规则（实验版，策略 DIRECT）：[WeChat.Direct.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/WeChat.Direct.list)；[消息加载与 DNS 排查](DNS/WeChat.md)。
- 哔哩哔哩空降助手独立直连规则（策略 DIRECT）：[BilibiliSponsorBlock.Direct.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/BilibiliSponsorBlock.Direct.list)。
- [DNS 优化](DNS/README.md) 与 [测试记录](DNS/Benchmark.md)：独立于插件，尚未选定最优 DNS。

候选版启用时，停用旧 iRingo TV、V6.0.6 和 QUIC 实验插件，保留原设置。断点续播字幕轨道消失、暂停续播及四项服务完整直连仍待验收；不覆盖固定正式入口。需直连时独立启用规则订阅，不自动改变 DNS。Apple News+ / iCloud+ 不纳入优化。参见 [测试报告](Docs/TEST_REPORT.md)、[变更日志](Docs/CHANGELOG.md)、[规则说明](Rules/README.md)。

## GitHub 自动调试日志

候选版支持在 Loon 中开启远程诊断，仅写入独立私有 GitHub 仓库，不新增本地日志缓存。配置、采集范围与限制见 [远程调试说明](Docs/REMOTE_DEBUG.md)。

## 开发

Node.js 20+：

```sh
npm run check
```

构建器仅生成候选插件与对应脚本，不覆盖正式入口。候选插件内部脚本指向 main，避免依赖开发分支。保持第三方许可和原始文件。

### V6.1.6 Fitness 播放优先

- AI 字幕每批最多 5 条/420 字符（较长字幕片首批最多 3 条，优先生成开头字幕），最多 5 个并行请求；单片翻译截止 5 秒。保留按编号成功返回的中文，其余原文放行，不显示错误占位符。
- AI 翻译脚本另有 5.5 秒兜底，字幕格式、数量、时间轴或时间戳映射异常时返回原响应。
- Fitness 诊断在脚本执行时预先验证私有仓库，完成后仍直接上传，最多额外等待 1.8 秒；不新增本地日志缓存或队列。日志上传失败不阻塞超过预算。
- 不改变稳定版、其他字幕模式、CDN/MITM/直连规则。上述限时取决于 Loon 正常调度；实际卡顿修复和 API 翻译速度仍需实机验证。
