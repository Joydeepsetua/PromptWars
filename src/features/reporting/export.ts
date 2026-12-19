import { html, type Snapshot } from "./story";

// Each PDF page embeds one locally rendered JPEG. Only the approved snapshot reaches the canvas.
export function pdfPages(images: Uint8Array[]) {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const offsets = [0];
  function write(value: string | Uint8Array) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    chunks.push(bytes);
    size += bytes.byteLength;
  }
  function object(id: number, body: string) {
    offsets[id] = size;
    write(id + " 0 obj\n" + body + "\nendobj\n");
  }
  write("%PDF-1.4\n%âãÏÓ\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(
    2,
    "<< /Type /Pages /Count " +
      images.length +
      " /Kids [" +
      images.map((_, i) => 3 + i * 3 + " 0 R").join(" ") +
      "] >>",
  );
  images.forEach((image, i) => {
    const id = 3 + i * 3;
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 500] /Resources << /XObject << /Art ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    );
    const stream = "q 800 0 0 500 0 0 cm /Art Do Q";
    object(
      id + 1,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
    offsets[id + 2] = size;
    write(
      `${id + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1600 /Height 1000 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,
    );
    write(image);
    write("\nendstream\nendobj\n");
  });
  const start = size;
  write("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const offset of offsets.slice(1))
    write(String(offset).padStart(10, "0") + " 00000 n \n");
  write(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`,
  );
  const output = new Uint8Array(size);
  let pos = 0;
  for (const chunk of chunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  return output;
}
async function renderPage(report: Snapshot, i: number) {
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 1000;
  const ctx = c.getContext("2d");
  if (!ctx) throw Error();
  const page = report.pages[i];
  const gradient = ctx.createLinearGradient(0, 900, 1500, 0);
  gradient.addColorStop(0, "#0b1020");
  gradient.addColorStop(1, i % 2 ? "#184357" : "#46276e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "#ffffff26";
  ctx.lineWidth = 2;
  for (let r = 80; r < 480; r += 18) {
    ctx.beginPath();
    ctx.arc(1470, 70, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#adbef8";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(
    "YEARLY   /   " + report.year + (report.demo ? "   /   SAMPLE DATA" : ""),
    100,
    110,
  );
  ctx.fillText(i + 1 + "   /   " + report.pages.length, 1340, 920);
  ctx.font = "40px sans-serif";
  ctx.fillText(page.title, 100, 300);
  ctx.fillStyle = "white";
  ctx.font = "bold 88px sans-serif";
  ctx.fillText(page.headline, 100, 430, 1390);
  ctx.fillStyle = "#e2e6ff";
  ctx.font = "36px sans-serif";
  const lines: string[] = [];
  let line = "";
  for (const word of page.body.split(/\s+/)) {
    if (ctx.measureText(line + " " + word).width > 1340 && line) {
      lines.push(line);
      line = "";
    }
    for (const ch of (line ? " " : "") + word) {
      if (ctx.measureText(line + ch).width > 1340) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  }
  lines.push(line);
  lines.forEach((s, j) =>
    ctx.fillText(
      s,
      100,
      540 + j * Math.min(54, 340 / Math.max(1, lines.length - 1)),
      1390,
    ),
  );
  const blob = await new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject()), "image/jpeg", 0.94),
  );
  return new Uint8Array(await blob.arrayBuffer());
}
export async function createFile(report: Snapshot, format: "html" | "pdf") {
  if (!report.pages.length) throw Error("Empty story");
  const name = "Yearly-" + report.year + (report.demo ? "-sample" : "");
  if (format === "html")
    return new File([html(report)], name + ".html", { type: "text/html" });
  const pages = [];
  for (let i = 0; i < report.pages.length; i++)
    pages.push(await renderPage(report, i));
  return new File([pdfPages(pages)], name + ".pdf", {
    type: "application/pdf",
  });
}
export function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
