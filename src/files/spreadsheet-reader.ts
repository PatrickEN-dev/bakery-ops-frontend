import type { Sheet } from "@/domain/spreadsheet/sheet";
import { readCsv } from "./csv-reader";
import { FileError, type FileProblem } from "./file-error";
import { MAX_FILE_BYTES } from "./limits";
import { readXlsx } from "./xlsx-reader";

export type ReadResult = { sheets: Sheet[] } | { problem: FileProblem };

const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
const ENCRYPTED_PACKAGE = Uint8Array.from(Array.from("EncryptedPackage", (letter) => [letter.charCodeAt(0), 0]).flat());

export async function readSheets(bytes: Uint8Array<ArrayBuffer>, fileName: string): Promise<ReadResult> {
  try {
    if (bytes.length > MAX_FILE_BYTES) throw new FileError("too-large");
    const sheets = await sheetsFrom(bytes, fileName);
    if (sheets.every(({ rows }) => rows.length === 0)) throw new FileError("empty");
    return { sheets };
  } catch (error) {
    return { problem: error instanceof FileError ? error.problem : "damaged" };
  }
}

async function sheetsFrom(bytes: Uint8Array<ArrayBuffer>, fileName: string): Promise<Sheet[]> {
  if (startsWith(bytes, OLE_SIGNATURE)) {
    throw new FileError(includesBytes(bytes, ENCRYPTED_PACKAGE) ? "password" : "other-format");
  }
  return startsWith(bytes, ZIP_SIGNATURE)
    ? readXlsx(bytes)
    : readCsv(bytes, fileName.replace(/\.[^.]*$/, "").replaceAll("_", " "));
}

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function includesBytes(bytes: Uint8Array, wanted: Uint8Array): boolean {
  const first = wanted[0] ?? 0;
  for (let at = bytes.indexOf(first); at !== -1; at = bytes.indexOf(first, at + 1)) {
    if (wanted.every((byte, index) => bytes[at + index] === byte)) return true;
  }
  return false;
}
