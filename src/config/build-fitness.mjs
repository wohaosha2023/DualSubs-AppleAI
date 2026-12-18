// Roll back to the original V1.0.0; only subscription display metadata changes.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const original=fs.readFileSync(path.join(root,"Tests/fixtures/fitness-v100.plugin"),"utf8");
if(!original.includes("#!version = 1.0.0-fitness"))throw new Error("Unexpected v100 fixture");
const restored=original.replace("#!version = 1.0.0-fitness","#!version = 2.0.6-fitness")
 .replace("可选直接上传脱敏诊断至私有 GitHub。","可选直接上传脱敏诊断至私有 GitHub。V2.0.6 回归 V1.0.0 原版；已移除画质清单诊断和 CDN 定时探测。");
fs.writeFileSync(path.join(root,"Loon/DualSubs.Fitness.AI.plugin"),restored);
