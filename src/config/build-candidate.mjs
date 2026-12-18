import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const base=fs.readFileSync(path.join(root,"Loon/DualSubs.AppleAI.plugin"),"utf8");
const releaseBase="https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main";

function injectAfterHeader(text,header,content){
  const marker=`${header}\n`;
  const at=text.indexOf(marker);
  if(at<0)throw new Error(`Missing section ${header}`);
  return text.slice(0,at+marker.length)+content.trim()+"\n"+text.slice(at+marker.length);
}

function patchIRingoBundle(name){
  const input=fs.readFileSync(path.join(root,`vendor/NSRingo-TV-v3.4.4/${name}.bundle.js`),"utf8");
  const marker=/([A-Za-z_$][\w$]*)\.logLevel=M\.LogLevel;/;
  if(!marker.test(input))throw new Error(`Unexpected iRingo ${name} bundle`);
  const output=input.replace(marker,(_,logger)=>`M.ThirdParty=M.iRingoThirdParty??M.ThirdParty;M.isWorkaroundSSLPinning=M.iRingoWorkaroundSSLPinning??M.isWorkaroundSSLPinning;${logger}.logLevel=M.iRingoLogLevel??M.LogLevel;`);
  fs.writeFileSync(path.join(root,`Scripts/AppleOne.iRingo.${name}.v344.js`),output);
}

patchIRingoBundle("request");
patchIRingoBundle("response");

const legacyMoviePath="Scripts/Translate.AppleAI.Movie.v56.bundle.js";
const candidateMoviePath="Scripts/Translate.AppleOne.Movie.v610.bundle.js";
const legacyMovie=fs.readFileSync(path.join(root,legacyMoviePath),"utf8");
const movieDispatch="if(AppleAIConfig.mode!=='Google')return AppleAITranslate(n,s,r,AppleAIConfig,AppleAIRequest,t.log);";
if(legacyMovie.split(movieDispatch).length!==2)throw new Error("Unexpected movie dispatch");
const guardedMovie=legacyMovie.replace(movieDispatch,`if(appleOneUseBulkFallback(AppleAIConfig.mode,globalThis.$argument?.AppleAIV6GoogleFallback,n)){e="Google";t.log("[AppleOne] FULL_TRACK_GOOGLE cues="+n.length);}else ${movieDispatch}`);
const fallbackSource=fs.readFileSync(path.join(root,"src/apple-tv/legacy-movie-fallback.js"),"utf8");
fs.writeFileSync(path.join(root,candidateMoviePath),guardedMovie+"\n"+fallbackSource);

