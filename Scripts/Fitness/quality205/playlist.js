/* No persistence: a keyed, truncated HMAC fingerprint lets GitHub pair request/header/body reports.
 * Key derivation is domain-separated and local to one invocation; neither key nor raw URL is uploaded. */
function appleOneDeepUtf8(value){
 const s=encodeURIComponent(String(value)).replace(/%([0-9A-F]{2})/g,(_,v)=>String.fromCharCode(parseInt(v,16)));
 return Array.from(s,c=>c.charCodeAt(0));
}
function appleOneDeepSHA256(bytes){
 const k=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 let h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
 const b=Array.from(bytes),n=b.length*8;b.push(128);while(b.length%64!==56)b.push(0);
 for(let i=7;i>=0;i--)b.push(Math.floor(n/Math.pow(256,i))&255);
 const r=(v,n)=>(v>>>n)|(v<<(32-n));
 for(let i=0;i<b.length;i+=64){
  const w=new Uint32Array(64);
  for(let j=0;j<16;j++)w[j]=(b[i+j*4]<<24)|(b[i+j*4+1]<<16)|(b[i+j*4+2]<<8)|b[i+j*4+3];
  for(let j=16;j<64;j++){const x=w[j-15],y=w[j-2];w[j]=(w[j-16]+(r(x,7)^r(x,18)^(x>>>3))+w[j-7]+(r(y,17)^r(y,19)^(y>>>10)))>>>0;}
  let [a,c,d,e,f,g,q,z]=h;
  for(let j=0;j<64;j++){
   const t1=(z+(r(f,6)^r(f,11)^r(f,25))+((f&g)^((~f)&q))+k[j]+w[j])>>>0;
   const t2=((r(a,2)^r(a,13)^r(a,22))+((a&c)^(a&d)^(c&d)))>>>0;
   z=q;q=g;g=f;f=(e+t1)>>>0;e=d;d=c;c=a;a=(t1+t2)>>>0;
  }
  h=h.map((v,j)=>(v+[a,c,d,e,f,g,q,z][j])>>>0);
 }
 return h.flatMap(v=>[v>>>24,(v>>>16)&255,(v>>>8)&255,v&255]);
}
function appleOneDeepHMAC(key,data){
 let b=Array.from(key);if(b.length>64)b=appleOneDeepSHA256(b);while(b.length<64)b.push(0);
 const inner=appleOneDeepSHA256(b.map(v=>v^0x36).concat(data));
 return appleOneDeepSHA256(b.map(v=>v^0x5c).concat(inner));
}
function appleOneDeepFingerprint(token,value){
 const key=appleOneDeepHMAC(appleOneDeepUtf8(token),appleOneDeepUtf8("AppleOne/DeepTrace/key/v1"));
 return appleOneDeepHMAC(key,appleOneDeepUtf8(value)).slice(0,16).map(v=>v.toString(16).padStart(2,"0")).join("");
}
function appleOneDeepArgs(input){
 if(typeof input==="string"&&/^\s*\{/.test(input)){try{input=JSON.parse(input);}catch(_){}}
 if(input&&typeof input==="object"&&!Array.isArray(input))return input;
 const result={};
 if(typeof input==="string")for(const pair of input.replace(/^\?/,"").split("&")){
  const i=pair.indexOf("=");if(i<0)continue;
  try{result[decodeURIComponent(pair.slice(0,i))]=decodeURIComponent(pair.slice(i+1).replace(/\+/g," ")).replace(/"/g,"");}catch(_){}
 }
 return result;
}
function appleOneDeepEnabled(v){return v===true||String(v).trim().toLowerCase()==="true";}
function appleOneDeepStatus(v){const m=String(v??"").match(/^(?:HTTP\/[\d.]+\s+)?([1-5]\d\d)(?:\s|$)/);return m?Number(m[1]):undefined;}
function appleOneDeepHeader(headers,name){for(const [k,v] of Object.entries(headers||{}))if(k.toLowerCase()===name)return String(v??"");return "";}
function appleOneDeepTrace(req,res,stage,token,at=Date.now()){
 const raw=typeof req?.url==="string"?req.url:"";
 if(raw.length>16384)return;
 // Limit scope to existing Apple CDN hosts and paths, never credentials/DRM endpoints.
 const u=raw.match(/^https?:\/\/((?:hls(?:-svod)?|play(?:-edge)?(?:-cdn)?)\.itunes\.apple\.com|vod-[a-z0-9-]+\.tv\.apple\.com)(?::\d{1,5})?(\/[^?#]*)(\?[^#]*)?(?:#.*)?$/i);
 if(!u)return;
 const host=u[1].toLowerCase(),path=u[2],query=u[3]||"",method=String(req?.method||"GET").toUpperCase();
 if(/\/appleai-v6\//i.test(path)||!/^(GET|HEAD)$/.test(method)||/\/(?:license|licence|fairplay|key|keys|certificate|cert)(?:[/.]|$)|\.(?:key|cer|crt)$/i.test(path))return;
 if(!/^(?:hls(?:-svod)?\.itunes\.apple\.com|vod-[a-z0-9-]+\.tv\.apple\.com)$/.test(host)&&!/\/hls\/workout\//i.test(path))return;
 const range=appleOneDeepHeader(req?.headers,"range"),rangeMatch=range.match(/^bytes=(\d{0,12})-(\d{0,12})$/i);
 const media=/\.(?:m4s|mp4|m4v|m4a|aac|ts|cmfv|cmfa|m4f|mov)$/i.test(path),playlist=/\.m3u8$/i.test(path),subtitle=/\.(?:webvtt|vtt)$/i.test(path);
 const unknown=/\/itunes-assets\//i.test(path)&&!(/\.[a-z0-9]{1,8}$/i.test(path));
 if(!playlist&&!subtitle&&!media&&!range&&!unknown)return;
 const kind=playlist?(/subtitle|\/stream\/|[?&]subtype=/i.test(path+query)?"subtitle-playlist":/\/hls\/workout\/playlist\.m3u8$/i.test(path)?"workout-master":"media-playlist"):subtitle?"subtitle":media||range?"media":"asset";
 const ct=appleOneDeepHeader(res?.headers,"content-type").toLowerCase(),contentKind=ct.startsWith("video/")?"video":ct.startsWith("audio/")?"audio":ct.includes("mpegurl")?"playlist":ct.includes("vtt")?"subtitle":ct.startsWith("application/octet-stream")?"binary":"unknown";
 const s=appleOneDeepStatus(res?.statusCode??res?.status),len=appleOneDeepHeader(res?.headers,"content-length"),cr=appleOneDeepHeader(res?.headers,"content-range");
 // Exact normalized URL (including query) & Range only enter HMAC locally; never emitted.
 const fingerprint=appleOneDeepFingerprint(token,method+"\n"+host+path+query+"\n"+range);
 const selected=playlist||subtitle||parseInt(fingerprint.slice(0,2),16)%8===0;
 const err=s!==undefined&&s>=400;
 const t={fingerprint,stage,at,host,kind,method,selected,sampleRate:playlist||subtitle?1:8,rangeRequested:!!range};
 if(rangeMatch){if(rangeMatch[1])t.rangeStart=Number(rangeMatch[1]);if(rangeMatch[2])t.rangeEnd=Number(rangeMatch[2]);}
 if(stage!=="request"){
  t.status=s;t.contentKind=contentKind;t.errorResponse=err;
  if(/^\d{1,12}$/.test(len))t.contentLength=Number(len);
  const m=cr.match(/^bytes (\d{1,12})-(\d{1,12})\/(\d{1,12}|\*)$/i);
  if(m){t.responseRangeStart=Number(m[1]);t.responseRangeEnd=Number(m[2]);if(m[3]!=="*")t.resourceLength=Number(m[3]);}
 }
 return t;
}

/* V1.0.0 add-on. Read-only manifest observations and independent CDN probes.
 * Never hooks/reads audio/video fragments, changes requests, or persists logs. */
const FQ_HOSTS=["hls.itunes.apple.com","hls-svod.itunes.apple.com"];
const FQ_MANIFEST_BUDGET=750;
function fqNumber(v,min,max){const s=String(v??"");if(!/^\d+(?:\.\d{1,9})?$/.test(s))return undefined;const n=Number(s);return Number.isFinite(n)&&n>=min&&n<=max?n:undefined;}
function fqURL(value,base){
 const s=String(value||"");if(!s||s.length>16384||/[\u0000-\u0020\u007f\\#]/.test(s)||/\{\$/.test(s))return null;
 let abs=s;
 if(!/^https:\/\//i.test(abs)){
  const b=String(base||"").match(/^(https:\/\/[a-z0-9.-]+)(\/[^?]*)(?:\?.*)?$/i);
  if(!b||/^[a-z][a-z0-9+.-]*:/i.test(s)||s.startsWith("//"))return null;
  if(s.startsWith("?"))abs=b[1]+b[2]+s;
  else {const qi=s.indexOf("?"),raw=qi<0?s:s.slice(0,qi),q=qi<0?"":s.slice(qi);
   const joined=raw.startsWith("/")?raw:b[2].slice(0,b[2].lastIndexOf("/")+1)+raw;
   const parts=[];for(const p of joined.split("/")){if(p===".")continue;if(p===".."){if(parts.length>1)parts.pop();continue;}parts.push(p);}
   abs=b[1]+parts.join("/")+q;}
 }
 const m=abs.match(/^https:\/\/([a-z0-9.-]+)(\/[^?#]*)(\?[^#]*)?$/i);
 if(!m||!FQ_HOSTS.includes(m[1].toLowerCase())||!(/\.m3u8$/i.test(m[2]))||/\/(?:license|licence|fairplay|keys?|certificates?|cert)(?:[/.]|$)/i.test(m[2]))return null;
 return {host:m[1].toLowerCase(),path:m[2],query:m[3]||"",url:"https://"+m[1].toLowerCase()+m[2]+(m[3]||"")};
}
function fqID(p,token){return appleOneDeepFingerprint(token,"FitnessQuality/v1\n"+p.host+p.path+p.query);}
function fqAttrs(line){
 const start=line.indexOf(":");if(start<0)return {};
 const a={},re=/(?:^|,)([A-Z0-9-]+)=(?:"([^"\r\n]*)"|([^,\r\n]+))/g;
 for(const m of line.slice(start+1).matchAll(re)){if(Object.keys(a).length>=30)break;a[m[1]]=m[2]??m[3];}
 return a;
}
function fqHeaderMeta(headers){
 const get=n=>appleOneDeepHeader(headers,n),out={};
 const len=fqNumber(get("content-length"),0,1000000000),age=fqNumber(get("age"),0,864000);
 if(len!==undefined)out.declaredBytes=len;if(age!==undefined)out.ageSeconds=age;
 const cache=get("x-cache");if(/(?:^|[ ,_-])HIT(?:$|[ ,_-])/i.test(cache))out.cache="hit";else if(/(?:^|[ ,_-])MISS(?:$|[ ,_-])/i.test(cache))out.cache="miss";
 const timings={};for(const part of get("server-timing").slice(0,2048).split(",")){
  const m=part.trim().match(/^(edge|origin|cdn|ttfb|dns|connect|cache)(?:\s*;|$)/i);
  const d=part.match(/(?:^|;)\s*dur\s*=\s*(\d+(?:\.\d{1,3})?)(?:\s*(?:;|$))/i);
  const n=d&&fqNumber(d[1],0,600000);if(m&&n!==undefined&&n!==null)timings[m[1].toLowerCase()]=n;
 }if(Object.keys(timings).length)out.serverTimingMs=timings;return out;
}
function fqPlaylist(req,res,token){
 const p=fqURL(req?.url);if(!p||String(req?.method||"GET").toUpperCase()!=="GET"||appleOneDeepStatus(res?.statusCode??res?.status)!==200)return null;
 const body=res?.body;if(typeof body!=="string"||body.length>262144||!/^\uFEFF?#EXTM3U(?:\r?\n|$)/.test(body))return null;
 const lines=body.split(/\r?\n/),common={host:p.host,id:fqID(p,token),status:200,headers:fqHeaderMeta(res.headers)};
 // Do not include any subtitle/audio-only playlist or its URI in new quality reports.
 if(/(?:^|[\/_-])(?:subtitles?|audio)(?:[\/_\-.]|$)/i.test(p.path))return null;
 const variants=[];let variantCount=0;
 for(let i=0;i<lines.length;i++){
  if(!lines[i].startsWith("#EXT-X-STREAM-INF:"))continue;
  variantCount++;if(variants.length>=48)continue;
  const a=fqAttrs(lines[i]),bw=fqNumber(a.BANDWIDTH,1,200000000),avg=fqNumber(a["AVERAGE-BANDWIDTH"],1,200000000);
  const dims=String(a.RESOLUTION||"").match(/^(\d{1,5})x(\d{1,5})$/i);const w=dims&&fqNumber(dims[1],1,16384),h=dims&&fqNumber(dims[2],1,16384);
  // No URI, codecs, names, group identifiers, or full header values leave the device.
  if(!w||!h||!bw)continue;
  let next;for(let j=i+1;j<Math.min(lines.length,i+4);j++){if(lines[j]&&!lines[j].startsWith("#")){next=lines[j];break;}if(lines[j].startsWith("#EXT-X-STREAM-INF:"))break;}
  const u=fqURL(next,p.url);
  variants.push({id:u?fqID(u,token):undefined,bandwidth:bw,averageBandwidth:avg,width:w,height:h,frameRate:fqNumber(a["FRAME-RATE"],1,240)});
 }
 if(variantCount)return {kind:"master",...common,variantCount,variants};
 // For VOD video playlists, a master->playlist HMAC match is evidence of a requested rendition.
 // Only calculate encoded bitrate if every segment explicitly declares a byte range.
 let secs=0,bytes=0,count=0,ranges=0,duration,range;
 for(const line of lines){
  if(line.startsWith("#EXTINF:")){duration=fqNumber(line.slice(8).split(",")[0],0.001,3600);range=undefined;}
  else if(line.startsWith("#EXT-X-BYTERANGE:")){const m=line.match(/^#EXT-X-BYTERANGE:(\d{1,12})(?:@\d{1,14})?$/);range=m?fqNumber(m[1],1,10000000000):undefined;}
  else if(line&&!line.startsWith("#")&&duration!==undefined){count++;secs+=duration;if(range!==undefined){ranges++;bytes+=range;}duration=undefined;range=undefined;}
 }
 if(!count)return null;
 const ended=lines.some(l=>l==="#EXT-X-ENDLIST");if(!ended)return null; // no recurring live observations
 const videoHint=/(?:^|[\/_-])video(?:[\/_\-.]|$)/i.test(p.path)||lines.some(l=>!l.startsWith("#")&&/\.(?:cmfv|m4v)(?:\?|$)/i.test(l));
 // Omit unknown VOD only when clearly audio/subtitle content; opaque IDs still allow exact server-side matching.
 if(lines.some(l=>!l.startsWith("#")&&/\.(?:vtt|webvtt|aac|m4a|cmfa)(?:\?|$)/i.test(l)))return null;
 return {kind:"vod",...common,videoHint,segments:count,durationSeconds:Math.round(secs*1000)/1000,byteRangeSegments:ranges,encodedBitrateEstimate:ranges===count&&secs>0?Math.round(bytes*8/secs):undefined};
}
function fqBase64(s){const b=appleOneDeepUtf8(s),a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let o="";for(let i=0;i<b.length;i+=3){const n=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);o+=a[n>>18]+a[(n>>12)&63]+(i+1<b.length?a[(n>>6)&63]:"=")+(i+2<b.length?a[n&63]:"=");}return o;}
function fqArgs(raw){const a=appleOneDeepArgs(raw);const token=String(a.AppleOneDebugToken||"").trim(),repo=String(a.AppleOneDebugRepo||"").trim();return appleOneDeepEnabled(a.AppleOneDebugUpload)&&appleOneDeepEnabled(a.AppleOneQualityTrace)&&!appleOneDeepEnabled(a.AppleOneDeepTrace)&&/^github_pat_[A-Za-z0-9_]+$/.test(token)&&/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(repo)?{token,repo}:null;}
function fqUpload(info,mode,config,http,done,budget){
 let doneCalled=false,timer;const started=Date.now();const finish=()=>{if(doneCalled)return;doneCalled=true;if(timer!==undefined)clearTimeout(timer);done({});};
 const h={Accept:"application/vnd.github+json",Authorization:"Bearer "+config.token,"User-Agent":"Fitness-Quality-Diagnostics","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"};
 const base="https://api.github.com/repos/"+config.repo,stamp=new Date(started).toISOString(),runId=Math.random().toString(36).slice(2,12)||"0",source="fitness-quality-"+mode;
 const report={schema:2,version:"1.0.0-quality205",source,phase:"complete",runId,time:stamp,elapsedMs:0,events:[],quality:info};
 const path="Logs/"+stamp.slice(0,10)+"/"+stamp.replace(/[:.]/g,"-")+"-"+source+"-complete-"+runId+".json";
 timer=setTimeout(finish,budget);
 try{http.get({url:base,headers:h,timeout:Math.min(1200,budget),"auto-redirect":false,"auto-cookie":false,insecure:false},(err,r,body)=>{
  if(doneCalled)return;let meta;try{meta=JSON.parse(body);}catch(_){}
  if(err||appleOneDeepStatus(r?.statusCode??r?.status)!==200||meta?.private!==true||String(meta.full_name).toLowerCase()!==config.repo.toLowerCase())return finish();
  const remaining=budget-(Date.now()-started);if(remaining<80)return finish();
  try{http.put({url:base+"/contents/"+path,headers:h,timeout:remaining,"auto-redirect":false,"auto-cookie":false,insecure:false,body:JSON.stringify({message:"Fitness quality "+mode,content:fqBase64(JSON.stringify(report))})},()=>finish());}catch(_){finish();}
 });}catch(_){finish();}
}
function fqProbe(config,http,done){
 const results=[];let closed=false,remaining=FQ_HOSTS.length*2,timer;
 const finish=()=>{if(closed)return;closed=true;if(timer!==undefined)clearTimeout(timer);fqUpload({kind:"probe",results,pending:remaining},"probe",config,http,done,2200);};
 function rec(x){if(closed)return;results.push(x);if(--remaining===0)finish();}
 // HEAD probes only, to a fixed root; never fetch signed stream URLs or actual media.
 // One request per host/route; status is meaningful as reachability, not entitlement.
 timer=setTimeout(finish,2600);
 for(const host of FQ_HOSTS)for(const route of ["Current","DIRECT"]){
  const at=Date.now(),o={url:"https://"+host+"/",timeout:2200,"auto-cookie":false,"auto-redirect":false,insecure:false};
  if(route==="DIRECT")o.node="DIRECT";
  try{http.head(o,(e,r)=>rec({host,route,result:e?"network":"headers",status:appleOneDeepStatus(r?.statusCode??r?.status),elapsedMs:Math.min(600000,Math.max(0,Date.now()-at)),headers:e?undefined:fqHeaderMeta(r?.headers)}));}
  catch(_){rec({host,route,result:"network",elapsedMs:Math.max(0,Date.now()-at)});}
 }
}
function fqRun(mode,http,done){
 let once=false;const finish=v=>{if(once)return;once=true;done(v||{});};
 const started=Date.now();
 try{const c=fqArgs(typeof $argument==="undefined"?null:$argument);if(!c)return finish({});
  if(mode==="probe")return fqProbe(c,http,finish);
  const report=fqPlaylist(typeof $request==="undefined"?null:$request,typeof $response==="undefined"?null:$response,c.token);if(!report)return finish({});
  const remaining=FQ_MANIFEST_BUDGET-(Date.now()-started);
  if(remaining<80)return finish({});
  fqUpload(report,"playlist",c,http,finish,remaining);
 }catch(_){finish({});}
}

fqRun("playlist",$httpClient,$done);
