declare module "papaparse" {
  export function parse(
    text: string,
    options: { skipEmptyLines: "greedy"; preview: number },
  ): { errors: { code: string }[]; data: string[][] };
}
