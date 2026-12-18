// Restore the original V2.0.0 strict-isolation plugin, with only the subscription version
// bumped so Loon can fetch the re-test. The original v200 scripts remain
// unchanged. Never regenerate them from the experimental sources.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const source=fs.readFileSync(path.join(root,"Tests/fixtures/fitness-v200.plugin"),"utf8");
if(!source.includes("#!version = 2.0.0-fitness"))throw new Error("Unexpected v200 fixture");
const restored=source.replace("#!version = 2.0.0-fitness","#!version = 2.0.3-fitness");
fs.writeFileSync(path.join(root,"Loon/DualSubs.Fitness.AI.plugin"),restored);
