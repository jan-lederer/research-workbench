import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportBundles } from '../lib/installers.mjs';

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const runner = join(root, 'scripts', 'build-installers.mjs');

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'research installer '));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const bin = join(directory, 'bin'); mkdirSync(bin);
  const libdir = join(directory, 'rust libs'); mkdirSync(libdir);
  const log = join(directory, 'commands.jsonl');
  const output = join(directory, 'build output');
  const stub = `#!/usr/bin/env node
const { appendFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { basename, join } = require('node:path');
const command = basename(process.argv[1]); const args = process.argv.slice(2);
appendFileSync(process.env.INSTALLER_TEST_LOG, JSON.stringify({command,args,cwd:process.cwd()})+'\\n');
if (command === 'rustc') {
  console.log(args.includes('-vV') ? 'host: x86_64-unknown-linux-gnu' : process.env.INSTALLER_TEST_LIBDIR);
} else if (command === 'cargo' && args[0] === 'metadata') {
  console.log(JSON.stringify({target_directory:process.env.INSTALLER_TEST_OUTPUT}));
} else if (command === 'npm' && args[0] === 'ci') {
  process.exit(Number(process.env.INSTALLER_TEST_CI_EXIT || 0));
} else if (command === 'npm' && args[0] === 'run') {
  process.exitCode = Number(process.env.INSTALLER_TEST_BUILD_EXIT || 0);
  if (!process.exitCode && !process.env.INSTALLER_TEST_NO_ARTIFACTS) {
    const target = args[args.indexOf('--target')+1];
    const bundles = args[args.indexOf('--bundles')+1].split(',');
    const output = join(process.env.INSTALLER_TEST_OUTPUT,target,'release','bundle');
    mkdirSync(output, {recursive:true});
    for (const [folder,extension] of [['deb','.deb'],['rpm','.rpm'],['appimage','.AppImage'],['nsis','.exe'],['msi','.msi']].filter(([folder]) => bundles.includes(folder))) {
      const path = join(output,folder); mkdirSync(path);
      writeFileSync(join(path,'test'+extension),'fixture');
    }
  }
} else if (command === 'pkg-config') {
  process.exit(Number(process.env.INSTALLER_TEST_PKG_EXIT || 0));
} else { console.log('test version'); }
`;
  for (const command of ['npm', 'cargo', 'rustc', 'cc', 'pkg-config', 'patchelf', 'cargo-xwin', 'clang-cl', 'lld-link', 'llvm-rc', 'makensis']) {
    const path = join(bin, command); writeFileSync(path, stub); chmodSync(path, 0o755);
  }
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, INSTALLER_TEST_LOG: log, INSTALLER_TEST_LIBDIR: libdir, INSTALLER_TEST_OUTPUT: output, INSTALLER_EXPORT_DIR: join(directory, 'exported') };
  return {
    run: (args = [], overrides = {}) => spawnSync('sh', [join(root, 'scripts', 'build-linux.sh'), ...args], { cwd: directory, env: { ...env, ...overrides }, encoding: 'utf8' }),
    cross: (args = [], overrides = {}) => spawnSync(process.execPath, [runner, 'windows', '--cross', ...args], { cwd: directory, env: { ...env, ...overrides }, encoding: 'utf8' }),
    unified: (args = [], overrides = {}) => spawnSync(process.execPath, [join(root, 'scripts/build.mjs'), ...args], { cwd: directory, env: { ...env, ...overrides }, encoding: 'utf8' }),
    commands: () => readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line)),
    output,
    exported: join(directory, 'exported'),
  };
}

test('rejects another OS before running build tools', () => {
  const platform = process.platform === 'win32' ? 'linux' : 'windows';
  const result = spawnSync(process.execPath, [runner, platform, '--check-only'], { encoding: 'utf8' });
  assert.equal(result.status, 1); assert.match(result.stderr, /host/);
});

test('rejects target and unknown-option injection before starting a build', () => {
  for (const args of [['linux', '--target', 'x86_64-unknown-linux-gnu; touch anything'], ['linux', '--arbitrary'], ['linux', '--target']]) {
    const result = spawnSync(process.execPath, [runner, ...args], { encoding: 'utf8' });
    assert.equal(result.status, 1); assert.match(result.stderr, /Unsupported|Unknown argument|needs one target/);
  }
});

