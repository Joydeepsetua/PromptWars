// @vitest-environment node
import { it, expect, vi } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import { createFile } from "@/features/reporting/export";
it("renders, reopens and decodes a two-page story PDF", async () => {
  vi.stubGlobal("document", {
    createElement: () => {
      const canvas = createCanvas(1600, 1000);
      return {
        getContext: () => canvas.getContext("2d"),
        toBlob: (done: (value: Blob) => void) =>
          done(new Blob([new Uint8Array(canvas.toBuffer("image/jpeg"))])),
      };
    },
  });
  try {
    const file = await createFile(
      {
        year: 2025,
        demo: true,
        pages: ["Summary", "Completed work"].map((title) => ({
          key: title,
          title,
          headline: "A year of progress",
          body: "Two milestones",
        })),
      },
      "pdf",
    );
    const bytes = new Uint8Array(await file.arrayBuffer());
    const trailer = new TextDecoder().decode(bytes.slice(-100));
    const offset = Number(trailer.match(/startxref\n(\d+)/)?.[1]);
    expect(new TextDecoder().decode(bytes.slice(offset, offset + 4))).toBe(
      "xref",
    );
    vi.unstubAllGlobals();
    const task = getDocument({ data: bytes });
    try {
      const doc = await task.promise;
      expect(doc.numPages).toBe(2);
      const page = await doc.getPage(2);
      expect(page.view).toEqual([0, 0, 800, 500]);
      const canvas = createCanvas(800, 500);
      await page.render({
        canvas: canvas as unknown as HTMLCanvasElement,
        viewport: page.getViewport({ scale: 1 }),
      }).promise;
      expect(canvas.getContext("2d").getImageData(100, 100, 1, 1).data[3]).toBe(
        255,
      );
    } finally {
      await task.destroy();
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
