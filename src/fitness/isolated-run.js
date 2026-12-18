/* Isolated subtitle runtime. All state is scoped to the current script call. */
function fitnessIsolationArgs(debug){return appleOneDeepArgs(debug.argument);}
function fitnessIsolationHTTP(debug,route){
 return function get(url,ms,kind){
  return new Promise(resolve=>{
   let finished=false,timer;
   const finish=x=>{if(finished)return;finished=true;if(timer!==undefined)try{clearTimeout(timer);}catch(_){}resolve(x);};
   const headers={"Accept":kind==="vtt"?"text/vtt, */*":"application/vnd.apple.mpegurl, application/x-mpegURL, */*"};
   for(const name of ["user-agent","accept-language"]){const value=fitnessHeaderValue($request?.headers,name);if(typeof value==="string"&&value.length<=1024&&!/[\r\n]/.test(value))headers[name]=value;}
   // No cookies, Authorization, Range, conditional headers or automatic redirects.
   const options={url,headers,timeout:ms,"auto-redirect":false,"auto-cookie":false,insecure:false};
   if(route&&route!=="Current")options.node=route;
   timer=setTimeout(()=>finish({error:"timeout"}),ms);
   try{debug.http.get(options,(e,r,data)=>finish({error:e?"network":undefined,status:Number(r?.statusCode??r?.status),headers:r?.headers||{},body:data}));}
   catch(_){finish({error:"network"});}
  });
 };
}
function fitnessIsolationVttSkeleton(body){
 const cues=fitnessDirectVTT(body);if(!cues)return null;
 let at=0,out="";
 for(const c of cues){out+=body.slice(at,c.start)+"[CUE_TEXT]";at=c.end;}
 return out+body.slice(at);
}
function fitnessIsolationMeta(extra,mode,action,metrics={}){
 extra.isolation={mode,action,...metrics}; // only fixed enums and counts supplied at call sites
}
async function fitnessIsolatedMaster(nativeDone,nativeConsole,nativeHTTP){
 const extra={},debug=appleOneDebugWrap("fitness-isolated-master",nativeDone,nativeConsole,nativeHTTP,extra),log=s=>debug.console.log("[AppleAI] "+s);
 let finished=false;
 const finish=(value,action,metrics={})=>{if(finished)return;finished=true;fitnessIsolationMeta(extra,"master",action,metrics);log("FITNESS_ISOLATED_MASTER "+Object.entries(metrics).map(([k,v])=>k+"="+v).join(" "));return debug.done(value);};
 let hard;
 try{
  hard=setTimeout(()=>finish({},"deadline"),2200);
  const status=Number($response?.statusCode??$response?.status),url=String($request?.url||""),args=fitnessIsolationArgs(debug);
  let body=$response?.body,base=url,headers=$response?.headers||{},rebased=false;
  if([301,302,303,307,308].includes(status)){
   const location=fitnessHeaderValue(headers,"location"),target=fitnessResolveURI(location,url);
   // Native redirects to other control hosts stay untouched. Only retrieve a
   // known HLS CDN manifest through the client; the original redirect is fallback.
   if(!fitnessCdnURL(target,"master"))return finish({},"native-redirect",{status});
   const source=await fitnessIsolationHTTP(debug,String(args.AppleOneSourceRoute||"Current"))(target,1500,"master");
   if(finished)return;
   if(source.error||source.status!==200||fitnessHeaderValue(source.headers,"content-range"))return finish({},"master-fetch-failed",{status:source.status||0});
   body=source.body;base=target;headers=source.headers;rebased=true;
  }else if(status!==200||fitnessHeaderValue(headers,"content-range"))return finish({},"native-status",{status:status||0});
  const result=fitnessRewriteMaster(body,base,rebased);
  if(!result.ok)return finish({},result.reason,{status,tracks:result.subtitleTracks||0,english:result.english||0});
  const modified=fitnessRepresentationHeaders(headers,"application/vnd.apple.mpegurl; charset=utf-8");
  // Do not forward a redirect's Location or any upstream cookies from a fetched CDN master.
  if(rebased)for(const k of Object.keys(modified))if(/^(?:location|set-cookie|set-cookie2)$/i.test(k))delete modified[k];
  const output=rebased?{status:200,headers:modified,body:result.body}:{headers:modified,body:result.body};
  return finish(output,"routed",{status:200,tracks:result.subtitleTracks,english:result.english,rewritten:result.changed,rebased:result.equivalent});
 }catch(_){return finish({},"exception");}finally{if(hard!==undefined)try{clearTimeout(hard);}catch(_){}}
}
async function fitnessIsolatedVirtual(nativeDone,nativeConsole,nativeHTTP){
 const start=Date.now(),decoded=fitnessDecodeLocal(String($request?.url||"")),mode=decoded?.kind||"invalid";
 const source=mode==="playlist"?"fitness-isolated-playlist":"fitness-isolated-vtt";
 const extra={},debug=appleOneDebugWrap(source,nativeDone,nativeConsole,nativeHTTP,extra),log=s=>debug.console.log("[AppleAI] "+s);
 let finished=false,originalVtt,hard;
 const finish=(value,action,metrics={})=>{if(finished)return;finished=true;fitnessIsolationMeta(extra,mode,action,metrics);log((mode==="playlist"?"FITNESS_ISOLATED_PLAYLIST":"FITNESS_ISOLATED_VTT")+" "+Object.entries(metrics).map(([k,v])=>k+"="+v).join(" "));return debug.done(value);};
 try{
  if(!decoded)return finish(fitnessSynthetic(400,{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"},"Invalid subtitle route"),"invalid-route");
  const {upstream}=decoded;
  // HTTP HEAD and Range are not translated. Native Apple handles them without MITM.
  if(String($request?.method||"GET").toUpperCase()!=="GET"||fitnessHeaderValue($request?.headers,"range"))return finish(fitnessRedirect(upstream),"native-method");
  hard=setTimeout(()=>finish(originalVtt?fitnessLocalResponse("text/vtt; charset=utf-8",originalVtt):fitnessRedirect(upstream),"deadline"),mode==="vtt"?5400:2300);
  const args=fitnessIsolationArgs(debug),sourceRoute=String(args.AppleOneSourceRoute||"Current").trim(),get=fitnessIsolationHTTP(debug,sourceRoute);
  const r=await get(upstream,mode==="vtt"?1800:1700,mode);
  if(finished)return;
  if(r.error||r.status!==200||fitnessHeaderValue(r.headers,"content-range")||typeof r.body!=="string")return finish(fitnessRedirect(upstream),"source-fallback",{status:r.status||0});
  if(mode==="playlist"){
   const p=fitnessRewriteSubtitlePlaylist(r.body,upstream);
   if(!p.ok)return finish(fitnessRedirect(upstream),p.reason,{status:200});
   return finish(fitnessLocalResponse("application/vnd.apple.mpegurl; charset=utf-8",p.body),"routed",{status:200,segments:p.changed});
  }
  const cues=fitnessDirectVTT(r.body);
  if(!cues)return finish(fitnessRedirect(upstream),"not-webvtt",{status:200});
  originalVtt=r.body;
  if(!cues.length)return finish(fitnessLocalResponse("text/vtt; charset=utf-8",r.body),"empty-vtt",{cues:0});
  const remaining=Math.min(5000,Math.max(0,5300-(Date.now()-start)));
  const target=String(args["Languages[1]"]??args.Languages?.[1]??"ZH"),language=/^(ZH(?:-HANS|-HANT|-HK|-TW)?)$/i.test(target)?target:"ZH";
  const config={mode:"AI",key:String(args.AppleAIKey||"").trim(),model:String(args.AppleAIModel||"Qwen/Qwen3-8B").trim(),route:String(args.AppleAIRoute||"DIRECT").trim(),budget:remaining};
  const request=options=>new Promise((resolve,reject)=>{
   const {method="POST",timeout=5,...rest}=options;
   const params={...rest,timeout:Math.max(1,Math.min(timeout*1000,Math.max(1,5300-(Date.now()-start)))),"auto-redirect":false,"auto-cookie":false,insecure:false};
   if(config.route!=="Current")params.node=config.route;
   try{debug.http[method.toLowerCase()](params,(err,response,data)=>err?reject(new Error("NETWORK_ERROR")):resolve({statusCode:response?.statusCode??response?.status,body:data}));}catch(_){reject(new Error("NETWORK_ERROR"));}
  });
  let translated=[];
  if(remaining>=350)translated=await AppleAIFitnessTranslate(cues.map(c=>c.plain),"EN",language,config,request,s=>debug.console.log(s));
  if(finished)return;
  const next=fitnessDirectMerge(r.body,cues,translated,appleOneDeepEnabled(args.ShowOnly),args.Position==="Forward"?"Forward":"Reverse");
  const originalSkeleton=fitnessIsolationVttSkeleton(r.body),nextSkeleton=fitnessIsolationVttSkeleton(next);
  const verified=originalSkeleton!==null&&originalSkeleton===nextSkeleton;
  const body=verified?next:r.body;
  const translatedCount=verified?translated.filter(x=>typeof x==="string"&&x.trim()).length:0;
  return finish(fitnessLocalResponse("text/vtt; charset=utf-8",body),verified?(body===r.body?"original":"translated"):"structure-fallback",{status:200,cues:cues.length,translated:translatedCount,ok:verified?1:0});
 }catch(_){return finish(decoded?(originalVtt?fitnessLocalResponse("text/vtt; charset=utf-8",originalVtt):fitnessRedirect(decoded.upstream)):fitnessSynthetic(400,{"Content-Type":"text/plain"},"Invalid subtitle route"),"exception");}
 finally{if(hard!==undefined)try{clearTimeout(hard);}catch(_){}}
}
