import Papa from "papaparse";
import { validate } from "./parse";
export function delimited(text: string) {
  const result = Papa.parse(text, { skipEmptyLines: "greedy", preview: 10002 });
  if (result.errors.some((e) => e.code !== "UndetectableDelimiter"))
    throw Error("Check CSV quotes and delimiters.");
  const [headers = [], ...rows] = result.data;
  return validate({ headers: headers.map((h) => h.trim()), rows });
}
