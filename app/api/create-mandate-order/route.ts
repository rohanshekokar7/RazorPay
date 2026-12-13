import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';

export async function POST(req: Request) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { status: 'error', message: 'Razorpay keys are not configured in .env.local' },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const { amount = 1 } = await req.json();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return NextResponse.json(
        { status: 'error', message: 'Invalid mandate verification amount' },
        { status: 400 }
      );
    }

    const orderOptions = {
      amount: Math.round(numericAmount * 100), // amount in the smallest currency unit
      currency: "INR",
      receipt: `mandate_auth_${Date.now()}`
    };

    const order = await razorpay.orders.create(orderOptions);

    return NextResponse.json({ 
        status: 'success', 
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        key: keyId,
    });
  } catch (error: unknown) {
    console.error('Error creating mandate auth order:', error);
    const message = error instanceof Error ? error.message : 'Failed to create mandate order';
    return NextResponse.json(
      { status: 'error', message },
      { status: 500 }
    );
  }
}
