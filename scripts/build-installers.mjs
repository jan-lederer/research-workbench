#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platforms, exportBundles } from './lib/installers.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

class BuildError extends Error {
  constructor(message, code = 1) { super(message); this.code = code; }
}

function run(command, args, { capture = false } = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
    // npm.cmd requires cmd.exe. Its arguments below are fixed strings or targets
    // from the allowlist; no arbitrary user argument is passed to the shell.
    shell: process.platform === 'win32' && command === 'npm',
    env: process.env,
  });
  if (result.error) throw new BuildError(`Cannot run ${command}: ${result.error.message}. Install the prerequisite and add it to PATH.`);
  if (result.status !== 0) {
    throw new BuildError(`${command} failed${capture && result.stderr ? `: ${result.stderr.trim()}` : ''}`, result.status || 1);
  }
  return result.stdout?.trim();
}

function main() {
  const [platform, ...args] = process.argv.slice(2);
  const settings = platforms[platform];
  if (!settings) throw new BuildError('Choose windows, linux or macos. See docs/INSTALLERS.md.');
  if (args.includes('--help')) {
    console.log(`Internal builder: ${platform} [--target TRIPLE] [--bundles FORMATS] [--skip-install] [--check-only]\nTargets: ${settings.targets.join(', ')}\nBundles: ${settings.bundles}\nUse scripts/build.sh or npm run installer for normal builds.`);
    return;
  }
  let target;
  let skipInstall = false;
  let checkOnly = false;
  let cross = false;
  let bundles = settings.bundles;
  let suppliedBundles = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--target') {
      if (target || !args[i + 1] || args[i + 1].startsWith('--')) throw new BuildError('--target needs one target triple.');
      target = args[++i];
    } else if (args[i] === '--bundles') {
      if (suppliedBundles || !args[i + 1]) throw new BuildError('--bundles needs one comma-separated format list.');
      bundles = args[++i]; suppliedBundles = true;
    } else if (args[i] === '--cross') cross = true;
    else if (args[i] === '--skip-install') skipInstall = true;
    else if (args[i] === '--check-only') checkOnly = true;
    else throw new BuildError(`Unknown argument: ${args[i]}. Use --help.`);
  }
  if (target && !settings.targets.includes(target)) throw new BuildError(`Unsupported ${platform} target '${target}'. Allowed: ${settings.targets.join(', ')}`);
  const selectedBundles = bundles.split(',');
  if (!selectedBundles.length || new Set(selectedBundles).size !== selectedBundles.length ||
      selectedBundles.some(bundle => !settings.bundles.split(',').includes(bundle))) {
    throw new BuildError(`Unsupported ${platform} bundles '${bundles}'. Allowed: ${settings.bundles}`);
  }
  if (cross) {
    if (platform !== 'windows' || process.platform !== 'linux') throw new BuildError('Cross builds require a Linux host and the Windows platform.');
    target ||= 'x86_64-pc-windows-msvc';
    if (target !== 'x86_64-pc-windows-msvc') throw new BuildError('The Windows container supports x86_64-pc-windows-msvc only.');
    if (!suppliedBundles) bundles = 'nsis';
    if (bundles !== 'nsis') throw new BuildError('Windows cross builds support NSIS only; MSI requires Windows.');
  } else if (process.platform !== settings.host) throw new BuildError(`Build ${platform} installers on a ${platform} host. This machine is ${process.platform}.`);
  if (Number(process.versions.node.split('.')[0]) < 22) throw new BuildError('Node.js 22 or newer is required.');

  run('npm', ['--version'], { capture: true });
  run('cargo', ['--version'], { capture: true });
  const rustInfo = run('rustc', ['-vV'], { capture: true });
  const host = rustInfo.split('\n').find(line => line.startsWith('host: '))?.slice(6).trim();
  target ||= host;
  if (!settings.targets.includes(target)) throw new BuildError(`Rust host '${host}' is unsupported. Install a supported toolchain or provide --target.`);
  if (platform === 'linux' && target !== host) {
    throw new BuildError('Linux AppImage builds require a matching host architecture. Run this script on the target architecture or an emulator.');
  }
  const rustTargets = target === 'universal-apple-darwin' ? ['aarch64-apple-darwin', 'x86_64-apple-darwin'] : [target];
  for (const rustTarget of rustTargets) {
    const libdir = run('rustc', ['--print', 'target-libdir', '--target', rustTarget], { capture: true });
    if (!existsSync(libdir)) throw new BuildError(`Missing Rust target ${rustTarget}. Run: rustup target add ${rustTarget}`);
  }
  if (cross) {
    for (const tool of ['cargo-xwin', 'clang-cl', 'lld-link', 'llvm-rc', 'makensis']) {
      run(tool, tool === 'makensis' ? ['-VERSION'] : tool === 'llvm-rc' ? ['/?'] : ['--version'], { capture: true });
    }
  } else if (platform === 'linux') {
    run('cc', ['--version'], { capture: true });
    try {
      run('pkg-config', ['--exists', 'gtk+-3.0', 'webkit2gtk-4.1', 'glib-2.0 >= 2.70'], { capture: true });
      run('patchelf', ['--version'], { capture: true });
    } catch {
      throw new BuildError('Missing Linux native dependencies. Ubuntu 20.04 lacks these Tauri 2 packages. Use bash scripts/build.sh linux, or install the GTK 3, WebKitGTK 4.1 and GLib >= 2.70 development packages on a supported host. See docs/INSTALLERS.md.');
    }
  } else if (platform === 'macos') {
    run('xcode-select', ['-p'], { capture: true });
    run('xcrun', ['--find', 'clang'], { capture: true });
  }
  const metadata = JSON.parse(run('cargo', ['metadata', '--locked', '--no-deps', '--format-version', '1'], { capture: true }));
  const output = join(metadata.target_directory, target, 'release', 'bundle');
  console.log(`Building ${platform} (${target}): ${bundles}\nCargo bundle output: ${output}`);
  if (checkOnly) { console.log('Prerequisite checks passed. Nothing was installed or built.'); return; }
  if (!skipInstall) run('npm', ['ci']);
  if (!existsSync(join(root, 'node_modules', '@tauri-apps', 'cli', 'tauri.js'))) {
    throw new BuildError('Local Tauri CLI is missing. Run npm ci or omit --skip-install.');
  }
  run('npm', ['run', 'tauri', '--', 'build', '--ci', ...(cross ? ['--runner', 'cargo-xwin'] : []), '--target', target, '--bundles', bundles, '--', '--locked']);
  if (!existsSync(output)) throw new BuildError(`The build did not produce the expected bundle directory: ${output}`);
  const destination = process.env.INSTALLER_EXPORT_DIR || join(root, 'artifacts', platform);
  const exported = exportBundles(output, join(destination, target), bundles);
  console.log(`Installers exported:\n${exported.join('\n')}`);
}

try { main(); }
catch (error) {
  console.error(`Installer build failed: ${error.message}`);
  process.exitCode = error instanceof BuildError ? error.code : 1;
}
