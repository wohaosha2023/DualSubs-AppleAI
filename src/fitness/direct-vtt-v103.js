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
  cues.push({start,end,original,plain,eol:block[index].eol||"\n"});
 }
 return cues;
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
/* The translated payload is a different HTTP representation. Do not return old
 * encoding, length or integrity metadata. Loon calculates wire framing itself.
 * Everything unrelated to the changed payload remains intact. */
function fitnessVttDeliveryHeaders(original){
 const headers={},omit=new Set(["content-type","content-length","content-encoding","transfer-encoding","content-md5","digest","content-digest","repr-digest","etag","last-modified"]);
 let removed=0;
 for(const [key,value] of Object.entries(original||{})){
  if(omit.has(key.toLowerCase())){removed++;continue;}
  if(key.toLowerCase()!=="__proto__")headers[key]=value;
 }
 headers["Content-Type"]="text/vtt; charset=utf-8";
 return {headers,removed};
}
async function fitnessDirectRun(nativeDone,nativeConsole,nativeHTTP){
 const debug=appleOneDebugWrap("fitness-translate",nativeDone,nativeConsole,nativeHTTP);
 const log=s=>debug.console.log(s);
 try{
  const body=typeof $response==="object"&&$response?$response.body:undefined,cues=fitnessDirectVTT(body);
  // Header-only or binary/non-VTT response: no translation, no body changes.
  if(!cues){log("[AppleAI] FITNESS_DIRECT_UNSUPPORTED");return debug.done({});}
  if(Object.keys($response?.headers||{}).some(k=>k.toLowerCase()==="content-range")){log("[AppleAI] FITNESS_VTT_RANGE_PASSTHROUGH");return debug.done({});}
  if(!cues.length){log("[AppleAI] FITNESS_DIRECT_EMPTY");return debug.done({});}
  const args=appleOneDeepArgs(debug.argument),key=String(args.AppleAIKey||"").trim();
  const language=String(args["Languages[1]"]??args.Languages?.[1]??"ZH");
  const target=/^(ZH(?:-HANS|-HANT|-HK|-TW)?|YUE)$/i.test(language)?language:"ZH";
  const config={mode:"AI",key,model:String(args.AppleAIModel||"Qwen/Qwen3-8B").trim(),route:String(args.AppleAIRoute||"DIRECT").trim()};
  const showOnly=appleOneDeepEnabled(args.ShowOnly),position=args.Position==="Forward"?"Forward":"Reverse";
  // If an explicit language parameter identifies an already Chinese original, preserve it unchanged.
  const url=typeof $request==="object"&&$request?String($request.url||""):"";
  const m=url.match(/[?&](?:lang|language)=(zh(?:-[a-z]+)?|cmn(?:-[a-z]+)?|yue(?:-[a-z]+)?)(?:&|$)/i);
  if(m){log("[AppleAI] FITNESS_DIRECT_NATIVE_CHINESE cues="+cues.length);return debug.done({});}
  log("[AppleAI] FITNESS_DIRECT_INPUT cues="+cues.length);
  const request=options=>new Promise((resolve,reject)=>{
   const {method="POST",timeout=5,...rest}=options;
   const params={...rest,timeout:timeout*1000,"auto-redirect":false,"auto-cookie":false,insecure:false};
   if(config.route!=="Current")params.node=config.route;
   debug.http[method.toLowerCase()](params,(err,r,data)=>{
    if(err)reject(new Error(/timeout|timed out|超时/i.test(String(err))?"TIMEOUT":"NETWORK_ERROR"));
    else resolve({statusCode:r?.statusCode??r?.status,body:data});
   });
  });
  const translated=await AppleAIFitnessTranslate(cues.map(c=>c.plain),"EN",target,config,request,log);
  const next=fitnessDirectMerge(body,cues,translated,showOnly,position);
  if(next===body)return debug.done({});
  const {headers,removed}=fitnessVttDeliveryHeaders($response.headers);
  log("[AppleAI] FITNESS_VTT_HEADERS removed="+removed);
  return debug.done({headers,body:next});
 }catch(_){log("[AppleAI] FITNESS_DIRECT_FAIL_OPEN");return debug.done({});}
}
