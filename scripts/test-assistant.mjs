import { spawnSync } from "node:child_process";
import path from "node:path";

const nextCompiledModules = path.join(process.cwd(), "node_modules", "next", "dist", "compiled");
const env = {
  ...process.env,
  NODE_PATH: [nextCompiledModules, process.env.NODE_PATH].filter(Boolean).join(path.delimiter),
};
const result = spawnSync(process.execPath, [
  "--conditions=react-server",
  "--import",
  "tsx",
  "--test",
  "app/lib/local-rag.test.ts",
], {
  cwd: process.cwd(),
  env,
  stdio: "inherit",
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
