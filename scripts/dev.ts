// `npm run dev`: starts the local database and then Next.js. Ctrl+C stops both.
import { spawn } from "node:child_process";
import { startDevDatabase } from "./db";

const cluster = await startDevDatabase();
const next = spawn("npx", ["next", "dev", ...process.argv.slice(2)], { stdio: "inherit", env: process.env });

let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  next.kill("SIGTERM");
  await cluster.stop();
  process.exit(code);
}
next.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
