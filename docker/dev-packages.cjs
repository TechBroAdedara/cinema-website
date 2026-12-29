const { createHash } = require('node:crypto');
const { readdirSync, readFileSync, writeFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { spawnSync } = require('node:child_process');

// Each app container has its own filesystem. Rebuild only after shared source changes.
const marker = '.dev-packages-hash';
const hash = createHash('sha256');
function addDirectory(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) addDirectory(path);
    else if (entry.isFile()) hash.update(path).update(readFileSync(path));
  }
}
for (const name of ['shared-types', 'validation', 'ui']) addDirectory(join('packages', name, 'src'));
const fingerprint = hash.digest('hex');
if (!existsSync(marker) || readFileSync(marker, 'utf8') !== fingerprint) {
  const build = spawnSync('pnpm', ['build:packages'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (build.status !== 0) process.exit(build.status ?? 1);
  writeFileSync(marker, fingerprint);
}
