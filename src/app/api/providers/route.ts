import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
export const dynamic = 'force-dynamic';
export async function GET() {
  const providers = await prisma.provider.findMany({
    orderBy: { id: 'asc' },
    include: {
      services: { include: { service: true } },
      assignments: {
        orderBy: { createdAt: 'desc' },
        include: { lead: { include: { service: true } } },
      },
    },
  });
  const pendingLeads = await prisma.lead.findMany({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
    include: { service: true },
  });
  const failedNotifications = await prisma.leadAssignment.findMany({
    where: { notificationStatus: 'FAILED' },
    orderBy: { createdAt: 'desc' },
    include: { provider: true, lead: { include: { service: true } } },
  });
  const paymentEvents = await prisma.paymentEvent.findMany({
    orderBy: { createdAt: 'desc' },
    take: 15,
    include: { provider: true },
  });
  return NextResponse.json({ providers, pendingLeads, failedNotifications, paymentEvents });
}
