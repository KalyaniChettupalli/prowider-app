import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
export async function POST(req: Request) {
  try {
    const { providerId } = await req.json();
    const pid = Number(providerId);
    if (!pid) return NextResponse.json({ error: 'providerId is required' }, { status: 400 });
    const eventId = `evt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const payment = await prisma.paymentEvent.create({
      data: { eventId, providerId: pid, amount: 999, status: 'PENDING' },
    });
    return NextResponse.json({ message: 'Subscription initiated (Pending Payment)', payment });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to create subscription' }, { status: 500 });
  }
}
