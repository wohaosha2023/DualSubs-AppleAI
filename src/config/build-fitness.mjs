import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {deepScript,selfTest} from "./build-debug.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const write=(p,s)=>{const f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const dir="Scripts/Fitness/v101/";
const base="https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/"+dir;
const codes="FITNESS_DIRECT_INPUT FITNESS_DIRECT_UNSUPPORTED FITNESS_DIRECT_EMPTY FITNESS_DIRECT_NATIVE_CHINESE FITNESS_DIRECT_FAIL_OPEN FITNESS_BOUNDARY_PLAN FITNESS_DUPLICATE_CHECK";
let remote=read("src/debug/remote.js");
for(const [a,b] of [
 ['version:"6.1.7-candidate"','version:"1.0.1-fitness"'],
 ['const fastAI=source==="fitness-translate"&&String(args.AppleAIMode)==="AI";','const fastAI=source==="fitness-translate";'],
 ['const diagnosticCodes=new Set("','const diagnosticCodes=new Set("'+codes+' '],
 ['const safeArgs={};','const safeArgs={};if(source==="fitness-translate")safeArgs.AppleAIMode="AI";'],
 ['|conditional|uriLine|discontinuity)=','|conditional|uriLine|discontinuity|removed|unique|edges|repeats)='],
 ['  return report;','  if(active&&extra.fitness)report.fitnessOverlap=extra.fitness;\n  return report;'],
 [' function reportSnapshot(phase,values){',' function referenceBody(){if(fastAI&&typeof originalBody==="string"&&typeof fitnessDirectDeduplicate==="function")try{return fitnessDirectDeduplicate(originalBody,fitnessDirectVTT(originalBody)).body;}catch(_){}return originalBody;}\n function fitnessChecks(next){const reference=referenceBody(),checks=structureChecks(reference,next);if(fastAI&&typeof fitnessDirectSkeleton==="function")checks.nonCueBytesPreserved=typeof next==="string"&&fitnessDirectSkeleton(reference)!==null&&fitnessDirectSkeleton(reference)===fitnessDirectSkeleton(next);return checks;}\n function reportSnapshot(phase,values){'],
 ['report.checks=returned?structureChecks(originalBody,r.body):{};','report.checks=returned?fitnessChecks(r.body):{};'],
 ['Object.values(structureChecks(originalBody,r.body))','Object.values(fitnessChecks(r.body))'],
 ['return {argument:filtered,done,console:wrappedConsole,http:wrappedHTTP,','return {argument:filtered,done,console:wrappedConsole,http:wrappedHTTP,fingerprint:active?(domain,value)=>appleOneDeepFingerprint(token,domain+"\\0"+value):undefined,']
]){
 if(remote.split(a).length!==2)throw new Error("Diagnostic helper changed: "+a);
 remote=remote.replace(a,b);
}
const helper=read("src/debug/deep-common.js")+"\n"+remote;
write(dir+"translate.js",helper+"\n"+read("src/fitness/boundary-translate.js")+"\n"+read("src/fitness/direct-vtt.js")+'\nfitnessDirectRun($done,console,$httpClient).catch(()=>$done({}));\n');
write(dir+"self-test.js",selfTest(helper));
for(const [file,mode] of [["deep-request","request"],["deep-response","headers"],["deep-playlist","playlist"],["deep-probe","probe"],["deep-network","network"]])write(dir+file+".js",deepScript(helper,read("src/debug/deep-main.js"),mode));
const ref=n=>"$"+"{"+n+"}";
const diagnostics=["AppleOneDeepTrace","AppleOneDebugUpload","AppleOneDebugRepo","AppleOneDebugToken"];
const args=ns=>[...ns,...diagnostics].map(ref).join(", ");
const script=(trigger,file,tag,timeout,ns=[],opts="")=>trigger+' then script("'+base+file+'.js", {'+args(ns)+'}) with tag='+JSON.stringify(tag)+', timeout='+timeout+opts;
const host=String.raw`^https?:\/\/hls(?:-svod)?\.itunes\.apple\.com\/`;
const vtt=host+String.raw`itunes-assets\/[^?#]+\.(?:webvtt|vtt)(?:[?#].*)?$`;
const cdn=host+String.raw`(?:itunes-assets\/[^?#]*|[^?#]+\.(?:m3u8|webvtt|vtt|m4s|mp4|m4v|m4a|aac|ts|cmfv|cmfa|m4f|mov))(?:[?#].*)?$`;
const playlist=host+String.raw`[^?#]+\.m3u8(?:[?#].*)?$`;
const match=p=>ref("url")+" ~= /"+p+"/i";
const get=ref("request.method")+' == "GET"';
const status=ref("response.status")+" == 200";
const methods='('+get+' || '+ref("request.method")+' == "HEAD")';
const deep=ref("AppleOneDeepTrace")+" == true && "+ref("AppleOneDebugUpload")+" == true";
const optional=", enable="+ref("AppleOneDeepTrace");
const lines=[
 "#!name = Fitness+ AI 中文字幕（播放优先）",
 "#!desc = 只翻译原生 WebVTT 字幕，首尾字幕独立翻译以降低跨片重复；不添加轨道、不修改播放清单或视频地址。Fitness 内选择英文字幕。AI 翻译发送字幕文本至硅基流动；可选直接上传脱敏诊断至私有 GitHub。",
 "#!homepage = https://github.com/wohaosha2023/DualSubs-AppleAI",
 "#!tag = Fitness+",
 "#!system = iOS,iPadOS",
 "#!date = 2026-12-18",
 "#!version = 1.0.1-fitness",
 "",
 "[Argument]",
 'AppleAIKey = input,"",tag=[AI] 硅基流动 API Key,desc=仅在 Loon 本地填写；请勿分享或提交。',
 'AppleAIModel = input,"Qwen/Qwen3-8B",tag=[AI] 模型 ID,desc=选择可用的低延迟模型。',
 'AppleAIRoute = input,"DIRECT",tag=[AI] API 网络策略,desc=DIRECT 直连；Current 当前路由；或指定策略组。',
 'Languages[1] = select,"ZH","ZH-HANS","ZH-HANT","ZH-HK","ZH-TW",tag=[字幕] 中文语言,desc=设置 AI 翻译语言。',
 'Position = select,"Reverse","Forward",tag=[字幕] 英文位置,desc=Reverse 中文在上；Forward 中文在下。',
 'ShowOnly = switch,false,tag=[字幕] 只显示中文,desc=翻译失败仍显示英文。',
 'AppleOneDebugUpload = switch,false,tag=[调试] 自动上传 GitHub,desc=仅上传脱敏信息至私有日志仓库；失败直接丢弃。',
 'AppleOneDebugRepo = input,"wohaosha2023/DualSubs-AppleAI-Logs",tag=[调试] 私有日志仓库,desc=owner/repo。',
 'AppleOneDebugToken = input,"",tag=[调试] GitHub Fine-grained Token,desc=仅授予日志仓库 Contents 读写权限；不要分享。',
 'AppleOneDeepTrace = switch,false,tag=[调试] 深度网络诊断,desc=默认关闭以优先保障播放；开启后增加共享 CDN 抽样与探测。',
 "",
 "[Script]",
 script("generic","self-test","Fitness GitHub 上传自检",20),
 script("response if "+get+" && "+status+" && "+match(vtt),"translate","Fitness 原生字幕 AI 翻译",10,["AppleAIKey","AppleAIModel","AppleAIRoute","Languages[1]","Position","ShowOnly"],", requires_body=true"),
 script("request if "+deep+" && "+methods+" && "+match(cdn),"deep-request","Fitness 深度请求抽样",4,[],optional+", requires_body=false"),
 script("response if "+deep+" && "+methods+" && "+status+" && "+match(playlist)+" && "+ref("response.header['Content-Type']")+" ~= /mpegurl/i","deep-playlist","Fitness 清单只读诊断",5,[],optional+", requires_body=true"),
 script("response if "+deep+" && "+methods+" && "+match(cdn),"deep-response","Fitness 深度响应抽样",4,[],optional+", requires_body=false"),
 script('cron "* * * * *"',"deep-probe","Fitness CDN 探测",10,[],optional),
 script("network-changed","deep-network","Fitness 网络变化",6,[],optional),
 "",
 "[MITM]",
 "hostname = hls.itunes.apple.com, hls-svod.itunes.apple.com",
 ""
];
write("Loon/DualSubs.Fitness.AI.plugin",lines.join("\n"));
