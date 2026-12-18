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

test("active Fitness subscription is the byte-for-byte original v200 with only its displayed version bumped",()=>{
 const original=read("Tests/fixtures/fitness-v200.plugin");
 const active=read("Loon/DualSubs.Fitness.AI.plugin");
 assert.equal(active,original.replace("#!version = 2.0.0-fitness","#!version = 2.0.3-fitness"));
 assert.doesNotMatch(active,/Scripts\/Fitness\/v(?:10[0-3]|201)\//);
 for(const name of ["master","virtual","self-test","deep-probe","deep-network"]){
  const src=read("Scripts/Fitness/v200/"+name+".js");
  assert.doesNotMatch(src,/\$persistentStore|\$prefs|localStorage|sessionStorage/);
 }
});
