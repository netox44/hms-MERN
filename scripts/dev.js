const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const isWindows = process.platform === "win32";
const npmCommand = isWindows ? "npm.cmd" : "npm";

const projects = [
  { name: "Backend API", directory: path.join(root, "backend"), binary: "nodemon" },
  { name: "Frontend Vite", directory: path.join(root, "frontend"), binary: "vite" },
];

function hasLocalBinary(project) {
  const binaryName = isWindows ? `${project.binary}.cmd` : project.binary;
  return fs.existsSync(path.join(project.directory, "node_modules", ".bin", binaryName));
}

function installDependencies(project) {
  console.log(`\n[setup] Installing ${project.name} dependencies...\n`);
  const result = spawnSync(npmCommand, ["install"], {
    cwd: project.directory,
    stdio: "inherit",
    shell: isWindows,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${project.name} dependency installation failed. Check your internet connection and run npm install in ${path.relative(root, project.directory)}.`);
  }
}

for (const project of projects) {
  if (!hasLocalBinary(project)) installDependencies(project);
}

const children = [];
let shuttingDown = false;
let exitCode = 0;

function stopAll(signal = "SIGTERM") {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode !== null || child.killed || !child.pid) continue;
    if (isWindows) {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    } else {
      child.kill(signal);
    }
  }
}

for (const project of projects) {
  console.log(`[start] ${project.name}`);
  const child = spawn(npmCommand, ["run", "dev"], {
    cwd: project.directory,
    stdio: "inherit",
    shell: isWindows,
    env: { ...process.env },
  });
  children.push(child);

  child.on("error", (error) => {
    console.error(`[${project.name}] ${error.message}`);
    exitCode = 1;
    stopAll();
  });

  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      exitCode = code ?? (signal ? 1 : 0);
      console.log(`\n[stop] ${project.name} stopped. Closing the other development server.`);
      stopAll();
    }
  });
}

process.once("SIGINT", () => stopAll("SIGINT"));
process.once("SIGTERM", () => stopAll("SIGTERM"));

Promise.all(children.map((child) => new Promise((resolve) => {
  if (child.exitCode !== null) return resolve();
  child.once("exit", resolve);
}))).then(() => {
  process.exitCode = exitCode;
});
