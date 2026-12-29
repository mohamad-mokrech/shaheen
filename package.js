// Builds dist/Shaheen-win32-x64/Shaheen.exe. Everything the app needs at run time is in src, ui, vendor and native.
require('./vendor.js');
const keep = /^\/(src|ui|vendor)(\/|$)|^\/native(\/talon\.exe)?$|^\/package\.json$/;
import('@electron/packager').then(({ packager }) => packager({ dir: __dirname, out: process.env.OUT || 'dist', overwrite: true, platform: 'win32', arch: 'x64', icon: 'icon.ico', prune: false, appCopyright: 'Copyright (c) 2026 Mohamad Mokrech and Shaheen contributors', extraResource: ['LICENSE', 'THIRD-PARTY-NOTICES.txt'],
  asar: { unpack: '**/talon.exe' }, ignore: (p) => !!p && !keep.test(p), win32metadata: { CompanyName: 'Mohamad Mokrech', FileDescription: 'Shaheen', ProductName: 'Shaheen' } })).then((o) => console.log(o)).catch((e) => { console.error(e); process.exit(1); });
