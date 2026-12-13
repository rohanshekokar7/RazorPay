import crypto from 'crypto';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { getNegotiationSessionId } from '@/lib/session';
import { validateAndPriceCartItems, type CheckoutLineItemInput } from '@/lib/cartValidation';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      itemName,
      amount,
      line_items,
    } = body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      itemName?: string;
      amount?: number;
      line_items?: CheckoutLineItemInput[];
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: 'Missing Razorpay payment verification parameters.' },
        { status: 400 }
      );
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return NextResponse.json(
        { error: 'RAZORPAY_KEY_SECRET is not configured.' },
        { status: 500 }
      );
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(razorpay_signature);
    const expectedBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return NextResponse.json({ error: 'Invalid payment signature.' }, { status: 400 });
    }

    let verifiedAmount = Number(amount) || 0;
    let resolvedItemName = itemName || 'BuyBuddy Order';
    let redeemedOfferIds: string[] = [];

    if (Array.isArray(line_items) && line_items.length > 0) {
      const negSession = await getNegotiationSessionId();
      const validated = await validateAndPriceCartItems(line_items, negSession.sessionId);
      if (!validated.ok) {
        return NextResponse.json({ error: validated.error }, { status: validated.statusCode });
      }
      verifiedAmount = validated.totalInr;
      resolvedItemName = validated.itemSummary;
      redeemedOfferIds = validated.redeemedOfferIds;
    }

    const sessionUser = await getSessionUser();
    const orderDate = new Date();
    const expectedDeliveryDate = new Date();
    expectedDeliveryDate.setDate(orderDate.getDate() + 3);

    const order = await prisma.order.create({
      data: {
        itemName: resolvedItemName,
        amount: verifiedAmount,
        status: 'Paid',
        orderDate,
        expectedDeliveryDate,
        userId: sessionUser?.id ?? null,
        isAutonomous: false,
        paymentId: razorpay_payment_id,
      },
    });

    if (redeemedOfferIds.length > 0) {
      await prisma.negotiationOffer.updateMany({
        where: { id: { in: redeemedOfferIds } },
        data: { status: 'REDEEMED' },
      });
    }

    return NextResponse.json({
      verified: true,
      order,
    });
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json({ error: 'Payment verification failed.' }, { status: 500 });
  }
}
