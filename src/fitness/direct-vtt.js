/* Fitness-only in-place VTT translation. Never modify playlists, URLs, DRM, media, or timing lines. */
function fitnessDirectVTT(body){
 if(typeof body!=="string"||body.length>2000000||!/^\uFEFF?WEBVTT(?:[ \t][^\r\n]*)?(?:\r\n|\r|\n|$)/.test(body))return null;
 // Split while retaining original positions/newlines, so all non-cue bytes stay unchanged.
 const lines=[];let offset=0;
 for(const m of body.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g)){
  if(!m[0].length)continue;
  lines.push({text:m[1],start:offset,end:offset+m[1].length,eol:m[2]});offset+=m[0].length;
 }
 const time=/^\s*(?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3}\s+-->\s+(?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3}(?:\s+.*)?$/;
 const cues=[];let i=0;
 // Preserve the initial WEBVTT header block (including X-TIMESTAMP-MAP, if present).
 while(i<lines.length&&lines[i].text.trim()!=="")i++;
 while(i<lines.length){
  while(i<lines.length&&lines[i].text.trim()==="")i++;
  if(i>=lines.length)break;
  const from=i;while(i<lines.length&&lines[i].text.trim()!=="")i++;
  const block=lines.slice(from,i);
  if(/^(?:NOTE(?:[ \t]|$)|STYLE(?:[ \t]|$)|REGION(?:[ \t]|$))/.test(block[0].text))continue;
  const index=time.test(block[0].text)?0:block.length>1&&time.test(block[1].text)?1:-1;
  if(index<0||index+1>=block.length)continue;
  if(block.slice(index+1).some(l=>time.test(l.text)))continue; // malformed cue; don't modify it.
  const textLines=block.slice(index+1),start=textLines[0].start,end=textLines.at(-1).end;
  const original=body.slice(start,end);
  const plain=textLines.map(l=>l.text.replace(/<[^<>]*>/g,"")).join(" ").trim();
  if(!plain||plain==="\u200b")continue;
  cues.push({start,end,original,plain,eol:block[index].eol||"\n",timeLine:block[index].text,blockStart:block[0].start,blockEnd:textLines.at(-1).end+textLines.at(-1).eol.length});
 }
 return cues;
}
// Remove only duplicate original cue blocks having identical timing, settings and raw text.
// The first copy and all distinct cues remain unchanged, including their identifiers.
function fitnessDirectDeduplicate(body,cues){
 if(!Array.isArray(cues)||!cues.length)return {body,cues,removed:0};
 const seen=new Set(),duplicates=[];
 for(const c of cues){
  const key=JSON.stringify([c.timeLine,c.original]);
  if(seen.has(key))duplicates.push(c);else seen.add(key);
 }
 if(!duplicates.length)return {body,cues,removed:0};
 let next=body;
 for(const c of duplicates.reverse())next=next.slice(0,c.blockStart)+next.slice(c.blockEnd);
 const parsed=fitnessDirectVTT(next);
 if(!parsed||parsed.length!==cues.length-duplicates.length)return {body,cues,removed:0};
 return {body:next,cues:parsed,removed:duplicates.length};
}
function fitnessDirectSkeleton(body){
 const cues=fitnessDirectVTT(body);if(!cues)return null;
 let out="",at=0;
 for(const c of cues){out+=body.slice(at,c.start)+"[CUE_TEXT]";at=c.end;}
 return out+body.slice(at);
}
function fitnessCueTicks(body,c){
 const timeMs=v=>{const parts=v.split(":").map(Number);return Math.round(parts.reduce((a,b)=>a*60+b,0)*1000);};
 const m=c.timeLine.match(/^\s*([\d:.]+)\s+-->\s+([\d:.]+)/);
 if(!m)return null;
 const map=body.match(/^X-TIMESTAMP-MAP=([^\r\n]*)/m)?.[1]||"",local=map.match(/(?:^|,)LOCAL:([\d:.]+)/)?.[1],mpeg=map.match(/(?:^|,)MPEGTS:(\d+)/)?.[1];
 if(!local||!mpeg)return m.slice(1).map(timeMs).join(":");
 const mod=8589934592,base=Number(mpeg)-timeMs(local)*90;
 return m.slice(1).map(t=>((base+timeMs(t)*90)%mod+mod)%mod).join(":");
}
function fitnessDirectDiagnostic(body,cues,translated,debug,removed,originalBody){
 const info={removed,uniqueText:new Set(cues.map(c=>c.plain.replace(/\s+/g," ").trim())).size,edges:[]};
 if(!debug.fingerprint)return info;
 // Opaque keyed digests only, just two cues at each boundary, with absolute timing if mapped.
 const ids=[...new Set([0,1,cues.length-2,cues.length-1])].filter(i=>i>=0&&i<cues.length);
 for(const i of ids){
  const c=cues[i],plain=c.plain.replace(/\s+/g," ").trim(),ticks=fitnessCueTicks(body,c);
  const cue=debug.fingerprint("fitness-cue-v1",JSON.stringify([ticks,plain]));
  const source=debug.fingerprint("fitness-text-v1",plain);
  const value=translated?.[i],translation=typeof value==="string"?debug.fingerprint("fitness-translation-v1",value):undefined;
  if(cue&&source)info.edges.push({position:i===0?"first":i===cues.length-1?"last":i===1?"near-first":"near-last",cue,source,translation});
 }
 if(originalBody.length<=64000)info.fragment=debug.fingerprint("fitness-fragment-v1",originalBody);
 return info;
}
function fitnessDirectMerge(body,cues,translated,showOnly,position){
 let out=body;
 for(let i=cues.length-1;i>=0;i--){
  const c=cues[i],value=translated?.[i];
  if(typeof value!=="string"||!value.trim()||value.trim()===c.plain)continue;
  // Newlines and literal arrow tokens could introduce unintended cue boundaries.
  if(/[\r\n]/.test(value)||value.includes("-->"))continue;
  const replacement=showOnly?value:position==="Forward"?c.original+c.eol+value:value+c.eol+c.original;
  out=out.slice(0,c.start)+replacement+out.slice(c.end);
 }
 return out;
}
async function fitnessDirectRun(nativeDone,nativeConsole,nativeHTTP){
 const extra={};
 const debug=appleOneDebugWrap("fitness-translate",nativeDone,nativeConsole,nativeHTTP,extra);
 const log=s=>debug.console.log(s);
 try{
  const originalBody=typeof $response==="object"&&$response?$response.body:undefined,originalCues=fitnessDirectVTT(originalBody);
  // Header-only or binary/non-VTT response: no translation, no body changes.
  if(!originalCues){log("[AppleAI] FITNESS_DIRECT_UNSUPPORTED");return debug.done({});}
  if(!originalCues.length){log("[AppleAI] FITNESS_DIRECT_EMPTY");return debug.done({});}
  const args=appleOneDeepArgs(debug.argument),key=String(args.AppleAIKey||"").trim();
  const language=String(args["Languages[1]"]??args.Languages?.[1]??"ZH");
  const target=/^(ZH(?:-HANS|-HANT|-HK|-TW)?|YUE)$/i.test(language)?language:"ZH";
  const config={mode:"AI",key,model:String(args.AppleAIModel||"Qwen/Qwen3-8B").trim(),route:String(args.AppleAIRoute||"DIRECT").trim()};
  const showOnly=appleOneDeepEnabled(args.ShowOnly),position=args.Position==="Forward"?"Forward":"Reverse";
  // If an explicit language parameter identifies an already Chinese original, preserve it unchanged.
  const url=typeof $request==="object"&&$request?String($request.url||""):"";
  const m=url.match(/[?&](?:lang|language)=(zh(?:-[a-z]+)?|cmn(?:-[a-z]+)?|yue(?:-[a-z]+)?)(?:&|$)/i);
  if(m){log("[AppleAI] FITNESS_DIRECT_NATIVE_CHINESE cues="+originalCues.length);return debug.done({});}
  const dedup=fitnessDirectDeduplicate(originalBody,originalCues),{body,cues,removed}=dedup;
  log("[AppleAI] FITNESS_DIRECT_INPUT cues="+originalCues.length);
  log("[AppleAI] FITNESS_DUPLICATE_CHECK cues="+cues.length+" removed="+removed);
  const request=options=>new Promise((resolve,reject)=>{
   const {method="POST",timeout=5,...rest}=options;
   const params={...rest,timeout:timeout*1000,"auto-redirect":false,"auto-cookie":false,insecure:false};
   if(config.route!=="Current")params.node=config.route;
   debug.http[method.toLowerCase()](params,(err,r,data)=>{
    if(err)reject(new Error(/timeout|timed out|超时/i.test(String(err))?"TIMEOUT":"NETWORK_ERROR"));
    else resolve({statusCode:r?.statusCode??r?.status,body:data});
   });
  });
  const translated=await fitnessBoundaryTranslate(cues.map(c=>c.plain),"EN",target,config,request,log);
  const next=fitnessDirectMerge(body,cues,translated,showOnly,position);
  if(debug.fingerprint)try{extra.fitness=fitnessDirectDiagnostic(body,cues,translated,debug,removed,originalBody);}catch(_){}
  return next===originalBody?debug.done({}):debug.done({body:next});
 }catch(_){log("[AppleAI] FITNESS_DIRECT_FAIL_OPEN");return debug.done({});}
}
