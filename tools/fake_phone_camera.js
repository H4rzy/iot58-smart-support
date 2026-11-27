"use strict";
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const args = process.argv.slice(2);
const portIndex = args.indexOf("--port");
const port = portIndex < 0 ? 8099 : Number(args[portIndex + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw Error("Invalid --port");
const jpeg = fs.readFileSync(path.join(__dirname, "fixtures/desk-sample.jpg"));
http
  .createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET" || req.url.split("?")[0] !== "/shot.jpg") {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    if (args.includes("--fail")) {
      res.writeHead(503);
      res.end("Camera unavailable");
      return;
    }
    res.writeHead(200, {
      "Content-Type": "image/jpeg",
      "Content-Length": jpeg.length,
    });
    res.end(jpeg);
  })
  .listen(port, "127.0.0.1", () =>
    console.log(
      `Fake phone camera: http://127.0.0.1:${port}/shot.jpg${args.includes("--fail") ? " (503 mode)" : ""}`,
    ),
  );
