export const debugSources={
 "Scripts/AppleOne.iRingo.request.v344.js":"iringo-request",
 "Scripts/AppleOne.iRingo.response.v344.js":"iringo-response",
 "src/apple-tv/master-request.js":"master-request",
 "Scripts/AppleAI.Movie.Window.v610.js":"movie-window",
 "Scripts/Translate.AppleOne.Movie.v610.bundle.js":"movie-translate",
 "Scripts/Translate.AppleAI.v54.bundle.js":"fitness-translate"
};
const baseURL="https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/";
export const debugDir="Scripts/Debug/v613/";
const names=["AppleOneDebugUpload","AppleOneDebugRepo","AppleOneDebugToken"];
const refs=names.map(n=>"$"+"{"+n+"}").join(", ");
export function instrument(source,name,helper){
 // Capture sanitized arguments in local scope rather than editing or trusting a mutable global.
 const code=source.replaceAll("globalThis.$httpClient","$httpClient").replaceAll("globalThis.$argument","$argument");
 return helper+"\n;((__debug)=>{let $argument=__debug.argument;const $done=__debug.done,console=__debug.console,$httpClient=__debug.http;try{\n"+code+"\n}catch(e){__debug.exception(e);}})(appleOneDebugWrap("+JSON.stringify(name)+",$done,console,$httpClient));\n";
}
export function selfTest(helper){
 return helper+'\nappleOneDebugWrap("self-test",$done,console,$httpClient).done({});\n';
}
export function patchPlugin(plugin){
 const options='AppleOneDebugUpload = switch,false,tag=[调试] 自动上传 GitHub,desc=仅上传至私有仓库；失败不保存本地或重试。\nAppleOneDebugRepo = input,"wohaosha2023/DualSubs-AppleAI-Logs",tag=[调试] 私有日志仓库,desc=owner/repo，必须为私有仓库。\nAppleOneDebugToken = input,"",tag=[调试] GitHub Fine-grained Token,desc=只授予日志仓库 Contents 读写权限；不要分享或提交 Token。\n';
 plugin=plugin.replace("[Argument]\n","[Argument]\n"+options);
 const manual='generic then script("'+baseURL+debugDir+'self-test.js", {'+refs+'}) with tag="AppleOne GitHub 上传自检", timeout=20, img_url="checkmark.shield.system"';
 plugin=plugin.replace("[Script]\n","[Script]\n"+manual+"\n");
 return plugin.split("\n").map(line=>{
  const p=Object.keys(debugSources).find(p=>line.includes(baseURL+p));if(!p)return line;
  const url=baseURL+debugDir+debugSources[p]+".js";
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
