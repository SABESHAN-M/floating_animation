import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const rootDir = process.cwd();
const backendDir = path.join(rootDir, "backend");
const frontendDir = path.join(rootDir, "frontend");

const cleanEnv = { ...process.env };
delete cleanEnv.ELECTRON_RUN_AS_NODE;

function resolveBackendPython() {
  const winVenvPython = path.join(backendDir, ".venv", "Scripts", "python.exe");
  const unixVenvPython = path.join(backendDir, ".venv", "bin", "python");
  if (existsSync(winVenvPython)) return winVenvPython;
  if (existsSync(unixVenvPython)) return unixVenvPython;
  return "python";
}

function prefixStream(stream, label) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.length > 0) {
        console.log(`[${label}] ${line}`);
      }
    }
  });
}

function killTree(proc) {
  if (!proc || proc.killed || !proc.pid) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(proc.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    proc.kill("SIGTERM");
  }
}

const pythonCmd = resolveBackendPython();
const backendProc = spawn(
  pythonCmd,
  ["-m", "uvicorn", "app.main:app", "--reload", "--host", "127.0.0.1", "--port", "8000"],
  { cwd: backendDir, env: cleanEnv, stdio: ["ignore", "pipe", "pipe"] }
);

const frontendProc =
  process.platform === "win32"
    ? spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm run dev"], {
        cwd: frontendDir,
        env: cleanEnv,
        stdio: ["ignore", "pipe", "pipe"],
      })
    : spawn("npm", ["run", "dev"], {
        cwd: frontendDir,
        env: cleanEnv,
        stdio: ["ignore", "pipe", "pipe"],
      });

prefixStream(backendProc.stdout, "backend");
prefixStream(backendProc.stderr, "backend");
prefixStream(frontendProc.stdout, "frontend");
prefixStream(frontendProc.stderr, "frontend");

let shuttingDown = false;
function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  killTree(backendProc);
  killTree(frontendProc);
  setTimeout(() => process.exit(exitCode), 150);
}

backendProc.on("exit", (code) => {
  console.log(`[backend] exited with code ${code ?? 0}`);
  shutdown(code ?? 0);
});

frontendProc.on("exit", (code) => {
  console.log(`[frontend] exited with code ${code ?? 0}`);
  shutdown(code ?? 0);
});

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
