import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getNegotiationSessionId } from '@/lib/session';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const requestedQty = body.quantity != null ? Number(body.quantity) : null;

    const session = await getNegotiationSessionId();
    const offer = await prisma.negotiationOffer.findUnique({ where: { id } });

    if (!offer) {
      return NextResponse.json({ error: 'Offer not found.' }, { status: 404 });
    }

    if (offer.sessionId !== session.sessionId) {
      return NextResponse.json({ error: 'Offer does not belong to your session.' }, { status: 403 });
    }

    if (offer.status === 'REDEEMED') {
      return NextResponse.json({ error: 'This offer has already been redeemed.' }, { status: 409 });
    }

    if (offer.status === 'EXPIRED' || offer.expiresAt <= new Date()) {
      if (offer.status !== 'EXPIRED') {
        await prisma.negotiationOffer.update({ where: { id }, data: { status: 'EXPIRED' } });
      }
      return NextResponse.json({ error: 'This offer has expired. Please request a fresh quote.' }, { status: 410 });
    }

    if (requestedQty !== null && requestedQty !== offer.quantity) {
      return NextResponse.json(
        { error: `Offer is valid only for quantity ${offer.quantity}. Please re-negotiate for quantity ${requestedQty}.` },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({ where: { id: offer.productId } });
    if (!product || !product.inStock) {
      return NextResponse.json({ error: 'Product is no longer in stock.' }, { status: 409 });
    }

    if (Math.round(product.price * 100) !== offer.baseSellingPricePaise) {
      return NextResponse.json(
        { error: 'Product price changed since this offer was issued. Please request a new offer.' },
        { status: 409 }
      );
    }

    const accepted = await prisma.negotiationOffer.update({
      where: { id },
      data: { status: 'ACCEPTED' },
    });

    return NextResponse.json({
      accepted: true,
      offer: {
        offerId: accepted.id,
        productId: product.id,
        productName: product.name,
        productImageUrl: product.imageUrl,
        category: product.category,
        description: product.description,
        quantity: accepted.quantity,
        currentSellingPrice: accepted.baseSellingPricePaise / 100,
        approvedDiscountPct: accepted.approvedDiscountPct,
        discountAmount: accepted.discountAmountPaise / 100,
        finalUnitPrice: accepted.finalUnitPricePaise / 100,
        finalOrderAmount: accepted.finalOrderAmountPaise / 100,
        offerValidUntil: accepted.expiresAt.toISOString(),
        status: accepted.status,
      },
    });
  } catch (error) {
    console.error('Accept offer error:', error);
    return NextResponse.json({ error: 'Failed to accept offer.' }, { status: 500 });
  }
}
