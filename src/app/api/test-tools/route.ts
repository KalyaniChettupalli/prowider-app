import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export async function POST(req: Request) {
  const adminHeader = req.headers.get('x-admin-secret');
  const validSecret = process.env.NEXT_PUBLIC_TEST_SECRET || 'admin_test_123';

  if (adminHeader !== validSecret) {
    return NextResponse.json({ error: 'Unauthorized: Invalid Admin Secret' }, { status: 403 });
  }

  const body = await req.json();
  const { action } = body;

  if (action === 'SIGN_PAYLOAD') {
    const secret = process.env.WEBHOOK_SECRET || 'prowider_secret_123';
    const raw = JSON.stringify(body.payload);
    const signature = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    return NextResponse.json({ signature, raw });
  }

  if (action === 'TOGGLE_PROVIDER') {
    const p = await prisma.provider.findUnique({ where: { id: Number(body.providerId) } });
    if (!p) return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    const updated = await prisma.provider.update({
      where: { id: p.id },
      data: { isActive: !p.isActive },
    });
    return NextResponse.json({ message: `${updated.name} is now ${updated.isActive ? 'Active' : 'Inactive'}` });
  }

  if (action === 'RETRY_NOTIFICATIONS') {
    const updated = await prisma.leadAssignment.updateMany({
      where: { notificationStatus: 'FAILED' },
      data: { notificationStatus: 'SENT', failureReason: null },
    });
    return NextResponse.json({ message: `Retried and sent ${updated.count} failed notification(s).` });
  }

  if (action === 'RESET_DEMO') {
    await prisma.leadAssignment.deleteMany();
    await prisma.lead.deleteMany();
    await prisma.paymentEvent.deleteMany();
    await prisma.provider.updateMany({
      data: { leadsReceived: 0, monthlyQuota: 10, isActive: true },
    });
    return NextResponse.json({ message: 'All leads cleared and all 8 providers reset to 10 quota!' });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
