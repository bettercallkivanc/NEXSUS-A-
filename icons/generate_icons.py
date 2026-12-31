import struct, zlib, math, os

def png(size, path, maskable=False):
    bg = (9, 12, 24, 255)
    lav = (179, 161, 255, 255)
    ice = (121, 196, 255, 255)
    rows = []
    pad = size * (0.18 if maskable else 0.12)
    left, right = pad, size - pad
    top, bottom = pad, size - pad
    thick = max(2, int(size * 0.055))
    def line_dist(px, py, x1, y1, x2, y2):
        dx, dy = x2 - x1, y2 - y1
        t = ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)
        t = max(0, min(1, t))
        return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            c = bg
            # N harfi: sol dikey, çapraz, sağ dikey
            d = min(line_dist(x, y, left, top, left, bottom),
                    line_dist(x, y, left, top, right, bottom),
                    line_dist(x, y, right, top, right, bottom))
            if d <= thick / 2:
                t = (y - top) / max(1, bottom - top)
                c = tuple(int(lav[i] * (1 - t) + ice[i] * t) for i in range(3)) + (255,)
            row.extend(c)
        rows.append(bytes(row))
    raw = b''.join(rows)
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    out = b'\x89PNG\r\n\x1a\n'
    out += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
    out += chunk(b'IDAT', zlib.compress(raw, 9))
    out += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(out)

os.makedirs(os.path.dirname(os.path.abspath(__file__)), exist_ok=True)
for size, name, mask in [(180, 'icon-180.png', False), (192, 'icon-192.png', False), (512, 'icon-512.png', False), (512, 'icon-maskable-512.png', True)]:
    png(size, os.path.join(os.path.dirname(os.path.abspath(__file__)), name), mask)
    print(name)
