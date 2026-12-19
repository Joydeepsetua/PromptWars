type PdfPage = {
  getTextContent(): Promise<{
    items: ({ str: string; hasEOL: boolean } | { type: string })[];
  }>;
  cleanup(): void;
};
type PdfLibrary = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(options: {
    data: ArrayBuffer;
    useSystemFonts: false;
    disableFontFace: true;
  }): {
    promise: Promise<{
      numPages: number;
      getPage(index: number): Promise<PdfPage>;
    }>;
    destroy(): Promise<void>;
  };
};
async function load(name: string) {
  const url = new URL("/yearly-parsers/" + name, self.location.origin).href;
  return import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);
}
export async function pdfLibrary(): Promise<PdfLibrary> {
  try {
    return await load("pdf.mjs");
  } catch {
    throw Error(
      "PDF reader unavailable in this build or browser. Export the document as text and try again.",
    );
  }
}
