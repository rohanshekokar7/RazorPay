export interface PricingProductInput {
  id: string;
  name: string;
  price: number; // current active selling price in INR
  originalPrice?: number | null;
  costPrice?: number | null;
  minGrossMargin?: number | null;
  maxNegotiatedDiscount?: number | null;
  isBargainable?: boolean;
  inStock: boolean;
  imageUrl?: string | null;
}

export interface PriceTierRule {
  minPriceInclusive: number;
  maxPriceExclusive: number | null;
  initialDiscountPct: number;
  baseMaxPct: number;
  tierHardCapPct: number;
}

export const PRICING_POLICY_CONFIG = {
  globalMaxNegotiatedDiscountPct: 20,
  lowOrderValueThresholdInr: 50000,
  lowOrderValueMaxPct: 17,
  defaultFallbackMinGrossMargin: 0.15, // Used only when costPrice exists but minGrossMargin is unset
  maxCombinedMrpDiscountPct: 85, // Safety cap when product already has a deep sale from MRP
  offerTtlMinutes: 30,
  priceTiers: [
    { minPriceInclusive: 0, maxPriceExclusive: 200, initialDiscountPct: 1, baseMaxPct: 3, tierHardCapPct: 3 },
    { minPriceInclusive: 200, maxPriceExclusive: 500, initialDiscountPct: 2, baseMaxPct: 5, tierHardCapPct: 7 },
    { minPriceInclusive: 500, maxPriceExclusive: 1000, initialDiscountPct: 3, baseMaxPct: 7, tierHardCapPct: 10 },
    { minPriceInclusive: 1000, maxPriceExclusive: 5000, initialDiscountPct: 4, baseMaxPct: 10, tierHardCapPct: 17 },
    { minPriceInclusive: 5000, maxPriceExclusive: 10000, initialDiscountPct: 5, baseMaxPct: 12, tierHardCapPct: 17 },
    { minPriceInclusive: 10000, maxPriceExclusive: 25000, initialDiscountPct: 7, baseMaxPct: 15, tierHardCapPct: 17 },
    { minPriceInclusive: 25000, maxPriceExclusive: null, initialDiscountPct: 8, baseMaxPct: 17, tierHardCapPct: 17 },
  ] as PriceTierRule[],
};

export function getPriceTier(sellingPriceInr: number): PriceTierRule {
  for (const tier of PRICING_POLICY_CONFIG.priceTiers) {
    const aboveMin = sellingPriceInr >= tier.minPriceInclusive;
    const belowMax = tier.maxPriceExclusive === null || sellingPriceInr < tier.maxPriceExclusive;
    if (aboveMin && belowMax) return tier;
  }
  return PRICING_POLICY_CONFIG.priceTiers[0];
}

export function getQuantityBonusPct(quantity: number): number {
  if (quantity >= 10) return 5;
  if (quantity >= 5) return 3;
  if (quantity >= 2) return 2;
  return 0;
}

export interface PolicyEvaluationResult {
  bargainable: boolean;
  reasonIfBlocked?: string;
  authorizedMaxPct: number;
  initialDiscountPct: number;
  roundOfferPct: number;
  approvedDiscountPct: number;
  counterofferAccepted: boolean;
  isFinalOffer: boolean;
  baseSellingPricePaise: number;
  discountAmountPaise: number;
  finalUnitPricePaise: number;
  finalOrderAmountPaise: number;
}

export interface EvaluateOfferInput {
  product: PricingProductInput;
  quantity: number;
  round: number; // 1, 2, 3, 4+
  eligibleOrderSubtotalInr?: number;
  requestedDiscountPct?: number | null;
  targetUnitPriceInr?: number | null;
}

/**
 * Deterministic discount & margin protection engine.
 * All financial math uses integer paise to eliminate floating-point drift.
 */
