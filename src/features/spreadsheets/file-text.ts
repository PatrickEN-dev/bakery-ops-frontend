const LONGEST_TEXT = 40;
const ISOLATE_START = "\u2068";
const ISOLATE_END = "\u2069";

export function fileText(text: string): string {
  const characters = [...text.replaceAll(/\p{Bidi_Control}/gu, "")];
  const isLong = characters.length > LONGEST_TEXT;
  const shown = isLong ? `${characters.slice(0, LONGEST_TEXT).join("").trimEnd()}…` : characters.join("");
  return ISOLATE_START + shown + ISOLATE_END;
}
