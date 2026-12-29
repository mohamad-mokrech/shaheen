// Makes the download: release/Shaheen-<version>-windows-x64.zip and its SHA-256.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { version } = require('./package.json'), out = path.join(__dirname, 'release'), name = `Shaheen-${version}-windows-x64`, dir = path.join(out, name), zip = path.join(out, name + '.zip');
const from = path.join(__dirname, process.env.OUT || 'dist', 'Shaheen-win32-x64'); if (!fs.existsSync(path.join(from, 'Shaheen.exe'))) throw new Error('Run npm run package first');
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(from, dir, { recursive: true });
execFileSync(path.join(process.env.WINDIR, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', out, name], { stdio: 'inherit' }); fs.rmSync(dir, { recursive: true, force: true });
const sum = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex'); fs.writeFileSync(zip + '.sha256', `${sum}  ${path.basename(zip)}\n`); console.log(path.basename(zip), Math.round(fs.statSync(zip).size / 1e6) + ' MB', sum);
