import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const s1 = await prisma.service.upsert({ where: { id: 1 }, update: {}, create: { id: 1, name: 'Service 1' } });
  const s2 = await prisma.service.upsert({ where: { id: 2 }, update: {}, create: { id: 2, name: 'Service 2' } });
  const s3 = await prisma.service.upsert({ where: { id: 3 }, update: {}, create: { id: 3, name: 'Service 3' } });

  const providersData = [
    { id: 1, name: 'Provider 1', services: [s1.id, s3.id] },
    { id: 2, name: 'Provider 2', services: [s1.id, s3.id] },
    { id: 3, name: 'Provider 3', services: [s1.id, s3.id] },
    { id: 4, name: 'Provider 4', services: [s1.id, s3.id] },
    { id: 5, name: 'Provider 5', services: [s2.id, s3.id] },
    { id: 6, name: 'Provider 6', services: [s2.id, s3.id] },
    { id: 7, name: 'Provider 7', services: [s2.id, s3.id] },
    { id: 8, name: 'Provider 8', services: [s2.id, s3.id] },
  ];

  for (const p of providersData) {
    await prisma.provider.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        name: p.name,
        monthlyQuota: 10,
        leadsReceived: 0,
        isActive: true,
        services: { create: p.services.map((serviceId) => ({ serviceId })) },
      },
    });
  }
  console.log('Seed completed: 3 Services and 8 Providers created!');
}

main().catch(console.error).finally(() => prisma.$disconnect());
