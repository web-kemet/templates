import { inflateRawSync } from "node:zlib";
import { canonicalZip, crc32 } from "../zip-records";
/** Rebuild from checked central entries; the parser never sees hidden local records. */
export function checkedDocx(bytes: Buffer) {
  const fail = (): never => {
    throw Error("invalid_document");
  };
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) fail();
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (bytes.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  if (
    end < 0 ||
    end + 22 + bytes.readUInt16LE(end + 20) !== bytes.length ||
    bytes.readUInt16LE(end + 4) ||
    bytes.readUInt16LE(end + 6)
  )
    fail();
  const count = bytes.readUInt16LE(end + 10),
    start = bytes.readUInt32LE(end + 16);
  if (
    !count ||
    count > 128 ||
    count !== bytes.readUInt16LE(end + 8) ||
    start + bytes.readUInt32LE(end + 12) !== end
  )
    fail();
  let pos = start,
    total = 0;
  const entries: { name: string; data: Buffer }[] = [],
    names = new Set<string>();
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || bytes.readUInt32LE(pos) !== 0x02014b50) fail();
    const flags = bytes.readUInt16LE(pos + 8),
      method = bytes.readUInt16LE(pos + 10),
      compressed = bytes.readUInt32LE(pos + 20),
      expanded = bytes.readUInt32LE(pos + 24),
      len = bytes.readUInt16LE(pos + 28),
      extra = bytes.readUInt16LE(pos + 30),
      comment = bytes.readUInt16LE(pos + 32),
      offset = bytes.readUInt32LE(pos + 42);
    if (
      pos + 46 + len + extra + comment > end ||
      flags & 1 ||
      ![0, 8].includes(method) ||
      expanded > 4 * 1024 * 1024 ||
      (total += expanded) > 8 * 1024 * 1024 ||
      offset + 30 > start
    )
      fail();
    const name = bytes.subarray(pos + 46, pos + 46 + len).toString("utf8");
    if (
      names.has(name) ||
      !/^[A-Za-z0-9_./\[\]-]+$/.test(name) ||
      name.includes("..") ||
      name.startsWith("/") ||
      /(?:vba|embeddings|activeX|\.bin$|altChunk|afchunk)/i.test(name)
    )
      fail();
    names.add(name);
    if (
      bytes.readUInt32LE(offset) !== 0x04034b50 ||
      bytes.readUInt16LE(offset + 6) !== flags ||
      bytes.readUInt16LE(offset + 8) !== method
    )
      fail();
    const localLen = bytes.readUInt16LE(offset + 26),
      localExtra = bytes.readUInt16LE(offset + 28),
      dataStart = offset + 30 + localLen + localExtra;
    if (
      bytes.subarray(offset + 30, offset + 30 + localLen).toString("utf8") !==
        name ||
      dataStart + compressed > start
    )
      fail();
    const data = bytes.subarray(dataStart, dataStart + compressed);
    const xml =
      method === 8
        ? inflateRawSync(data, { maxOutputLength: Math.max(1, expanded) })
        : data;
    if (xml.length !== expanded || crc32(xml) !== bytes.readUInt32LE(pos + 16))
      fail();
    if (/\.(?:xml|rels)$/i.test(name)) {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(xml);
      if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) fail();
      if (
        /macroEnabled|vbaProject|<!DOCTYPE|<!ENTITY|<\s*(?:\w+:)?(?:altChunk|object|oleObject)\b/i.test(
          text,
        )
      )
        fail();
    }
    entries.push({ name, data: xml });
    pos += 46 + len + extra + comment;
  }
  if (
    pos !== end ||
    !names.has("[Content_Types].xml") ||
    !names.has("word/document.xml")
  )
    fail();
  return canonicalZip(entries);
}