test('Linux wrapper builds from any directory and passes locked Cargo arguments', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.run();
  assert.equal(result.status, 0, result.stderr);
  const commands = f.commands();
  assert.ok(commands.every(c => c.cwd === root));
  const npm = commands.filter(c => c.command === 'npm');
  assert.deepEqual(npm.map(c => c.args), [
    ['--version'], ['ci'],
    ['run', 'tauri', '--', 'build', '--ci', '--target', 'x86_64-unknown-linux-gnu', '--bundles', 'deb,rpm,appimage', '--', '--locked'],
  ]);
  assert.ok(result.stdout.includes(join(f.output, 'x86_64-unknown-linux-gnu', 'release', 'bundle')));
});

test('check-only never installs dependencies or invokes the bundler', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); assert.equal(f.run(['--check-only']).status, 0);
  assert.deepEqual(f.commands().filter(c => c.command === 'npm').map(c => c.args), [['--version']]);
});

test('failed npm ci propagates its status and prevents a build', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.run([], { INSTALLER_TEST_CI_EXIT: '23' });
  assert.equal(result.status, 23); assert.ok(!f.commands().some(c => c.args[0] === 'run'));
});

test('failed native build propagates its status', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.run(['--skip-install'], { INSTALLER_TEST_BUILD_EXIT: '37' });
  assert.equal(result.status, 37); assert.ok(!f.commands().some(c => c.args[0] === 'ci'));
});

test('missing native SDK reports a prerequisite error before npm ci', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.run([], { INSTALLER_TEST_PKG_EXIT: '1' });
  assert.equal(result.status, 1); assert.match(result.stderr, /Missing Linux native dependencies/);
  assert.ok(!f.commands().some(c => c.args[0] === 'ci'));
});

test('rejects Linux AppImage cross-architecture builds before dependency installation', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.run(['--target', 'aarch64-unknown-linux-gnu']);
  assert.equal(result.status, 1); assert.match(result.stderr, /matching host architecture/);
  assert.ok(!f.commands().some(c => c.args[0] === 'ci'));
});

test('a successful command without bundle artifacts is treated as a failed build', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.run([], { INSTALLER_TEST_NO_ARTIFACTS: '1' });
  assert.equal(result.status, 1); assert.match(result.stderr, /did not produce/);
});

function containerFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'research container '));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const log = join(directory, 'docker.jsonl');
  const docker = join(directory, 'docker');
  writeFileSync(docker, `#!/usr/bin/env node
const fs = require('node:fs'); const {spawnSync} = require('node:child_process');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.INSTALLER_TEST_LOG, JSON.stringify({args})+'\\n');
if (args[0] === 'info') process.exit(Number(process.env.INSTALLER_TEST_DOCKER_INFO || 0));
if (args[0] === 'build') process.exit(Number(process.env.INSTALLER_TEST_DOCKER_BUILD || 0));
if (args[0] === 'run') {
  const archive = fs.readFileSync(0);
  const result = spawnSync('tar',['--list','--gzip','--file','-'],{input:archive,encoding:'utf8'});
  if (result.status !== 0) process.exit(1);
  fs.appendFileSync(process.env.INSTALLER_TEST_LOG,JSON.stringify({archive:result.stdout.split('\\n').filter(Boolean)})+'\\n');
}
`);
  chmodSync(docker, 0o755);
  return {
    run: (args = [], overrides = {}) => spawnSync('bash', [join(root, 'scripts', 'build-linux-container.sh'), ...args], {
      cwd: directory, encoding: 'utf8',
      env: { ...process.env, PATH: `${directory}:${process.env.PATH}`, INSTALLER_TEST_LOG: log, ...overrides },
    }),
    platform: (platform, args = [], overrides = {}) => spawnSync('bash', [join(root, 'scripts', 'build.sh'), platform, ...args], {
      cwd: directory, encoding: 'utf8',
      env: { ...process.env, PATH: `${directory}:${process.env.PATH}`, INSTALLER_TEST_LOG: log, ...overrides },
    }),
    commands: () => readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line)),
  };
}

test('container build sends isolated sources and mounts only the artifact directory', { skip: process.platform !== 'linux' || process.getuid?.() === 0 }, t => {
  const f = containerFixture(t); const result = f.run(['--check-only']);
  assert.equal(result.status, 0, result.stderr);
  const commands = f.commands(); const build = commands.find(c => c.args?.[0] === 'build');
  assert.ok(build.args.includes(`BUILD_UID=${process.getuid()}`));
  const run = commands.find(c => c.args?.[0] === 'run');
  assert.ok(run.args.includes('--check-only'));
  assert.ok(run.args.includes(`type=bind,source=${root}/artifacts/linux,target=/out`));
  assert.equal(run.args.filter(a => a === '--mount').length, 1);
  const files = commands.find(c => c.archive).archive;
  assert.ok(files.includes('Cargo.toml')); assert.ok(files.includes('src-tauri/src/lib.rs'));
  assert.ok(files.every(f => !/(^|\/)(node_modules|target|\.git|\.aws|\.codex|\.agents)(\/|$)/.test(f)));
});

