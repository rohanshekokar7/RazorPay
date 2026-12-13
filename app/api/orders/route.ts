import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    const where =
      sessionUser && sessionUser.role !== 'ADMIN'
        ? { userId: sessionUser.id }
        : undefined;

    const orders = await prisma.order.findMany({
      where,
      orderBy: { orderDate: 'desc' },
    });

    return NextResponse.json({ orders });
  } catch (error) {
    console.error('Fetch orders error:', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}
