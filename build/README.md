This directory is `electron-builder`'s `buildResources` directory (see `electron-builder.yml`).

`icon.ico` is ServiceFlow's app icon (16–256 px). `electron-builder` picks it up from here
by name for the exe, the installer, the desktop/Start-menu shortcut and the taskbar.
`icon-src/` holds the per-size SVG drawings and PNG renders it is packed from.

To change the icon, edit `scripts/build-icon.py` and run `python3 scripts/build-icon.py`
(Linux/WSL; it renders with the system librsvg). Commit the regenerated files. CI does not
run it. The 24 px drawing is also used in the app header (`src/renderer/components/AppMark.tsx`),
so keep the two in step.
