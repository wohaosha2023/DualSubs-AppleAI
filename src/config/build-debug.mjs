export const debugSources={
 "Scripts/AppleOne.iRingo.request.v344.js":"iringo-request",
 "Scripts/AppleOne.iRingo.response.v344.js":"iringo-response",
 "src/apple-tv/master-request.js":"master-request",
 "Scripts/AppleAI.Movie.Window.v610.js":"movie-window",
 "Scripts/Translate.AppleOne.Movie.v610.bundle.js":"movie-translate",
 "Scripts/Translate.AppleAI.v54.bundle.js":"fitness-translate"
};
const baseURL="https://raw.githubusercontent.com/wohaosha2023/DualSubs-AppleAI/main/";
export function instrument(source,name,helper){
 return helper+"\n;((__debug)=>{const $done=__debug.done,console=__debug.console,$httpClient=__debug.http;try{\n"+source.replaceAll("globalThis.$httpClient","$httpClient")+"\n}catch(e){__debug.exception(e);}})(appleOneDebugWrap("+JSON.stringify(name)+",$done,console,$httpClient));\n";
}
export function patchPlugin(plugin){
 const options='AppleOneDebugUpload = switch,false,tag=[调试] 自动上传 GitHub,desc=仅上传至私有仓库；失败不保存本地或重试。\nAppleOneDebugRepo = input,"wohaosha2023/DualSubs-AppleAI-Logs",tag=[调试] 私有日志仓库,desc=owner/repo，必须为私有仓库。\nAppleOneDebugToken = input,"",tag=[调试] GitHub Fine-grained Token,desc=只授予日志仓库 Contents 读写权限；不要分享或提交 Token。\n';
 plugin=plugin.replace("[Argument]\n","[Argument]\n"+options);
 const oldArgs="{AppleOneDebugUpload},{AppleOneDebugRepo},{AppleOneDebugToken}";
 const newArgs="$"+"{AppleOneDebugUpload}, $"+"{AppleOneDebugRepo}, $"+"{AppleOneDebugToken}";
 return plugin.split("\n").map(line=>{
  const p=Object.keys(debugSources).find(p=>line.includes(baseURL+p));if(!p)return line;
  line=line.replace(baseURL+p,baseURL+"Scripts/Debug/"+debugSources[p]+".js");
  if(line.includes(" then script(")){
   if(line.includes('", {'))line=line.replace(/\}\) with /,", "+newArgs+"}) with ");
   else line=line.replace(/"\) with /,'", {'+newArgs+'}) with ');
   line=line.replace(/timeout=(\d+)/,(_,n)=>"timeout="+(Number(n)+4));
  }else{
   if(line.includes("argument=["))line=line.replace(/argument=\[([^\]]*)\]/,(_,a)=>"argument=["+a+","+oldArgs+"]");else line+=", argument=["+oldArgs+"]";
   if(/timeout=\d+/.test(line))line=line.replace(/timeout=(\d+)/,(_,n)=>"timeout="+(Number(n)+4));else line+=", timeout=10";
  }
  return line;
 }).join("\n");
}
