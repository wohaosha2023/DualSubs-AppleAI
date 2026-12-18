/* Dedicated read-only probes. Only matched, sampled request/header events are uploaded. */
function appleOneDeepMain(mode,nativeDone,nativeConsole,nativeHTTP,nativeDNS){
 const input=typeof $argument==="undefined"?undefined:$argument,args=appleOneDeepArgs(input);
 const token=String(args.AppleOneDebugToken||"").trim(),repo=String(args.AppleOneDebugRepo||"").trim();
 const active=appleOneDeepEnabled(args.AppleOneDebugUpload)&&appleOneDeepEnabled(args.AppleOneDeepTrace)&&/^github_pat_[A-Za-z0-9_]+$/.test(token)&&/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(repo);
 if(!active)return nativeDone({});
 const req=typeof $request==="object"&&$request?$request:{},res=typeof $response==="object"&&$response?$response:undefined;
 function report(source,extra){return appleOneDebugWrap(source,nativeDone,nativeConsole,nativeHTTP,extra).done({});}
 if(mode==="request"||mode==="headers"||mode==="playlist"){
  const stage=mode==="playlist"?"body":mode,trace=appleOneDeepTrace(req,res,stage,token);
  if(!trace||(!trace.selected&&!trace.errorResponse))return nativeDone({});
  return report(mode==="request"?"deep-request":mode==="headers"?"deep-response":"deep-playlist",{trace});
 }
 if(mode==="network")return report("deep-network",{networkEvent:{kind:"network_changed",at:Date.now()}});
 if(mode!=="probe")return nativeDone({});
 const at=Date.now(),results=[],hosts=["hls.itunes.apple.com","hls-svod.itunes.apple.com"];
 let remaining=hosts.length*3,closed=false;
 function finish(){
  if(closed)return;closed=true;
  report("deep-probe",{probe:{at,results,pending:remaining}});
 }
 function add(x){if(closed)return;results.push(x);remaining--;if(!remaining)finish();}
 function errType(e){const s=String(e?.code??e?.message??e??"");return /timeout|timed out/i.test(s)?"timeout":/dns|resolve/i.test(s)?"dns":/certificate|tls|ssl/i.test(s)?"tls":"network";}
 function ip(value,type){return typeof value==="string"&&value.length<=60&&(type==="A"?/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)&&value.split(".").every(x=>Number(x)<=255):type==="AAAA"&&/^[0-9a-f:.]+$/i.test(value)&&value.includes(":"));}
 for(const host of hosts){
  const start=Date.now();
  if(!nativeDNS||typeof nativeDNS.query!=="function"){add({host,type:"dns",result:"unsupported",elapsedMs:0});}
  else try{nativeDNS.query({domain:host,timeout:2200},(e,r)=>{
   if(e||!r)return add({host,type:"dns",result:errType(e),elapsedMs:Date.now()-start});
   const answers=Array.isArray(r.answers)?r.answers.filter(a=>ip(a?.value,a?.type)).slice(0,12).map(a=>({type:a.type,ip:a.value,ttl:Number.isFinite(a.ttl)&&a.ttl>=0&&a.ttl<=86400?a.ttl:undefined})):[];
   add({host,type:"dns",result:"ok",elapsedMs:Date.now()-start,protocol:/^(udp|doh|doh3|quic|auto)$/.test(r.protocol)?r.protocol:undefined,fromCache:r.fromCache===true,answers});
  });}catch(_){add({host,type:"dns",result:"network",elapsedMs:Date.now()-start});}
  for(const route of ["Current","DIRECT"]){
   const began=Date.now(),opts={url:"https://"+host+"/",timeout:2200,"auto-cookie":false,"auto-redirect":false,insecure:false};
   if(route==="DIRECT")opts.node="DIRECT";
   try{nativeHTTP.head(opts,(e,r)=>add({host,type:"head",route,result:e?errType(e):"headers",status:appleOneDeepStatus(r?.statusCode??r?.status),elapsedMs:Date.now()-began}));}
   catch(_){add({host,type:"head",route,result:"network",elapsedMs:Date.now()-began});}
  }
 }
 if(!closed)setTimeout(finish,2600);
}
