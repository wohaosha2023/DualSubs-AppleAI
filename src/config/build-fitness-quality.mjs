// Preserve the original v100 translation and MITM; only add quality diagnostics.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const write=(p,s)=>{const f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const original=read("Tests/fixtures/fitness-v100.plugin");
if(!original.includes("#!version = 1.0.0-fitness"))throw new Error("Unexpected v100 fixture");
const arg='AppleOneQualityTrace = switch,true,tag=[调试] 画质与 CDN 只读检测,desc=只在自动上传开启且深度诊断关闭时生效；不读取音视频分片，清单上传限时。';
const ref=n=>"$"+"{"+n+"}";
const args=["AppleOneQualityTrace","AppleOneDeepTrace","AppleOneDebugUpload","AppleOneDebugRepo","AppleOneDebugToken"].map(ref).join(", ");
const base="https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Scripts/Fitness/quality205/";
const enabled=ref("AppleOneQualityTrace");
const cond=enabled+" == true && "+ref("AppleOneDebugUpload")+" == true && "+ref("AppleOneDeepTrace")+" == false";
const pattern=String.raw`^https?:\/\/hls(?:-svod)?\.itunes\.apple\.com\/[^?#]+\.m3u8(?:[?#].*)?$`;
const playlist='response if '+cond+' && '+ref("request.method")+' == "GET" && '+ref("response.status")+' == 200 && '+ref("url")+' ~= /'+pattern+'/i then script("'+base+'playlist.js", {'+args+'}) with tag="Fitness 画质清单只读诊断", timeout=2, enable='+enabled+', requires_body=true';
const cron='cron "*/3 * * * *" then script("'+base+'probe.js", {'+args+'}) with tag="Fitness CDN 独立延迟探测", timeout=7, enable='+enabled;
const updated=original.replace("#!version = 1.0.0-fitness","#!version = 2.0.5-fitness").replace("可选直接上传脱敏诊断至私有 GitHub。","可选直接上传脱敏诊断至私有 GitHub。画质只读诊断 V2.0.5：清单码率与 CDN 独立探测，不读取音视频分片。")
 .replace("\n[Script]\n","\n"+arg+"\n\n[Script]\n")
 .replace("\n[MITM]\n","\n"+playlist+"\n"+cron+"\n\n[MITM]\n");
write("Tests/fixtures/fitness-v205.plugin",updated);
const pure=read("src/debug/deep-common.js")+"\n"+read("src/fitness/quality.js");
for(const mode of ["playlist","probe"])write("Scripts/Fitness/quality205/"+mode+".js",pure+"\nfqRun("+JSON.stringify(mode)+",$httpClient,$done);\n");
