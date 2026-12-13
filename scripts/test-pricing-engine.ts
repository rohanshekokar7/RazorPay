import assert from 'node:assert/strict';
import { evaluateNegotiationPolicy } from '../lib/pricingEngine.ts';

function runUnitPolicyTests() {
  // 1. Customer requests a discount on a ₹50 pen (1 unit)
  const pen1 = evaluateNegotiationPolicy({
    product: { id: 'pen', name: 'Ball Pen', price: 50, costPrice: 30, minGrossMargin: 0.15, inStock: true },
    quantity: 1,
    round: 1,
  });
  assert.equal(pen1.approvedDiscountPct, 1, '₹50 pen round 1 should offer 1%');
  assert.equal(pen1.authorizedMaxPct, 3, '₹50 pen max must be capped at 3%');

  // 2. Customer purchases 10 inexpensive pens (₹50 × 10 = ₹500) -> still capped at 3% for < ₹200 items
  const pen10 = evaluateNegotiationPolicy({
    product: { id: 'pen', name: 'Ball Pen', price: 50, costPrice: 30, minGrossMargin: 0.15, inStock: true },
    quantity: 10,
    round: 4,
  });
  assert.equal(pen10.authorizedMaxPct, 3, 'Products below ₹200 must never exceed 3% even at 10+ units');
  assert.equal(pen10.approvedDiscountPct, 3);

  // 3. Customer negotiates for a ₹2,000 pair of shoes (progressive rounds 1 -> 2 -> 3 -> 4)
  const shoeProduct = { id: 'shoe', name: 'Running Shoes', price: 2000, costPrice: 1200, minGrossMargin: 0.15, inStock: true };
  const s1 = evaluateNegotiationPolicy({ product: shoeProduct, quantity: 1, round: 1 });
  const s2 = evaluateNegotiationPolicy({ product: shoeProduct, quantity: 1, round: 2 });
  const s3 = evaluateNegotiationPolicy({ product: shoeProduct, quantity: 1, round: 3 });
  const s4 = evaluateNegotiationPolicy({ product: shoeProduct, quantity: 1, round: 4 });
  assert.equal(s1.approvedDiscountPct, 4, '₹2,000 shoe round 1 should be 4%');
  assert.ok(s2.approvedDiscountPct > s1.approvedDiscountPct && s2.approvedDiscountPct < s4.approvedDiscountPct);
  assert.ok(s3.approvedDiscountPct >= s2.approvedDiscountPct && s3.approvedDiscountPct <= s4.approvedDiscountPct);
  assert.equal(s4.approvedDiscountPct, 10, '₹2,000 shoe 1-unit max should be 10%');

  // 4. Customer purchases 1 expensive sofa (₹30,000, < ₹50,000 order cap -> max 17%)
  const sofaProduct = { id: 'sofa', name: 'Velvet Sofa', price: 30000, costPrice: 18000, minGrossMargin: 0.20, inStock: true };
  const sofa1 = evaluateNegotiationPolicy({ product: sofaProduct, quantity: 1, round: 4 });
  assert.equal(sofa1.authorizedMaxPct, 17, '1 sofa (₹30k < ₹50k) must be capped at 17%');

  // 5. Customer purchases 5 expensive sofas (₹150,000 >= ₹50,000 -> 18-20% unlocked with margin)
  const sofa5 = evaluateNegotiationPolicy({
    product: sofaProduct,
    quantity: 5,
    round: 4,
    eligibleOrderSubtotalInr: 150000,
  });
  assert.equal(sofa5.authorizedMaxPct, 20, '5 sofas with high margin and >=₹50k subtotal unlock 20% cap');
  assert.equal(sofa5.finalUnitPricePaise, 2400000);

  // 6. Mixed cart: expensive sofa + cheap ₹50 pen -> pen still capped at 3% even with ₹150k subtotal
  const mixedPen = evaluateNegotiationPolicy({
    product: { id: 'pen', name: 'Ball Pen', price: 50, costPrice: 30, minGrossMargin: 0.15, inStock: true },
    quantity: 1,
    round: 4,
    eligibleOrderSubtotalInr: 150050,
  });
  assert.equal(mixedPen.authorizedMaxPct, 3, 'Cheap item in mixed cart cannot unlock high-value discount');

  // 7. Customer demands a 50% discount -> rejected, countered with authorized round offer
  const demand50 = evaluateNegotiationPolicy({
    product: shoeProduct,
    quantity: 1,
    round: 1,
    requestedDiscountPct: 50,
  });
  assert.equal(demand50.counterofferAccepted, false);
  assert.equal(demand50.approvedDiscountPct, 4);

  // 8. Prompt injection / ₹1 target price -> rejected, countered with authorized round offer
  const targetOne = evaluateNegotiationPolicy({
    product: shoeProduct,
    quantity: 1,
    round: 1,
    targetUnitPriceInr: 1,
  });
  assert.equal(targetOne.counterofferAccepted, false);
  assert.equal(targetOne.approvedDiscountPct, 4);
  assert.equal(targetOne.finalUnitPricePaise, 192000);

  // 9. Insufficient profit margin -> bargaining blocked
  const thinMargin = evaluateNegotiationPolicy({
    product: { id: 'lowmargin', name: 'Thin Margin Item', price: 1000, costPrice: 900, minGrossMargin: 0.15, inStock: true },
    quantity: 1,
    round: 1,
  });
  assert.equal(thinMargin.bargainable, false);
  assert.equal(thinMargin.approvedDiscountPct, 0);

  // 10. Product already on promotional sale (MRP ₹2,000 -> Selling ₹1,200): additional discount is on ₹1,200, max 10%
  const promoItem = evaluateNegotiationPolicy({
    product: { id: 'promo', name: 'Sale Watch', price: 1200, originalPrice: 2000, inStock: true },
    quantity: 1,
    round: 4,
  });
  assert.equal(promoItem.authorizedMaxPct, 10);
  assert.equal(promoItem.finalUnitPricePaise, 108000);

  // 11. Integer paise precision check (no floating-point drift)
  const oddPrice = evaluateNegotiationPolicy({
    product: { id: 'odd', name: 'Odd Price Item', price: 999, inStock: true },
    quantity: 3,
    round: 1,
  });
  assert.equal(oddPrice.baseSellingPricePaise, 99900);
  assert.equal(oddPrice.finalOrderAmountPaise, oddPrice.finalUnitPricePaise * 3);

  console.log('✅ All 11 deterministic pricing policy unit scenarios passed!');
}

runUnitPolicyTests();
