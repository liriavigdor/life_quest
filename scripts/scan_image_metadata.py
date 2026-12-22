#!/usr/bin/env python3
"""סריקת מטא-דאטה (JPEG APP/PNG text/AVIF head) לסימני מאגרי סטוק.
שימוש: python3 scripts/scan_image_metadata.py [dir]
מדפיס קובץ + מונחים שנמצאו במטא-דאטה בלבד (לא ברעש פיקסלים)."""
import os, struct, sys
root = sys.argv[1] if len(sys.argv) > 1 else 'public/staged_images/pool'
terms = [b'alamy', b'shutterstock', b'getty', b'dreamstime', b'123rf',
         b'watermark', b'istock', b'fotolia', b'adobestock', b'adobe stock',
         b'depositphotos', b'vecteezy', b'freepik', b'pngtree', b'envato',
         b'rawpixel', b'licensorurl']
def meta_bytes(p):
    d = open(p, 'rb').read(); out = []
    if d[:2] == b'\xff\xd8':
        i = 2
        while i + 4 <= len(d):
            if d[i] != 0xff: break
            m = d[i+1]
            if m in (0xd8, 0xd9) or 0xd0 <= m <= 0xd7: i += 2; continue
            ln = struct.unpack('>H', d[i+2:i+4])[0]
            if 0xe0 <= m <= 0xef or m == 0xfe: out.append(d[i+4:i+2+ln])
            if m == 0xda: break
            i += 2 + ln
    elif d[:8] == b'\x89PNG\r\n\x1a\n':
        i = 8
        while i + 8 <= len(d):
            ln = struct.unpack('>I', d[i:i+4])[0]; typ = d[i+4:i+8]
            if typ in (b'tEXt', b'iTXt', b'zTXt', b'eXIf'): out.append(d[i+8:i+8+ln])
            i += 12 + ln
            if typ == b'IEND': break
    elif d[4:12] in (b'ftypavif', b'ftypavis', b'ftypheic', b'ftypmif1'):
        out.append(d[:65536])
    elif d[:4] == b'RIFF':
        out.append(d[:262144])
    return b'\n'.join(out)
hits = []
for f in sorted(os.listdir(root)):
    p = os.path.join(root, f)
    if not os.path.isfile(p): continue
    try: mb = meta_bytes(p).lower()
    except Exception: continue
    found = [t.decode() for t in terms if t in mb]
    if found: hits.append((f, found))
print(f'scanned {root}: metadata hits: {len(hits)}')
for f, t in hits: print(f, t)
