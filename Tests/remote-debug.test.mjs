import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {instrument} from "../src/config/build-debug.mjs";
const helper=fs.readFileSync(new URL("../src/debug/remote.js",import.meta.url),"utf8");
const defaultArg={AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST_SECRET",AppleAIMode:"AI"};
function run({isPrivate=true,enabled=true,fail=false,hang=false,stringArgs=false,hostileHost=false,missing=false,frozen=false,manual=false,repoStatus=200,repoError=null,token=defaultArg.AppleOneDebugToken}={}){
 const arg={...defaultArg,AppleOneDebugUpload:enabled,AppleOneDebugToken:token};
 if(missing)delete arg.AppleOneDebugUpload;
 const uploads=[],done=[],timers=[],gets=[],logs=[];
 const http={get(o,cb){gets.push(o);if(!hang)cb(repoError,{status:repoStatus},JSON.stringify({private:isPrivate,full_name:"owner/logs"}));},put(o,cb){uploads.push(o);cb(null,{status:fail?429:201},"");}};
 const input=stringArgs?Object.entries(arg).map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&")+"&Languages%5B0%5D=EN":frozen?Object.freeze(arg):arg;
 const ctx=vm.createContext({$argument:input,$request:{url:hostileHost?"https://COOKIE_SECRET@hls.itunes.apple.com/file.webvtt":"https://hls.itunes.apple.com/file.webvtt?secret=SIGNED_URL&subtype=Translate",method:"GET",headers:{Authorization:"COOKIE_SECRET"}},$response:{status:200,body:"WEBVTT\n\nPRIVATE_TEXT"},$done:v=>done.push(v),console:{log(...v){logs.push(v.join(" "));}},$httpClient:http,setTimeout:fn=>timers.push(fn)});
 const source=manual?"self-test":"test";
 vm.runInContext(helper+'\nconst w=appleOneDebugWrap('+JSON.stringify(source)+',$done,console,$httpClient);globalThis.cleaned=w.argument;w.console.log("[AppleAI] AI_OK cues=2 ms=25");w.console.log("[AppleAI] COOKIE_SECRET PRIVATE_TEXT");w.done({body:"WEBVTT\\n\\nPRIVATE_OUTPUT"});w.done({});',ctx);
 for(const fn of timers)fn();
 return {arg,actualArg:ctx.cleaned,uploads,done,gets,logs};
}
test("private-only upload, no raw secrets, native done once",()=>{const r=run();assert.equal(r.uploads.length,1);assert.equal(r.done.length,1);assert.equal(r.done[0].body,"WEBVTT\n\nPRIVATE_OUTPUT");assert.equal(r.actualArg.AppleOneDebugToken,undefined);const data=Buffer.from(JSON.parse(r.uploads[0].body).content,"base64").toString();for(const secret of ["COOKIE_SECRET","SIGNED_URL","PRIVATE_TEXT","PRIVATE_OUTPUT","github_pat_TEST_SECRET"])assert.ok(!data.includes(secret));const report=JSON.parse(data);assert.equal(report.events[0].code,"AI_OK");assert.equal(report.events[0].metrics.cues,2);assert.ok(r.logs.some(s=>s.includes("START CONFIG_OK")));});
test("public repo blocked, off makes no request, failures preserve output",()=>{for(const options of [{isPrivate:false},{enabled:false},{fail:true},{hang:true}]){const r=run(options);assert.equal(r.done.length,1);if(options.isPrivate===false||options.enabled===false||options.hang)assert.equal(r.uploads.length,0);if(options.enabled===false)assert.equal(r.gets.length,0);}});
test("missing switch is visible without any network request",()=>{const r=run({missing:true});assert.equal(r.gets.length,0);assert.equal(r.done.length,1);assert.ok(r.logs.some(s=>s.includes("ARGUMENT_MISSING_OR_INVALID")));});
test("query-string arguments are stripped without disturbing indexed language settings",()=>{const r=run({stringArgs:true,hostileHost:true});assert.equal(r.uploads.length,1);assert.match(r.actualArg,/Languages%5B0%5D=EN/);assert.doesNotMatch(r.actualArg,/AppleOneDebug|github_pat_/);const report=JSON.parse(Buffer.from(JSON.parse(r.uploads[0].body).content,"base64"));assert.equal(report.version,"6.1.7-candidate");assert.equal(report.before.url.service,"other");assert.equal(report.before.url.host,undefined);assert.equal(report.events.length,1);assert.equal(r.gets[0].insecure,false);assert.equal(r.uploads[0].insecure,false);assert.equal(r.gets[0]["auto-redirect"],false);assert.equal(r.uploads[0]["auto-cookie"],false);});
test("immutable argument snapshot is never forwarded to upstream",()=>{const r=run({frozen:true});assert.equal(r.uploads.length,1);assert.equal(r.actualArg.AppleOneDebugToken,undefined);assert.equal(r.actualArg.AppleAIMode,"AI");const seen=[];const ctx=vm.createContext({$argument:Object.freeze({...defaultArg}),$done:v=>seen.push(v),console:{log(){}},$httpClient:{get(o,cb){cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},put(o,cb){cb(null,{status:201},"");}},setTimeout(){}});vm.runInContext(instrument('const passed=globalThis.$argument; $done({mode:passed.AppleAIMode,hasToken:Object.hasOwn(passed,"AppleOneDebugToken")});',"test",helper),ctx);assert.equal(seen[0].mode,"AI");assert.equal(seen[0].hasToken,false);});
test("manual self-test displays exact success, HTTP failure, missing token, disabled and timeout states",()=>{for(const [options,code] of [[{},"UPLOADED"],[{repoStatus:401,repoError:"denied"},"REPO_CHECK_FAILED_401"],[{isPrivate:false},"PRIVATE_REPO_REQUIRED"],[{enabled:false},"DISABLED"],[{missing:true},"ARGUMENT_MISSING_OR_INVALID"],[{token:""},"TOKEN_MISSING"],[{hang:true},"UPLOAD_DEADLINE"],[{fail:true},"UPLOAD_FAILED_429"]]){const r=run({...options,manual:true});assert.equal(r.done.length,1);assert.ok(r.done[0].content.startsWith(code));assert.doesNotMatch(r.done[0].content,/github_pat_/);if(code==="UPLOADED"){assert.equal(r.gets[0].timeout,5000);assert.equal(r.uploads[0].timeout,6000);assert.equal(JSON.parse(Buffer.from(JSON.parse(r.uploads[0].body).content,"base64")).source,"self-test");}}});
test("all instrumented rules use v2 object arguments, with one manual entry and intact indexed languages",()=>{const plugin=fs.readFileSync(new URL("../Loon/DualSubs.AppleOne.Candidate.plugin",import.meta.url),"utf8");const all=plugin.split("\n").filter(l=>l.includes("Scripts/Debug/v617/"));assert.equal(all.length,21);for(const line of all){assert.match(line,/^((request|response) if |generic then |cron |network-changed then )/);assert.match(line,/\$\{AppleOneDebugUpload\}, \$\{AppleOneDebugRepo\}, \$\{AppleOneDebugToken\}\}\)/);assert.doesNotMatch(line,/argument=\[/);}const lines=all.filter(l=>l.includes("/movie-translate.js")||l.includes("/fitness-translate.js"));assert.equal(lines.length,3);for(const line of lines)assert.match(line,/\$\{Languages\[0\]\}, \$\{Languages\[1\]\}/);assert.equal(all.filter(l=>l.startsWith("generic then")).length,1);});

