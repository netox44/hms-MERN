const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { removeExpiredBackups } = require("../scripts/backupDatabase");

test("backup retention only removes old Grandelle archive files", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "grandelle-backup-test-"));
  try {
    const oldArchive = path.join(directory, "grandelle-old.archive.gz");
    const newArchive = path.join(directory, "grandelle-new.archive.gz");
    const unrelated = path.join(directory, "important-notes.txt");
    await Promise.all([
      fs.writeFile(oldArchive, "old"),
      fs.writeFile(newArchive, "new"),
      fs.writeFile(unrelated, "keep"),
    ]);
    const oldTime = new Date(Date.now() - 5 * 86400000);
    await fs.utimes(oldArchive, oldTime, oldTime);

    await removeExpiredBackups(directory, 2);

    await assert.rejects(fs.access(oldArchive));
    await fs.access(newArchive);
    await fs.access(unrelated);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
