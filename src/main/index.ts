import { app, BrowserWindow, dialog, Menu } from 'electron';
import path from 'path';
import Database from 'better-sqlite3';
import { openDatabase } from './db/client';
import { seedDefaultOutputStyles } from './db/outputStylesRepository';
import { getLiveState, setOutputHidden, clearLiveSelection } from './db/liveStateRepository';
import { clearStagedItems } from './db/stagedItemsRepository';
import * as settingsRepo from './db/settingsRepository';
import { createServer, ServerHandle } from './server/server';
import { registerIpcHandlers } from './ipc/handlers';
import { bundledBiblesDir, seedBundledBibles } from './content/bundledBibles';

const DEFAULT_PORT = 4180;
const SETTING_LAST_PORT = 'last_bound_port';

// A verse left live across a service boundary (last week's, or a crash mid-service) must
// never resurface on the next launch's pre-service walk-in -- but a crash or window close
// *during* the same service should still find its selection intact, which is what the
// App.tsx recovery effect is for. Four hours comfortably spans an intermission or a tech
// hiccup while guaranteeing next Sunday always starts blank.
const STALE_LIVE_STATE_MS = 4 * 60 * 60 * 1000;

// Kept in sync with the --bg token in .design/IMPLEMENTATION.md. Read at window
// construction time (not fetched by the renderer after first paint) so a dark-mode
// operator in a darkened A/V booth never sees a white flash on launch.
const THEME_BACKGROUND_COLOR = { light: '#faf7f2', dark: '#17140f' } as const;

let mainWindowRef: BrowserWindow | null = null;
// Set when 'second-instance' fires before mainWindowRef exists (a volunteer double-clicking
// the shortcut while the first launch is still starting up) so the focus isn't dropped.
let pendingFocus = false;
let serverRef: ServerHandle | null = null;
let dbRef: Database.Database | null = null;
let quitting = false;

// A volunteer double-clicking the Start Menu shortcut while the first instance is still
// opening its (slow) window is common, not exotic. Without a single-instance lock, the
// second process opens the SAME database, fails to bind the well-known port, falls back
// to a random one, and broadcasts live updates only to ITS OWN WebSocket clients -- while
// OBS stays connected to the first instance. The operator's banner and the stream can then
// disagree indefinitely, which is exactly what this app exists to prevent. So the lock must
// be taken before anything else touches the database or the network.
// Defense in depth for the M-01 crash class (an unhandled 'error' event anywhere in the
// process throws and takes the whole app down with no dialog, no window, no clue for the
// volunteer at the console). The per-socket listener in server.ts closes the specific hole
// that bug traced through; this is the backstop for the next one like it.
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception', err);
  dialog.showErrorBox(
    'ServiceFlow hit an unexpected error',
    `ServiceFlow ran into a problem and needs to close: ${err.message ?? err}\n\n` +
      'If this keeps happening, please report it.'
  );
  app.quit();
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindowRef) {
      if (mainWindowRef.isMinimized()) mainWindowRef.restore();
      mainWindowRef.focus();
    } else {
      pendingFocus = true;
    }
  });
}

