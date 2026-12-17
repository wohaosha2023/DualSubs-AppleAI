import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const helper=fs.readFileSync(new URL("../src/debug/remote.js",import.meta.url),"utf8");
function run({isPrivate=true,enabled=true,fail=false,hang=false}={}){
 const arg={AppleOneDebugUpload:enabled,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST_SECRET",AppleAIMode:"AI"};
 const uploads=[],done=[],timers=[],gets=[];
 const http={get(o,cb){gets.push(o);if(!hang)cb(null,{status:200},JSON.stringify({private:isPrivate,full_name:"owner/logs"}));},put(o,cb){uploads.push(o);cb(null,{status:fail?429:201},"");}};
 const ctx=vm.createContext({$argument:arg,$request:{url:"https://hls.itunes.apple.com/file.webvtt?secret=SIGNED_URL&subtype=Translate",method:"GET",headers:{Authorization:"COOKIE_SECRET"}},$response:{status:200,body:"WEBVTT\n\nPRIVATE_TEXT"},$done:v=>done.push(v),console:{log(){}},$httpClient:http,setTimeout:fn=>timers.push(fn)});
 vm.runInContext(helper+'\nconst w=appleOneDebugWrap("test",$done,console,$httpClient);w.console.log("[AppleAI] AI_OK cues=2 ms=25");w.console.log("COOKIE_SECRET github_pat_TEST_SECRET PRIVATE_TEXT");w.done({body:"WEBVTT\\n\\nPRIVATE_OUTPUT"});w.done({});',ctx);
 for(const fn of timers)fn();
 return {arg,uploads,done,gets};
}
test("private-only upload, no raw secrets, native done once",()=>{const r=run();assert.equal(r.uploads.length,1);assert.equal(r.done.length,1);assert.equal(r.done[0].body,"WEBVTT\n\nPRIVATE_OUTPUT");assert.equal(r.arg.AppleOneDebugToken,undefined);const data=Buffer.from(JSON.parse(r.uploads[0].body).content,"base64").toString();for(const secret of ["COOKIE_SECRET","SIGNED_URL","PRIVATE_TEXT","PRIVATE_OUTPUT","github_pat_TEST_SECRET"])assert.ok(!data.includes(secret));const report=JSON.parse(data);assert.equal(report.events[0].code,"AI_OK");assert.equal(report.events[0].metrics.cues,2);});
test("public repo blocked, off makes no request, failures preserve output",()=>{for(const options of [{isPrivate:false},{enabled:false},{fail:true},{hang:true}]){const r=run(options);assert.equal(r.done.length,1);if(options.isPrivate===false||options.enabled===false||options.hang)assert.equal(r.uploads.length,0);if(options.enabled===false)assert.equal(r.gets.length,0);}});