function probe({source="fitness-master-manifest",before="#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=200\nhttps://example.test/SECRET_VIDEO.m3u8\n#EXT-X-MEDIA:TYPE=AUDIO,URI=\"SECRET_AUDIO.m3u8\"\n",after,enabled=true,status=200,watch=false}={}){
 const reports=[],done=[],timers=[];
 const ctx=vm.createContext({
  $argument:{...defaultArg,AppleOneDebugUpload:enabled},$request:{url:"https://hls.itunes.apple.com/SECRET_PATH.m4s?SECRET_QUERY",method:"GET",headers:{Range:"bytes=0-100",Authorization:"SECRET_HEADER"}},
  $response:{status,body:before,headers:{"Content-Type":"video/mp4","Content-Range":"bytes 0-100/1234","Content-Length":"101"}},
  $httpClient:{get(o,cb){cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},post(o,cb){if(!watch)cb(null,{status:200},"");},put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));cb(null,{status:201},"");}},
  $done:v=>done.push(v),console:{log(){}},setTimeout:(fn,ms)=>timers.push({fn,ms}),
 });
 vm.runInContext(helper+'\nglobalThis.w=appleOneDebugWrap('+JSON.stringify(source)+',$done,console,$httpClient);',ctx);
 if(watch){ctx.w.http.post({url:"https://api.siliconflow.cn/v1/chat/completions",body:"SECRET_BODY"},()=>{});const timer=timers.find(t=>t.ms===3500||t.ms===6000||t.ms===10000);assert.ok(timer);timer.fn();assert.equal(done.length,0);}
 ctx.w.done(after===undefined?{}:{body:after});
 for(const t of timers)t.fn();
 return {reports,done,timers};
}
test("Fitness watchdog reports pending operations before completion with same run ID",()=>{
 const {reports,done}=probe({source:"fitness-composite",watch:true,after:"WEBVTT\n"});
 assert.equal(reports.length,2);assert.equal(done.length,1);
 assert.equal(reports[0].phase,"watchdog");assert.equal(reports[0].httpPending,1);assert.equal(reports[0].watchdog.thresholdMs,6000);
 assert.equal(reports[1].phase,"complete");assert.equal(reports[1].runId,reports[0].runId);
 assert.doesNotMatch(JSON.stringify(reports),/SECRET_/);
});
test("manifest probe reports changed video/audio URIs without exposing them",()=>{
 const {reports,done}=probe({after:"#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=200\nhttps://example.test/SECRET_REPLACED.m3u8\n#EXT-X-MEDIA:TYPE=AUDIO,URI=\"SECRET_AUDIO.m3u8\"\n"});
 assert.equal(reports.length,1);assert.equal(done.length,1);assert.equal(reports[0].checks.variantCountPreserved,true);assert.equal(reports[0].checks.variantAudioUrisPreserved,false);
 assert.doesNotMatch(JSON.stringify(reports),/SECRET_/);
});
test("VTT probe verifies cue count, timing and exact timestamp map",()=>{
 const before="WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:90000\n\n00:00:01.000 --> 00:00:02.000\nSECRET_TEXT\n";
 const after=before.replace("SECRET_TEXT","中文字幕").replace("MPEGTS:90000","MPEGTS:180000");
 const {reports}=probe({source:"fitness-translate",before,after});
 const checks=reports[0].checks;assert.equal(checks.cueCountPreserved,true);assert.equal(checks.cueTimingPreserved,true);assert.equal(checks.timestampMapPreserved,false);
 assert.doesNotMatch(JSON.stringify(reports),/SECRET_TEXT|90000|180000|中文字幕/);
});
test("media error observer is header only, opt-in, no new diagnostic storage",()=>{
 const {reports}=probe({source:"apple-media-error",before:null,status:503});
 assert.equal(reports[0].before.status,503);assert.equal(reports[0].before.body.kind,"absent");assert.equal(reports[0].before.hasRangeRequest,true);assert.equal(reports[0].before.responseHeaders.contentLength,101);
 const off=probe({enabled:false});assert.equal(off.timers.length,0);assert.equal(off.reports.length,0);assert.equal(off.done.length,1);
 const plugin=fs.readFileSync(new URL("../Loon/DualSubs.AppleOne.Candidate.plugin",import.meta.url),"utf8");
 const rule=plugin.split("\n").find(l=>l.includes("/apple-media-error.js"));assert.match(rule,/\$\{response.status\} == 503/);assert.match(rule,/enable=\$\{AppleOneDebugUpload\}/);assert.match(rule,/requires_body=false/);
 assert.doesNotMatch(helper,/\$persistentStore|\$prefs|localStorage|indexedDB/);
});
test("Fitness AI wrapper rejects damaged subtitle timings and does not wait for upload when disabled",()=>{
 const before="WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:90000\n\n00:00:01.000 --> 00:00:02.000\nOriginal\n";
 const after=before.replace("00:00:02.000","00:00:03.000");
 const result=probe({source:"fitness-translate",before,after});
 assert.equal(result.reports[0].checks.cueTimingPreserved,false);
 assert.equal(result.reports[0].delivery,"original");
 assert.equal(result.reports[0].fallbackReason,"structure");
 assert.equal(Object.keys(result.done[0]).length,0);
 const off=probe({source:"fitness-translate",before,after,enabled:false});
 assert.equal(off.reports.length,0);assert.equal(Object.keys(off.done[0]).length,0);
});
test("Fitness AI hard fail-open timer and upload deadline cap release even without callbacks",()=>{
 const timers=[],done=[],gets=[],reports=[];
 const ctx=vm.createContext({$argument:{...defaultArg},$response:{status:200,body:"WEBVTT\n"},$request:{url:"https://hls.itunes.apple.com/segment.webvtt"},$done:v=>done.push(v),console:{log(){}},$httpClient:{get(o,cb){gets.push(o);cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));}},setTimeout(fn,ms){timers.push({fn,ms});}});
 vm.runInContext(helper+'\nglobalThis.w=appleOneDebugWrap("fitness-translate",$done,console,$httpClient);',ctx);
 assert.equal(gets.length,1);assert.equal(reports.length,0);
 timers.find(t=>t.ms===5500).fn();
 assert.equal(reports.length,1);assert.ok(reports[0].events.some(e=>e.code==="FITNESS_HARD_FALLBACK"));
 assert.equal(done.length,0);timers.find(t=>t.ms===1800).fn();
 assert.equal(done.length,1);assert.equal(Object.keys(done[0]).length,0);ctx.w.done({body:"late"});assert.equal(done.length,1);
});
