import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("v1.0.2 has exactly the v1.0.0 execution code, only report version differs",()=>{
 for(const name of ["translate","self-test","deep-request","deep-response","deep-playlist","deep-probe","deep-network"]){
  const old=read("Scripts/Fitness/v100/"+name+".js"),current=read("Scripts/Fitness/v102/"+name+".js");
  assert.equal(current,old.replace('version:"1.0.0-fitness"','version:"1.0.2-fitness"'),name);
 }
 const plugin=read("Tests/fixtures/fitness-v103.plugin");
 assert.match(plugin,/#!version = 1\.0\.3-fitness/);
 assert.doesNotMatch(plugin,/Scripts\/Fitness\/v101\//);
 assert.match(plugin,/AppleOneDeepTrace = switch,false/);
 assert.match(plugin,/^hostname = hls\.itunes\.apple\.com, hls-svod\.itunes\.apple\.com$/m);
});

test("historical quality diagnostic add-on preserves original v100 translation and MITM",()=>{
 const original=read("Tests/fixtures/fitness-v100.plugin"),active=read("Tests/fixtures/fitness-v205.plugin");
 // Strip only additive diagnostics and subscription metadata.
 const restored=active.replace("#!version = 2.0.5-fitness","#!version = 1.0.0-fitness")
  .replace("画质只读诊断 V2.0.5：清单码率与 CDN 独立探测，不读取音视频分片。","")
  .replace(/^AppleOneQualityTrace = .*\n\n/m,"")
  .replace(/^response if .*Scripts\/Fitness\/quality205\/playlist\.js.*\n/m,"")
  .replace(/^cron ".*Scripts\/Fitness\/quality205\/probe\.js.*\n\n/m,"");
 assert.equal(restored,original);
 for(const name of ["translate","self-test","deep-request","deep-response","deep-playlist","deep-probe","deep-network"]){
  const src=read("Scripts/Fitness/v100/"+name+".js");
  assert.doesNotMatch(src,/\$persistentStore|\$prefs|localStorage|sessionStorage/);
 }
});

test("active subscription exactly matches the original V1.0.0 fixture",()=>{
 const old=read("Tests/fixtures/fitness-v100.plugin"),active=read("Loon/DualSubs.Fitness.AI.plugin");
 assert.equal(active,old);
 assert.match(active,/#!version = 1\.0\.0-fitness/);
 assert.doesNotMatch(active,/quality205\/|AppleOneQualityTrace|Fitness-CDN|AppleOneCDNAuto|\[General\]|\[Host\]/);
});

test("tvOS trial changes only the name and supported system metadata",()=>{
 const old=read("Tests/fixtures/fitness-v100.plugin");
 const tv=read("Loon/DualSubs.Fitness.AI.tvOS.plugin");
 assert.equal(tv,old.replace("#!name = Fitness+ AI 中文字幕（播放优先）","#!name = Fitness+ AI 中文字幕（tvOS 测试）").replace("#!system = iOS,iPadOS","#!system = iOS,iPadOS,tvOS"));
 assert.match(tv,/^#!system = iOS,iPadOS,tvOS$/m);
 assert.doesNotMatch(tv,/quality205\/|AppleOneQualityTrace|\[Host\]/);
});
