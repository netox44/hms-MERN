require("dotenv").config();

const { spawn } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");

const timestamp = () => new Date().toISOString().replace(/[:.]/g, "-");
const escapeYaml = (value) => JSON.stringify(String(value));

async function removeExpiredBackups(directory, retentionDays) {
  const cutoff = Date.now() - retentionDays * 86400000;
  const entries = await fs.readdir(directory, { withFileTypes: true });
  await Promise.all(entries.filter((entry) => entry.isFile() && /^grandelle-.*\.archive\.gz$/.test(entry.name)).map(async (entry) => {
    const fullPath = path.join(directory, entry.name);
    const stat = await fs.stat(fullPath);
    if (stat.mtimeMs < cutoff) await fs.unlink(fullPath);
  }));
}

async function createBackup() {
  const uri = String(process.env.MONGO_URI || process.env.MONGODB_URI || "").trim();
  if (!uri) throw new Error("MONGO_URI must be configured before creating a database backup.");

  const directory = path.resolve(process.env.BACKUP_DIR || path.join(__dirname, "..", "backups"));
  const retentionDays = Number.parseInt(process.env.BACKUP_RETENTION_DAYS || "30", 10);
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) {
    throw new Error("BACKUP_RETENTION_DAYS must be between 1 and 365.");
  }

  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const outputPath = path.join(directory, `grandelle-${timestamp()}.archive.gz`);
  const configPath = path.join(os.tmpdir(), `grandelle-mongodump-${crypto.randomUUID()}.yaml`);
  await fs.writeFile(configPath, `uri: ${escapeYaml(uri)}\n`, { mode: 0o600, flag: "wx" });

  try {
    await new Promise((resolve, reject) => {
      const binary = process.env.MONGODUMP_BIN || "mongodump";
      const child = spawn(binary, [`--config=${configPath}`, `--archive=${outputPath}`, "--gzip", "--quiet"], { stdio: ["ignore", "ignore", "ignore"] });
      child.once("error", (error) => reject(new Error(error.code === "ENOENT" ? "mongodump was not found. Install MongoDB Database Tools and add mongodump to PATH." : "Unable to start mongodump.")));
      child.once("close", (code) => code === 0 ? resolve() : reject(new Error(`mongodump failed with exit code ${code}. Check database connectivity and backup permissions.`)));
    });

    const stat = await fs.stat(outputPath);
    if (!stat.size) throw new Error("MongoDB returned an empty backup archive.");
    await removeExpiredBackups(directory, retentionDays);
    return { outputPath, sizeBytes: stat.size };
  } catch (error) {
    await fs.unlink(outputPath).catch(() => {});
    throw error;
  } finally {
    await fs.unlink(configPath).catch(() => {});
  }
}

if (require.main === module) {
  createBackup()
    .then(({ outputPath, sizeBytes }) => {
      console.log(`Database backup created: ${outputPath} (${sizeBytes} bytes).`);
    })
    .catch((error) => {
      console.error(`Database backup failed: ${error.message}`);
      process.exitCode = 1;
    });
}

module.exports = { createBackup, removeExpiredBackups };
