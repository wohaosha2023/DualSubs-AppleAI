# Fitness+ V2.0.0 独立字幕通道（重测）

当前主订阅重新恢复原 V2.0.0，只有元数据版本号 2.0.3-fitness 不同，全部 v200 脚本保持原始内容；日志标记仍为 2.0.0-fitness。两个共享 CDN 均排除 MITM。此前 V1.0.0 回退后先无中文字幕，重启 Loon 与 Fitness 后恢复翻译，因此不能排除旧连接或配置影响此前 V2 测试。重测前须完全关闭并重开 Loon VPN、退出并重进 Fitness，确保新配置生效。主订阅：`https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Loon/DualSubs.Fitness.AI.plugin`。

以下 V2.0.1 兼容修改为历史描述；当前 **不启用** hls.itunes.apple.com 的 MITM。原 V2.0.0 完整说明见 [固定提交](https://github.com/wohaosha2023/DualSubs-AppleAI/blob/bb879c9860243f78e10102ef4201c4bc655d7c42/Docs/FITNESS_ISOLATED.md)。

## V2.0.1 修复

V2.0.0 实机反馈：播放正常，但只显示英文；私有日志未收到 master/playlist/vtt 阶段日志。旧版 DualSubs 的 Fitness 主清单候选包含 `hls.itunes.apple.com`，V2.0.0 将其排除。V2.0.1 仅恢复该候选域的 MITM，脚本只匹配 GET `/WebObjects/(MZPlay|MZPlayLocal).woa/hls/workout/playlist.m3u8`，继续排除实际观察到的音视频共享 CDN `hls-svod.itunes.apple.com`，不新增音视频请求脚本，不改变 AI、虚拟字幕代理、上传限时或本地存储。由于 Loon 的 MITM 按域名生效，若其他课程使用 hls 域承载音视频，其 TLS 也可能被解密；因此不承诺绝对隔离或实机恢复翻译。缺失日志也可能因上传未开启或失败。保留 [V2.0.0 严格隔离版固定链接](https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/bb879c9860243f78e10102ef4201c4bc655d7c42/Loon/DualSubs.Fitness.AI.plugin)。

## 架构

1. MITM Fitness 候选播放控制入口 `play.itunes.apple.com`、`play-edge.itunes.apple.com`、`play-cdn.itunes.apple.com`、`play-edge-cdn.itunes.apple.com`、`hls.itunes.apple.com` 与设备内虚拟字幕域 `fitness-subtitles.invalid`。显式排除已观察到的音视频共享 CDN `hls-svod.itunes.apple.com`。应停用其它旧字幕插件和重叠 MITM 配置；该排除可能影响其它使用相同 CDN 的插件。
2. 仅对 `/WebObjects/(MZPlay|MZPlayLocal).woa/hls/workout/playlist.m3u8` 的控制响应检查 HLS 主清单。如果有可识别的原生英文 WebVTT 字幕轨道，只替换其 SUBTITLES URI，不添加轨道，不改原生视频/音频地址、语言、编码、时间或 DRM。若控制入口发生到允许的 Apple CDN 清单重定向，最多 1.5 秒直接读取；仅在安全方案中合成清单、把相对地址解析成原本等价的绝对地址，否则保持原始重定向。任何未经验证的其他重定向保持原样。
3. 虚拟域名用 Loon Host 映射到文档保留地址 192.0.2.1，并用本地 HTTPS request script 合成响应，不依赖实际外部服务器。验证每个嵌入的原始签名 URL：只允许准确的两个 Apple CDN 主机、itunes-assets 路径及明确字幕清单/ WebVTT 后缀；禁止任意代理、跨主机重定向、凭据转发、证书校验绕过。原始 URI 自包含在本地虚拟请求中；不写本地映射表、不上传原始 URL。
4. 字幕清单通过 Loon HTTP 客户端直接读取，只将完整 WebVTT 片转至虚拟域；保留全部清单时间、顺序和标签，不处理带加密、字节范围、初始化映射、LL-HLS 等复杂格式的清单。源请求失败或不支持时返回 307 到原始 Apple 字幕 URL；在被排除的 CDN 上，播放器自行取原英文字幕。对于有效 VTT，仍使用 V1.0.0 的 AI 小批次算法、相同中英双语显示；非文本字节全部校验，部分失败保留原英文。
5. 单片原生取流最多 1.8 秒，AI 最多 5 秒，组合处理总目标 5.3 秒、5.4 秒硬回退；字幕清单 2.3 秒、控制清单 2.2 秒回退。直接上传日志最多额外等待 1.1 秒；失败丢弃、不重试、不缓存。依赖 Loon 正常执行和调度。深度探测默认关闭；开启后只执行独立 DNS/HEAD 探测，不拦截实际媒体。
6. 日志标记 master/playlist/vtt 的 routed、translated、original、source-fallback、结构校验或其它脱敏状态；私有仓库分析器聚合分流、分片数和翻译数。不包含字幕正文、原始 URL、HTTP 原始头值或密钥。不增加任何设备本地缓存或持久化存储。

## 使用

直接更新原有订阅，确保其它重复 Apple One、DualSubs 和 iRingo 插件处于停用状态。退出当前课程后重新进入（避免上一版已建立的 HLS 会话），选择原生英文字幕，并保持原有 AI Key、模型和 GitHub 直传设置。新增 Apple 原生字幕源策略默认 Current；如 Apple CDN 在当前策略不可达，可改为合适的用户已有策略。

## 重要限制

- 现有真实日志证实字幕、共享媒体清单和音视频资源都曾命中 hls-svod，但尚未捕获实际 Fitness 主清单的控制入口。V2.0.1 使用已知候选控制域和精确路径；若 Fitness 直接用被排除 CDN 请求主清单、接口格式不同、原生字幕是其他格式，**不会恢复共享 CDN 的 MITM来强制翻译**，保持原播放，可能仅出现英文。master 日志缺失需要区分入口未命中和上传失败。
- 控制域仍需 MITM 来识别清单；已观察到的 hls-svod 音视频 CDN 不被本插件正向 MITM；hls 的 TLS 可能仍被解密。其他 Loon 配置可能覆盖排除，其他课程或服务可能采用不同端点。不能据此保证全部播放请求都没有 MITM。
- 虚拟 HTTPS 域和 Host 规则基于 Loon 官方文档，尚未经过该 iPhone 的实机测试；如果播放器不接受虚拟域或 Loon 无法在虚拟域合成响应，字幕可能无法出现或影响播放。关闭插件会恢复原版英文播放；无需在音视频 CDN 自动恢复旧 MITM。
- 63 项离线模拟测试覆盖 URI 严格验证、相对 URL 重定位、时间轴保留、失败回退、日志脱敏和无持久化，不等同实机成功。
- 历史 V1.0.3 固定链接：`https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/9c8a68f79a48512c38408d54467f598ac4704af1/Loon/DualSubs.Fitness.AI.plugin`（曾发生卡顿，仅供历史参考，不建议与 V2 同时启用）。
