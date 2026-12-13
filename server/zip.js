// Minimal ZIP writer (no outside libraries). Text is deflated; media is stored as-is
// because it is already compressed. Writes entries one at a time to keep memory low.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import zlib from 'node:zlib';

function dosTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

export class ZipWriter {
  constructor(outPath) {
    this.fd = fs.openSync(outPath, 'w', 0o600);
    this.offset = 0;
    this.central = [];
  }
  write(buf) { fs.writeSync(this.fd, buf); this.offset += buf.length; }
  add(name, data, { compress } = {}) {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
    const doCompress = compress ?? /\.(html|json|txt|css|js|svg)$/i.test(name);
    const body = doCompress ? zlib.deflateRawSync(raw) : raw;
    const crc = zlib.crc32(raw) >>> 0;
    const nameBuf = Buffer.from(name, 'utf8');
    const { time, date } = dosTime(new Date());
    const method = doCompress ? 8 : 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8); local.writeUInt16LE(time, 10); local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    const headerOffset = this.offset;
    this.write(local); this.write(nameBuf); this.write(body);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(method, 10); cen.writeUInt16LE(time, 12); cen.writeUInt16LE(date, 14);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(raw.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28); cen.writeUInt16LE(0, 30); cen.writeUInt16LE(0, 32);
    cen.writeUInt16LE(0, 34); cen.writeUInt16LE(0, 36); cen.writeUInt32LE(0, 38); cen.writeUInt32LE(headerOffset, 42);
    this.central.push(Buffer.concat([cen, nameBuf]));
  }
  close() {
    const start = this.offset;
    for (const c of this.central) this.write(c);
    const size = this.offset - start;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6);
    end.writeUInt16LE(this.central.length, 8); end.writeUInt16LE(this.central.length, 10);
    end.writeUInt32LE(size, 12); end.writeUInt32LE(start, 16); end.writeUInt16LE(0, 20);
    this.write(end);
    fs.closeSync(this.fd);
  }
}
