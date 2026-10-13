import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const directory = mkdtempSync(join(tmpdir(), 'research cross compiler '));
try {
  const source = join(directory, 'absolute input.c');
  const output = join(directory, 'compiled output.obj');
  writeFileSync(source, '#ifdef __clang__\nint research_compiler_check(void) { return 42; }\n#endif\n');
  for (const args of [['-E', source], ['--target=x86_64-pc-windows-msvc', '/c', source, `/Fo${output}`]]) {
    const result = spawnSync('clang-cl', args, { encoding: 'utf8' });
    if (result.error || result.status !== 0) throw new Error(`Windows compiler smoke test failed: ${result.error?.message || result.stderr}`);
  }
  // COFF's machine field verifies Windows AMD64 output, not a Linux ELF object.
  if (readFileSync(output).readUInt16LE(0) !== 0x8664) throw new Error('Compiler did not emit an AMD64 COFF object.');
  console.log('Windows C compiler check passed: absolute paths, spaces, preprocessing and AMD64 COFF output.');
} finally {
  rmSync(directory, { recursive: true, force: true });
}
