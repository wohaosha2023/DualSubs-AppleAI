/* Apple One remote diagnostics: memory only, never persist logs or send raw secrets. */
function appleOneDebugWrap(source,nativeDone,nativeConsole,nativeHTTP){
 const started=Date.now(),events=[],counts={},limit=240;
 let dropped=0,finished=false;
 const keys=["AppleOneDebugUpload","AppleOneDebugRepo","AppleOneDebugToken"],args={};
 // Loon may supply an object or a query-form string. Never forward diagnostic credentials to the upstream script.
 const original=typeof $argument==="undefined"?undefined:$argument;
 if(typeof original==="string"){
  const decode=v=>{try{return decodeURIComponent(v.replace(/\+/g," ")).replace(/"/g,"");}catch(_){return v.replace(/"/g,"");}};
  const leading=original.startsWith("?")?"?":"",remaining=[];
  for(const pair of original.replace(/^\?/,"").split("&")){
   if(!pair)continue;
   const i=pair.indexOf("="),k=decode(i<0?pair:pair.slice(0,i)),v=decode(i<0?"":pair.slice(i+1));
   if(keys.includes(k))args[k]=v;
   else {remaining.push(pair);if(/^[A-Za-z][A-Za-z0-9_]*(?:\[\d+\])?$/.test(k))args[k]=v;}
  }
  if(source==="movie-window"||source==="master-request"){
   globalThis.$argument=Object.fromEntries(Object.entries(args).filter(([k])=>!keys.includes(k)));
  }else globalThis.$argument=leading+remaining.join("&");
 }else if(original&&typeof original==="object"){
  for(const k of Object.keys(original))args[k]=original[k];
  for(const k of keys)delete original[k];
 }
 const enabled=String(args.AppleOneDebugUpload)==="true",target=String(args.AppleOneDebugRepo||"").trim(),token=String(args.AppleOneDebugToken||"").trim();
 for(const k of keys)delete args[k];
 const active=enabled&&/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(target)&&/^github_pat_[A-Za-z0-9_]+$/.test(token);
 const print=s=>{try{nativeConsole.log(s);}catch(_){}};
 const status=v=>{const m=String(v??"").match(/^(?:HTTP\/[\d.]+\s+)?([1-5]\d\d)(?:\s|$)/);return m?Number(m[1]):undefined;};
 function record(x){if(active&&!finished){if(events.length<limit)events.push({ms:Date.now()-started,...x});else dropped++;}}
 function urlInfo(value){
  const s=typeof value==="string"?value:"",m=s.match(/^https?:\/\/([a-z0-9.-]+)(?::\d+)?(?=[/?#]|$)([^?#]*)/i),host=m?.[1]?.toLowerCase()||"",p=m?.[2]||"";
  let service="other",safeHost;
  if(/(^|\.)itunes\.apple\.com$|(^|\.)tv\.apple\.com$/.test(host)||host==="umc-tempo-api.apple.com"){
   service="apple";
   safeHost=/^(uts-api|hls|hls-svod|play|play-edge|play-cdn|play-edge-cdn)\.itunes\.apple\.com$|^umc-tempo-api\.apple\.com$/.test(host)?host:
     /^vod-[a-z0-9-]+-(aoc|amt|svod)\.tv\.apple\.com$/.test(host)?"vod-*.tv.apple.com":host.endsWith(".tv.apple.com")?"*.tv.apple.com":"*.itunes.apple.com";
  }else if(host==="api.siliconflow.cn"){service="siliconflow";safeHost=host;}
  else if(/(^|\.)googleapis\.com$|(^|\.)google\.com$/.test(host)){service="google";safeHost=host.endsWith("googleapis.com")?"*.googleapis.com":"*.google.com";}
  const type=/\/appleai-v6\//.test(p)?"window":/\.m3u8$/i.test(p)?(/subtitle|\/stream\//i.test(p)?"subtitle-playlist":"playlist"):/\.(webvtt|vtt)$/i.test(p)?"subtitle":/\/chat\/completions$/.test(p)?"chat":/\/models$/.test(p)?"models":/\/uts\/|^\/v[123]\//.test(p)?"catalog":"other";
  return {service,host:safeHost,type,subtype:s.match(/[?&]subtype=(Translate|Official|External)(?:&|$)/i)?.[1]};
 }
 function bodyInfo(b){
  if(b==null)return {kind:"absent"};
  if(typeof b!=="string")return {kind:"binary",length:typeof (b.byteLength??b.length)==="number"?(b.byteLength??b.length):undefined};
  const x={kind:"text",length:b.length};
  if(/^\s*#EXTM3U/.test(b)){x.kind="m3u8";x.segments=(b.match(/^#EXTINF:/gm)||[]).length;x.subtitleTracks=(b.match(/^#EXT-X-MEDIA:.*TYPE=SUBTITLES/gm)||[]).length;x.translateTracks=(b.match(/^#EXT-X-MEDIA:.*subtype=Translate/gm)||[]).length;x.discontinuities=(b.match(/^#EXT-X-DISCONTINUITY\s*$/gm)||[]).length;x.endlist=/^#EXT-X-ENDLIST\s*$/m.test(b);}
  else if(/^\uFEFF?WEBVTT|^WEBVTT/.test(b)){x.kind="vtt";x.cues=(b.match(/-->/g)||[]).length;x.cjk=/[\u3400-\u9fff]/.test(b);}
  else if(/^\s*[\[{]/.test(b))x.kind="json";
  return x;
 }
 function errorType(e){const s=String(e?.message??e??"");return /timeout|timed out|超时/i.test(s)?"timeout":/SyntaxError|JSON|parse/i.test(s)?"parse":/TypeError/i.test(s)?"type":/ReferenceError/i.test(s)?"reference":/network|connect|dns/i.test(s)?"network":"other";}
 const req=typeof $request==="object"&&$request?$request:{},res=typeof $response==="object"&&$response?$response:undefined;
 const method=v=>/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/i.test(String(v))?String(v).toUpperCase():undefined;
 const before={url:urlInfo(req.url),method:method(req.method),status:status(res?.statusCode??res?.status),body:active?bodyInfo(res?.body??req.body):undefined};
 const safeArgs={};
 for(const k of ["AppleAIMode","AppleAIMovieMode","AppleAIV6Split","AppleAIV6GoogleFallback","AppleOneMasterRefresh","ShowOnly","Position","LogLevel","iRingoLogLevel","iRingoThirdParty","iRingoWorkaroundSSLPinning","Vendor"]){const v=args[k];if(typeof v==="boolean"||typeof v==="string"&&/^(AI|Google|Microsoft|Probe|API-Test|Chat-Test|true|false|Reverse|Forward|OFF|ERROR|WARN|INFO|DEBUG|ALL)$/i.test(v))safeArgs[k]=v;}
 const diagnosticCodes=new Set("AI_OK AI_PARTIAL API_REQUEST BATCH_SUMMARY ENDLIST FRAGMENT FRAGMENT_DONE FULL_TRACK_GOOGLE GOOGLE_FALLBACK GOOGLE_INVALID GOOGLE_SUMMARY INVALID_EXTINF INVALID_KEY MOVIE_AI_OK MOVIE_DEADLINE MOVIE_DONE MOVIE_FRAGMENT MOVIE_REQUEST NO_LONG_SEGMENT OTHER_BYTERANGE PLAYLIST PLAYLIST_ERROR PROBE_OK RANGE_MISMATCH RANGE_REQUEST RANGE_RESPONSE SEGMENT SEGMENT_LOG_TRUNCATED SKIP_TIMELINE_OR_TAGS SOURCE_CACHE_HIT SOURCE_CACHE_INVALID SOURCE_CACHE_MISS SOURCE_CACHE_WRITE_FAILED SOURCE_NOT_UTF8 SOURCE_SAVED SOURCE_URI_UNSUPPORTED SPLIT_FALLBACK SPLIT_OK START TAGS TIMEBASE UNEXPECTED_ERROR UNSUPPORTED_PLAYLIST_TAGS UNSUPPORTED_RANGE UNSUPPORTED_TIMEBASE UNSUPPORTED_VTT WINDOW WINDOW_ERROR".split(" "));
 function capture(level,values){
  if(!active||finished)return;
  counts[level]=(counts[level]||0)+1;
  for(const v of values){
   if(typeof v!=="string"){if(v instanceof Error)record({event:"script_error",kind:errorType(v)});continue;}
   for(const line of v.split("\n")){
    const m=line.match(/\[Apple(?:AI(?: V6)?|One(?: V6\.1 Candidate)?(?: Master)?)\]\s+([A-Z][A-Z0-9_.-]{1,45})(?=\s|=|$)/);
    if(m&&(diagnosticCodes.has(m[1])||/^(CHAT|GOOGLE|SOURCE)_HTTP_[1-5]\d\d$/.test(m[1]))){const metrics={};for(const k of line.matchAll(/\b(cues|batches|tokens|ms|ok|failed|started|initial|retriedCues|missing|requests|index|translated|ai|google|segments|windows|sources|offset|total|duration|start|status|firstMs|conditional|uriLine|discontinuity)=(-?\d+(?:\.\d+)?(?:\/\d+)?)(?=\s|,|$)/g))metrics[k[1]]=k[2].includes("/")?k[2]:Number(k[2]);record({event:"diagnostic",code:m[1],metrics});}
    else if(/(?:Error|Exception|❌|错误|异常)/i.test(line))record({event:"script_error_hint",kind:errorType(line)});
   }
  }
 }
 const wrappedConsole={};
 for(const level of ["log","info","warn","error","debug"]){wrappedConsole[level]=(...v)=>{try{capture(level,v);}catch(_){}const f=nativeConsole[level]||nativeConsole.log;return f.apply(nativeConsole,v);};}
 const wrappedHTTP={};
 for(const verb of ["get","post","put","patch","delete","head","options"]){wrappedHTTP[verb]=(options,callback)=>{
  if(!active||typeof callback!=="function")return nativeHTTP[verb](options,callback);
  const at=Date.now(),url=urlInfo(typeof options==="string"?options:options?.url);
  record({event:"http_start",method:verb.toUpperCase(),url,body:bodyInfo(options?.body)});
  return nativeHTTP[verb](options,(err,r,data)=>{try{record({event:"http_end",method:verb.toUpperCase(),url,status:status(r?.statusCode??r?.status),elapsedMs:Date.now()-at,error:err?errorType(err):undefined,body:bodyInfo(data)});}catch(_){}return callback(err,r,data);});
 };}
 function base64(s){const bytes=encodeURIComponent(s).replace(/%([0-9A-F]{2})/g,(_,h)=>String.fromCharCode(parseInt(h,16))),a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let out="";for(let i=0;i<bytes.length;i+=3){const x=bytes.charCodeAt(i),y=i+1<bytes.length?bytes.charCodeAt(i+1):0,z=i+2<bytes.length?bytes.charCodeAt(i+2):0,n=(x<<16)|(y<<8)|z;out+=a[n>>18]+a[(n>>12)&63]+(i+1<bytes.length?a[(n>>6)&63]:"=")+(i+2<bytes.length?a[n&63]:"=");}return out;}
 function done(...values){
  if(finished)return;
  if(!active){finished=true;if(enabled)print("[AppleOne Debug] CONFIG_REQUIRED");return nativeDone(...values);}
  const v=values[0]||{},r=v.response||v,report={schema:2,version:"6.1.2-candidate",source,time:new Date(started).toISOString(),elapsedMs:Date.now()-started,before,settings:safeArgs,after:{status:status(r.statusCode??r.status),body:bodyInfo(r.body),hasHeaders:!!r.headers,hasURL:!!r.url,synthetic:!!v.response,bodyReturned:Object.prototype.hasOwnProperty.call(r,"body")},counts,dropped,events};
  finished=true;let sent=false;
  const finish=code=>{if(sent)return;sent=true;print("[AppleOne Debug] "+code);nativeDone(...values);};
  const headers={Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"User-Agent":"AppleOne-Loon-Diagnostics","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"};
  const base="https://api.github.com/repos/"+target,stamp=new Date(started).toISOString().replace(/[:.]/g,"-"),path="Logs/"+stamp.slice(0,10)+"/"+stamp+"-"+source+"-"+Math.random().toString(36).slice(2,12)+".json";
  try{
   nativeHTTP.get({url:base,headers,timeout:1400,"auto-redirect":false,"auto-cookie":false,insecure:false},(err,r,data)=>{
    if(sent)return;
    let meta;try{meta=JSON.parse(data);}catch(_){}
    const sc=status(r?.statusCode??r?.status);
    if(err)return finish("REPO_CHECK_NETWORK");
    if(sc!==200)return finish("REPO_CHECK_FAILED_"+(sc||"UNKNOWN"));
    if(meta?.private!==true||String(meta?.full_name).toLowerCase()!==target.toLowerCase())return finish("PRIVATE_REPO_REQUIRED");
    try{nativeHTTP.put({url:base+"/contents/"+path,headers,timeout:1800,"auto-redirect":false,"auto-cookie":false,insecure:false,body:JSON.stringify({message:"Apple One diagnostic "+source,content:base64(JSON.stringify(report))})},(e,r)=>finish(!e&&status(r?.statusCode??r?.status)===201?"UPLOADED":"UPLOAD_FAILED_"+(status(r?.statusCode??r?.status)||"NETWORK")));}catch(_){finish("UPLOAD_FAILED");}
   });
   if(!sent)setTimeout(()=>finish("UPLOAD_DEADLINE"),3500);
  }catch(_){finish("UPLOAD_FAILED");}
 }
 return {done,console:wrappedConsole,http:wrappedHTTP,exception:e=>{record({event:"script_exception",kind:errorType(e)});done({});}};
}

;((__debug)=>{const $done=__debug.done,console=__debug.console,$httpClient=__debug.http;try{
/* Default-off P0 experiment. Never logs query strings or headers values. */
(() => {
  const enabled=$argument?.AppleOneMasterRefresh===true||String($argument?.AppleOneMasterRefresh||"false")==="true";
  let url;
  try{url=new URL($request.url);}catch(_){$done({});return;}
  const path=url.pathname;
  const isMaster=/^\/WebObjects\/(?:MZPlay|MZPlayLocal)\.woa\/hls\/(?:subscription\/)?playlist\.m3u8$/i.test(path);
  if(!isMaster){$done({});return;}
  const headers={...($request.headers||{})};
  const conditional=Object.keys(headers).filter(k=>/^(?:if-none-match|if-modified-since)$/i.test(k)).length;
  console.log(`[AppleOne Master] host=${url.hostname} path=${path} conditional=${conditional} refresh=${enabled}`);
  if(enabled){
    for(const key of Object.keys(headers))if(/^(?:if-none-match|if-modified-since)$/i.test(key))delete headers[key];
    headers["Cache-Control"]="no-cache";
    headers.Pragma="no-cache";
  }
  $done(enabled?{headers}:{});
})();


}catch(e){__debug.exception(e);}})(appleOneDebugWrap("master-request",$done,console,$httpClient));
