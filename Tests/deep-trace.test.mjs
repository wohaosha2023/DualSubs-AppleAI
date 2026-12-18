import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
const root=new URL("../",import.meta.url);
const common=fs.readFileSync(new URL("src/debug/deep-common.js",root),"utf8");
const helper=fs.readFileSync(new URL("src/debug/remote.js",root),"utf8");
const trace=vm.runInNewContext(common+"\nappleOneDeepTrace");
const fp=vm.runInNewContext(common+"\nappleOneDeepFingerprint");
const token="github_pat_TEST_PRIVATE_SECRET";
function resource(i=0){return {url:"https://hls-svod.itunes.apple.com/itunes-assets/PRIVATE_ASSET/chunk"+i+".m4s?auth=PRIVATE_SIGNED_QUERY",method:"GET",headers:{Range:"bytes=0-999",Authorization:"PRIVATE_AUTH"}};}
const response={status:206,headers:{"Content-Type":"video/mp4","Content-Range":"bytes 0-999/2000","Content-Length":"1000","Set-Cookie":"PRIVATE_COOKIE"}};
test("HMAC matches standard Node crypto and pairs exact URL and Range without exposure",()=>{
 const k=crypto.createHmac("sha256",token).update("AppleOne/DeepTrace/key/v1").digest();
 assert.equal(fp(token,"test"),crypto.createHmac("sha256",k).update("test").digest("hex").slice(0,32));
 const r=resource(),a=trace(r,undefined,"request",token,100),b=trace(r,response,"headers",token,120);
 assert.equal(a.fingerprint,b.fingerprint);assert.equal(a.selected,b.selected);assert.equal(b.status,206);assert.equal(b.contentKind,"video");assert.equal(b.responseRangeEnd,999);
 assert.notEqual(a.fingerprint,trace({...r,headers:{Range:"bytes=1000-1999"}},response,"headers",token).fingerprint);
 assert.notEqual(a.fingerprint,trace(r,response,"headers","other_token").fingerprint);
 assert.doesNotMatch(JSON.stringify([a,b]),/PRIVATE_|github_pat_/);
 assert.equal(trace({url:"https://evil.example/itunes-assets/chunk.m4s",method:"GET"},null,"request",token),undefined);
 assert.equal(trace({url:"https://hls.itunes.apple.com/itunes-assets/secret/license",method:"GET"},null,"request",token),undefined);
});
function run(mode,{req=resource(),res=response,enabled=true,upload=true,isPrivate=true,hang=false,dns=true}={}){
 const reports=[],done=[],gets=[],heads=[],timers=[];
 const path="Scripts/Debug/v617/deep-"+mode+".js";
 const ctx=vm.createContext({$argument:{AppleOneDeepTrace:enabled,AppleOneDebugUpload:upload,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:token},
  $request:req,$response:res,$done:x=>done.push(x),console:{log(){}},setTimeout:(fn,ms)=>timers.push({fn,ms}),
  $httpClient:{get(o,cb){gets.push(o);if(!hang)cb(null,{status:200},JSON.stringify({private:isPrivate,full_name:"owner/logs"}));},
   put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));cb(null,{status:201},"");},
   head(o,cb){heads.push(o);cb(null,{status:403},"");}},
  ...(dns?{$dns:{query(o,cb){cb(null,{protocol:"udp",fromCache:false,answers:[{type:"A",value:"203.0.113.10",ttl:60,name:"PRIVATE_DNS"},{type:"CNAME",value:"PRIVATE_CNAME"}]});}}}:{})
 });
 vm.runInContext(fs.readFileSync(new URL(path,root),"utf8"),ctx);
 return {reports,done,gets,heads,timers};
}
test("normal media is deterministic 1/8 sampled and unsampled errors still upload",()=>{
 let selected,skipped;
 for(let i=0;i<128;i++){const r=resource(i),t=trace(r,undefined,"request",token);if(t.selected)selected=r;else skipped=r;if(selected&&skipped)break;}
 assert.ok(selected&&skipped);
 const a=run("request",{req:selected,res:undefined}),b=run("response",{req:selected});
 assert.equal(a.reports.length,1);assert.equal(b.reports.length,1);assert.equal(a.reports[0].trace.fingerprint,b.reports[0].trace.fingerprint);
 assert.equal(a.reports[0].trace.stage,"request");assert.equal(b.reports[0].trace.stage,"headers");
 assert.equal(run("request",{req:skipped,res:undefined}).gets.length,0);
 assert.equal(run("response",{req:skipped}).gets.length,0);
 assert.equal(run("response",{req:skipped,res:{status:503,headers:{}}}).reports[0].trace.errorResponse,true);
 for(const r of [a,b]){assert.equal(Object.keys(r.done[0]).length,0);assert.doesNotMatch(JSON.stringify(r.reports),/PRIVATE_|github_pat_/);}
});
test("playlist collects structure but never modifies body, and default-off makes no requests",()=>{
 const req={url:"https://hls-svod.itunes.apple.com/itunes-assets/PRIVATE/foo.m3u8?SECRET=signed",method:"GET",headers:{}};
 const r=run("playlist",{req,res:{status:200,body:"#EXTM3U\n#EXTINF:6,\nPRIVATE_SEGMENT.m4s\n#EXT-X-ENDLIST"}});
 assert.equal(r.reports[0].before.body.segments,1);assert.equal(r.reports[0].trace.stage,"body");assert.deepEqual(Object.keys(r.done[0]),[]);
 assert.doesNotMatch(JSON.stringify(r.reports),/PRIVATE|signed/);
 for(const options of [{enabled:false},{upload:false}]){const a=run("probe",options);assert.equal(a.gets.length,0);assert.equal(a.heads.length,0);assert.equal(a.done.length,1);}
});
test("deep HTTP upload timeout caps at 1200ms, blocks public destinations, and never delays unsampled traffic",()=>{
 const req={url:"https://hls.itunes.apple.com/itunes-assets/PRIVATE/foo.m3u8",method:"GET"};
 const a=run("request",{req,hang:true,res:undefined});assert.equal(a.done.length,0);a.timers.find(t=>t.ms===1200).fn();assert.equal(a.done.length,1);
 const b=run("request",{req,isPrivate:false,res:undefined});assert.equal(b.reports.length,0);assert.equal(b.done.length,1);
});
test("DNS and HEAD probes upload compact fixed-host results, with unsupported DNS fallback",()=>{
 for(const dns of [true,false]){
  const r=run("probe",{dns});assert.equal(r.heads.length,4);assert.equal(r.reports.length,1);assert.equal(r.reports[0].probe.results.length,6);
  assert.equal(r.reports[0].probe.results.find(x=>x.type==="dns").result,dns?"ok":"unsupported");
  assert.equal(r.reports[0].probe.results.filter(x=>x.type==="head").length,4);
  assert.doesNotMatch(JSON.stringify(r.reports),/PRIVATE_DNS|PRIVATE_CNAME|github_pat_/);
  assert.ok(r.heads.every(x=>x.insecure===false&&x["auto-redirect"]===false&&x["auto-cookie"]===false));
 }
 const r=run("network");assert.equal(r.reports[0].networkEvent.kind,"network_changed");
});
test("existing Fitness body scripts add a pairing marker without changing output or forwarding deep arguments",()=>{
 const uploads=[],done=[];
 const req={url:"https://hls-svod.itunes.apple.com/itunes-assets/PRIVATE/foo.webvtt?subtype=Translate",method:"GET"};
 const ctx=vm.createContext({$argument:{AppleOneDeepTrace:true,AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:token,AppleAIMode:"AI"},
  $request:req,$response:{status:200,body:"WEBVTT\n"},$done:v=>done.push(v),console:{log(){}},setTimeout(){},
  $httpClient:{get(o,cb){cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},put(o,cb){uploads.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));cb(null,{status:201},"");}}});
 vm.runInContext(common+"\n"+helper+'\nconst w=appleOneDebugWrap("fitness-translate",$done,console,$httpClient);globalThis.cleaned=w.argument;w.done({body:"WEBVTT\\n"});',ctx);
 assert.equal(ctx.cleaned.AppleOneDeepTrace,undefined);assert.equal(uploads[0].trace.fingerprint,trace(req,null,"request",token).fingerprint);assert.equal(uploads[0].trace.stage,"body");assert.equal(done[0].body,"WEBVTT\n");
});
test("first-match ordering preserves original subtitle/manifest scripts and MITM list",()=>{
 const p=fs.readFileSync(new URL("Loon/DualSubs.AppleOne.Candidate.plugin",root),"utf8"),old=fs.readFileSync(new URL("Loon/DualSubs.AppleAI.plugin",root),"utf8");
 const lines=p.split("\n"),request=lines.findIndex(l=>l.includes("/deep-request.js")),response=lines.findIndex(l=>l.includes("/deep-response.js")),playlist=lines.findIndex(l=>l.includes("/deep-playlist.js"));
 assert.ok(playlist<response&&request<playlist&&lines.findIndex(l=>l.includes("/fitness-translate.js"))<request);
 assert.match(lines[request],/requires_body=false/);assert.match(lines[response],/requires_body=false/);assert.match(lines[playlist],/requires_body=true/);assert.match(lines[playlist],/mpegurl/);assert.match(p,/AppleOneDeepTrace = switch,false/);
 assert.equal(p.match(/^hostname = (.+)$/m)[1],"uts-api.itunes.apple.com, umc-tempo-api.apple.com, play-cdn.itunes.apple.com, "+old.match(/^hostname = (.+)$/m)[1]);
 assert.doesNotMatch(common,/\$persistentStore|\$prefs|localStorage|indexedDB/);
});