test('failed container image build propagates the error without running a container', { skip: process.platform !== 'linux' || process.getuid?.() === 0 }, t => {
  const f = containerFixture(t); const result = f.run([], { INSTALLER_TEST_DOCKER_BUILD: '23' });
  assert.equal(result.status, 23); assert.ok(!f.commands().some(c => c.args?.[0] === 'run'));
});

test('unavailable Docker daemon gives an actionable message before building', { skip: process.platform !== 'linux' || process.getuid?.() === 0 }, t => {
  const f = containerFixture(t); const result = f.run([], { INSTALLER_TEST_DOCKER_INFO: '1' });
  assert.equal(result.status, 1); assert.match(result.stderr, /Cannot access Docker/);
  assert.ok(!f.commands().some(c => c.args?.[0] === 'build'));
});

test('Windows cross build invokes cargo-xwin, uses NSIS only and exports the installer', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.cross();
  assert.equal(result.status, 0, result.stderr);
  const build = f.commands().find(c => c.command === 'npm' && c.args[0] === 'run');
  assert.deepEqual(build.args, ['run', 'tauri', '--', 'build', '--ci', '--runner', 'cargo-xwin', '--target', 'x86_64-pc-windows-msvc', '--bundles', 'nsis', '--', '--locked']);
  assert.equal(readFileSync(join(f.exported, 'x86_64-pc-windows-msvc/nsis/test.exe'), 'utf8'), 'fixture');
});

test('Windows cross build rejects MSI and unsupported architectures before running tools', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t);
  for (const args of [['--bundles', 'msi'], ['--target', 'aarch64-pc-windows-msvc']]) {
    const result = f.cross(args); assert.equal(result.status, 1); assert.match(result.stderr, /NSIS only|x86_64/);
  }
});

test('cross preflight does not install frontend dependencies or invoke a build', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const result = f.cross(['--check-only']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(f.commands().some(c => c.command === 'cargo-xwin'));
  assert.ok(!f.commands().some(c => c.command === 'npm' && ['ci', 'run'].includes(c.args[0])));
});

test('unified native routing forwards selected bundles and preserves failure status', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t);
  const result = f.unified(['linux', '--native', '--bundles', 'deb'], { INSTALLER_TEST_BUILD_EXIT: '31' });
  assert.equal(result.status, 31, result.stderr);
  assert.ok(f.commands().some(c => c.command === 'npm' && c.args.includes('deb')));
});

test('unified Windows route builds the Windows Docker target and isolates output', { skip: process.platform !== 'linux' || process.getuid?.() === 0 }, t => {
  const f = containerFixture(t); const result = f.platform('windows', ['--check-only']);
  assert.equal(result.status, 0, result.stderr);
  const commands = f.commands();
  const build = commands.find(c => c.args?.[0] === 'build');
  assert.equal(build.args[build.args.indexOf('--target') + 1], 'windows');
  const run = commands.find(c => c.args?.[0] === 'run');
  assert.ok(run.args.includes(`type=bind,source=${root}/artifacts/windows,target=/out`));
  assert.equal(run.args.filter(a => a === '--mount').length, 1);
});

test('container rejects MSI and unknown options before contacting Docker', { skip: process.platform !== 'linux' || process.getuid?.() === 0 }, t => {
  const f = containerFixture(t);
  for (const args of [['--bundles', 'msi'], ['--target', 'bad; echo injected'], ['--skip-install']]) {
    assert.equal(f.platform('windows', args).status, 1);
  }
});

test('export copies finished files with executable mode and rejects missing formats before copying', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t);
  const source = join(f.output, 'bundle'); const appimage = join(source, 'appimage');
  mkdirSync(appimage, { recursive: true });
  const binary = join(appimage, 'Research Workbench.AppImage');
  writeFileSync(binary, 'installer'); chmodSync(binary, 0o755);
  mkdirSync(join(appimage, 'intermediate')); writeFileSync(join(appimage, 'intermediate/debug.txt'), 'not an installer');
  assert.throws(() => exportBundles(source, f.exported, 'appimage,deb'), /Missing deb/);
  assert.ok(!existsSync(f.exported));
  const files = exportBundles(source, f.exported, 'appimage');
  assert.equal(files.length, 1);
  assert.equal(statSync(files[0]).mode & 0o777, 0o755);
  assert.ok(!existsSync(join(f.exported, 'appimage/intermediate')));
});

