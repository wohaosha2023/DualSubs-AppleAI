import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const body="WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:90000\n\n1\n00:00:01.000 --> 00:00:02.000\nKeep going!\n";
const oldHeaders={"content-type":"application/octet-stream","content-length":"116","CONTENT-ENCODING":"gzip","Transfer-Encoding":"chunked","ETag":"secretetag","Digest":"secret-digest","Last-Modified":"secret-date","Cache-Control":"max-age=90","X-Apple-Test":"kept"};
function run(version,{headers=oldHeaders,missingKey=false,hangUpload=false}={}){
 const requests=[],reports=[],done=[];let resolve,now=Date.now();const result=new Promise(r=>resolve=r),timers=[];
 vm.runInNewContext(read("Scripts/Fitness/"+version+"/translate.js"),{
  Date:class extends Date{static now(){return now;}},
  $argument:{AppleAIKey:missingKey?"":"sk-test",AppleAIModel:"Qwen/Qwen3-8B",AppleAIRoute:"DIRECT",AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST",ShowOnly:false,"Languages[1]":"ZH",Position:"Reverse"},
  $request:{url:"https://hls-svod.itunes.apple.com/itunes-assets/x/a.webvtt?token=private",method:"GET",headers:{}},
  $response:{status:200,headers,body},
  $httpClient:{get(o,cb){cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));},post(o,cb){requests.push(JSON.parse(o.body));cb(null,{status:200},JSON.stringify({choices:[{finish_reason:"stop",message:{content:"继续加油！"}}]}));},put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));if(!hangUpload)cb(null,{status:201},"");}},
  console:{log(){}},$done:v=>{done.push(v);resolve(v);},
  setTimeout(fn,ms){const t={fn,at:now+ms,cleared:false};timers.push(t);return t;},clearTimeout(t){t.cleared=true;}
 });
 return {requests,reports,done,result,advance(ms){now+=ms;for(const t of timers)if(!t.cleared&&t.at<=now){t.cleared=true;t.fn();}}};
}
test("v103 sends identical AI request and translated body as v102, fixes only HTTP delivery headers",async()=>{
 const old=run("v102"),current=run("v103");
 const [a,b]=await Promise.all([old.result,current.result]);
 assert.deepEqual(old.requests,current.requests);assert.equal(a.body,b.body);
 assert.equal(b.headers["Content-Type"],"text/vtt; charset=utf-8");assert.equal(b.headers["Cache-Control"],"max-age=90");assert.equal(b.headers["X-Apple-Test"],"kept");
 assert.equal(Object.keys(b.headers).length,3);
 const report=current.reports[0];assert.equal(report.version,"1.0.3-fitness");assert.equal(report.before.responseHeaders.contentKind,"other");assert.equal(report.before.responseHeaders.contentEncoding,"gzip");assert.equal(report.before.responseHeaders.hasETag,true);
 assert.equal(report.after.responseHeaders.contentKind,"vtt");assert.equal(report.after.responseHeaders.hasETag,false);assert.equal(report.after.body.utf8Bytes,Buffer.byteLength(b.body,"utf8"));
 assert.ok(Object.values(report.checks).every(Boolean));assert.doesNotMatch(JSON.stringify(report),/secretetag|secret-digest|secret-date|X-Apple-Test|sk-test|github_pat_TEST|Keep going|继续加油|token=private/);
});
test("range response and missing key return original headers/body untouched",async()=>{
 for(const options of [{headers:{...oldHeaders,"Content-Range":"bytes 0-99/200"}},{missingKey:true}]){
  const r=run("v103",options);assert.equal(Object.keys(await r.result).length,0);assert.equal(r.requests.length,0);assert.equal(r.reports.length,1);
 }
});
test("direct GitHub upload deadline and once-only delivery remain unchanged",async()=>{
 const r=run("v103",{hangUpload:true});await new Promise(x=>setImmediate(x));assert.equal(r.done.length,0);r.advance(1800);assert.match((await r.result).body,/继续加油/);assert.equal(r.done.length,1);
});
