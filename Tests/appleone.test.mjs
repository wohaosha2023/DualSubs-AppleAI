import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { buildAppleTvRules } from "../src/network/apple-direct.mjs";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
globalThis.__APPLEONE_TEST__=true;
await import("../Scripts/AppleAI.Movie.Window.v610.js");
const windowing=globalThis.__APPLEONE_EXPORTS__;
delete globalThis.__APPLEONE_TEST__;
delete globalThis.__APPLEONE_EXPORTS__;

test("AI parser retains partial numbered output and accepts validated JSON",()=>{
  const items=[{text:"Hello"},{text:"Goodbye"}];
  const partial=windowing.aa64ParseAI({message:{content:"1. 你好"},finish_reason:"stop"},items,"ZH");
  assert.equal(partial.get(0),"你好");
  assert.equal(partial.has(1),false);
  const json=windowing.aa64ParseAI({message:{content:'["你好","再见"]'},finish_reason:"stop"},items,"ZH");
  assert.deepEqual([...json.values()],["你好","再见"]);
  const sparse=windowing.aa64ParseAI({message:{content:'{"2":"再见"}'},finish_reason:"stop"},items,"ZH");
  assert.deepEqual([...sparse],[[1,"再见"]]);
  const short=windowing.aa64ParseAI({message:{content:'["再见"]'},finish_reason:"stop"},items,"ZH");
  assert.equal(short.size,0);
  assert.equal(windowing.aa64ParseAI({message:{content:'["你好'},finish_reason:"stop"},[items[0]],"ZH").size,0);
  assert.equal(windowing.aa64ParseAI({message:{content:'["你好"]'},finish_reason:"length"},[items[0]],"ZH").size,0);
  assert.equal(windowing.aa64ParseAI({message:{content:"[1] 你好"},finish_reason:"stop"},[items[0]],"ZH").get(0),"你好");
});

test("VTT parser preserves cross-window cues",()=>{
  const body=fs.readFileSync(path.join(root,"Tests/fixtures/source.webvtt"),"utf8");
  const parsed=windowing.aa6ParseVTT(body);
  assert.equal(parsed.cues.length,2);
  assert.equal(windowing.aa6Select(parsed,0,90).length,1);
  assert.equal(windowing.aa6Select(parsed,1,90).length,1);
  assert.equal(windowing.aa6Select(parsed,2,90).length,1);
});

