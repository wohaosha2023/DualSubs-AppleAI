// Restore the original V1.0.0 plugin, with only the subscription version
// bumped so Loon can fetch the rollback. The original v100 scripts remain
// unchanged. Never regenerate them from the experimental sources.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const source=fs.readFileSync(path.join(root,"Tests/fixtures/fitness-v100.plugin"),"utf8");
if(!source.includes("#!version = 1.0.0-fitness"))throw new Error("Unexpected v100 fixture");
const restored=source.replace("#!version = 1.0.0-fitness","#!version = 2.0.2-fitness");
fs.writeFileSync(path.join(root,"Loon/DualSubs.Fitness.AI.plugin"),restored);
