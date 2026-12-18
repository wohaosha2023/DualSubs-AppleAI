import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync(new URL("../src/fitness/fast-translate.js",import.meta.url),"utf8");
const cfg={mode:"AI",key:"sk-test",model:"Qwen/Qwen3-8B",route:"DIRECT"};
const lines=Array.from({length:22},(_,i)=>"Fitness exercise "+(i+1));
const success=(n=3)=>({statusCode:200,body:JSON.stringify({choices:[{finish_reason:"stop",message:{content:Array.from({length:n},(_,i)=>`${i+1}. 中文${i+1}`).join("\n")}}]})});
function runtime(){
 const timers=[],logs=[];let now=100000;
 const Clock=class extends Date{static now(){return now;}};
 const f=vm.runInNewContext(source+"\nAppleAIFitnessTranslate",{Date:Clock,setTimeout(fn,ms){const t={fn,ms,at:now+ms,cleared:false};timers.push(t);return t;},clearTimeout(t){t.cleared=true;}});
 return {f,timers,logs,log:v=>logs.push(v),advance(ms){now+=ms;for(const t of timers)if(!t.cleared&&t.at<=now){t.cleared=true;t.fn();}}};
}
test("22 cues fit into five parallel requests with an early priority batch, all translations preserved",async()=>{
 const r=runtime(),calls=[];
 const result=await r.f(lines,"EN","ZH",cfg,async opts=>{const p=JSON.parse(opts.body);calls.push(p);const n=p.messages[1].content.split("\n").filter(x=>/^\d+\. /.test(x)).length;return success(n);},r.log);
 assert.equal(calls.length,5);assert.equal(result.length,22);assert.ok(result.every(v=>v.startsWith("中文")));
 assert.ok(r.logs.some(x=>x.includes("translated=22 translatedCjk=22 firstCues=3 firstTranslated=3 fallback=0")));
});
test("hard cutoff releases partial success even if other requests never answer",async()=>{
 const r=runtime();let resolveLate;let calls=0;
 const p=r.f(lines,"EN","ZH",cfg,()=>{calls++;if(calls===1)return Promise.resolve(success());if(calls===2)return new Promise(resolve=>resolveLate=resolve);return new Promise(()=>{});},r.log);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,5);r.advance(5000);
 const result=await p;assert.equal(result.filter(Boolean).length,3);assert.ok(r.logs.some(x=>x.includes("translated=3 translatedCjk=3 firstCues=3 firstTranslated=3 fallback=19 cutoff=1")));
 resolveLate(success());await Promise.resolve();await Promise.resolve();assert.equal(result.filter(Boolean).length,3);
});
test("HTTP failure, malformed response, and missing key preserve original cues",async()=>{
 for(const request of [async()=>({statusCode:429}),async()=>({statusCode:200,body:"bad json"}),async()=>{throw Error("TIMEOUT");}]){
  const r=runtime(),v=await r.f(lines,"EN","ZH",cfg,request,r.log);assert.ok(v.every(x=>x===undefined));
 }
 const r=runtime();const v=await r.f(lines,"EN","ZH",{...cfg,key:""},()=>{throw Error("must not request");},r.log);assert.ok(v.every(x=>x===undefined));
});
test("partial numbered response salvages valid rows, rejects duplicated indices and escapes VTT markup",async()=>{
 const r=runtime(),v=await r.f(lines.slice(0,5),"EN","ZH",cfg,async()=>({statusCode:200,body:JSON.stringify({choices:[{message:{content:"1. 中文1\n2. 重复\n2. 不可信\n4. <标签>\n9. 越界"}}]})}),r.log);
 assert.equal(v[0],"中文1");assert.equal(v[1],undefined);assert.equal(v[2],undefined);assert.equal(v[3],"&lt;标签&gt;");assert.equal(v[4],undefined);
});
test("truncated final numbered row is not delivered",async()=>{
 const r=runtime(),v=await r.f(lines.slice(0,3),"EN","ZH",cfg,async()=>({statusCode:200,body:JSON.stringify({choices:[{finish_reason:"length",message:{content:"1. 已完成\n2. 未完成"}}]})}),r.log);
 assert.equal(v[0],"已完成");assert.equal(v[1],undefined);assert.equal(v[2],undefined);
});
test("generated Loon Fitness script actually uses new AI batch path and preserves VTT",async()=>{
 const source=fs.readFileSync(new URL("../Scripts/Debug/v616/fitness-translate.js",import.meta.url),"utf8");
 const vtt="WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:90000\n\n"+Array.from({length:22},(_,i)=>`${i+1}\n00:00:${String(i).padStart(2,"0")}.000 --> 00:00:${String(i+1).padStart(2,"0")}.000\nFitness exercise ${i+1}\n`).join("\n");
 const posts=[],logs=[],reports=[],callbacks=[];let finished;
 const result=new Promise(resolve=>finished=resolve);
 const ctx=vm.createContext({
  $loon:"3.5.1", $script:{startTime:Date.now()/1000}, $argument:{AppleAIMode:"AI",AppleAIKey:"sk-test",AppleAIModel:"Qwen/Qwen3-8B",AppleAIRoute:"DIRECT",AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST",ShowOnly:false,Types:"Official,Translate","Languages[0]":"EN","Languages[1]":"ZH",Position:"Reverse",Vendor:"Google",Storage:"Argument",LogLevel:"WARN"},
  $request:{url:"https://hls-svod.itunes.apple.com/itunes-assets/x/12345678-1234-1234-1234-123456789abc/segment.webvtt?subtype=Translate",method:"GET",headers:{}},
  $response:{status:200,headers:{"Content-Type":"text/vtt"},body:vtt},
  $persistentStore:{read(){return null;},write(){return true;}},
  $httpClient:{get(o,cb){cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},post(o,cb){posts.push(o);const n=JSON.parse(o.body).messages[1].content.split("\n").filter(x=>/^\d+\. /.test(x)).length;cb(null,{status:200},success(n).body);},put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));cb(null,{status:201},"");}},
  console:{log(...x){logs.push(x.join(" "));},error(...x){logs.push(x.join(" "));},warn(...x){logs.push(x.join(" "));}},
  $done:v=>finished(v),
  setTimeout(fn,ms){callbacks.push({fn,ms});return callbacks.length;},clearTimeout(){},
 });
 vm.runInContext(source,ctx);
 const done=await Promise.race([result,new Promise((_,reject)=>setTimeout(()=>reject(Error("No done: "+logs.slice(-8).join(" | "))),500))]);
 assert.equal(posts.length,5);assert.match(done.body,/中文/);assert.match(done.body,/Fitness exercise/);
 assert.equal(reports.length,1);assert.equal(reports[0].checks.cueTimingPreserved,true);assert.ok(reports[0].events.some(e=>e.code==="FITNESS_FAST_SUMMARY"&&e.metrics.translated===22));assert.doesNotMatch(JSON.stringify(reports),/sk-test|github_pat_TEST|Fitness exercise/);
});

test("prioritizes first cues and completes five moderate-latency batches before the new deadline",async()=>{
 const r=runtime(),calls=[];
 const p=r.f(lines,"EN","ZH",cfg,opts=>new Promise(resolve=>{
   const n=JSON.parse(opts.body).messages[1].content.split("\n").filter(x=>/^\d+\. /.test(x)).length;
   calls.push({n,resolve});
 }),r.log);
 assert.deepEqual(calls.map(x=>x.n),[3,5,5,5,4]);
 r.advance(2200);calls[0].resolve(success(3));await new Promise(resolve=>setImmediate(resolve));
 r.advance(1600);for(const call of calls.slice(1))call.resolve(success(call.n));
 const result=await p;assert.equal(result.filter(Boolean).length,22);assert.ok(r.logs.some(x=>x.includes("firstTranslated=3 fallback=0 cutoff=0")));
});
