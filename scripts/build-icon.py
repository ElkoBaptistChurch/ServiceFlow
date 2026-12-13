#!/usr/bin/env python3
"""Regenerate ServiceFlow's app icon: build/icon-src/*.svg and build/icon.ico.

The mark is "song and verse": a gold music note beside lines of text on a dark tile.
It is drawn per size, not just scaled down:

- 16 and 24 px get thicker strokes (and 16 px only two text lines), because at those sizes
  the full drawing's strokes are about 1 px wide and blur on the title bar.
- every size gets a 1 px lighter border so the dark tile still has an edge on the dark
  Windows taskbar (#202020), which is nearly the tile's own colour.

Rendering uses the system librsvg + cairo through ctypes (no pip installs), so run it on
Linux/WSL: `python3 scripts/build-icon.py`. The outputs are committed; CI does not run this.
"""
import ctypes
import ctypes.util
import os
import struct
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, 'build', 'icon-src')
ICO_PATH = os.path.join(ROOT, 'build', 'icon.ico')

SIZES = [16, 24, 32, 48, 64, 128, 256]

TILE = '#2c2823'
BORDER = '#4d4439'
GOLD = '#d09650'
LINES = '#8d8272'


def tile(size):
    # Inset and border are one device pixel at small sizes so the edge lands on the pixel grid.
    px = 256 / size
    inset = px if size <= 48 else 8
    bw = px if size <= 48 else 4
    x = inset + bw / 2
    w = 256 - 2 * x
    rx = 56 * (w / 240)
    return (f'<rect x="{x:g}" y="{x:g}" width="{w:g}" height="{w:g}" rx="{rx:g}" '
            f'fill="{TILE}" stroke="{BORDER}" stroke-width="{bw:g}"/>')


def glyph(size):
    if size <= 16:
        # Two lines, 2 px strokes, edges on whole pixels (16 units = 1 px).
        return (
            f'<path d="M56 80 L104 80 M56 144 L88 144" stroke="{LINES}" stroke-width="32" stroke-linecap="round"/>'
            f'<path d="M176 64 L176 176" stroke="{GOLD}" stroke-width="32" stroke-linecap="round"/>'
            f'<path d="M176 64 C192 80 208 88 208 120" fill="none" stroke="{GOLD}" stroke-width="28" stroke-linecap="round"/>'
            f'<ellipse cx="150" cy="182" rx="38" ry="30" fill="{GOLD}" transform="rotate(-20 150 182)"/>'
        )
    if size <= 24:
        # Drawn in pixel units (scaled up to the 256 viewBox) so every 2 px stroke fills
        # whole pixels.
        return (
            f'<g transform="scale({256 / 24:.4f})">'
            f'<path d="M5 8 L11 8 M5 12 L11 12 M5 16 L9 16" stroke="{LINES}" stroke-width="2" stroke-linecap="round"/>'
            f'<path d="M16 5.5 L16 16" stroke="{GOLD}" stroke-width="2" stroke-linecap="round"/>'
            f'<path d="M16 5.5 C17.5 7 19.5 7.5 19.5 10.5" fill="none" stroke="{GOLD}" stroke-width="2" stroke-linecap="round"/>'
            f'<ellipse cx="13.9" cy="16.6" rx="3.2" ry="2.5" fill="{GOLD}" transform="rotate(-20 13.9 16.6)"/>'
            '</g>'
        )
    sw = 16
    return (
        f'<path d="M44 80 L120 80 M44 120 L120 120 M44 160 L96 160" stroke="{LINES}" stroke-width="{sw}" stroke-linecap="round"/>'
        f'<path d="M168 60 L168 168" stroke="{GOLD}" stroke-width="{sw}" stroke-linecap="round"/>'
        f'<path d="M168 60 C184 76 210 82 210 112" fill="none" stroke="{GOLD}" stroke-width="{sw}" stroke-linecap="round"/>'
        f'<ellipse cx="148" cy="174" rx="30" ry="24" fill="{GOLD}" transform="rotate(-20 148 174)"/>'
    )


def svg(size):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" '
            f'width="{size}" height="{size}">{tile(size)}{glyph(size)}</svg>\n')


class RsvgRectangle(ctypes.Structure):
    _fields_ = [('x', ctypes.c_double), ('y', ctypes.c_double),
                ('width', ctypes.c_double), ('height', ctypes.c_double)]


def load_libs():
    rsvg = ctypes.CDLL(ctypes.util.find_library('rsvg-2') or 'librsvg-2.so.2')
    cairo = ctypes.CDLL(ctypes.util.find_library('cairo') or 'libcairo.so.2')
    rsvg.rsvg_handle_new_from_data.restype = ctypes.c_void_p
    rsvg.rsvg_handle_new_from_data.argtypes = [ctypes.c_char_p, ctypes.c_size_t, ctypes.c_void_p]
    rsvg.rsvg_handle_render_document.restype = ctypes.c_int
    rsvg.rsvg_handle_render_document.argtypes = [ctypes.c_void_p, ctypes.c_void_p,
                                                 ctypes.POINTER(RsvgRectangle), ctypes.c_void_p]
    cairo.cairo_image_surface_create.restype = ctypes.c_void_p
    cairo.cairo_image_surface_create.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_int]
    cairo.cairo_create.restype = ctypes.c_void_p
    cairo.cairo_create.argtypes = [ctypes.c_void_p]
    cairo.cairo_surface_write_to_png.argtypes = [ctypes.c_void_p, ctypes.c_char_p]
    cairo.cairo_destroy.argtypes = [ctypes.c_void_p]
    cairo.cairo_surface_destroy.argtypes = [ctypes.c_void_p]
    return rsvg, cairo


def render_png(rsvg, cairo, data, size):
    handle = rsvg.rsvg_handle_new_from_data(data, len(data), None)
    if not handle:
        raise RuntimeError('librsvg could not parse the icon SVG')
    surface = cairo.cairo_image_surface_create(0, size, size)  # CAIRO_FORMAT_ARGB32
    cr = cairo.cairo_create(surface)
    if not rsvg.rsvg_handle_render_document(handle, cr, ctypes.byref(RsvgRectangle(0, 0, size, size)), None):
        raise RuntimeError(f'librsvg failed to render the {size}px icon')
    with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as tmp:
        path = tmp.name
    cairo.cairo_surface_write_to_png(surface, path.encode())
    cairo.cairo_destroy(cr)
    cairo.cairo_surface_destroy(surface)
    with open(path, 'rb') as f:
        png = f.read()
    os.unlink(path)
    return png


def write_ico(images):
    # ICO with PNG-compressed entries (supported by Windows Vista and later).
    header = struct.pack('<HHH', 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries, blobs = b'', b''
    for size, png in images:
        dim = 0 if size >= 256 else size
        entries += struct.pack('<BBBBHHII', dim, dim, 0, 0, 1, 32, len(png), offset)
        blobs += png
        offset += len(png)
    with open(ICO_PATH, 'wb') as f:
        f.write(header + entries + blobs)


def main():
    os.makedirs(SRC_DIR, exist_ok=True)
    rsvg, cairo = load_libs()
    images = []
    for size in SIZES:
        text = svg(size)
        with open(os.path.join(SRC_DIR, f'icon-{size}.svg'), 'w') as f:
            f.write(text)
        png = render_png(rsvg, cairo, text.encode(), size)
        with open(os.path.join(SRC_DIR, f'icon-{size}.png'), 'wb') as f:
            f.write(png)
        images.append((size, png))
    write_ico(images)
    print(f'wrote {ICO_PATH} ({", ".join(str(s) for s in SIZES)} px)')


if __name__ == '__main__':
    main()
