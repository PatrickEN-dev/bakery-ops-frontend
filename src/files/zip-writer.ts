import { crc32 } from "./crc32";

const LOCAL_LENGTH = 30;
const DIRECTORY_LENGTH = 46;
const END_LENGTH = 22;
const VERSION = 20;
const UTF8_NAMES = 0x0800;
const DEFLATED = 8;
const FIRST_DOS_DAY = 0x0021;

type Packed = { name: Uint8Array; crc: number; size: number; content: Uint8Array; offset: number };

export async function writeArchive(files: ReadonlyMap<string, string>): Promise<Blob> {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const packed: Packed[] = [];
  let offset = 0;
  for (const [path, text] of files) {
    const bytes = encoder.encode(text);
    const file: Packed = {
      name: encoder.encode(path),
      crc: crc32(bytes),
      size: bytes.length,
      content: await deflate(bytes),
      offset,
    };
    const header = record(LOCAL_LENGTH, file.name, (view) => {
      view.setUint32(0, 0x04034b50, true);
      describe(view, 4, file);
    });
    parts.push(header, Uint8Array.from(file.content));
    packed.push(file);
    offset += header.length + file.content.length;
  }
  const directory = packed.map((file) =>
    record(DIRECTORY_LENGTH, file.name, (view) => {
      view.setUint32(0, 0x02014b50, true);
      view.setUint16(4, VERSION, true);
      describe(view, 6, file);
      view.setUint32(42, file.offset, true);
    }),
  );
  const end = record(END_LENGTH, new Uint8Array(), (view) => {
    view.setUint32(0, 0x06054b50, true);
    view.setUint16(8, packed.length, true);
    view.setUint16(10, packed.length, true);
    view.setUint32(
      12,
      directory.reduce((total, { length }) => total + length, 0),
      true,
    );
    view.setUint32(16, offset, true);
  });
  return new Blob([...parts, ...directory, end], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function record(length: number, name: Uint8Array, fill: (view: DataView) => void): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length + name.length);
  fill(new DataView(bytes.buffer));
  bytes.set(name, length);
  return bytes;
}

function describe(view: DataView, at: number, { name, crc, size, content }: Packed): void {
  view.setUint16(at, VERSION, true);
  view.setUint16(at + 2, UTF8_NAMES, true);
  view.setUint16(at + 4, DEFLATED, true);
  view.setUint16(at + 8, FIRST_DOS_DAY, true);
  view.setUint32(at + 10, crc, true);
  view.setUint32(at + 14, content.length, true);
  view.setUint32(at + 18, size, true);
  view.setUint16(at + 22, name.length, true);
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
