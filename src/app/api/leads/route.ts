import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { customerName, mobileNumber, city, serviceId, description, simulateNotificationFail } = body;

    if (!customerName || !mobileNumber || !city || !serviceId || !description) {
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
    }

    const sId = Number(serviceId);
    if (!new Array(1, 2, 3).includes(sId)) {
      return NextResponse.json({ error: 'Invalid service selected.' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findUnique({
        where: { mobileNumber_serviceId: { mobileNumber, serviceId: sId } },
      });
      if (existing) {
        throw new Error('DUPLICATE_ENQUIRY');
      }

      await tx.$queryRaw`SELECT id FROM "Provider" ORDER BY id ASC FOR UPDATE`;

      const allProviders = await tx.provider.findMany({
        orderBy: [{ leadsReceived: 'asc' }, { lastAssignedAt: 'asc' }, { id: 'asc' }],
      });

      const getProvider = (id: number) => allProviders.find((p) => p.id === id);

      let mandatoryIds: number[] = [];
      let poolIds: number[] = [];

      if (sId === 1) {
        mandatoryIds = new Array(1);
        poolIds = new Array(2, 3, 4);
      } else if (sId === 2) {
        mandatoryIds = new Array(5);
        poolIds = new Array(6, 7, 8);
      } else if (sId === 3) {
        mandatoryIds = new Array(1, 4);
        poolIds = new Array(2, 3, 5, 6, 7, 8);
      }

      for (const mId of mandatoryIds) {
        const mp = getProvider(mId);
        if (!mp || !mp.isActive || mp.leadsReceived >= mp.monthlyQuota) {
          const reason = !mp?.isActive
            ? `Mandatory Provider ${mId} is inactive`
            : `Mandatory Provider ${mId} exhausted monthly quota (${mp.monthlyQuota})`;

          const pendingLead = await tx.lead.create({
            data: {
              customerName,
              mobileNumber,
              city,
              serviceId: sId,
              description,
              status: 'PENDING',
              pendingReason: reason,
            },
          });
          return { lead: pendingLead, assignedProviders: [], status: 'PENDING', reason };
        }
      }

      const neededFromPool = 3 - mandatoryIds.length;
      const eligiblePool = allProviders.filter(
        (p) => poolIds.includes(p.id) && p.isActive && p.leadsReceived < p.monthlyQuota
      );

      if (eligiblePool.length < neededFromPool) {
        const reason = `Insufficient eligible providers in rotation pool (needed ${neededFromPool}, available ${eligiblePool.length})`;
        const pendingLead = await tx.lead.create({
          data: {
            customerName,
            mobileNumber,
            city,
            serviceId: sId,
            description,
            status: 'PENDING',
            pendingReason: reason,
          },
        });
        return { lead: pendingLead, assignedProviders: [], status: 'PENDING', reason };
      }

      const selectedPoolIds = eligiblePool.slice(0, neededFromPool).map((p) => p.id);
      const finalProviderIds = [...mandatoryIds, ...selectedPoolIds];

      const lead = await tx.lead.create({
        data: {
          customerName,
          mobileNumber,
          city,
          serviceId: sId,
          description,
          status: 'ALLOCATED',
        },
      });

      for (let i = 0; i < finalProviderIds.length; i++) {
        const pid = finalProviderIds[i];
        const isNotifFailed = Boolean(simulateNotificationFail && i === finalProviderIds.length - 1);

        await tx.leadAssignment.create({
          data: {
            leadId: lead.id,
            providerId: pid,
            notificationStatus: isNotifFailed ? 'FAILED' : 'SENT',
            failureReason: isNotifFailed ? 'SMTP Gateway Timeout (Simulated)' : null,
          },
        });

        await tx.provider.update({
          where: { id: pid },
          data: {
            leadsReceived: { increment: 1 },
            lastAssignedAt: new Date(),
          },
        });
      }

      return { lead, assignedProviders: finalProviderIds, status: 'ALLOCATED' };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: unknown) {
    const errorObj = err as { message?: string; code?: string };
    if (errorObj.message === 'DUPLICATE_ENQUIRY' || errorObj.code === 'P2002') {
      return NextResponse.json(
        { error: 'An enquiry with this mobile number already exists for the selected service.' },
        { status: 409 }
      );
    }
    console.error(err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
