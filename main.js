// ÉTER — processo principal do Electron
const { app, BrowserWindow, protocol } = require('electron');
const path = require('path');
const fs = require('fs');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// modo de depuração: a janela de teste pode ficar encoberta; sem isto o Windows congela o requestAnimationFrame
if (process.env.ETER_SNAP) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

// protocolo próprio (app://) para que módulos ES e a AudioWorklet carreguem sem as restrições do file://
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

app.whenReady().then(() => {
  protocol.handle('app', async (req) => {
    const u = new URL(req.url);
    const rel = path.normalize(decodeURIComponent(u.pathname)).replace(/^[\\/]+/, '');
    const file = path.join(__dirname, rel);
    if (!file.startsWith(__dirname)) return new Response('forbidden', { status: 403 });
    try {
      const data = await fs.promises.readFile(file);
      return new Response(data, { headers: { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' } });
    } catch {
      return new Response('not found', { status: 404 });
    }
  });

  const win = new BrowserWindow({
    width: 1680,
    height: 980,
    backgroundColor: '#141519',
    autoHideMenuBar: true,
    title: 'ÉTER',
    webPreferences: { contextIsolation: true, backgroundThrottling: !process.env.ETER_SNAP },
  });
  win.loadURL('app://eter/index.html');

  // modo de depuração: ETER_SNAP=arquivo.png captura a tela e fecha
  if (process.env.ETER_SNAP) {
    win.webContents.on('console-message', (e) => {
      if (e.level !== 'warning') console.log('[renderer]', e.message);
    });
    setTimeout(async () => {
      if (process.env.ETER_PROBE) {
        const r = await win.webContents.executeJavaScript(process.env.ETER_PROBE).catch((err) => 'probe error: ' + err);
        console.log('[probe]', r);
      }
      const img = await win.webContents.capturePage();
      fs.writeFileSync(process.env.ETER_SNAP, img.toPNG());
      app.quit();
    }, Number(process.env.ETER_DELAY || 5000));
  }
});

app.on('window-all-closed', () => app.quit());
