#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scripts = dirname(fileURLToPath(import.meta.url));
const [platform, ...args] = process.argv.slice(2);
if (process.platform !== 'win32') {
  const result = spawnSync('bash', [join(scripts, 'build.sh'), ...(platform ? [platform] : []), ...args], { stdio: 'inherit' });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
} else if (!platform || platform === '--help') {
  console.log('Usage: npm run installer -- windows [--target TRIPLE] [--bundles nsis|msi|nsis,msi] [--check-only] [--skip-install]\nWindows hosts build Windows installers natively. Linux builds require a Linux host; macOS builds require macOS.\nOutput: artifacts/windows/<target-triple>/<format>/');
} else if (platform !== 'windows') {
  console.error('On Windows, choose windows. Build Linux/Android using a Linux or WSL2 Docker host, and macOS using a macOS host.');
  process.exitCode = 1;
} else {
  const nativeArgs = args.filter(arg => arg !== '--native');
  if (!nativeArgs.includes('--bundles')) nativeArgs.push('--bundles', 'nsis');
  const result = spawnSync(process.execPath, [join(scripts, 'build-installers.mjs'), platform, ...nativeArgs], { stdio: 'inherit' });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
}
