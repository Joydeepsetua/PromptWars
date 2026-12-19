import { hash, jsonGrid, textGrid, validate } from "./parse";
import { delimited } from "./csv";
import { pdfLibrary } from "./adapters";
import type { Grid } from "./model";

async function pdfGrid(data: ArrayBuffer) {
  const pdf = await pdfLibrary();
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    "/yearly-parsers/pdf.worker.mjs",
    self.location.origin,
  ).toString();
  const task = pdf.getDocument({
    data,
    useSystemFonts: false,
    disableFontFace: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 250) throw Error("Split PDFs over 250 pages.");
    const grid: Grid = { headers: ["Text"], rows: [], locations: [] };
    let size = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) =>
          "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
        )
        .join("")
        .trim();
      size += text.length;
      if (size > 5000000) throw Error("Extracted text is too large.");
      if (text) {
        grid.rows.push([text]);
        grid.locations?.push("Page " + i);
      }
      page.cleanup();
    }
    if (!size)
      throw Error("No selectable text. Run OCR on scanned PDFs first.");
    return validate(grid);
  } finally {
    await task.destroy();
  }
}
async function parse(file: File) {
  const data = await file.arrayBuffer();
  const digest = await hash(data);
  const format = file.name.split(".").pop()?.toLowerCase();
  if (new TextDecoder().decode(data.slice(0, 5)) === "%PDF-")
    return { digest, grid: await pdfGrid(data) };
  if (!format || !["csv", "json", "md", "txt", "markdown"].includes(format))
    throw Error("Choose CSV, JSON, Markdown, TXT or a valid PDF.");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  if (text.includes("\0")) throw Error("Binary data is unsupported.");
  if (format === "csv") {
    return { digest, grid: delimited(text) };
  }
  return { digest, grid: format === "json" ? jsonGrid(text) : textGrid(text) };
}
self.onmessage = async ({ data }: { data: File }) => {
  try {
    self.postMessage(await parse(data));
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Unable to read file.",
    });
  }
};
