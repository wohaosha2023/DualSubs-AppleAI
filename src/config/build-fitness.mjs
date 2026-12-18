// Preserve original V1.0.0 routing/scripts; scope AliDNS to the two HLS CDN hosts.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const original=fs.readFileSync(path.join(root,"Tests/fixtures/fitness-v100.plugin"),"utf8");
if(!original.includes("#!version = 1.0.0-fitness"))throw new Error("Unexpected v100 fixture");
const restored=original.replace("#!version = 1.0.0-fitness","#!version = 2.0.7-fitness")
 .replace("可选直接上传脱敏诊断至私有 GitHub。","可选直接上传脱敏诊断至私有 GitHub。V2.0.7：仅指定阿里 DNS 给两条 HLS CDN 域名；原版字幕与日志不变。")
 .replace("\n[MITM]\n",'\n[Host]\nhls.itunes.apple.com = server:"223.5.5.5,223.6.6.6"\nhls-svod.itunes.apple.com = server:"223.5.5.5,223.6.6.6"\n\n[MITM]\n');
fs.writeFileSync(path.join(root,"Loon/DualSubs.Fitness.AI.plugin"),restored);
