import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const source=read("Scripts/Fitness/v101/translate.js");
const direct=vm.runInNewContext(read("src/fitness/direct-vtt.js")+"\n({fitnessDirectVTT,fitnessDirectDeduplicate,fitnessDirectSkeleton,fitnessCueTicks})");
const title="Inhale to cow, tip your tailbone up, lift your chest on your inhale.";
const cn="吸气进入牛式，尾骨向上提，抬起胸部。";
const time=(n)=>"00:00:"+String(n).padStart(2,"0")+".000";
const hdr=(local="00:00:00.000",mpeg=90000)=>"WEBVTT\nX-TIMESTAMP-MAP=LOCAL:"+local+",MPEGTS:"+mpeg+"\n\n";
const cue=(id,a,b,txt,settings="")=>id+"\n"+time(a)+" --> "+time(b)+settings+"\n"+txt+"\n\n";
const translate=s=>s===title?cn:"中文："+s.replace(/[^A-Za-z0-9 ]/g,"").slice(0,40);
const getRows=p=>p.messages[1].content.split("\n\n").at(-1).split("\n");
function run(vtt,{arg={},hangAI=false,hangUpload=false,bad=false}={}){
 const posts=[],reports=[],doneCalls=[],timers=[],logs=[];let done,now=Date.now();
 const result=new Promise(r=>done=r);
 vm.runInNewContext(source,{
  Date:class extends Date{static now(){return now;}},
  $argument:{AppleAIKey:"sk-test",AppleAIModel:"Qwen/Qwen3-8B",AppleAIRoute:"DIRECT",AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST",ShowOnly:false,"Languages[1]":"ZH",Position:"Reverse",...arg},
  $request:{url:"https://hls-svod.itunes.apple.com/itunes-assets/x/a.webvtt?opaque=secret",method:"GET",headers:{}},
  $response:{status:200,headers:{"Content-Type":"text/vtt"},body:vtt},
  $httpClient:{get(o,cb){cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},
   post(o,cb){const p=JSON.parse(o.body);posts.push(p);if(hangAI)return;const rows=getRows(p),answer=bad?"English only":rows.length===1?translate(rows[0]):rows.map((x,i)=>(i+1)+". "+translate(x.replace(/^\d+\. /,""))).join("\n");
    cb(null,{status:200},JSON.stringify({choices:[{finish_reason:"stop",message:{content:answer}}]}));},
   put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));if(!hangUpload)cb(null,{status:201},"");}},
  console:{log(...x){logs.push(x.join(" "));}},$done:v=>{doneCalls.push(v);done(v);},
  setTimeout(fn,ms){const t={fn,at:now+ms,cleared:false};timers.push(t);return t;},clearTimeout(t){t.cleared=true;}
 });
 return {posts,reports,doneCalls,result,logs,advance(ms){now+=ms;for(const t of timers)if(!t.cleared&&t.at<=now){t.cleared=true;t.fn();}}};
}
test("same cue on opposing segment boundaries receives byte-identical context-independent request; shifted timestamp maps match",async()=>{
 const before=hdr()+cue("a",1,2,"Earlier exercise")+cue("b",2,3,title);
 // Different local timestamp, same absolute timeline (90000 ticks initial offset).
 const after=hdr("00:00:00.000",180000)+cue("b",1,2,title)+cue("c",3,4,"Next exercise");
 const a=run(before),b=run(after);const [av,bv]=await Promise.all([a.result,b.result]);
 const x=a.posts.find(p=>getRows(p).join("\n")===title),y=b.posts.find(p=>getRows(p).join("\n")===title);
 assert.deepEqual(x,y);assert.equal(x.top_k,1);assert.equal(x.frequency_penalty,0);assert.ok(av.body.includes(cn));assert.ok(bv.body.includes(cn));
 const e=a.reports[0].fitnessOverlap.edges.find(e=>e.position==="last"),f=b.reports[0].fitnessOverlap.edges.find(e=>e.position==="first");
 assert.equal(e.cue,f.cue);assert.equal(e.source,f.source);assert.equal(e.translation,f.translation);assert.equal(e.cue.length,32);
 assert.equal(a.reports[0].version,"1.0.1-fitness");assert.equal(a.reports[0].checks.nonCueBytesPreserved,true);
 assert.doesNotMatch(JSON.stringify(a.reports),/github_pat_TEST|sk-test|secret|Inhale to cow|吸气进入牛式/);
});
test("exact duplicate original timed cue removed, distinct timing and position retained; all identical texts use single translation",async()=>{
 const v=hdr()+cue("one",1,3,title)+cue("duplicate",1,3,title)+cue("different-time",4,5,title)+cue("different-layout",1,3,title," align:start")+cue("final",6,7,"Keep going");
 const d=direct.fitnessDirectDeduplicate(v,direct.fitnessDirectVTT(v));assert.equal(d.removed,1);assert.equal(d.cues.length,4);assert.ok(d.body.includes("different-time"));assert.ok(d.body.includes("different-layout"));assert.ok(!d.body.includes("duplicate"));
 const r=run(v),out=await r.result;
 assert.match(out.body,/different-time/);assert.doesNotMatch(out.body,/duplicate/);
 assert.equal((out.body.match(new RegExp(cn,"g"))||[]).length,3);
 assert.equal(r.posts.filter(p=>getRows(p).includes(title)).length,1);
 const report=r.reports[0];assert.equal(report.before.body.cues,5);assert.equal(report.after.body.cues,4);assert.equal(report.fitnessOverlap.removed,1);assert.equal(report.checks.cueCountPreserved,true);assert.equal(report.checks.nonCueBytesPreserved,true);
 assert.ok(report.events.some(e=>e.code==="FITNESS_DUPLICATE_CHECK"&&e.metrics.removed===1));
 assert.equal(direct.fitnessDirectSkeleton(out.body),direct.fitnessDirectSkeleton(d.body));
});
test("22 normal cues use five concurrent calls and retain all timing and metadata",async()=>{
 const v=hdr()+Array.from({length:22},(_,i)=>cue("c"+i,i,i+1,"Workout movement "+i)).join("");
 const r=run(v),out=await r.result;
 assert.equal(r.posts.length,5);assert.deepEqual(r.posts.map(p=>getRows(p).length),[1,1,7,7,6]);
 assert.equal(direct.fitnessDirectSkeleton(out.body),direct.fitnessDirectSkeleton(v));
 const report=r.reports[0],summary=report.events.find(e=>e.code==="FITNESS_FAST_SUMMARY").metrics;
 assert.equal(summary.translatedCjk,22);assert.equal(summary.cutoff,0);assert.equal(summary.budget,5000);assert.equal(summary.concurrency,5);
});
test("no logging means no upload, and slow AI or upload cannot extend previous deadline",async()=>{
 const v=hdr()+cue("a",1,2,title)+cue("b",2,3,"Keep going");
 const r=run(v,{arg:{AppleOneDebugUpload:false}});assert.ok((await r.result).body.includes(cn));assert.equal(r.reports.length,0);
 const ai=run(v,{hangAI:true});ai.advance(5000);await new Promise(r=>setImmediate(r));assert.equal(Object.keys(await ai.result).length,0);ai.advance(500);assert.equal(ai.doneCalls.length,1);
 const up=run(v,{hangUpload:true});await new Promise(r=>setImmediate(r));assert.equal(up.doneCalls.length,0);up.advance(1800);assert.ok((await up.result).body.includes(cn));assert.equal(up.doneCalls.length,1);
 const invalid=run(v,{bad:true});assert.equal(Object.keys(await invalid.result).length,0);
});
test("no persistence, same rule scope, direct upload only and v100 remains available",()=>{
 const p=read("Tests/fixtures/fitness-v103.plugin");
 assert.match(p,/#!version = 1\.0\.3-fitness/);assert.match(p,/Scripts\/Fitness\/v103\/translate\.js/);
 assert.match(p,/AppleOneDeepTrace = switch,false/);
 assert.doesNotMatch(source,/\$persistentStore|\$prefs|localStorage|sessionStorage/);
 assert.match(read("Scripts/Fitness/v100/translate.js"),/version:"1\.0\.0-fitness"/);
});
