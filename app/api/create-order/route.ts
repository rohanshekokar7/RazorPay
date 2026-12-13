import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { getNegotiationSessionId } from '@/lib/session';
import { validateAndPriceCartItems, type CheckoutLineItemInput } from '@/lib/cartValidation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { amount, line_items } = body as {
      amount?: number;
      line_items?: CheckoutLineItemInput[];
    };

    let amountPaise: number;

    if (Array.isArray(line_items) && line_items.length > 0) {
      const session = await getNegotiationSessionId();
      const validated = await validateAndPriceCartItems(line_items, session.sessionId);
      if (!validated.ok) {
        return NextResponse.json({ error: validated.error }, { status: validated.statusCode });
      }
      amountPaise = validated.totalPaise;
    } else {
      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        return NextResponse.json({ error: 'Invalid order amount.' }, { status: 400 });
      }
      amountPaise = Math.round(numericAmount * 100);
    }

    const keyId = (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: 'Razorpay keys not found in environment variables.' },
        { status: 500 }
      );
    }

    const instance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const order = await instance.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `receipt_order_${Date.now()}`,
    });

    return NextResponse.json({
      id: order.id,
      currency: order.currency,
      amount: order.amount,
      key: keyId,
    });
  } catch (error: unknown) {
    console.error('Error creating Razorpay order:', error);
    const message = error instanceof Error ? error.message : 'Failed to create order';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
