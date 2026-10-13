import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const platforms = {
  windows: { host: 'win32', bundles: 'nsis,msi', targets: ['x86_64-pc-windows-msvc', 'aarch64-pc-windows-msvc', 'i686-pc-windows-msvc'] },
  linux: { host: 'linux', bundles: 'deb,rpm,appimage', targets: ['x86_64-unknown-linux-gnu', 'aarch64-unknown-linux-gnu'] },
  macos: { host: 'darwin', bundles: 'app,dmg', targets: ['aarch64-apple-darwin', 'x86_64-apple-darwin', 'universal-apple-darwin'] },
};

const formats = {
  nsis: ['nsis', '.exe'], msi: ['msi', '.msi'], deb: ['deb', '.deb'],
  rpm: ['rpm', '.rpm'], appimage: ['appimage', '.AppImage'],
  app: ['macos', '.app'], dmg: ['dmg', '.dmg'],
};

// Copy finished bundles only; preserve AppImage permissions and macOS symlinks.
export function exportBundles(source, destination, bundles) {
  const files = [];
  for (const bundle of bundles.split(',')) {
    const [directory, extension] = formats[bundle];
    const folder = join(source, directory);
    let entries;
    try { entries = readdirSync(folder, { withFileTypes: true }); }
    catch { throw new Error(`Missing ${bundle} artifact in ${folder}`); }
    const matches = entries.filter(entry =>
      entry.name.toLowerCase().endsWith(extension.toLowerCase()) &&
      (bundle === 'app' ? entry.isDirectory() : entry.isFile()));
    if (!matches.length) throw new Error(`Missing ${bundle} artifact in ${folder}`);
    for (const entry of matches) files.push([join(folder, entry.name), join(destination, directory, entry.name)]);
  }
  // Validate all requested formats before exporting any of them.
  for (const [from, to] of files) {
    mkdirSync(join(to, '..'), { recursive: true });
    cpSync(from, to, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
  }
  return files.map(([, to]) => to);
}
