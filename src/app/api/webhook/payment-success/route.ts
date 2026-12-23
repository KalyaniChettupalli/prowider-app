import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-webhook-signature') || '';
    const secret = process.env.WEBHOOK_SECRET || 'prowider_secret_123';

    const expectedSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (signature !== expectedSig) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const { eventId, providerId, status } = payload;

    if (!eventId || !providerId) {
      return NextResponse.json({ error: 'Missing eventId or providerId' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingEvent = await tx.paymentEvent.findUnique({ where: { eventId } });

      if (existingEvent && existingEvent.status === 'SUCCESS') {
        return { duplicate: true, message: 'Webhook event already processed. Quota not reset again.' };
      }

      if (status === 'FAILED') {
        await tx.paymentEvent.upsert({
          where: { eventId },
          update: { status: 'FAILED' },
          create: { eventId, providerId: Number(providerId), status: 'FAILED' },
        });
        return { failed: true, message: 'Payment marked as FAILED. Quota unchanged.' };
      }

      await tx.paymentEvent.upsert({
        where: { eventId },
        update: { status: 'SUCCESS' },
        create: { eventId, providerId: Number(providerId), status: 'SUCCESS' },
      });

      const updatedProvider = await tx.provider.update({
        where: { id: Number(providerId) },
        data: {
          leadsReceived: 0,
          monthlyQuota: 10,
          isActive: true,
        },
      });

      return { success: true, message: `Subscription activated! ${updatedProvider.name} quota reset to 10.` };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