test('macOS application export preserves relative symlinks inside the bundle', { skip: process.platform !== 'linux' }, t => {
  const f = fixture(t); const source = join(f.output, 'bundle');
  const framework = join(source, 'macos/Research Workbench.app/Contents/Frameworks/Example.framework');
  mkdirSync(join(framework, 'Versions/A'), { recursive: true });
  writeFileSync(join(framework, 'Versions/A/Example'), 'framework');
  symlinkSync('A', join(framework, 'Versions/Current'));
  symlinkSync('Versions/Current/Example', join(framework, 'Example'));
  exportBundles(source, f.exported, 'app');
  const copied = join(f.exported, 'macos/Research Workbench.app/Contents/Frameworks/Example.framework');
  assert.equal(readlinkSync(join(copied, 'Versions/Current')), 'A');
  assert.equal(readlinkSync(join(copied, 'Example')), 'Versions/Current/Example');
  assert.equal(readFileSync(join(copied, 'Example'), 'utf8'), 'framework');
});

test('Android route sends Flutter sources, excludes generated libraries and uses the x64 SDK builder', { skip: process.platform !== 'linux' || process.getuid?.() === 0 }, t => {
  const f = containerFixture(t); const result = f.platform('android', ['--check-only']);
  assert.equal(result.status, 0, result.stderr);
  const commands = f.commands(); const build = commands.find(c => c.args?.[0] === 'build');
  assert.equal(build.args[build.args.indexOf('--target') + 1], 'android');
  assert.ok(build.args.includes('linux/amd64'));
  const run = commands.find(c => c.args?.[0] === 'run');
  assert.ok(run.args.includes(`type=bind,source=${root}/artifacts/android,target=/out`));
  const files = commands.find(c => c.archive).archive;
  assert.ok(files.includes('mobile/lib/main.dart')); assert.ok(files.includes('mobile/pubspec.lock'));
  assert.ok(files.includes('fixtures/example.csl.json'));
  assert.ok(files.every(file => !/(^|\/)(\.dart_tool|build|jniLibs|local.properties)(\/|$)/.test(file)));
});

test('Android route rejects invalid modes, architectures and desktop bundle flags before Docker', { skip: process.platform !== 'linux' || process.getuid?.() === 0 }, t => {
  const f = containerFixture(t);
  for (const args of [['--mode', 'production; echo unsafe'], ['--target', 'x86_64-pc-windows-msvc'], ['--bundles', 'nsis']]) {
    assert.equal(f.platform('android', args).status, 1);
  }
});

test('Android installer selects an authorized phone, retains data and does not uninstall', { skip: process.platform !== 'linux' }, t => {
  const directory = mkdtempSync(join(tmpdir(), 'research phone install '));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const log = join(directory, 'adb.jsonl'); const apk = join(directory, 'phone app.apk');
  writeFileSync(apk, 'test installer');
  const adb = join(directory, 'adb');
  writeFileSync(adb, `#!/usr/bin/env node
const fs=require('node:fs'); const args=process.argv.slice(2);
fs.appendFileSync(process.env.INSTALLER_TEST_LOG,JSON.stringify(args)+'\\n');
if(args[0]==='devices') console.log('List of devices attached\\n'+(process.env.INSTALLER_TEST_DEVICES||'PHONE_1\\tdevice'));
`);
  chmodSync(adb, 0o755);
  const env = { ...process.env, PATH: `${directory}:${process.env.PATH}`, INSTALLER_TEST_LOG: log };
  const run = (extra, override = {}) => spawnSync('bash', [join(root, 'scripts/install-android.sh'), '--apk', apk, ...extra], { env: { ...env, ...override }, encoding:'utf8' });
  assert.equal(run([]).status, 0);
  const calls = readFileSync(log,'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(calls[1], ['-s','PHONE_1','install','-r',apk]);
  assert.deepEqual(calls[2], ['-s','PHONE_1','shell','am','start','-n','org.researchworkbench.mobile/.MainActivity']);
  assert.ok(!calls.some(args => args.includes('uninstall')));
  assert.equal(run([], { INSTALLER_TEST_DEVICES: 'PHONE_1\tdevice\nPHONE_2\tdevice' }).status, 1);
  assert.equal(run(['--device','PHONE_1'], { INSTALLER_TEST_DEVICES: 'PHONE_1\tunauthorized' }).status, 1);
});
