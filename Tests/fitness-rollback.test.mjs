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

test("2.0.7 adds exactly two AliDNS host overrides without changing original V1.0.0 rules",()=>{
 const old=read("Tests/fixtures/fitness-v100.plugin"),active=read("Loon/DualSubs.Fitness.AI.plugin");
 const host='\n[Host]\nhls.itunes.apple.com = server:"223.5.5.5,223.6.6.6"\nhls-svod.itunes.apple.com = server:"223.5.5.5,223.6.6.6"\n\n[MITM]\n';
 assert.equal(active,old.replace("#!version = 1.0.0-fitness","#!version = 2.0.7-fitness").replace("可选直接上传脱敏诊断至私有 GitHub。","可选直接上传脱敏诊断至私有 GitHub。V2.0.7：仅指定阿里 DNS 给两条 HLS CDN 域名；原版字幕与日志不变。").replace("\n[MITM]\n",host));
 assert.doesNotMatch(active,/quality205\/|AppleOneQualityTrace|Fitness-CDN|AppleOneCDNAuto|\[General\]/);
});
