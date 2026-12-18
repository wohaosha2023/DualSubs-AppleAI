// Restore the exact original V1.0.0 subscription; no DNS overrides or later experiments.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const original=fs.readFileSync(path.join(root,"Tests/fixtures/fitness-v100.plugin"),"utf8");
if(!original.includes("#!version = 1.0.0-fitness"))throw new Error("Unexpected v100 fixture");
fs.writeFileSync(path.join(root,"Loon/DualSubs.Fitness.AI.plugin"),original);
// Keep the original mobile subscription byte-identical; permit tvOS for a separate trial profile.
const tvOS=original
 .replace("#!name = Fitness+ AI 中文字幕（播放优先）","#!name = Fitness+ AI 中文字幕（tvOS 测试）")
 .replace("#!system = iOS,iPadOS","#!system = iOS,iPadOS,tvOS");
fs.writeFileSync(path.join(root,"Loon/DualSubs.Fitness.AI.tvOS.plugin"),tvOS);
