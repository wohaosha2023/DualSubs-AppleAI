import fs from "node:fs";

// Single source of truth: standalone remote list. Never injected into plugins.
export function buildAppleTvRules() {
  const source=fs.readFileSync(new URL("../../Rules/AppleOne.Direct.list",import.meta.url),"utf8");
  return source.split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith("#")).map(line=>{
    if(!/^DOMAIN(?:-SUFFIX)?,[A-Za-z0-9.-]+$/.test(line))throw new Error("Invalid standalone domain rule: "+line);
    return line+",DIRECT";
  });
}