let plugin=base
  .replace("#!name = DualSubs AppleAI V6.0.6 (Rollback to 6.0.4)","#!name = Apple One Unified V6.1.7 Candidate")
  .replace("#!version = 6.0.6","#!version = 6.1.7-candidate")
  .replace(/^#!desc = .*$/m,()=>"#!desc = 整合 iRingo TV v3.4.4 与 DualSubs AppleAI；网络直连和 DNS 独立配置；续播修复仍为实验。仅启用本字幕插件，不同时启用旧 iRingo TV 或 V6.0.6。\\n字幕文本在 AI 模式发送至硅基流动，启用 Google 补译时发送未翻译文本至 Google。")
  .replace(/^#!date = .*$/m,"#!date = 2026-12-18")
  .replace(/^AppleAIV6Split = .*$/m,l=>l.replace("关闭恢复 V5.7 电影处理方式。","关闭使用整轨电影翻译；大字幕可由 Google 保底。"))
  .replace(/^AppleAIMovieMode = .*$/m,l=>l.replace("AI 为限时 AI 翻译，失败保留英文。","AI 优先；开启 Google 补译时可回退 Google，失败仍保留英文。"))
  .replaceAll(`https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/${legacyMoviePath}`,`${releaseBase}/${candidateMoviePath}`)
  .replaceAll("{AppleAIRoute},{AppleAIMovieMode}]","{AppleAIRoute},{AppleAIMovieMode},{AppleAIV6GoogleFallback}]")
  .replace("仅电影 AI 分片模式生效。AI 未完成的字幕发送至 Google 补译（默认开启）；关闭仅使用 AI，失败保留英文。Google 译文独立缓存。","电影 AI 分片漏翻或收到整片字幕时发送字幕文本至 Google 保底。关闭后仅使用 AI，失败保留英文。")
  .replaceAll("https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/Scripts/AppleAI.Movie.Window.v604.js",`${releaseBase}/Scripts/AppleAI.Movie.Window.v610.js`);

plugin=injectAfterHeader(plugin,"[Argument]",`
iRingoThirdParty = switch,true,tag=[iRingo] 第三方 App 关联,desc=兼容旧 ThirdParty；仅传给 iRingo TV 模块。
iRingoWorkaroundSSLPinning = switch,true,tag=[iRingo] 播放域名兼容,desc=兼容旧 isWorkaroundSSLPinning；不新增证书固定规避范围。
iRingoLogLevel = select,"WARN","OFF","ERROR","INFO","DEBUG","ALL",tag=[iRingo] 日志等级,desc=与 DualSubs LogLevel 分离；旧持久化值仍作为回退。
AppleOneMasterRefresh = switch,false,tag=[实验] 续播 Master 条件缓存刷新,desc=默认关闭；仅移除 Master 请求的 ETag/Last-Modified 条件并请求 no-cache，不改 URL、DRM 或授权。
`);

plugin=injectAfterHeader(plugin,"[Rewrite]",`
^https?:\\/\\/play-cdn\\.itunes\\.apple\\.com header https://play.itunes.apple.com
^https?:\\/\\/play-edge-cdn\\.itunes\\.apple\\.com header https://play-edge.itunes.apple.com
`);
plugin=injectAfterHeader(plugin,"[Script]",`
http-request ^https?:\\/\\/uts-api\\.itunes\\.apple\\.com\\/uts\\/(v1|v2|v3)\\/ script-path=${releaseBase}/Scripts/AppleOne.iRingo.request.v344.js, requires-body=1, tag=AppleOne.iRingo.uts.request, argument=[{iRingoThirdParty},{iRingoWorkaroundSSLPinning},{iRingoLogLevel}]
http-response ^https?:\\/\\/uts-api\\.itunes\\.apple\\.com\\/uts\\/(v1|v2|v3)\\/ script-path=${releaseBase}/Scripts/AppleOne.iRingo.response.v344.js, requires-body=1, tag=AppleOne.iRingo.uts.response, argument=[{iRingoThirdParty},{iRingoWorkaroundSSLPinning},{iRingoLogLevel}]
http-request ^https?:\\/\\/umc-tempo-api\\.apple\\.com\\/(v1|v2|v3)\\/ script-path=${releaseBase}/Scripts/AppleOne.iRingo.request.v344.js, requires-body=1, tag=AppleOne.iRingo.umc.request, argument=[{iRingoThirdParty},{iRingoWorkaroundSSLPinning},{iRingoLogLevel}]
http-request ^https?:\\/\\/(play|play-edge|play-edge-cdn|hls)\\.itunes\\.apple\\.com\\/WebObjects\\/(MZPlay|MZPlayLocal)\\.woa\\/hls\\/(subscription\\/)?playlist\\.m3u8 script-path=${releaseBase}/src/apple-tv/master-request.js, tag=AppleOne.Master.Request, argument=[{AppleOneMasterRefresh}]
`);

plugin=plugin.replace("hostname = ","hostname = uts-api.itunes.apple.com, umc-tempo-api.apple.com, play-cdn.itunes.apple.com, ");
const {debugSources,fitnessExternalSources,debugDir,instrument,patchPlugin,selfTest,mediaError,patchFitnessTranslation,deepScript}=await import("./build-debug.mjs");
const debugHelper=fs.readFileSync(path.join(root,"src/debug/deep-common.js"),"utf8")+"\n"+fs.readFileSync(path.join(root,"src/debug/remote.js"),"utf8");
const deepMain=fs.readFileSync(path.join(root,"src/debug/deep-main.js"),"utf8");
fs.mkdirSync(path.join(root,debugDir),{recursive:true});
const fitnessFast=fs.readFileSync(path.join(root,"src/fitness/fast-translate.js"),"utf8");
for(const [source,name] of Object.entries(debugSources)){
 let code=fs.readFileSync(path.join(root,source),"utf8");
 if(name==="fitness-translate")code=patchFitnessTranslation(code,fitnessFast);
 fs.writeFileSync(path.join(root,debugDir,name+".js"),instrument(code,name,debugHelper));
}
for(const [name,source] of Object.entries(fitnessExternalSources))fs.writeFileSync(path.join(root,debugDir,name+".js"),instrument(fs.readFileSync(path.join(root,source),"utf8"),name,debugHelper));
fs.writeFileSync(path.join(root,debugDir,"self-test.js"),selfTest(debugHelper));
fs.writeFileSync(path.join(root,debugDir,"apple-media-error.js"),mediaError(debugHelper));
for(const [name,mode] of Object.entries({"deep-request":"request","deep-response":"headers","deep-playlist":"playlist","deep-probe":"probe","deep-network":"network"}))
 fs.writeFileSync(path.join(root,debugDir,name+".js"),deepScript(debugHelper,deepMain,mode));
fs.writeFileSync(path.join(root,"Loon/DualSubs.AppleOne.Candidate.plugin"),patchPlugin(plugin));