test("movie playlist becomes 259 windows without changing total duration",async()=>{
  const body=fs.readFileSync(path.join(root,"Tests/fixtures/movie-playlist.m3u8"),"utf8");
  const source=fs.readFileSync(path.join(root,"Tests/fixtures/source.webvtt"),"utf8");
  assert.equal(windowing.aa6UTF8Size(source),145);
  const data=new Map(),store={read:k=>data.get(k)??null,write:(v,k)=>(data.set(k,v),true),remove:k=>data.delete(k)};
  const out=await windowing.aa6Playlist(body,"https://vod-ap-aoc.tv.apple.com/itunes-assets/test/subtitles.m3u8?subtype=Translate",store,async()=>({status:206,headers:{"Content-Range":"bytes 0-144/145"},body:source}),()=>{});
  assert.equal((out.match(/\/appleai-v6\//g)||[]).length,259);
  const durations=[...out.matchAll(/^#EXTINF:([\d.]+),$/gm)].map(m=>Number(m[1]));
  assert.equal(durations.length,262);
  assert.ok(Math.abs(durations.reduce((a,b)=>a+b,0)-7808.487)<0.001);
  assert.equal((out.match(/#EXT-X-DISCONTINUITY/g)||[]).length,3);
});

test("DIRECT rules stay scoped and include observed Apple service hosts",()=>{
  const rules=buildAppleTvRules();
  assert.ok(rules.includes("DOMAIN-SUFFIX,tv.apple.com,DIRECT"));
  assert.ok(rules.includes("DOMAIN,play-edge-cdn.itunes.apple.com,DIRECT"));
  assert.ok(rules.includes("DOMAIN,amp-api.fitness.apple.com,DIRECT"));
  assert.ok(rules.includes("DOMAIN,profile.gc.apple.com,DIRECT"));
  assert.ok(rules.includes("DOMAIN,stats.gc.apple.com,DIRECT"));
  assert.ok(rules.includes("DOMAIN,amp-api.music.apple.com,DIRECT"));
  assert.ok(rules.includes("DOMAIN,init.gc.apple.com,DIRECT"));
  assert.equal(rules.some(r=>r.includes("DOMAIN-SUFFIX,apple.com")),false);
  assert.equal(rules.some(r=>r.includes("DOMAIN-SUFFIX,gc.apple.com")),false);
  assert.equal(rules.some(r=>r.includes("icloud.com")),false);
});

test("candidate preserves formal plugin and secret placeholders",()=>{
  const stable=fs.readFileSync(path.join(root,"Loon/DualSubs.AppleAI.plugin"),"utf8");
  const candidate=fs.readFileSync(path.join(root,"Loon/DualSubs.AppleOne.Candidate.plugin"),"utf8");
  assert.match(stable,/#!version = 6\.0\.6/);
  assert.match(candidate,/AppleAIKey = input,""/);
  assert.doesNotMatch(candidate,/sk-[A-Za-z0-9_-]{8,}/);
  assert.match(candidate,/AppleOneMasterRefresh = switch,false/);
  assert.match(candidate,/#!version = 6\.1\.7-candidate/);
  assert.doesNotMatch(candidate,/^\[Rule\]$/m);
  assert.doesNotMatch(candidate,/^DOMAIN(?:-SUFFIX)?,[^\n]+,DIRECT$/m);
  assert.doesNotMatch(candidate,/refs\/heads\/codex\//);
  assert.doesNotMatch(candidate,/如需恢复TV完整支持/);
  for(const match of candidate.matchAll(/https:\/\/raw\.githubusercontent\.com\/wohaosha2023\/DualSubs-AppleAI\/main\/([^\s",)]+)/g))assert.ok(fs.existsSync(path.join(root,match[1])),match[1]);
  assert.doesNotMatch(candidate,/hostname = [^\n]*play\.itunes\.apple\.com/);
  assert.doesNotMatch(candidate,/hostname = [^\n]*play-edge\.itunes\.apple\.com/);
});

test("only opted-in long movie tracks use bulk Google fallback",()=>{
  const source=fs.readFileSync(path.join(root,"src/apple-tv/legacy-movie-fallback.js"),"utf8");
  const guard=vm.runInNewContext(source+"\nappleOneUseBulkFallback");
  assert.equal(guard("AI","true",Array(1928)),true);
  assert.equal(guard("AI",false,Array(1928)),false);
  assert.equal(guard("Probe",true,Array(1928)),false);
  assert.equal(guard("AI",true,Array(20)),false);
  const plugin=fs.readFileSync(path.join(root,"Loon/DualSubs.AppleOne.Candidate.plugin"),"utf8");
  const rules=plugin.split("\n").filter(line=>line.includes("Scripts/Debug/v617/movie-translate.js"));
  assert.equal(rules.length,2);
  assert.ok(rules.every(line=>line.includes("${AppleAIV6GoogleFallback}, ${AppleOneDeepTrace}, ${AppleOneDebugUpload}, ${AppleOneDebugRepo}, ${AppleOneDebugToken}}")));
});

for(const [scenario,reply] of [
  ["HTTP 429",async()=>({status:429})],
  ["network timeout",async()=>{throw new Error("timeout");}],
  ["empty response",async()=>({status:200,body:'{"choices":[]}'})],
  ["truncated response",async()=>({status:200,body:JSON.stringify({choices:[{finish_reason:"length",message:{content:"1. 未完成"}}]})})],
  ["invalid response format",async()=>({status:200,body:"not JSON"})]
]){
  test(`window preserves the original on ${scenario} and can fill with Google`,async()=>{
    const id="0123456789abcdef";
    const body=fs.readFileSync(path.join(root,"Tests/fixtures/source.webvtt"),"utf8");
    const record=JSON.stringify({at:Date.now(),duration:90,body});
    const url=`https://vod-ap-aoc.tv.apple.com/appleai-v6/${id}/0.webvtt`;
    const store={read:key=>key.endsWith(`source.${id}`)?record:null,write:()=>true};
    const config={key:"sk-"+"test",mode:"AI",movieMode:"AI",model:"test",target:"ZH",position:"Reverse"};
    const original=windowing.aa6Select(windowing.aa6ParseVTT(body),0,90)[0].text;
    const google=async()=>({status:200,body:'[[["测试译文"]]]'});
    const disabled=await windowing.aa6Segment(url,{...config,googleFallback:false},store,reply,()=>{},google);
    assert.equal(disabled.status,200);
    assert.ok(disabled.body.includes(original));
    assert.ok(!disabled.body.includes("测试译文"));
    const enabled=await windowing.aa6Segment(url,{...config,googleFallback:true},store,reply,()=>{},google);
    assert.equal(enabled.status,200);
    assert.ok(enabled.body.includes(original));
    assert.ok(enabled.body.includes("测试译文"));
  });
}