export function evaluateNegotiationPolicy(input: EvaluateOfferInput): PolicyEvaluationResult {
  const { product } = input;
  const quantity = Math.max(1, Math.floor(input.quantity || 1));
  const round = Math.max(1, Math.floor(input.round || 1));
  const baseSellingPricePaise = Math.round(product.price * 100);
  const eligibleSubtotalInr = input.eligibleOrderSubtotalInr ?? product.price * quantity;

  if (!product.inStock) {
    return {
      bargainable: false,
      reasonIfBlocked: 'This item is currently out of stock.',
      authorizedMaxPct: 0,
      initialDiscountPct: 0,
      roundOfferPct: 0,
      approvedDiscountPct: 0,
      counterofferAccepted: false,
      isFinalOffer: true,
      baseSellingPricePaise,
      discountAmountPaise: 0,
      finalUnitPricePaise: baseSellingPricePaise,
      finalOrderAmountPaise: baseSellingPricePaise * quantity,
    };
  }

  if (product.isBargainable === false || product.price <= 0) {
    return {
      bargainable: false,
      reasonIfBlocked: 'This item is already offered at its best fixed price.',
      authorizedMaxPct: 0,
      initialDiscountPct: 0,
      roundOfferPct: 0,
      approvedDiscountPct: 0,
      counterofferAccepted: false,
      isFinalOffer: true,
      baseSellingPricePaise,
      discountAmountPaise: 0,
      finalUnitPricePaise: baseSellingPricePaise,
      finalOrderAmountPaise: baseSellingPricePaise * quantity,
    };
  }

  const tier = getPriceTier(product.price);
  const qtyBonus = getQuantityBonusPct(quantity);
  const quantityAdjustedMax = tier.baseMaxPct + qtyBonus;

  // Order-value cap: 18-20% reserved exclusively for eligible orders >= ₹50,000
  const orderValueMax =
    eligibleSubtotalInr >= PRICING_POLICY_CONFIG.lowOrderValueThresholdInr
      ? PRICING_POLICY_CONFIG.globalMaxNegotiatedDiscountPct
      : PRICING_POLICY_CONFIG.lowOrderValueMaxPct;

  // For high-value bulk orders (>= ₹50,000 on items >= ₹1,000), allow tierHardCap up to 20%
  const effectiveTierCap =
    eligibleSubtotalInr >= PRICING_POLICY_CONFIG.lowOrderValueThresholdInr && product.price >= 1000
      ? Math.min(20, tier.tierHardCapPct + 3)
      : tier.tierHardCapPct;

  // Merchant configured cap
  const merchantConfiguredMax =
    product.maxNegotiatedDiscount != null
      ? Math.max(0, product.maxNegotiatedDiscount)
      : PRICING_POLICY_CONFIG.globalMaxNegotiatedDiscountPct;

  // Profit margin protection
  let marginMaxPct: number;
  if (product.costPrice != null && product.costPrice > 0) {
    const minMargin = product.minGrossMargin ?? PRICING_POLICY_CONFIG.defaultFallbackMinGrossMargin;
    const safeMargin = Math.min(0.95, Math.max(0, minMargin));
    const minSellingPrice = product.costPrice / (1 - safeMargin);
    if (product.price <= minSellingPrice) {
      marginMaxPct = 0;
    } else {
      marginMaxPct = ((product.price - minSellingPrice) / product.price) * 100;
    }
  } else {
    // Safe fallback when costPrice is not populated in catalog:
    // never fabricate costPrice; restrict to tier baseMax (+2% only for >=5 units on >=₹5,000 items)
    const safeBulkBump = quantity >= 5 && product.price >= 5000 ? 2 : 0;
    marginMaxPct = Math.min(effectiveTierCap, tier.baseMaxPct + safeBulkBump);
  }

  // Combined MRP discount protection (if item is already heavily discounted from originalPrice)
  let mrpCombinedCapPct = PRICING_POLICY_CONFIG.globalMaxNegotiatedDiscountPct;
  if (product.originalPrice && product.originalPrice > product.price) {
    const minAllowedFromMrp =
      product.originalPrice * (1 - PRICING_POLICY_CONFIG.maxCombinedMrpDiscountPct / 100);
    if (product.price <= minAllowedFromMrp) {
      mrpCombinedCapPct = 0;
    } else {
      mrpCombinedCapPct = ((product.price - minAllowedFromMrp) / product.price) * 100;
    }
  }

  const rawMax = Math.min(
    effectiveTierCap,
    quantityAdjustedMax,
    orderValueMax,
    merchantConfiguredMax,
    marginMaxPct,
    mrpCombinedCapPct,
    PRICING_POLICY_CONFIG.globalMaxNegotiatedDiscountPct
  );

  const authorizedMaxPct = Math.max(0, Math.floor(rawMax));

  if (authorizedMaxPct <= 0) {
    return {
      bargainable: false,
      reasonIfBlocked: 'This product is already at our lowest margin-protected price.',
      authorizedMaxPct: 0,
      initialDiscountPct: 0,
      roundOfferPct: 0,
      approvedDiscountPct: 0,
      counterofferAccepted: false,
      isFinalOffer: true,
      baseSellingPricePaise,
      discountAmountPaise: 0,
      finalUnitPricePaise: baseSellingPricePaise,
      finalOrderAmountPaise: baseSellingPricePaise * quantity,
    };
  }

  const initialDiscountPct = Math.min(tier.initialDiscountPct, authorizedMaxPct);

  // Progressive round calculation
  let roundOfferPct = initialDiscountPct;
  if (round === 2) {
    roundOfferPct = Math.min(
      authorizedMaxPct,
      Math.max(initialDiscountPct + 1, Math.round(initialDiscountPct + (authorizedMaxPct - initialDiscountPct) * 0.4))
    );
  } else if (round === 3) {
    const r2 = Math.min(
      authorizedMaxPct,
      Math.max(initialDiscountPct + 1, Math.round(initialDiscountPct + (authorizedMaxPct - initialDiscountPct) * 0.4))
    );
    roundOfferPct = Math.min(
      authorizedMaxPct,
      Math.max(r2 + 1, Math.round(initialDiscountPct + (authorizedMaxPct - initialDiscountPct) * 0.75))
    );
  } else if (round >= 4) {
    roundOfferPct = authorizedMaxPct;
  }

  // Evaluate customer counteroffer if provided
  let requestedPct: number | null = null;
  if (input.requestedDiscountPct != null && Number.isFinite(input.requestedDiscountPct)) {
    requestedPct = Math.max(0, input.requestedDiscountPct);
  } else if (input.targetUnitPriceInr != null && Number.isFinite(input.targetUnitPriceInr) && input.targetUnitPriceInr > 0) {
    requestedPct = ((product.price - input.targetUnitPriceInr) / product.price) * 100;
  }

  let approvedDiscountPct = roundOfferPct;
  let counterofferAccepted = false;

  if (requestedPct !== null) {
    if (requestedPct <= 0) {
      approvedDiscountPct = roundOfferPct;
    } else if (requestedPct <= authorizedMaxPct) {
      // Customer's requested price is within authorized policy
      approvedDiscountPct = Math.min(authorizedMaxPct, Math.max(1, Math.round(requestedPct * 10) / 10));
      counterofferAccepted = true;
    } else {
      // Customer demanded more than policy allows -> reject and provide authorized round offer
      approvedDiscountPct = roundOfferPct;
      counterofferAccepted = false;
    }
  }

  // Integer paise computation
  const finalUnitPricePaise = Math.round(baseSellingPricePaise * (1 - approvedDiscountPct / 100));
  const discountPerUnitPaise = baseSellingPricePaise - finalUnitPricePaise;
  const discountAmountPaise = discountPerUnitPaise * quantity;
  const finalOrderAmountPaise = finalUnitPricePaise * quantity;

  return {
    bargainable: true,
    authorizedMaxPct,
    initialDiscountPct,
    roundOfferPct,
    approvedDiscountPct,
    counterofferAccepted,
    isFinalOffer: round >= 4 || approvedDiscountPct >= authorizedMaxPct,
    baseSellingPricePaise,
    discountAmountPaise,
    finalUnitPricePaise,
    finalOrderAmountPaise,
  };
}
