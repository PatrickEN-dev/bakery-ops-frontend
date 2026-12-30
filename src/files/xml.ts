import { FileError } from "./file-error";

const NAMED_ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
]);
const SPACES = " \t\r\n";

export type XmlTag = { name: string; closing: boolean; empty: boolean; text: string; source: string };

export function* xmlTags(xml: string): Generator<XmlTag> {
  let at = 0;
  for (;;) {
    const open = xml.indexOf("<", at);
    if (open === -1) return;
    const text = xml.slice(at, open);
    if (xml.startsWith("<!--", open)) {
      at = after(xml, "-->", open);
      continue;
    }
    if (xml.startsWith("<?", open)) {
      at = after(xml, "?>", open);
      continue;
    }
    if (xml.startsWith("<!", open)) throw new FileError("damaged");
    const close = tagEnd(xml, open);
    const closing = xml[open + 1] === "/";
    const empty = xml[close - 1] === "/";
    const source = xml.slice(open + (closing ? 2 : 1), empty ? close - 1 : close);
    yield { name: localName(source.slice(0, nameEnd(source))), closing, empty, text, source };
    at = close + 1;
  }
}

export function attributesOf({ source }: XmlTag): Map<string, string> {
  const attributes = new Map<string, string>();
  let at = nameEnd(source);
  for (;;) {
    const equals = source.indexOf("=", at);
    if (equals === -1) return attributes;
    let start = equals + 1;
    while (SPACES.includes(source[start] ?? "x")) start += 1;
    const end = source.indexOf(source[start] ?? "", start + 1);
    if (end === -1) throw new FileError("damaged");
    attributes.set(localName(source.slice(at, equals).trim()), decodeText(source.slice(start + 1, end)));
    at = end + 1;
  }
}

export function decodeText(text: string): string {
  const normalized = text.includes("\r") ? text.replaceAll(/\r\n?/g, "\n") : text;
  if (!normalized.includes("&")) return normalized;
  return normalized.replaceAll(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,4});/gi, (whole, entity: string) => {
    if (!entity.startsWith("#")) return NAMED_ENTITIES.get(entity) ?? whole;
    const hexadecimal = entity[1] === "x" || entity[1] === "X";
    const code = Number.parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

function after(xml: string, ending: string, from: number): number {
  const found = xml.indexOf(ending, from);
  if (found === -1) throw new FileError("damaged");
  return found + ending.length;
}

function tagEnd(xml: string, open: number): number {
  let quote = "";
  for (let at = open + 1; at < xml.length; at += 1) {
    const character = xml[at] ?? "";
    if (quote) {
      if (character === quote) quote = "";
    } else if (character === '"' || character === "'") quote = character;
    else if (character === ">") return at;
  }
  throw new FileError("damaged");
}

function nameEnd(source: string): number {
  let at = 0;
  while (at < source.length && !SPACES.includes(source[at] ?? "")) at += 1;
  return at;
}

function localName(name: string): string {
  return name.slice(name.indexOf(":") + 1);
}
