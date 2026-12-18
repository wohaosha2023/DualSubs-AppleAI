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
