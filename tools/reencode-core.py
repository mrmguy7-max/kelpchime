"""Deterministic lossless re-encoding of the exact retained fonts and two icons.

Usage: python reencode-core.py EXACT_ASSET_DIR EMPTY_OUTPUT_DIR
Requires FontTools, Brotli and Zopfli. This is an offline provenance recipe,
not an application or build dependency. Do not write over originals.
"""
import hashlib
from pathlib import Path
import struct
import sys
import zlib

from fontTools.ttLib import TTFont
from fontTools.ttLib.woff2 import WOFF2FlavorData
import zopfli.zlib

assets, out = map(Path, sys.argv[1:])
out.mkdir(exist_ok=False)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def normal_head(raw):
    # WOFF2 mandates bit 11 to say the face underwent a lossless
    # conversion. The global checksum is recomputed for the container.
    flags = int.from_bytes(raw[16:18], 'big') & ~(1 << 11)
    return raw[:8] + bytes(4) + raw[12:16] + flags.to_bytes(2, 'big') + raw[18:]

def font(source, transform):
    src = assets / (source + '.woff')
    dst = out / (source + '.woff2')
    face = TTFont(src, recalcTimestamp=False)
    face.flavor = 'woff2'
    face.flavorData = None if transform else WOFF2FlavorData(transformedTables=set())
    face.save(dst)
    old, new = TTFont(src), TTFont(dst)
    assert set(old.reader.keys()) == set(new.reader.keys())
    for name in old.reader.keys():
        a, b = old.reader[name], new.reader[name]
        assert (normal_head(a)==normal_head(b) if name=='head' else a==b), name
    report(src, dst)

PNG = b'\x89PNG\r\n\x1a\n'
def chunks(raw):
    assert raw.startswith(PNG)
    offset = 8
    while offset < len(raw):
        size, kind = struct.unpack('>I4s', raw[offset:offset+8])
        data = raw[offset+8:offset+8+size]
        stored, = struct.unpack('>I', raw[offset+8+size:offset+12+size])
        assert zlib.crc32(kind+data)==stored
        yield kind, data
        offset += 12 + size
    assert offset == len(raw)

def filtered(rows):
    return zlib.decompress(b''.join(chunk for name, chunk in rows if name==b'IDAT'))

def png(name):
    src, dst = assets / name, out / name
    old = list(chunks(src.read_bytes()))
    scan = filtered(old)
    packed = zopfli.zlib.compress(scan, numiterations=15)
    output = bytearray(PNG)
    for tag, data in old:
        if tag == b'IDAT':
            if packed is None:
                continue
            data, packed = packed, None
        output += struct.pack('>I4s', len(data), tag) + data + struct.pack('>I', zlib.crc32(tag+data))
    dst.write_bytes(output)
    new = list(chunks(output))
    assert filtered(new)==scan
    assert [c for c in old if c[0]!=b'IDAT']==[c for c in new if c[0]!=b'IDAT']
    assert dst.stat().st_size < src.stat().st_size
    report(src, dst)

def report(src, dst):
    print(src.name,dst.name,src.stat().st_size,dst.stat().st_size,digest(src),digest(dst))

font('DMSans_400Regular', True)
font('DMSans_700Bold', False)
font('Fraunces_700Bold', True)
png('icon-192.png')
png('apple-touch.png')
