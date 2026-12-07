# Apple One 独立直连规则（实验版）

范围：Apple TV、Fitness+、Apple Music、Apple Arcade。Apple News+ 和 iCloud+ 不纳入；不修改其现有设置。

## Loon 导入

在「配置 → 规则 → 远程规则」添加：

`https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/AppleOne.Direct.list`

策略选 DIRECT，启用，名称 Apple One DIRECT。将此规则放在可能命中同一域名的通用远程规则之前。若本地规则或插件规则先命中，须检查请求记录并单独调整冲突规则；不能假设排序远程订阅就能覆盖本地规则。

配置文件等效写法（放在已有的 [Remote Rule] 段中，不重复创建该段）：

```ini
https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/AppleOne.Direct.list,policy=DIRECT,tag=Apple One DIRECT,enabled=true
```

规则列表本身采用两列格式，不写策略，不是 .plugin，不含 Script、Rewrite、MITM、DNS 或 QUIC 禁用规则。参考 [Loon 官方配置示例](https://nsloon.app/docs/Loon/config-example/)。

## 覆盖与限制

基于 [Codex 真机测试报告](https://github.com/wohaosha2023/DualSubs-AppleAI/blob/codex/feature-appleone-unified/Docs/TEST_REPORT.md) 和 [已有域名清单](https://github.com/wohaosha2023/DualSubs-AppleAI/blob/codex/feature-appleone-unified/src/network/apple-direct.mjs)；增补已观测的 Music API、Arcade init 域名。不添加未经确认的 Music 音频 CDN 或全 Apple 域名后缀。Game Center 和部分播放端点是共享服务，不能保证按 App 完全隔离。

此清单是初始覆盖，不宣称四项服务完整直连。测试时暂时关闭字幕插件，分别播放电影、完整健身课程、未缓存的歌曲、启动已订阅游戏并检查相关请求的实际策略。发现新域名须先确认服务归属和用途，再决定是否加入。不能为达成指标而全局 DIRECT 或禁用证书验证。无法直连则记录失败，不自动添加代理回退。地区、订阅和授权问题独立处理。

关闭本规则订阅即可回滚新增规则；原有规则及 DNS 配置不变。

## Codex 合并要求

后续候选插件应移除为 Apple One 网络加速而新增的 DIRECT 规则，由本规则订阅统一维护；保留字幕功能必要的脚本、MITM、上游兼容逻辑。不得因此改变正式字幕订阅地址或清除原有设置。main 分支的 V6.1.1 候选版已完成内置 DIRECT 规则迁移；启用独立规则测试时须确认实际命中来源。旧 Codex 开发分支作为历史版本保留。

## Google 系列与 GitHub 分流规则（v0.1.0）

以下为独立远程规则，两列格式，不内置策略。默认建议选择已有代理策略组，不要求特定节点名称。

| 规则 | 范围 | 订阅 |
| --- | --- | --- |
| Google | 综合 Google 服务，含 AI 和 YouTube | [Google.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/Google.list) |
| Google AI | Gemini、AI Studio、NotebookLM、Labs、Vertex AI 等专属域名 | [GoogleAI.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/GoogleAI.list) |
| YouTube | 视频、音乐、嵌入及媒体 CDN | [YouTube.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/YouTube.list) |
| GitHub | 网站、API、Raw、Release、Git、LFS、Actions、Packages、Pages、Copilot | [GitHub.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/GitHub.list) |

将下列行添加至现有 `[Remote Rule]`，将 PROXY 替换为实际策略名称。Google AI 和 YouTube 如需单独策略，置于 Google 前；无需独立分流时只导入 Google 和 GitHub 即可。

```ini
https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/GoogleAI.list,policy=PROXY,tag=Google AI,enabled=true
https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/YouTube.list,policy=PROXY,tag=YouTube,enabled=true
https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/Google.list,policy=PROXY,tag=Google,enabled=true
https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/GitHub.list,policy=PROXY,tag=GitHub,enabled=true
```

注意：Google 账号登录、共享 API 和静态资源可能仍命中综合 Google；AI 与普通 Google 如需登录稳定，建议使用同一地区出口。域名级规则无法完全区分共享主机。综合 Google 涵盖共享托管服务和广告相关域名；如有独立广告拦截、DNS 或直连规则，保留其优先级并检查实际命中。GitHub Pages 和 Google 托管平台可能包含第三方站点。未加入宽泛 AWS/Azure 后缀、IP 段、MITM、DNS 或 QUIC 规则。Google 地区域名不是完整目录，GitHub 企业自定义域名和动态第三方存储端点需按实际流量补充。

验证：检查 Gemini、NotebookLM、YouTube 视频、GitHub Raw/Release 下载的请求日志和实际策略；初始规则仅作静态检查，尚未在 Loon 真机验收。停用对应远程规则即可回滚。若本地规则或插件规则先命中，需单独检查冲突。

参考：[Loon 配置示例](https://nsloon.app/docs/Loon/config-example/)、[Google Workspace 防火墙设置](https://knowledge.workspace.google.com/admin/security/firewall-and-proxy-settings)、[Gemini 防火墙设置](https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/gemini-app-firewall-settings)、[GitHub Copilot allowlist](https://docs.github.com/en/copilot/reference/copilot-allowlist-reference)。

## 微信独立直连规则（v0.1.0，实验版）

[WeChat.Direct.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/WeChat.Direct.list)：微信消息、登录、长短连接相关域名、小程序及共享图片 CDN。导入远程规则，策略 DIRECT，启用并置于可能冲突的通用规则之前；检查本地及插件规则的实际优先级。

```ini
https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/WeChat.Direct.list,policy=DIRECT,tag=WeChat DIRECT,enabled=true
```

不包含全量 qq.com 或腾讯 IP 段；qpic.cn 和 qlogo.cn 可能影响其他腾讯应用。域名规则无法覆盖所有仅以 IP 连接的流量。规则本身不改变 DNS、MITM、QUIC 或全局策略。参考 [Loon 规则说明](https://nsloon.app/docs/Rule/)。尚无真机验证，加载圈问题不保证修复。详见 [微信 DNS 与长连接排查](../DNS/WeChat.md)。关闭该订阅即可回滚。

## 哔哩哔哩空降助手直连规则（v0.1.0）

[BilibiliSponsorBlock.Direct.list](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/BilibiliSponsorBlock.Direct.list)：仅匹配应用设置中显示的默认服务器 `bsb.prts.cc` 和备用服务器 `bsb.mugendaimewtype.com`，不影响整个父域名或其他 Bilibili 流量。

```ini
https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Rules/BilibiliSponsorBlock.Direct.list,policy=DIRECT,tag=BilibiliSponsorBlock DIRECT,enabled=true
```

导入后在空降助手中使用“检查连接”，并核对 Loon 请求记录的实际策略。若本地或插件规则先命中，需检查冲突。尚未进行真机连接验证，不更改 DNS 或其他规则。
