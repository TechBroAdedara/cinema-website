import { prisma } from '@cinema/database';

const items = [
  { sku: 'DEMO-POP', name: 'Classic popcorn', category: 'POPCORN', amountMinor: 200000, description: 'Regular salted popcorn.' },
  { sku: 'DEMO-POP-L', name: 'Large popcorn', category: 'POPCORN', amountMinor: 300000, description: 'A large serving of salted popcorn.' },
  { sku: 'DEMO-POP-C', name: 'Caramel popcorn', category: 'POPCORN', amountMinor: 280000, description: 'Popcorn with a caramel coating.' },
  { sku: 'DEMO-DRINK', name: 'Fountain drink', category: 'DRINK', amountMinor: 100000, description: 'Regular chilled soft drink.' },
  { sku: 'DEMO-WATER', name: 'Bottled water', category: 'DRINK', amountMinor: 50000, description: 'A bottle of still water.' },
  { sku: 'DEMO-JUICE', name: 'Fruit juice', category: 'DRINK', amountMinor: 150000, description: 'A chilled fruit juice.' },
  { sku: 'DEMO-NACHOS', name: 'Nachos and cheese', category: 'SNACK', amountMinor: 250000, description: 'Tortilla chips served with cheese dip.' },
  { sku: 'DEMO-HOTDOG', name: 'Cinema hot dog', category: 'SNACK', amountMinor: 220000, description: 'Hot dog in a soft bun.' },
  { sku: 'DEMO-COMBO', name: 'Movie combo', category: 'COMBO', amountMinor: 350000, description: 'Regular popcorn and a fountain drink.' },
  { sku: 'DEMO-DOUBLE', name: 'Double movie combo', category: 'COMBO', amountMinor: 600000, description: 'Large popcorn and two fountain drinks.' },
] as const;

export async function seedConcessions(locationId: string, currency: string) {
  for (const item of items) {
    await prisma.concessionItem.upsert({
      where: { locationId_sku: { locationId, sku: item.sku } },
      update: {},
      create: { ...item, locationId, currency, isAvailable: true },
    });
  }
  return items.length;
}

// Run independently with the concessions seed script after migrations are applied.
if (require.main === module) {
  async function main() {
    const location = await prisma.location.findUnique({ where: { branchCode: 'LAGOS001' } });
    if (!location) throw new Error('LAGOS001 must exist before seeding concessions.');
    const count = await seedConcessions(location.id, location.currency);
    console.info(`Ensured ${count} concession items for ${location.name}.`);
  }
  main()
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
