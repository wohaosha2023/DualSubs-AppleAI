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
