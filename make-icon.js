const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path');
app.whenReady().then(async () => { const w = new BrowserWindow({ width: 256, height: 256, useContentSize: true, frame: false, transparent: true, show: false, webPreferences: { offscreen: true } }); await w.loadFile('src/icon.html'); await new Promise((r) => setTimeout(r, 400));
  const png = (await w.webContents.capturePage()).resize({ width: 256, height: 256 }).toPNG(); fs.writeFileSync('ui/icon.png', png);
  const h = Buffer.alloc(22); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(png.length, 14); h.writeUInt32LE(22, 18); fs.writeFileSync('icon.ico', Buffer.concat([h, png])); app.quit(); });
