import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const pure=vm.runInNewContext(read("src/fitness/direct-vtt.js")+"\n({fitnessDirectVTT,fitnessDirectMerge})");
const body="\uFEFFWEBVTT\r\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:90000\r\n\r\nNOTE preserve this\r\nexample\r\n\r\nSTYLE\r\n::cue { color: white }\r\n\r\nREGION\r\nid:r\r\n\r\ncue-a\r\n00:00:01.000 --> 00:00:03.000 align:start\r\n<v Coach>Keep moving!</v>\r\n\r\n00:00:03.000 --> 00:00:04.500\r\nBreathe deeply!\r\n";
const expected=body.replace("<v Coach>Keep moving!</v>","继续运动！\r\n<v Coach>Keep moving!</v>").replace("Breathe deeply!","深呼吸！\r\nBreathe deeply!");
test("native VTT merge preserves IDs, metadata, CRLF, timestamps and markup",()=>{
 const cues=pure.fitnessDirectVTT(body);
 assert.equal(cues.length,2);assert.equal(cues[0].plain,"Keep moving!");assert.equal(cues[1].plain,"Breathe deeply!");
 assert.equal(pure.fitnessDirectMerge(body,cues,["继续运动！","深呼吸！"],false,"Reverse"),expected);
 assert.equal(pure.fitnessDirectMerge(body,cues,["继续运动！",undefined],true,"Forward"),body.replace("<v Coach>Keep moving!</v>","继续运动！"));
 assert.equal(pure.fitnessDirectMerge(body,cues,["bad\ntext","-->"],true,"Reverse"),body);
});
test("non-VTT and empty/malformed cues are safely bypassed",()=>{
 assert.equal(pure.fitnessDirectVTT("#EXTM3U\n"),null);
 assert.equal(pure.fitnessDirectVTT(new Uint8Array(5)),null);
 assert.equal(pure.fitnessDirectVTT("WEBVTT\n\nNOTE text\n").length,0);
 assert.equal(pure.fitnessDirectVTT("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n00:00:02.000 --> 00:00:03.000\nhi").length,0);
});
const generated=read("Scripts/Fitness/v100/translate.js");
function run({arg={},vtt=body,url="https://hls-svod.itunes.apple.com/itunes-assets/x/12345678-1234-1234-1234-123456789abc/segment.webvtt?opaque=secret",hang=false,hangUpload=false}={}){
 const posts=[],reports=[],doneCalls=[],timers=[],logs=[];let resolve,now=Date.now();
 const result=new Promise(r=>resolve=r);
 vm.runInNewContext(generated,{
  Date:class extends Date{static now(){return now;}},
  $argument:{AppleAIKey:"sk-test",AppleAIModel:"Qwen/Qwen3-8B",AppleAIRoute:"DIRECT",AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST",ShowOnly:false,"Languages[1]":"ZH",Position:"Reverse",...arg},
  $request:{url,method:"GET",headers:{}},
  $response:{status:200,headers:{"Content-Type":"application/octet-stream"},body:vtt},
  $httpClient:{get(o,cb){cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},post(o,cb){posts.push(o);if(!hang)cb(null,{status:200},JSON.stringify({choices:[{finish_reason:"stop",message:{content:"1. 继续运动！\n2. 深呼吸！"}}]}));},put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));if(!hangUpload)cb(null,{status:201},"");}},
  console:{log(...x){logs.push(x.join(" "));}},
  $done:v=>{doneCalls.push(v);resolve(v);},
  setTimeout(fn,ms){const t={fn,at:now+ms,cleared:false};timers.push(t);return t;},clearTimeout(t){t.cleared=true;}
 });
 return {posts,reports,doneCalls,result,logs,advance(ms){now+=ms;for(const t of timers)if(!t.cleared&&t.at<=now){t.cleared=true;t.fn();}}};
}
test("standalone script translates original URL without subtype and directly uploads redacted report",async()=>{
 const r=run(),v=await r.result;
 assert.equal(r.posts.length,1);assert.equal(v.body,expected);
 assert.equal(r.reports.length,1);
 const report=r.reports[0];
 assert.equal(report.version,"1.0.0-fitness");assert.equal(report.source,"fitness-translate");
 assert.equal(report.delivery,"modified");
 assert.equal(report.checks.cueCountPreserved,true);
 assert.equal(report.checks.timestampMapPreserved,true);
 assert.equal(report.checks.cueTimingPreserved,true);
 assert.ok(report.events.some(e=>e.code==="FITNESS_DIRECT_INPUT"));
 assert.ok(report.events.some(e=>e.code==="FITNESS_FAST_SUMMARY"&&e.metrics.translatedCjk===2));
 assert.doesNotMatch(JSON.stringify(report),/sk-test|github_pat_TEST|secret|Keep moving|Breathe deeply|继续运动/);
});
test("disabled logging still translates; Chinese source and non-VTT pass through",async()=>{
 const r=run({arg:{AppleOneDebugUpload:false}});assert.equal((await r.result).body,expected);assert.equal(r.reports.length,0);
 for(const opts of [{url:"https://hls.itunes.apple.com/x.webvtt?lang=zh-Hans"},{vtt:"#EXTM3U\n"}]){
  const x=run(opts);assert.equal(Object.keys(await x.result).length,0);assert.equal(x.posts.length,0);
 }
});
test("missing key, hung AI and hung upload all fail open within fixed budgets",async()=>{
 const key=run({arg:{AppleAIKey:""}});assert.equal(Object.keys(await key.result).length,0);assert.equal(key.posts.length,0);
 const ai=run({hang:true});ai.advance(5000);await new Promise(r=>setImmediate(r));assert.equal(Object.keys(await ai.result).length,0);ai.advance(500);assert.equal(ai.doneCalls.length,1);
 const upload=run({hangUpload:true});await new Promise(r=>setImmediate(r));assert.equal(upload.doneCalls.length,0);upload.advance(1800);assert.equal((await upload.result).body,expected);assert.equal(upload.doneCalls.length,1);
});
test("dedicated plugin scope only mutates native VTT; deep media probes off by default",()=>{
 const p=read("Tests/fixtures/fitness-v103.plugin"),rules=p.split("\n").filter(l=>l.startsWith("response if "));
 assert.match(p,/^hostname = hls\.itunes\.apple\.com, hls-svod\.itunes\.apple\.com$/m);
 assert.doesNotMatch(p,/\[(Rewrite|Rule)\]|iRingo|Composite|Master\.response/);
 assert.match(p,/AppleOneDeepTrace = switch,false/);assert.equal(rules.length,3);
 assert.match(rules[0],/webvtt\|vtt/);assert.match(rules[0],/translate\.js/);
 assert.ok(rules.slice(1).every(x=>x.includes("AppleOneDeepTrace")&&x.includes("AppleOneDebugUpload")));
 assert.ok(!rules[0].includes("subtype=Translate"));
});
