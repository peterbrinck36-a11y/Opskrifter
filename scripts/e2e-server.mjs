import { spawn } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");
const dataDir = path.join(root, ".e2e-data");
const npmCli = process.env.npm_execpath;
const npmCommand = npmCli ? process.execPath : process.platform === "win32" ? "npm.cmd" : "npm";
const npmPrefix = npmCli ? [npmCli] : [];

function run(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(npmCommand, [...npmPrefix, ...args], {
      cwd: root,
      env,
      stdio: "inherit",
      shell: !npmCli && process.platform === "win32",
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${npmCommand} ${args.join(" ")} exited with ${code}`));
    });
  });
}

async function main() {
  await rm(dataDir, { recursive: true, force: true });
  await mkdir(path.join(dataDir, "images"), { recursive: true });

  const env = {
    ...process.env,
    NODE_ENV: "production",
    DATA_DIR: dataDir,
    DEEPSEEK_API_KEY: process.env.E2E_DEEPSEEK_API_KEY ?? "",
    APP_PASSWORD: "",
    SESSION_SECRET: "",
  };

  await run(["run", "db:seed", "--", "--force"], env);

  await cp(
    path.join(root, ".next", "static"),
    path.join(standalone, ".next", "static"),
    { recursive: true },
  );
  await cp(path.join(root, "public"), path.join(standalone, "public"), {
    recursive: true,
  });
  await cp(path.join(root, "drizzle"), path.join(standalone, "drizzle"), {
    recursive: true,
  });

  const server = spawn(process.execPath, ["server.js"], {
    cwd: standalone,
    env: {
      ...env,
      PORT: "3100",
      HOSTNAME: "127.0.0.1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: "inherit",
  });

  const shutdown = (signal) => {
    if (!server.killed) server.kill(signal);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  server.on("exit", (code) => {
    process.exit(code ?? 1);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
