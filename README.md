# DualSubs-AppleAI

## 当前版本

- 正式订阅 V6.0.6（稳定基线，尚未切换至候选版）：
  `https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Loon/DualSubs.AppleAI.plugin`
- **Fitness+ 专用版 V1.0.0（完整回归）**：
  https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Loon/DualSubs.Fitness.AI.plugin
  主订阅与初始提交的原版插件一致，七个 v100 脚本不变。撤销 V2.0.7 的阿里 DNS 指定及 V2.0.5 的画质诊断，保留 AI 中文字幕和私有 GitHub 日志直接上传，不新增本地缓存。更新后重启 Loon；如客户端不接受较低版本号，可使用 [原版固定订阅](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/e0f9dcdc1ed4b8d94bf1fcd855bd6600b02d948f/Loon/DualSubs.Fitness.AI.plugin)，两者勿同时启用。
- **Fitness+ tvOS 测试版 V1.0.0**：
  https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Loon/DualSubs.Fitness.AI.tvOS.plugin
  仅增添 tvOS 系统声明及区分名称，其余规则、参数、脚本与原版完全相同。在兼容的 Loon 标准版同步配置并安装、信任自己的 MITM 证书后测试；不与手机原版在同一配置中同时启用，未进行 Apple TV 实机验证。
- 合并候选版 V6.1.7（iRingo TV + DualSubs，测试入口）：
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

构建器生成候选版和 Fitness 独立插件与各自脚本，不覆盖正式入口。候选插件内部脚本指向 main，避免依赖开发分支。保持第三方许可和原始文件。

### Fitness 播放优先（V6.1.6 算法）

- AI 字幕每批最多 5 条/420 字符（较长字幕片首批最多 3 条，优先生成开头字幕），最多 5 个并行请求；单片翻译截止 5 秒。保留按编号成功返回的中文，其余原文放行，不显示错误占位符。
- AI 翻译脚本另有 5.5 秒兜底，字幕格式、数量、时间轴或时间戳映射异常时返回原响应。
- Fitness 诊断在脚本执行时预先验证私有仓库，完成后仍直接上传，最多额外等待 1.8 秒；不新增本地日志缓存或队列。日志上传失败不阻塞超过预算。
- 不改变稳定版、其他字幕模式、CDN/MITM/直连规则。上述限时取决于 Loon 正常调度；实际卡顿修复和 API 翻译速度仍需实机验证。

### V6.1.7 Fitness 深度网络诊断（默认关闭）

同时启用「自动上传 GitHub」和「Fitness 深度网络诊断」。在现有脚本规则之后增加只读请求头/响应头探针；现有字幕处理脚本共享脱敏配对标识。播放清单读取结构，正常媒体资源按确定性指纹约 1/8 抽样，匹配范围内 HTTP 4xx/5xx 错误不抽样。每分钟对两个已知 Fitness CDN 域名做独立 DNS 与固定根路径 HEAD 探测（Current/DIRECT），网络变化时另报事件。新增 HTTP 探针上传最多等待 1.2 秒，失败丢弃，不落地、不重试。DNS API 需 Loon Build 988+；旧版会上报 unsupported。

不修改 V6.1.6 AI 翻译算法、MITM 名单、网络策略或任何媒体响应。CDN 域名可能与 Apple TV 共用，不能严格区分 Fitness；请求/响应日志是近似配对，未收到响应日志不代表已证明断网，响应头到达也不代表媒体下载完成。深度诊断仅用于短时复现，结束后关闭开关。
