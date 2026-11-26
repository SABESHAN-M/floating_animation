import { spawn } from "node:child_process";
import electronPath from "electron";

const cleanEnv = { ...process.env };
delete cleanEnv.ELECTRON_RUN_AS_NODE;

const child = spawn(String(electronPath), ["dist-electron/main.js"], {
  stdio: "inherit",
  env: cleanEnv,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
