import { spawnSync } from 'node:child_process';
import { prisma } from '@cinema/database';

async function main() {
  const count = await prisma.movie.count();
  await prisma.$disconnect();
  if (count > 0) {
    console.log('Movies already exist. Skipping development seed.');
    return;
  }
  console.log('Seeding the empty development database.');
  const result = spawnSync('pnpm', ['exec', 'tsx', 'prisma/seed.ts'], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

void main().catch(async (error: unknown) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
