"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  { randomUUID } = require("node:crypto");
class PhotoStore {
  constructor(dir, maxFiles) {
    this.dir = dir;
    this.maxFiles = maxFiles;
  }
  file(id) {
    if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id))
      throw new Error("INVALID_TICKET_ID");
    return path.join(this.dir, `${id}.jpg`);
  }
  save(id, jpeg) {
    const file = this.file(id);
    fs.mkdirSync(this.dir, { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temp, jpeg);
      fs.renameSync(temp, file);
    } finally {
      fs.rmSync(temp, { force: true });
    }
    const files = fs
      .readdirSync(this.dir)
      .filter((f) => /^[\w-]{1,64}\.jpg$/.test(f))
      .map((f) => ({
        file: path.join(this.dir, f),
        mtime: fs.statSync(path.join(this.dir, f)).mtimeMs,
      }))
      .sort((a, b) => a.mtime - b.mtime);
    for (const old of files.slice(0, Math.max(0, files.length - this.maxFiles)))
      fs.unlinkSync(old.file);
  }
  read(id) {
    const file = this.file(id);
    try {
      return fs.readFileSync(file);
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }
  clear() {
    fs.rmSync(this.dir, { recursive: true, force: true });
  }
}
module.exports = { PhotoStore };
