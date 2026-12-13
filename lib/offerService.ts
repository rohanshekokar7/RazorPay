import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { evaluateNegotiationPolicy, PRICING_POLICY_CONFIG } from '@/lib/pricingEngine';

export interface CustomerFacingOffer {
  offerId: string;
  productId: string;
  productName: string;
  productImageUrl: string | null;
  quantity: number;
  currentSellingPrice: number;
  approvedDiscountPct: number;
  discountAmount: number;
  finalUnitPrice: number;
  finalOrderAmount: number;
  offerValidUntil: string;
  status: string;
  round: number;
  isFinalOffer: boolean;
  counterofferAccepted: boolean;
  bargainable: boolean;
  reasonIfBlocked?: string;
}

export async function negotiateOfferForSession(params: {
  sessionId: string;
  conversationId: string;
  productId: string;
  quantity: number;
  requestedDiscountPct?: number | null;
  targetUnitPriceInr?: number | null;
  userMessageText?: string;
}): Promise<CustomerFacingOffer | { error: string; statusCode: number }> {
  const quantity = Math.max(1, Math.floor(params.quantity || 1));

  const product = await prisma.product.findUnique({
    where: { id: params.productId },
  });

  if (!product) {
    return { error: 'Product not found.', statusCode: 404 };
  }

  const latestOffer = await prisma.negotiationOffer.findFirst({
    where: {
      sessionId: params.sessionId,
      productId: product.id,
    },
    orderBy: { createdAt: 'desc' },
  });

  const normalizedMsg = (params.userMessageText || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

  const signalHash = crypto
    .createHash('sha256')
    .update(
      `${quantity}|${params.requestedDiscountPct ?? ''}|${params.targetUnitPriceInr ?? ''}|${normalizedMsg}`
    )
    .digest('hex');

  const now = new Date();

  // Prevent advancing round if the exact same message/signal is repeated while offer is active
  if (
    latestOffer &&
    latestOffer.status === 'OFFERED' &&
    latestOffer.expiresAt > now &&
    latestOffer.lastSignalHash === signalHash &&
    latestOffer.quantity === quantity &&
    latestOffer.baseSellingPricePaise === Math.round(product.price * 100)
  ) {
    return {
      offerId: latestOffer.id,
      productId: product.id,
      productName: product.name,
      productImageUrl: product.imageUrl,
      quantity: latestOffer.quantity,
      currentSellingPrice: latestOffer.baseSellingPricePaise / 100,
      approvedDiscountPct: latestOffer.approvedDiscountPct,
      discountAmount: latestOffer.discountAmountPaise / 100,
      finalUnitPrice: latestOffer.finalUnitPricePaise / 100,
      finalOrderAmount: latestOffer.finalOrderAmountPaise / 100,
      offerValidUntil: latestOffer.expiresAt.toISOString(),
      status: latestOffer.status,
      round: latestOffer.round,
      isFinalOffer: latestOffer.round >= 4,
      counterofferAccepted: false,
      bargainable: latestOffer.approvedDiscountPct > 0,
    };
  }

  const nextRound = latestOffer ? Math.min(4, latestOffer.round + 1) : 1;

  const evaluation = evaluateNegotiationPolicy({
    product: {
      id: product.id,
      name: product.name,
      price: product.price,
      originalPrice: product.originalPrice,
      costPrice: product.costPrice,
      minGrossMargin: product.minGrossMargin,
      maxNegotiatedDiscount: product.maxNegotiatedDiscount,
      isBargainable: product.isBargainable,
      inStock: product.inStock,
      imageUrl: product.imageUrl,
    },
    quantity,
    round: nextRound,
    eligibleOrderSubtotalInr: product.price * quantity,
    requestedDiscountPct: params.requestedDiscountPct,
    targetUnitPriceInr: params.targetUnitPriceInr,
  });

  const expiresAt = new Date(
    now.getTime() + PRICING_POLICY_CONFIG.offerTtlMinutes * 60 * 1000
  );

  // Expire any older open offers for this session+product
  if (latestOffer && latestOffer.status === 'OFFERED') {
    await prisma.negotiationOffer.update({
      where: { id: latestOffer.id },
      data: { status: 'EXPIRED' },
    });
  }

  const created = await prisma.negotiationOffer.create({
    data: {
      sessionId: params.sessionId,
      conversationId: params.conversationId,
      productId: product.id,
      quantity,
      baseSellingPricePaise: evaluation.baseSellingPricePaise,
      approvedDiscountPct: evaluation.approvedDiscountPct,
      discountAmountPaise: evaluation.discountAmountPaise,
      finalUnitPricePaise: evaluation.finalUnitPricePaise,
      finalOrderAmountPaise: evaluation.finalOrderAmountPaise,
      round: nextRound,
      previousOfferPct: latestOffer?.approvedDiscountPct ?? null,
      lastSignalHash: signalHash,
      status: evaluation.bargainable ? 'OFFERED' : 'REJECTED',
      expiresAt,
    },
  });

  return {
    offerId: created.id,
    productId: product.id,
    productName: product.name,
    productImageUrl: product.imageUrl,
    quantity: created.quantity,
    currentSellingPrice: created.baseSellingPricePaise / 100,
    approvedDiscountPct: created.approvedDiscountPct,
    discountAmount: created.discountAmountPaise / 100,
    finalUnitPrice: created.finalUnitPricePaise / 100,
    finalOrderAmount: created.finalOrderAmountPaise / 100,
    offerValidUntil: created.expiresAt.toISOString(),
    status: created.status,
    round: created.round,
    isFinalOffer: evaluation.isFinalOffer,
    counterofferAccepted: evaluation.counterofferAccepted,
    bargainable: evaluation.bargainable,
    reasonIfBlocked: evaluation.reasonIfBlocked,
  };
}