async function createWindow() {
  const dbPath = path.join(app.getPath('userData'), 'serviceflow.db');
  const db = openDatabase(dbPath);
  dbRef = db;
  seedDefaultOutputStyles(db);
  // D12: a fresh install ships with a ready-to-use KJV. Seeded synchronously, before the
  // window exists: a cold seed of all 31,102 verses (FTS triggers included) measured
  // ~550 ms on the dev machine, and every later launch is a no-op settings lookup.
  const biblesDir = bundledBiblesDir({ packaged: app.isPackaged, resourcesPath: process.resourcesPath });
  seedBundledBibles(db, { dir: biblesDir });

  // See STALE_LIVE_STATE_MS above for why this is an age bound rather than an
  // unconditional clear.
  const live = getLiveState(db);
  if (Date.now() - new Date(live.updatedAt).getTime() > STALE_LIVE_STATE_MS) {
    setOutputHidden(db, true);
  }

  // "Ready for today" always opens empty -- unlike the hidden check above, this is an
  // unconditional reset on every launch, not an age bound. Drop the live pointer first
  // (via clearLiveSelection, which leaves `hidden` alone) so it can never dangle on a
  // staged item that's about to be deleted.
  clearLiveSelection(db);
  clearStagedItems(db);

  const server = createServer(db);
  serverRef = server;

  // Try the port that bound successfully last launch before DEFAULT_PORT: if last week's
  // fallback port is still what OBS is pointed at, rebinding DEFAULT_PORT the moment it's
  // free again would silently point ServiceFlow at a URL nothing is listening to.
  const storedPort = settingsRepo.getSetting(db, SETTING_LAST_PORT);
  const preferredPort = storedPort ? Number(storedPort) : DEFAULT_PORT;
  let port: number;
  try {
    port = await server.start(preferredPort);
  } catch (err) {
    // v1 has no port field in Settings, so never tell the operator to change one unless we
    // actually had to fall back. Try DEFAULT_PORT next (unless that's what just failed),
    // then a free OS-assigned port.
    const fallbackPort = preferredPort === DEFAULT_PORT ? 0 : DEFAULT_PORT;
    try {
      port = await server.start(fallbackPort);
    } catch {
      port = await server.start(0);
    }
    dialog.showErrorBox(
      'ServiceFlow is using a different port',
      `Port ${preferredPort} was unavailable (${(err as Error).message}), so ServiceFlow started on ` +
        `port ${port} instead.\n\nThe OBS Browser Source URL has changed — open Settings, copy the ` +
        'URL shown there, and paste it into your OBS Browser Source.'
    );
  }
  // Persist whatever port actually bound so next launch tries it first.
  settingsRepo.setSetting(db, SETTING_LAST_PORT, String(port));

  const theme = settingsRepo.getTheme(db);
  const mainWindow = new BrowserWindow({
    // The operate screen is designed at 1440x900: the staged-items sidebar fits a full
    // ten-item service without scrolling only at 900px of window height. At the previous
    // 1280x800 default it scrolled from the eighth item on, which is exactly the point in
    // a service where the operator is least able to go hunting for the next item.
    width: 1440,
    height: 900,
    // Below this the operate screen can't lay out a usable sidebar + content pane even in
    // the narrow (stacked) layout; matches the 512x768 half-screen dock target.
    minWidth: 480,
    minHeight: 600,
    backgroundColor: THEME_BACKGROUND_COLOR[theme],
    // A packaged build takes the taskbar/title-bar icon from the exe, which electron-builder
    // stamps with build/icon.ico. Unpackaged (npm run dev) the exe is electron.exe, so point
    // at the icon directly; nativeImage reads .ico only on Windows, hence the PNG elsewhere.
    ...(app.isPackaged
      ? {}
      : {
          icon: path.join(
            app.getAppPath(),
            'build',
            process.platform === 'win32' ? 'icon.ico' : 'icon-src/icon-256.png'
          ),
        }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // Handed over synchronously so the renderer can set data-theme before React's first
      // paint. backgroundColor above keeps the WINDOW from flashing white; without this the
      // window is right but the UI inside it still paints light and then snaps to dark.
      additionalArguments: [`--serviceflow-theme=${theme}`],
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindowRef = mainWindow;
  mainWindow.on('closed', () => {
    mainWindowRef = null;
  });

  if (pendingFocus) {
    pendingFocus = false;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }

  registerIpcHandlers(db, server, mainWindow, port, biblesDir);

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  }
}

// A throw anywhere on this path (a corrupt database after a hard power-off, a read-only
// userData directory, the better-sqlite3 ABI mismatch the README warns about) would
// otherwise become an unhandled promise rejection -- and Node 20 terminates the process
// for that with no window, no dialog, and no clue for the volunteer who just double-clicked
// the icon. The spec requires database failures to be loud; catch the whole startup path
// (not just openDatabase) and say so before quitting.
if (gotLock) {
  app.whenReady().then(async () => {
    // Electron's default File/Edit/View/Window/Help menu is Chromium-browser boilerplate
    // (Reload, DevTools, zoom, speech, ...) that has nothing to do with an operator console
    // running on a single Windows box. Drop it rather than leave a dead menu bar on screen.
    Menu.setApplicationMenu(null);
    try {
      await createWindow();
    } catch (err) {
      dialog.showErrorBox(
        'ServiceFlow failed to start',
        `ServiceFlow could not start: ${(err as Error).message ?? err}\n\n` +
          'Check that the ServiceFlow data folder is not read-only or corrupted, then try again.'
      );
      app.quit();
    }
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Quitting with a verse live otherwise leaves it burned on the stream indefinitely -- it
// survives even a restart because of the staleness check above, so today only a manual OBS
// "Refresh browser source" clears it. Blank the output and let every connected client (and
// the next launch, once persisted) see it before the process actually goes away. `quitting`
// guards against the re-entrant 'before-quit' that app.quit() below would otherwise trigger.
app.on('before-quit', (event) => {
  if (!serverRef || quitting) return;
  quitting = true;
  event.preventDefault();
  const server = serverRef;
  const db = dbRef;
  (async () => {
    if (db) setOutputHidden(db, true);
    server.broadcastLiveUpdate();
    await server.stop();
    app.quit();
  })();
});
