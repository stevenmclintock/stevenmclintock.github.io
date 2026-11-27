const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(process.argv[2] || __dirname);
const types = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".webmanifest": "application/manifest+json",
};
http.createServer((request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  const name = pathname === "/" ? "index.html" : pathname.slice(1);
  const type = types[path.extname(name)];
  if (!/^(?:[a-z0-9-]+\/)*[a-z0-9-]+\.[a-z]+$/i.test(name) || !type) {
    response.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(root, name), (error, body) => {
    if (error) response.writeHead(404).end();
    else response.writeHead(200, {"Content-Type": type}).end(body);
  });
}).listen(8765, "127.0.0.1", () => console.log("http://127.0.0.1:8765/"));
