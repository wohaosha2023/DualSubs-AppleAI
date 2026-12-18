import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const source=read("src/debug/deep-common.js")+"\n"+read("src/fitness/quality.js");
const pure=vm.runInNewContext(source+"\n({fqPlaylist,fqHeaderMeta,fqURL,fqID})");
const host="https://hls-svod.itunes.apple.com",base=host+"/itunes-assets/course/master.m3u8?secret=abc",video=host+"/itunes-assets/course/video-v1.m3u8?secret=def";
const master='#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=600000,AVERAGE-BANDWIDTH=450000,RESOLUTION=640x360,FRAME-RATE=30,CODECS="avc1,mp4a"\nvideo-v1.m3u8?secret=def\n#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080\nvideo-v2.m3u8?secret=ghi\n';
const vod="#EXTM3U\n#EXTINF:4,\n#EXT-X-BYTERANGE:100000@0\nvideo.cmfv?token=secret\n#EXTINF:6,\n#EXT-X-BYTERANGE:150000\nvideo.cmfv?token=other\n#EXT-X-ENDLIST\n";
const sample=(url,body,headers={})=>pure.fqPlaylist({url,method:"GET"},{status:200,body,headers},"github_pat_TEST");
test("quality manifest reports variants, exact keyed rendition matching, byte-range encoded bitrate, and no secrets",()=>{
 const m=sample(base,master,{"Content-Length":"1200","X-Cache":"TCP_HIT","Server-Timing":"edge;dur=23, origin;dur=100, evil;desc=SECRET_TOKEN"});
 const v=sample(video,vod);assert.equal(m.kind,"master");assert.equal(m.variants.length,2);assert.equal(m.variants[0].width,640);assert.equal(m.variants[0].bandwidth,600000);assert.equal(m.variants[1].height,1080);assert.equal(m.variants[0].id,v.id);
 assert.equal(v.encodedBitrateEstimate,200000);assert.equal(v.segments,2);assert.equal(v.durationSeconds,10);
 assert.equal(m.headers.cache,"hit");assert.equal(m.headers.serverTimingMs.edge,23);
 assert.doesNotMatch(JSON.stringify([m,v]),/secret|github_pat_TEST|itunes-assets|video-v1|SECRET_TOKEN|avc1/i);
});
test("quality refuses other hosts, non-playlist bodies, media, live, subtitles, audio, oversized body",()=>{
 for(const [url,body] of [[host+"/video.mp4",vod],["https://evil.test/video.m3u8",master],[host+"/x.m3u8","#EXTINF:2,\nfile"],[video,vod.replace("#EXT-X-ENDLIST","")],[host+"/x_subtitles_V1.m3u8",vod],[host+"/audio.m3u8",vod],[video,vod.replaceAll(".cmfv",".m4a")],[video,"#EXTM3U\n"+"x".repeat(262144)]])assert.equal(sample(url,body),null);
 const partial=sample(video,vod.replace("#EXT-X-BYTERANGE:150000\n",""));assert.equal(partial.encodedBitrateEstimate,undefined);
});
function run(mode,{args={},status=200,body=master,hangGet=false,hangPut=false,publicRepo=false,hangHead=false}={}){
 const done=[],gets=[],puts=[],heads=[],timers=[];let now=Date.now(),resolve;const result=new Promise(r=>resolve=r);
 const ctx={Date:class extends Date{static now(){return now;}},$argument:{AppleOneQualityTrace:true,AppleOneDeepTrace:false,AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST",...args},$request:{url:base,method:"GET",headers:{Cookie:"do-not-leak"}},$response:{status,body,headers:{}},$done:v=>{done.push(v);resolve(v);},
  $httpClient:{get(o,cb){gets.push(o);if(!hangGet)cb(null,{status:200},JSON.stringify({private:!publicRepo,full_name:"owner/logs"}));},put(o,cb){puts.push(o);if(!hangPut)cb(null,{status:201},"");},head(o,cb){heads.push(o);if(!hangHead)cb(null,{status:403,headers:{"Server-Timing":"edge;dur=20"}},"");}},
  setTimeout(fn,ms){const x={fn,time:now+ms,cleared:false};timers.push(x);return x;},clearTimeout(x){x.cleared=true;}
 };
 vm.runInNewContext(read("Scripts/Fitness/quality205/"+mode+".js"),ctx);return {done,gets,puts,heads,result,advance(ms){now+=ms;for(const t of timers)if(!t.cleared&&t.time<=now){t.cleared=true;t.fn();}}};
}
test("manifest never changes response; direct private upload bounded to 750ms, no public repository or extra media traffic",async()=>{
 const a=run("playlist");assert.equal(Object.keys(await a.result).length,0);assert.equal(a.gets.length,1);assert.equal(a.puts.length,1);assert.equal(a.heads.length,0);
 const j=JSON.parse(Buffer.from(JSON.parse(a.puts[0].body).content,"base64"));assert.equal(j.quality.variants[0].height,360);assert.equal(j.version,"1.0.0-quality205");assert.doesNotMatch(JSON.stringify(j),/secret=|github_pat_TEST|do-not-leak|itunes-assets/);
 for(const opts of [{publicRepo:true},{args:{AppleOneDeepTrace:true}},{args:{AppleOneQualityTrace:false}},{args:{AppleOneDebugUpload:false}}]){const r=run("playlist",opts);assert.equal(Object.keys(await r.result).length,0);assert.equal(r.puts.length,0);}
 for(const opts of [{hangGet:true},{hangPut:true}]){const r=run("playlist",opts);r.advance(750);assert.equal(Object.keys(await r.result).length,0);assert.equal(r.done.length,1);}
});
test("independent probe only HEADs known roots; no media downloads, no raw headers, respects switch",async()=>{
 const r=run("probe");await r.result;assert.equal(r.heads.length,4);assert.equal(r.heads.filter(h=>h.node==="DIRECT").length,2);assert.ok(r.heads.every(o=>/^https:\/\/hls(?:-svod)?\.itunes\.apple\.com\/$/.test(o.url)&&!o["auto-redirect"]&&!o["auto-cookie"]&&!o.insecure));
 const j=JSON.parse(Buffer.from(JSON.parse(r.puts[0].body).content,"base64"));assert.equal(j.quality.results.length,4);assert.equal(j.quality.results[0].status,403);assert.equal(j.quality.results[0].headers.serverTimingMs.edge,20);
 const slow=run("probe",{hangHead:true});slow.advance(2600);await slow.result;assert.equal(slow.done.length,1);
});
test("new rules are manifest-only and cron; v100 translation remains byte-identical; no persistence",()=>{
 const p=read("Tests/fixtures/fitness-v205.plugin"),old=read("Tests/fixtures/fitness-v100.plugin");
 assert.equal(p.split("\n").find(l=>l.includes("v100/translate.js")),old.split("\n").find(l=>l.includes("v100/translate.js")));
 assert.equal(p.match(/^hostname = (.*)$/m)[1],old.match(/^hostname = (.*)$/m)[1]);
 const lines=p.split("\n").filter(l=>l.includes("quality205/"));assert.equal(lines.length,2);assert.ok(lines[0].startsWith("response if "));assert.ok(lines[1].startsWith("cron "));
 assert.match(lines[0],/AppleOneDebugUpload/);assert.match(lines[0],/AppleOneDeepTrace/);
 for(const f of ["playlist","probe"])assert.doesNotMatch(read("Scripts/Fitness/quality205/"+f+".js"),/\$persistentStore|\$prefs|localStorage|sessionStorage|nativeDone\(\{body/);
});
