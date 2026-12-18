import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {deepScript,selfTest} from "./build-debug.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const write=(p,s)=>{const f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const dir="Scripts/Fitness/v201/";
const base="https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/"+dir;
const codes="FITNESS_ISOLATED_MASTER FITNESS_ISOLATED_PLAYLIST FITNESS_ISOLATED_VTT";
let remote=read("src/debug/remote.js");
for(const [a,b] of [
 ['version:"6.1.7-candidate"','version:"2.0.1-fitness"'],
 ['const diagnosticCodes=new Set("','const diagnosticCodes=new Set("'+codes+' '],
 ['|conditional|uriLine|discontinuity)=','|conditional|uriLine|discontinuity|tracks|english|rewritten|rebased)='],
 ['const safeArgs={};','const safeArgs={};if(source==="fitness-isolated-vtt")safeArgs.AppleAIMode="AI";'],
 ['}else if(host==="api.siliconflow.cn")','}else if(host==="fitness-subtitles.invalid"){service="fitness-local";safeHost=host;}else if(host==="api.siliconflow.cn")'],
 ['  return report;','  if(active&&extra.isolation)report.isolation=extra.isolation;\n  return report;'],
 ['const budget=manual?12000:deepHTTP?1200:accelerated?1800:3500,getTimeout=manual?5000:deepHTTP?650:1400,putTimeout=manual?6000:deepHTTP?850:accelerated?1600:1800;','const isolated=source.startsWith("fitness-isolated-");\n const budget=manual?12000:deepHTTP?1200:isolated?1100:accelerated?1800:3500,getTimeout=manual?5000:deepHTTP?650:isolated?1000:1400,putTimeout=manual?6000:deepHTTP?850:isolated?1000:accelerated?1600:1800;']
]){
 if(remote.split(a).length!==2)throw new Error("Diagnostic helper changed: "+a);
 remote=remote.replace(a,b);
}
const helper=read("src/debug/deep-common.js")+"\n"+remote;
const pure=read("src/fitness/isolated-hls.js"),run=read("src/fitness/isolated-run.js");
const direct=read("src/fitness/direct-vtt-v100.js").split("async function fitnessDirectRun(")[0];
const fastSource=read("src/fitness/fast-translate.js");
const fast=fastSource.replace("const budget=5000,deadline=started+budget;","const budget=Math.max(0,Math.min(5000,Number(config.budget)||0)),deadline=started+budget;");
if(fast===fastSource)throw new Error("Fitness budget patch missing");
write(dir+"master.js",helper+"\n"+pure+"\n"+run+'\nfitnessIsolatedMaster($done,console,$httpClient).catch(()=>$done({}));\n');
write(dir+"virtual.js",helper+"\n"+pure+"\n"+direct+"\n"+fast+"\n"+run+'\nfitnessIsolatedVirtual($done,console,$httpClient).catch(()=>{const route=fitnessDecodeLocal(String($request?.url||""));$done(route?fitnessRedirect(route.upstream):fitnessSynthetic(400,{"Content-Type":"text/plain"},"Invalid subtitle route"));});\n');
write(dir+"self-test.js",selfTest(helper));
for(const [file,mode] of [["deep-probe","probe"],["deep-network","network"]])write(dir+file+".js",deepScript(helper,read("src/debug/deep-main.js"),mode));
const ref=n=>"$"+"{"+n+"}";
const diagnostics=["AppleOneDeepTrace","AppleOneDebugUpload","AppleOneDebugRepo","AppleOneDebugToken"];
const args=ns=>[...ns,...diagnostics].map(ref).join(", ");
const script=(trigger,file,tag,timeout,ns=[],opts="")=>trigger+' then script("'+base+file+'.js", {'+args(ns)+'}) with tag='+JSON.stringify(tag)+', timeout='+timeout+opts;
const match=p=>ref("url")+" ~= /"+p+"/i";
const master=String.raw`^https?:\/\/(?:play(?:-edge)?(?:-cdn)?|hls)\.itunes\.apple\.com\/WebObjects\/(?:MZPlay|MZPlayLocal)\.woa\/hls\/workout\/playlist\.m3u8(?:[?#].*)?$`;
const local=String.raw`^https?:\/\/fitness-subtitles\.invalid(?:\/|$)`;
const get=ref("request.method")+' == "GET"';
const optional=", enable="+ref("AppleOneDeepTrace");
const lines=[
 "#!name = Fitness+ AI 中文字幕（独立字幕通道）",
 "#!desc = 实验性独立字幕通道：仅改写 Fitness 播放控制入口的原生英文字幕 URI，已观察的音视频 CDN hls-svod 不参与 MITM；hls 域仅匹配 Fitness 控制脚本，但可能承载其他媒体。字幕取流失败回原始英文；AI 把字幕文本发送至硅基流动。可直接上传脱敏诊断，无缓存。若控制入口未命中则不翻译。",
 "#!homepage = https://github.com/wohaosha2023/DualSubs-AppleAI",
 "#!tag = Fitness+",
 "#!system = iOS,iPadOS",
 "#!date = 2026-12-18",
 "#!version = 2.0.1-fitness",
 "",
 "[Argument]",
 'AppleAIKey = input,"",tag=[AI] 硅基流动 API Key,desc=仅在 Loon 本地填写；请勿分享或提交。',
 'AppleAIModel = input,"Qwen/Qwen3-8B",tag=[AI] 模型 ID,desc=选择可用的低延迟模型。',
 'AppleAIRoute = input,"DIRECT",tag=[AI] API 网络策略,desc=DIRECT 直连；Current 当前路由；或指定策略组。',
 'AppleOneSourceRoute = input,"Current",tag=[字幕] Apple 原生字幕取流策略,desc=Current 当前路由；DIRECT 直连；也可指定策略组。',
 'Languages[1] = select,"ZH","ZH-HANS","ZH-HANT","ZH-HK","ZH-TW",tag=[字幕] 中文语言,desc=设置 AI 翻译语言。',
 'Position = select,"Reverse","Forward",tag=[字幕] 英文位置,desc=Reverse 中文在上；Forward 中文在下。',
 'ShowOnly = switch,false,tag=[字幕] 只显示中文,desc=翻译失败仍显示英文。',
 'AppleOneDebugUpload = switch,false,tag=[调试] 自动上传 GitHub,desc=仅上传脱敏信息至私有日志仓库；失败直接丢弃。',
 'AppleOneDebugRepo = input,"wohaosha2023/DualSubs-AppleAI-Logs",tag=[调试] 私有日志仓库,desc=owner/repo。',
 'AppleOneDebugToken = input,"",tag=[调试] GitHub Fine-grained Token,desc=仅授予日志仓库 Contents 读写权限；不要分享。',
 'AppleOneDeepTrace = switch,false,tag=[调试] 独立 CDN 探测,desc=默认关闭；只在定时或网络变化执行独立探测，不拦截媒体。',
 "",
 "[Host]",
 "fitness-subtitles.invalid = 192.0.2.1",
 "",
 "[Rule]",
 "DOMAIN,fitness-subtitles.invalid,DIRECT",
 "",
 "[Script]",
 script("generic","self-test","Fitness GitHub 上传自检",20),
 script("response if "+get+" && "+match(master),"master","Fitness 控制入口字幕轨道分流",5,["AppleOneSourceRoute"],", requires_body=true"),
 script("request if "+match(local),"virtual","Fitness 本地独立字幕代理与 AI",9,["AppleAIKey","AppleAIModel","AppleAIRoute","AppleOneSourceRoute","Languages[1]","Position","ShowOnly"],", requires_body=false"),
 script('cron "* * * * *"',"deep-probe","Fitness 独立 CDN 探测",10,[],optional),
 script("network-changed","deep-network","Fitness 网络变化",6,[],optional),
 "",
 "[MITM]",
 "hostname = play.itunes.apple.com, play-edge.itunes.apple.com, play-cdn.itunes.apple.com, play-edge-cdn.itunes.apple.com, fitness-subtitles.invalid, hls.itunes.apple.com, -hls-svod.itunes.apple.com",
 ""
];
write("Tests/fixtures/fitness-v201.plugin",lines.join("\n"));
