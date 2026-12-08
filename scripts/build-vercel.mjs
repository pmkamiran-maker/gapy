// Vercel can import either the repository root or the original application directory.
import { spawnSync } from "node:child_process";
import { cp, mkdir, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const app = new URL("../screenshot-precision-main/", import.meta.url);
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const build = spawnSync(npm, ["run", "build"], {
  cwd: fileURLToPath(app),
  env: { ...process.env, NITRO_PRESET: "vercel" },
  stdio: "inherit",
});
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const source = new URL(".vercel/output/", app);
await access(new URL("config.json", source));
const dest = new URL("../.vercel/output/", import.meta.url);
await mkdir(dest, { recursive: true });
await cp(source, dest, { recursive: true, dereference: true });
