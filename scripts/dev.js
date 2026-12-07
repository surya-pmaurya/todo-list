import { spawn } from "node:child_process";
import path from "node:path";

const children = [
  spawn(process.execPath, ["--watch", path.resolve("server/index.js")], {
    stdio: "inherit",
  }),
  spawn(process.execPath, [path.resolve("node_modules/vite/bin/vite.js")], {
    stdio: "inherit",
  }),
];

let exiting = false;
function cleanup(code = 0) {
  if (exiting) return;
  exiting = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exit(code);
}

for (const child of children) {
  child.on("exit", (code) => {
    if (!exiting && code && code !== 0) {
      cleanup(code);
    }
  });
}

process.on("SIGINT", () => cleanup(0));
process.on("SIGTERM", () => cleanup(0));
