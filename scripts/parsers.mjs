// Serve browser builds from the same origin. Never send document data to a CDN.
import { mkdirSync, copyFileSync, existsSync, rmSync } from "node:fs";
const destination = "public/yearly-parsers";
mkdirSync(destination, { recursive: true });
const assets = {
  "pdfjs-dist/build/pdf.min.mjs": "pdf.mjs",
  "pdfjs-dist/build/pdf.worker.min.mjs": "pdf.worker.mjs",
  "papaparse/LICENSE": "papa-license.txt",
  "pdfjs-dist/LICENSE": "pdf-license.txt",
};
for (const [source, name] of Object.entries(assets)) {
  const file = "node_modules/" + source;
  const output = destination + "/" + name;
  if (existsSync(file)) copyFileSync(file, output);
  else {
    rmSync(output, { force: true });
    if (!name.endsWith(".txt")) console.warn("Parser asset missing:", source);
  }
}
