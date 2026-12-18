export const debugSources={
 "Scripts/AppleOne.iRingo.request.v344.js":"iringo-request",
 "Scripts/AppleOne.iRingo.response.v344.js":"iringo-response",
 "src/apple-tv/master-request.js":"master-request",
 "Scripts/AppleAI.Movie.Window.v610.js":"movie-window",
 "Scripts/Translate.AppleOne.Movie.v610.bundle.js":"movie-translate",
 "Scripts/Translate.AppleAI.v54.bundle.js":"fitness-translate"
};
const baseURL="https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/";
export const debugDir="Scripts/Debug/v617/";
export const fitnessExternalSources={
 "fitness-master-manifest":"vendor/DualSubs-Universal-v1.8.3/Manifest.response.bundle.js",
 "fitness-subtitle-manifest":"vendor/DualSubs-Universal-v1.8.3/Manifest.response.bundle.js",
 "fitness-composite":"vendor/DualSubs-Universal-v1.8.3/Composite.Subtitles.response.bundle.js"
};
const names=["AppleOneDeepTrace","AppleOneDebugUpload","AppleOneDebugRepo","AppleOneDebugToken"];
const refs=names.map(n=>"$"+"{"+n+"}").join(", ");
export function patchFitnessTranslation(source,fast){
 const needle="if(AppleAIConfig.mode!=='Google')return AppleAITranslate(n,s,r,AppleAIConfig,AppleAIRequest,t.log);";
 if(source.split(needle).length!==2)throw new Error("Fitness translation dispatch changed");
 return source.replace(needle,"if(AppleAIConfig.mode==='AI')return AppleAIFitnessTranslate(n,s,r,AppleAIConfig,AppleAIRequest,t.log);"+needle)+"\n"+fast;
}
export function instrument(source,name,helper){
 // Capture sanitized arguments in local scope rather than editing or trusting a mutable global.
 const code=source.replaceAll("globalThis.$httpClient","$httpClient").replaceAll("globalThis.$argument","$argument");
 return helper+"\n;((__debug)=>{let $argument=__debug.argument;const $done=__debug.done,console=__debug.console,$httpClient=__debug.http;try{\n"+code+"\n}catch(e){__debug.exception(e);}})(appleOneDebugWrap("+JSON.stringify(name)+",$done,console,$httpClient));\n";
}
export function selfTest(helper){
 return helper+'\nappleOneDebugWrap("self-test",$done,console,$httpClient).done({});\n';
}
export function mediaError(helper){
 return helper+'\nappleOneDebugWrap("apple-media-error",$done,console,$httpClient).done({});\n';
}
export function deepScript(helper,main,mode){
 return helper+"\n"+main+"\ntry{appleOneDeepMain("+JSON.stringify(mode)+",$done,console,$httpClient,typeof $dns===\"undefined\"?undefined:$dns);}catch(_){$done({});}\n";
}
export function patchPlugin(plugin){
 const options='AppleOneDeepTrace = switch,false,tag=[调试] Fitness 深度网络诊断,desc=同时开启自动上传 GitHub 才生效；共享 Apple CDN 请求响应抽样和每分钟探测，排查后关闭。\nAppleOneDebugUpload = switch,false,tag=[调试] 自动上传 GitHub,desc=仅上传至私有仓库；失败不保存本地或重试。\nAppleOneDebugRepo = input,"wohaosha2023/DualSubs-AppleAI-Logs",tag=[调试] 私有日志仓库,desc=owner/repo，必须为私有仓库。\nAppleOneDebugToken = input,"",tag=[调试] GitHub Fine-grained Token,desc=只授予日志仓库 Contents 读写权限；不要分享或提交 Token。\n';
 plugin=plugin.replace("[Argument]\n","[Argument]\n"+options);
 const manual='generic then script("'+baseURL+debugDir+'self-test.js", {'+refs+'}) with tag="AppleOne GitHub 上传自检", timeout=20, img_url="checkmark.shield.system"';
 plugin=plugin.replace("[Script]\n","[Script]\n"+manual+"\n");
 // Observe only HTTP error headers for recognizable media extensions on existing MITM Apple CDN hosts.
 // Never request media bodies or add an MITM hostname. Normal 200/206 media does not run this script.
 const failures=[400,401,403,404,408,410,416,425,429,451,500,502,503,504].map(n=>"${response.status} == "+n).join(" || ");
 const mediaPattern=String.raw`^https?:\/\/(?:hls(?:-svod)?\.itunes\.apple\.com|vod-[a-z0-9-]+\.tv\.apple\.com)\/[^?#]+\.(?:m4s|mp4|m4v|m4a|aac|ts|cmfv|cmfa)(?:[?#].*)?$`;
 const cdnPattern=String.raw`^https?:\/\/(?:(?:hls(?:-svod)?\.itunes\.apple\.com|vod-[a-z0-9-]+\.tv\.apple\.com)\/(?:itunes-assets\/[^?#]*|[^?#]+\.(?:m3u8|webvtt|vtt|m4s|mp4|m4v|m4a|aac|ts|cmfv|cmfa|m4f|mov))|(?:play(?:-edge)?(?:-cdn)?)\.itunes\.apple\.com\/WebObjects\/(?:MZPlay|MZPlayLocal)\.woa\/hls\/workout\/[^?#]+)(?:[?#].*)?$`;
 const playlistPattern=String.raw`^https?:\/\/(?:(?:hls(?:-svod)?\.itunes\.apple\.com|vod-[a-z0-9-]+\.tv\.apple\.com)\/[^?#]+|(?:play(?:-edge)?(?:-cdn)?)\.itunes\.apple\.com\/WebObjects\/(?:MZPlay|MZPlayLocal)\.woa\/hls\/workout\/[^?#]+)\.m3u8(?:[?#].*)?$`;
 const enabled='${AppleOneDeepTrace} == true && ${AppleOneDebugUpload} == true';
 const method='(${request.method} == "GET" || ${request.method} == "HEAD")';
 const deep=(trigger,file,tag,timeout,body=false)=>trigger+' then script("'+baseURL+debugDir+file+'.js", {'+refs+'}) with enable=${AppleOneDeepTrace}, tag='+JSON.stringify(tag)+', timeout='+timeout+', requires_body='+body;
 const request=deep('request if '+enabled+' && '+method+' && ${url} ~= /'+cdnPattern+'/i','deep-request','AppleOne Deep Request',4);
 const playlist=deep('response if '+enabled+' && '+method+' && ${url} ~= /'+playlistPattern+'/i && ${response.status} == 200 && ${response.header[\'Content-Type\']} ~= /mpegurl/i','deep-playlist','AppleOne Deep Playlist',5,true);
 const response=deep('response if '+enabled+' && '+method+' && ${url} ~= /'+cdnPattern+'/i','deep-response','AppleOne Deep Response Headers',4);
 const cron='cron "* * * * *" then script("'+baseURL+debugDir+'deep-probe.js", {'+refs+'}) with enable=${AppleOneDeepTrace}, tag="AppleOne Deep CDN Probe", timeout=10';
 const network='network-changed then script("'+baseURL+debugDir+'deep-network.js", {'+refs+'}) with enable=${AppleOneDeepTrace}, tag="AppleOne Deep Network Change", timeout=6';
 const media='response if ${AppleOneDeepTrace} == false && ${url} ~= /'+mediaPattern+'/i && ('+failures+') then script("'+baseURL+debugDir+'apple-media-error.js", {'+refs+'}) with enable=${AppleOneDebugUpload}, tag="AppleOne Media HTTP Error", timeout=5, requires_body=false';
 // Append after all existing rules; existing body-mutating scripts win and gain trace metadata.
 plugin=plugin.replace("[MITM]\n",[request,playlist,response,media,cron,network].join("\n")+"\n\n[MITM]\n");
 return plugin.split("\n").map(line=>{
  const p=Object.keys(debugSources).find(p=>line.includes(baseURL+p));
  const external=line.includes("DualSubs.Fitness.M3U8.Master.response")?"fitness-master-manifest":line.includes("DualSubs.Fitness.M3U8.Subtitles.response")?"fitness-subtitle-manifest":line.includes("DualSubs.Fitness.Composite.Subtitles.response")?"fitness-composite":null;
  if(!p&&!external)return line;
  const url=baseURL+debugDir+(p?debugSources[p]:external)+".js";
  if(line.includes(" then script(")){
   line=line.replace(baseURL+p,url);
   if(line.includes('", {'))line=line.replace(/\}\) with /,", "+refs+"}) with ");
   else line=line.replace(/"\) with /,'", {'+refs+'}) with ');
   line=line.replace(/timeout=(\d+)/,(_,n)=>"timeout="+(Number(n)+4));
   return line;
  }
  // Convert the instrumented legacy HTTP rules to Loon's documented v2 object-argument syntax.
  const m=line.match(/^http-(request|response)\s+(.+?)(?=\s+(?:requires-body|script-path)=)/);
  if(!m)throw new Error("Unsupported legacy diagnostic rule: "+p);
  const arg=line.match(/argument=\[(.*)\]$/);
  if(line.includes("argument=")&&!arg)throw new Error("Unexpected legacy arguments: "+p);
  const originalNames=arg?[...arg[1].matchAll(/\{([^{}]+)\}/g)].map(x=>x[1]):[];
  const parameters=[...originalNames,...names].map(n=>"$"+"{"+n+"}").join(", ");
  const tag=line.match(/(?:^|,\s*)tag=([^,]+)/)?.[1]?.trim();
  if(!tag)throw new Error("Missing diagnostic rule tag: "+p);
  const timeout=Number(line.match(/(?:^|,\s*)timeout=(\d+)/)?.[1]||10)+4;
  const body=/requires-body=(?:1|true)(?:,|\s|$)/.test(line);
  // Original regex strings already escape URL slashes. Preserve matching and case sensitivity.
  const pattern=m[2];
  return m[1]+' if ${url} ~= /'+pattern+'/ then script("'+url+'", {'+parameters+'}) with tag='+JSON.stringify(tag)+', timeout='+timeout+(body?', requires_body=true':'');
 }).join("\n");
}
