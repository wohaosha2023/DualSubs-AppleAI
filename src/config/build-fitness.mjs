// Restore the exact original V1.0.0 subscription; no DNS overrides or later experiments.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const original=fs.readFileSync(path.join(root,"Tests/fixtures/fitness-v100.plugin"),"utf8");
if(!original.includes("#!version = 1.0.0-fitness"))throw new Error("Unexpected v100 fixture");
fs.writeFileSync(path.join(root,"Loon/DualSubs.Fitness.AI.plugin"),original);
