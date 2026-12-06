import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = new URL("./", import.meta.url);
const dist = "node_modules/maplibre-gl/dist/";
const text = (path) => readFile(new URL(path, root), "utf8");

async function bundledNotices() {
  const names = new Set();
  for (const file of ["maplibre-gl.mjs.map", "maplibre-gl-worker.mjs.map"]) {
    const { sources } = JSON.parse(await text(dist + file));
    for (const source of sources) {
      for (const match of source.matchAll(/\bnode_modules\/((?:@[\w.-]+\/)?[\w.-]+)\//g)) names.add(match[1]);
    }
  }
  const notices = [];
  for (const name of [...names].sort()) {
    const dir = `node_modules/${name}/`;
    const files = (await readdir(new URL(dir, root))).filter((file) => /^(?:licen[cs]e|notice|copying)(?:$|[.-])/i.test(file)).sort();
    if (files.length) {
      for (const file of files) notices.push(`${name} — ${file}\n\n${await text(dir + file)}`);
    } else {
      const license = (await text(dir + "README.md")).split(/^## /m).find((section) => /^licen[cs]e\b/i.test(section));
      if (!license) throw new Error(`Missing distribution notice for ${name}`);
      notices.push(`${name}\n\n## ${license}`);
    }
  }
  return notices.join("\n\n");
}

const [bundle, workerDist, css, viewerCss, mapLicense, upstreamLicense, unicodeLicense, dependencies] = await Promise.all([
  build({
    absWorkingDir: fileURLToPath(root),
    entryPoints: ["viewer.ts"],
    bundle: true,
    format: "esm",
    platform: "browser",
    minify: true,
    legalComments: "inline",
    write: false,
  }),
  readFile(new URL(dist + "maplibre-gl-worker.mjs", root)),
  text(dist + "maplibre-gl.css"),
  text("viewer.css"),
  text("licenses/MAPLIBRE.txt"),
  text("licenses/UPSTREAM.txt"),
  text("licenses/UNICODE.txt"),
  bundledNotices(),
]);
if (mapLicense !== await text("node_modules/maplibre-gl/LICENSE.txt")) throw new Error("Refresh licenses/MAPLIBRE.txt from the locked npm package");
if (bundle.outputFiles.length !== 1) throw new Error("The viewer must bundle into a single JavaScript module");
const script = bundle.outputFiles[0].text.replace(/\r\n?/g, "\n");
const workerUrl = `data:text/javascript;base64,${workerDist.toString("base64")}`;
const styles = `${css}\n${viewerCss}`;
if (/<\/?script|<!--/i.test(script) || /<\/style/i.test(styles)) throw new Error("Input contains an unsafe HTML raw-text delimiter");
const notices = [mapLicense, upstreamLicense, unicodeLicense, dependencies].join("\n\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const policy = [
  "default-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'",
  "connect-src 'none'", "font-src 'none'", "img-src data: blob:", "worker-src data:",
  `script-src 'sha256-${createHash("sha256").update(script).digest("base64")}'`, "style-src 'unsafe-inline'",
].join("; ");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Map</title><style>${styles}</style></head>
<body><div id="map"></div><pre hidden id="licenses">${notices}</pre>
<script type="text/plain" id="map-worker">${workerUrl}</script>
<script type="module">${script}</script></body></html>`;
await writeFile(new URL("../../src/map/page.generated.ts", root), `export default ${JSON.stringify(html)};\n`);
