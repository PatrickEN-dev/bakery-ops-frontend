import { crc32 } from "./crc32";
import { FileError } from "./file-error";
import { MAX_ENTRIES, MAX_EXPANDED_BYTES } from "./limits";

export type Archive = { has(path: string): boolean; text(path: string): Promise<string> };

type Entry = { method: number; crc: number; packedSize: number; size: number; offset: number };

const LOCAL_HEADER = 0x04034b50;
const DIRECTORY_HEADER = 0x02014b50;
const END_OF_DIRECTORY = 0x06054b50;
const END_LENGTH = 22;
const MAX_COMMENT = 0xffff;
const STORED = 0;
const DEFLATED = 8;

export function openArchive(bytes: Uint8Array<ArrayBuffer>): Archive {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = readDirectory(bytes, view);
  let budget = MAX_EXPANDED_BYTES;

  async function text(path: string): Promise<string> {
    const entry = entries.get(path);
    if (!entry) throw new FileError("damaged");
    if (entry.size > budget) throw new FileError("too-long");
    const content = await expand(packedBytes(bytes, view, entry), entry);
    budget -= content.length;
    if (content.length !== entry.size || crc32(content) !== entry.crc) throw new FileError("damaged");
    return decodeXml(content);
  }

  return { has: (path) => entries.has(path), text };
}

function decodeXml(content: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(content);
  } catch {
    throw new FileError("damaged");
  }
}

function readDirectory(bytes: Uint8Array, view: DataView): Map<string, Entry> {
  const end = findEnd(view);
  const count = view.getUint16(end + 10, true);
  if (count > MAX_ENTRIES) throw new FileError("too-long");
  const entries = new Map<string, Entry>();
  let packedTotal = 0;
  let at = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index += 1) {
    if (at + 46 > view.byteLength || view.getUint32(at, true) !== DIRECTORY_HEADER) throw new FileError("damaged");
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const packedSize = view.getUint32(at + 20, true);
    packedTotal += packedSize;
    if (packedTotal > view.byteLength || entries.has(name)) throw new FileError("damaged");
    entries.set(name, {
      method: view.getUint16(at + 10, true),
      crc: view.getUint32(at + 16, true),
      packedSize,
      size: view.getUint32(at + 24, true),
      offset: view.getUint32(at + 42, true),
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

function findEnd(view: DataView): number {
  const last = view.byteLength - END_LENGTH;
  for (let at = last; at >= Math.max(0, last - MAX_COMMENT); at -= 1) {
    if (view.getUint32(at, true) === END_OF_DIRECTORY) return at;
  }
  throw new FileError("damaged");
}

function packedBytes(bytes: Uint8Array<ArrayBuffer>, view: DataView, entry: Entry): Uint8Array<ArrayBuffer> {
  const { offset, packedSize } = entry;
  if (offset + 30 > view.byteLength || view.getUint32(offset, true) !== LOCAL_HEADER) throw new FileError("damaged");
  const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
  if (start + packedSize > view.byteLength) throw new FileError("damaged");
  return bytes.subarray(start, start + packedSize);
}

async function expand(packed: Uint8Array<ArrayBuffer>, { method, size }: Entry): Promise<Uint8Array> {
  if (method === STORED) return packed;
  if (method !== DEFLATED) throw new FileError("damaged");
  const content = new Uint8Array(size);
  let written = 0;
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  try {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      if (written + part.value.length > size) throw new FileError("damaged");
      content.set(part.value, written);
      written += part.value.length;
    }
  } catch {
    throw new FileError("damaged");
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return content.subarray(0, written);
}
