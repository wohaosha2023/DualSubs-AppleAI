import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const pure=vm.runInNewContext(read("src/fitness/isolated-hls.js")+"\n({fitnessLocalURL,fitnessDecodeLocal,fitnessRewriteMaster,fitnessRewriteSubtitlePlaylist,fitnessResolveURI,fitnessCdnURL})");
const cdn="https://hls-svod.itunes.apple.com/itunes-assets/x/12345678-1234-1234-1234-123456789abc/";
const masterURL="https://play-edge.itunes.apple.com/WebObjects/MZPlay.woa/hls/workout/playlist.m3u8?private=master";
const upstreamMaster=cdn+"master.m3u8?token=master";
const en=cdn+"en_subtitles_V1.m3u8?token=abc%2Fdef&sig=secret%3D";
const other=cdn+"ja_subtitles_V1.m3u8";
const audio=cdn+"audio.m3u8?sig=audio";
const video=cdn+"video.m3u8?sig=video";
const vtt=cdn+"sub-01.webvtt?sig=subtitle%2B%3D";
const rawVtt="WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:90000\n\n1\n00:00:01.000 --> 00:00:02.000 align:start\nKeep going!\n";
const master="#EXTM3U\r\n#EXT-X-VERSION:6\r\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID=\"audio\",NAME=\"English, original\",URI=\""+audio+"\"\r\n#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID=\"sub\",NAME=\"English, CC\",LANGUAGE=\"en-US\",URI=\""+en+"\"\r\n#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID=\"sub\",NAME=\"Japanese\",LANGUAGE=\"ja\",URI=\""+other+"\"\r\n#EXT-X-STREAM-INF:BANDWIDTH=1000000,AUDIO=\"audio\",SUBTITLES=\"sub\"\r\n"+video+"\r\n";
const playlist="#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:60\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:60,\nsub-01.webvtt?sig=subtitle%2B%3D\n#EXT-X-DISCONTINUITY\n#EXTINF:20,\n"+cdn+"sub-02.vtt?sig=other\n#EXT-X-ENDLIST\n";
const localList=pure.fitnessLocalURL("playlist",en),localVtt=pure.fitnessLocalURL("vtt",vtt);
test("native master changes only original English subtitle URI, preserves all other bytes",()=>{
 const r=pure.fitnessRewriteMaster(master,masterURL);
 assert.equal(r.ok,true);assert.equal(r.changed,1);assert.equal(r.body,master.replace(en,localList));
 assert.equal(pure.fitnessDecodeLocal(localList).upstream,en);
 assert.ok(r.body.includes(audio));assert.ok(r.body.includes(video));assert.ok(r.body.includes(other));
});
test("redirected master rebases equivalent relative audio and video addresses; original signed query intact",()=>{
 const relative=master.replace(audio,"audio.m3u8?sig=audio").replace(video,"video.m3u8?sig=video").replace(en,"en_subtitles_V1.m3u8?token=abc%2Fdef&sig=secret%3D");
 const r=pure.fitnessRewriteMaster(relative,upstreamMaster,true);
 assert.equal(r.ok,true);assert.equal(r.equivalent,2);assert.equal(r.body,master.replace(en,localList));
 assert.equal(pure.fitnessResolveURI("../x.webvtt?token=x%2F",cdn+"folder/a.m3u8"),cdn+"x.webvtt?token=x%2F");
 const drm=relative.replace("#EXT-X-VERSION:6","#EXT-X-VERSION:6\r\n#EXT-X-SESSION-KEY:METHOD=AES-128,URI=\"relative.key\"");
 assert.equal(pure.fitnessRewriteMaster(drm,upstreamMaster,true).ok,false);
});
test("subtitle playlist only rewrites full WebVTT segment URLs and preserves timing, discontinuity, ENDLIST",()=>{
 const p=pure.fitnessRewriteSubtitlePlaylist(playlist,en);
 assert.equal(p.ok,true);assert.equal(p.changed,2);
 assert.equal(p.body,playlist.replace("sub-01.webvtt?sig=subtitle%2B%3D",localVtt).replace(cdn+"sub-02.vtt?sig=other",pure.fitnessLocalURL("vtt",cdn+"sub-02.vtt?sig=other")));
 for(const bad of [playlist.replace("sub-01.webvtt","sub-01.m4s"),playlist.replace("#EXT-X-VERSION:3","#EXT-X-VERSION:3\n#EXT-X-KEY:METHOD=AES-128,URI=\"key\""),playlist.replace("#EXTINF:60,","#EXT-X-BYTERANGE:10@0\n#EXTINF:60,"),playlist.replace("#EXT-X-VERSION:3","#EXT-X-VERSION:3\n#EXT-X-MAP:URI=\"header.vtt\"")])assert.equal(pure.fitnessRewriteSubtitlePlaylist(bad,en).ok,false);
});
test("invalid local routes cannot be used to make arbitrary network requests",()=>{
 for(const evil of ["https://evil.example/a.webvtt","http://hls-svod.itunes.apple.com/itunes-assets/a.webvtt","https://hls-svod.itunes.apple.com@evil.example/itunes-assets/a.webvtt","https://hls-svod.itunes.apple.com:443/itunes-assets/a.webvtt","https://hls-svod.itunes.apple.com/itunes-assets/x.mp4","https://hls-svod.itunes.apple.com/itunes-assets/../a.webvtt","https://hls-svod.itunes.apple.com/itunes-assets/%2e%2e/a.webvtt","https://hls-svod.itunes.apple.com/itunes-assets/x.webvtt#fragment"]){
  assert.equal(pure.fitnessLocalURL("vtt",evil),null);
  assert.equal(pure.fitnessDecodeLocal("https://fitness-subtitles.invalid/v1/vtt.webvtt?u="+encodeURIComponent(evil)),null);
 }
 assert.equal(pure.fitnessLocalURL("playlist",video),null);
 assert.equal(pure.fitnessDecodeLocal(localVtt+"&other=x"),null);
});
function run(file,{url=masterURL,response,sourceStatus=200,sourceBody=playlist,sourceHeaders={},hangSource=false,hangAI=false,hangUpload=false,arg={},reqHeaders={},method="GET",version="v200"}={}){
 const gets=[],posts=[],reports=[],done=[],timers=[],logs=[];let resolve,now=Date.now();const result=new Promise(r=>resolve=r);
 const context={
  Date:class extends Date{static now(){return now;}},
  $argument:{AppleAIKey:"sk-test",AppleAIModel:"Qwen/Qwen3-8B",AppleAIRoute:"DIRECT",AppleOneSourceRoute:"Current",AppleOneDebugUpload:true,AppleOneDebugRepo:"owner/logs",AppleOneDebugToken:"github_pat_TEST",ShowOnly:false,"Languages[1]":"ZH",Position:"Reverse",...arg},
  $request:{url,method,headers:reqHeaders},
  $httpClient:{get(o,cb){gets.push(o);if(o.url.startsWith("https://api.github.com/"))return cb(null,{status:200},JSON.stringify({private:true,full_name:"owner/logs"}));if(!hangSource)cb(null,{status:sourceStatus,headers:sourceHeaders},sourceBody);},post(o,cb){posts.push(o);if(!hangAI)cb(null,{status:200},JSON.stringify({choices:[{finish_reason:"stop",message:{content:"继续加油！"}}]}));},put(o,cb){reports.push(JSON.parse(Buffer.from(JSON.parse(o.body).content,"base64")));if(!hangUpload)cb(null,{status:201},"");}},
  console:{log(...x){logs.push(x.join(" "));}},$done:v=>{done.push(v);resolve(v);},
  setTimeout(fn,ms){const t={fn,at:now+ms,cleared:false};timers.push(t);return t;},clearTimeout(t){t.cleared=true;}
 };
 if(response!==undefined)context.$response=response;
 vm.runInNewContext(read("Scripts/Fitness/"+version+"/"+file+".js"),context);
 return {gets,posts,reports,done,result,logs,advance(ms){now+=ms;for(const t of timers)if(!t.cleared&&t.at<=now){t.cleared=true;t.fn();}}};
}
test("control response script routes English subtitles and directly logs only safe aggregate evidence",async()=>{
 const r=run("master",{response:{status:200,headers:{"Content-Type":"application/vnd.apple.mpegurl","Content-Length":"100","ETag":"secret-tag"},body:master}});
 const out=await r.result;assert.equal(out.body,master.replace(en,localList));assert.equal(out.headers["Content-Length"],undefined);assert.equal(out.headers.ETag,undefined);
 assert.equal(r.gets.length,1);assert.equal(r.posts.length,0);assert.equal(r.reports.length,1);
 const report=r.reports[0];assert.equal(report.version,"2.0.0-fitness");assert.equal(report.isolation.action,"routed");assert.equal(report.isolation.rewritten,1);
 assert.doesNotMatch(JSON.stringify(report),/secret-tag|private=master|abc%2Fdef|sig=secret|github_pat_TEST|sk-test/);
});
test("control redirect retrieves CDN master without MITM and preserves destinations; unsupported or failed redirect stays native",async()=>{
 const red={status:302,headers:{Location:upstreamMaster},body:""};
 const relative=master.replace(audio,"audio.m3u8?sig=audio").replace(video,"video.m3u8?sig=video");
 const r=run("master",{response:red,sourceBody:relative});
 const out=await r.result;assert.equal(out.status,200);assert.equal(out.body,master.replace(en,localList));assert.equal(r.gets[1].url,upstreamMaster);
 for(const options of [{response:red,sourceStatus:403},{response:{status:302,headers:{Location:"https://evil.example/master.m3u8"}}},{response:{status:200,body:"#EXTM3U\n#EXTINF:2,\nvideo.mp4\n"}}]){
  const failed=run("master",options);assert.equal(Object.keys(await failed.result).length,0);assert.equal(failed.posts.length,0);
 }
});
test("virtual playlist fetches only validated source, turns each WebVTT into isolated URL; virtual VTT translates and logs",async()=>{
 const p=run("virtual",{url:localList,sourceBody:playlist,reqHeaders:{Authorization:"secret-auth",Cookie:"secret-cookie","User-Agent":"Fitness-test"}});
 const pr=await p.result;assert.equal(pr.response.status,200);assert.ok(pr.response.body.includes(localVtt));assert.ok(pr.response.headers["Content-Type"].includes("mpegurl"));
 assert.equal(p.gets[1].url,en);assert.equal(p.gets[1].headers.Authorization,undefined);assert.equal(p.gets[1].headers.Cookie,undefined);assert.equal(p.gets[1].headers["user-agent"],"Fitness-test");
 assert.equal(p.gets[1]["auto-redirect"],false);assert.equal(p.gets[1].insecure,false);assert.equal(p.reports[0].isolation.segments,2);
 const v=run("virtual",{url:localVtt,sourceBody:rawVtt});
 const vr=await v.result;assert.equal(vr.response.status,200);assert.equal(vr.response.body,rawVtt.replace("Keep going!","继续加油！\nKeep going!"));
 assert.equal(v.gets[1].url,vtt);assert.equal(v.posts.length,1);assert.equal(v.reports[0].isolation.action,"translated");assert.equal(v.reports[0].isolation.ok,1);
 assert.doesNotMatch(JSON.stringify([p.reports,v.reports]),/secret-auth|secret-cookie|sig=subtitle|Keep going|继续加油|github_pat_TEST|sk-test/);
});
test("fall open to original native source or original VTT, including stalled source/AI/upload",async()=>{
 for(const options of [{url:localList,sourceBody:playlist.replace("sub-01.webvtt","a.mp4")},{url:localVtt,sourceStatus:403},{url:localVtt,sourceHeaders:{"Content-Range":"bytes 0-2/4"},sourceBody:rawVtt}]){
  const r=run("virtual",options),out=await r.result;assert.equal(out.response.status,307);assert.equal(out.response.headers.Location,pure.fitnessDecodeLocal(options.url).upstream);assert.equal(r.posts.length,0);
 }
 const invalid=run("virtual",{url:"https://fitness-subtitles.invalid/v1/vtt.webvtt?u="+encodeURIComponent("https://evil.example/a.webvtt")});
 assert.equal((await invalid.result).response.status,400);assert.equal(invalid.gets.length,1);
 const slow=run("virtual",{url:localVtt,hangSource:true});slow.advance(1800);await new Promise(r=>setImmediate(r));assert.equal((await slow.result).response.status,307);assert.equal(slow.done.length,1);
 const ai=run("virtual",{url:localVtt,sourceBody:rawVtt,hangAI:true});await new Promise(r=>setImmediate(r));ai.advance(5300);await new Promise(r=>setImmediate(r));assert.equal((await ai.result).response.body,rawVtt);ai.advance(200);assert.equal(ai.done.length,1);
 const upload=run("virtual",{url:localVtt,sourceBody:rawVtt,hangUpload:true});await new Promise(r=>setImmediate(r));upload.advance(1100);assert.match((await upload.result).response.body,/继续加油/);assert.equal(upload.done.length,1);
});
test("isolated plugin never MITMs the HLS media CDN or runs media request scripts; no persistence",()=>{
 const p=read("Tests/fixtures/fitness-v200.plugin");
 assert.match(p,/#!version = 2\.0\.0-fitness/);
 const hosts=p.match(/^hostname = (.*)$/m)[1].split(/,\s*/);
 assert.ok(hosts.includes("-hls.itunes.apple.com")&&hosts.includes("-hls-svod.itunes.apple.com"));assert.ok(!hosts.includes("hls.itunes.apple.com")&&!hosts.includes("hls-svod.itunes.apple.com"));
 assert.ok(hosts.includes("fitness-subtitles.invalid"));assert.match(p,/fitness-subtitles\.invalid = 192\.0\.2\.1/);
 assert.equal(p.split("\n").filter(l=>l.startsWith("request if ")).length,1);assert.equal(p.split("\n").filter(l=>l.startsWith("response if ")).length,1);
 assert.doesNotMatch(p,/Scripts\/Fitness\/v10[0-3]\//);
 for(const path of ["master","virtual"])assert.doesNotMatch(read("Scripts/Fitness/v200/"+path+".js"),/\$persistentStore|\$prefs|localStorage|sessionStorage/);
});

test("v201 allows the missing hls control entry, never matches media or hls-svod, and logs the new version",async()=>{
 const p=read("Tests/fixtures/fitness-v201.plugin");
 assert.match(p,/#!version = 2\.0\.1-fitness/);
 const hosts=p.match(/^hostname = (.*)$/m)[1].split(/,\s*/);
 assert.ok(hosts.includes("hls.itunes.apple.com")&&hosts.includes("-hls-svod.itunes.apple.com"));
 assert.ok(!hosts.includes("hls-svod.itunes.apple.com")&&!hosts.includes("-hls.itunes.apple.com"));
 const rules=p.split("\n").filter(l=>l.startsWith("response if "));
 assert.equal(rules.length,1);
 const re=new RegExp(rules[0].match(/~= \/(.*?)\/i then script/)[1],"i");
 const entry="https://hls.itunes.apple.com/WebObjects/MZPlayLocal.woa/hls/workout/playlist.m3u8?private=master";
 assert.equal(re.test(entry),true);assert.equal(re.test(masterURL),true);
 for(const u of [upstreamMaster,audio,video,en,vtt,entry.replace("hls.itunes","hls-svod.itunes"),entry.replace("playlist.m3u8","video.m3u8"),entry.replace("/workout/","/movie/"),audio.replace("hls-svod.itunes","hls.itunes")])assert.equal(re.test(u),false,u);
 assert.equal(p.split("\n").filter(l=>l.startsWith("request if ")).length,1);
 assert.doesNotMatch(p,/Scripts\/Fitness\/v(?:10[0-3]|200)\//);
 for(const path of ["master","virtual"])assert.doesNotMatch(read("Scripts/Fitness/v201/"+path+".js"),/\$persistentStore|\$prefs|localStorage|sessionStorage/);
 const r=run("master",{url:entry,version:"v201",response:{status:200,body:master}});
 assert.equal((await r.result).body,master.replace(en,localList));
 assert.equal(r.reports[0].version,"2.0.1-fitness");
 const v=run("virtual",{url:localVtt,version:"v201",sourceBody:rawVtt});
 assert.match((await v.result).response.body,/继续加油/);
 assert.equal(v.reports[0].version,"2.0.1-fitness");
});
