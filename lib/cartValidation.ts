import prisma from '@/lib/prisma';

export interface CheckoutLineItemInput {
  id: string;
  quantity: number;
  offerId?: string;
}

export async function validateAndPriceCartItems(
  lineItems: CheckoutLineItemInput[],
  sessionId: string
): Promise<
  | {
      ok: true;
      subtotalPaise: number;
      deliveryFeePaise: number;
      totalPaise: number;
      totalInr: number;
      itemSummary: string;
      redeemedOfferIds: string[];
    }
  | { ok: false; error: string; statusCode: number }
> {
  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    return { ok: false, error: 'Cart is empty.', statusCode: 400 };
  }

  let subtotalPaise = 0;
  const names: string[] = [];
  const redeemedOfferIds: string[] = [];
  const seenOfferIds = new Set<string>();

  for (const li of lineItems) {
    const qty = Math.max(1, Math.floor(Number(li.quantity) || 1));
    const product = await prisma.product.findUnique({ where: { id: li.id } });
    if (!product) {
      return { ok: false, error: `Product ${li.id} not found.`, statusCode: 404 };
    }
    if (!product.inStock) {
      return { ok: false, error: `"${product.name}" is currently out of stock.`, statusCode: 409 };
    }

    const currentUnitPaise = Math.round(product.price * 100);
    let unitPaise = currentUnitPaise;

    if (li.offerId) {
      if (seenOfferIds.has(li.offerId)) {
        return { ok: false, error: 'Duplicate application of the same offer is not allowed.', statusCode: 400 };
      }
      seenOfferIds.add(li.offerId);

      const offer = await prisma.negotiationOffer.findUnique({ where: { id: li.offerId } });
      if (!offer) {
        return { ok: false, error: 'Negotiated offer not found.', statusCode: 404 };
      }
      if (offer.sessionId !== sessionId) {
        return { ok: false, error: 'Offer ownership verification failed.', statusCode: 403 };
      }
      if (offer.productId !== product.id) {
        return { ok: false, error: 'Offer does not match this product.', statusCode: 400 };
      }
      if (offer.status === 'REDEEMED') {
        return { ok: false, error: 'This negotiated offer has already been redeemed.', statusCode: 409 };
      }
      if (offer.status !== 'ACCEPTED') {
        return { ok: false, error: 'Please accept the offer before checking out.', statusCode: 400 };
      }
      if (offer.expiresAt <= new Date()) {
        await prisma.negotiationOffer.update({ where: { id: offer.id }, data: { status: 'EXPIRED' } });
        return { ok: false, error: 'Negotiated offer has expired.', statusCode: 410 };
      }
      if (offer.quantity !== qty) {
        return {
          ok: false,
          error: `Offer for "${product.name}" is valid only for quantity ${offer.quantity} (got ${qty}).`,
          statusCode: 400,
        };
      }
      if (offer.baseSellingPricePaise !== currentUnitPaise) {
        return {
          ok: false,
          error: `Price of "${product.name}" changed. Please request a fresh offer.`,
          statusCode: 409,
        };
      }

      unitPaise = offer.finalUnitPricePaise;
      redeemedOfferIds.push(offer.id);
    }

    subtotalPaise += unitPaise * qty;
    names.push(`${product.name} (x${qty})`);
  }

  const deliveryFeePaise = subtotalPaise >= 49900 || subtotalPaise === 0 ? 0 : 4900;
  const totalPaise = subtotalPaise + deliveryFeePaise;

  return {
    ok: true,
    subtotalPaise,
    deliveryFeePaise,
    totalPaise,
    totalInr: Math.round(totalPaise / 100),
    itemSummary: names.join(', '),
    redeemedOfferIds,
  };
}
