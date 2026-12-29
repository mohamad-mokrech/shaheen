// Compiles talon.exe with the C# compiler that ships inside Windows.
const { execFileSync } = require('child_process');
const path = require('path');
const fw = path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319');
const r = (n) => '/r:' + path.join(fw, 'WPF', n);
execFileSync(path.join(fw, 'csc.exe'), [
  '/nologo', '/optimize+', '/platform:x64', '/target:exe', '/codepage:65001',
  '/out:' + path.join(__dirname, 'talon.exe'),
  r('UIAutomationClient.dll'), r('UIAutomationTypes.dll'), r('WindowsBase.dll'),
  '/r:System.Core.dll', '/r:Microsoft.CSharp.dll', '/r:System.Web.Extensions.dll', '/r:System.Drawing.dll',
  path.join(__dirname, 'talon.cs'),
], { stdio: 'inherit' });
console.log('talon.exe built');
