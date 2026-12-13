import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const rawPage = parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = parseInt(searchParams.get('limit') || '24', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 24;
    const search = (searchParams.get('search') || '').trim();
    const category = (searchParams.get('category') || '').trim();
    const minPriceParam = searchParams.get('minPrice');
    const maxPriceParam = searchParams.get('maxPrice');
    const inStockOnly = searchParams.get('inStockOnly') === 'true';
    const minDiscountParam = searchParams.get('minDiscount');
    const sort = searchParams.get('sort') || 'relevance';
    const includeMeta = searchParams.get('includeMeta') === 'true';

    const where: Prisma.ProductWhereInput = {};
    const andConditions: Prisma.ProductWhereInput[] = [];

    if (search) {
      andConditions.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { category: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (category) {
      andConditions.push({ category: { contains: category, mode: 'insensitive' } });
    }

    if (inStockOnly) {
      andConditions.push({ inStock: true });
    }

    const minPrice = minPriceParam ? parseFloat(minPriceParam) : NaN;
    const maxPrice = maxPriceParam ? parseFloat(maxPriceParam) : NaN;
    if (Number.isFinite(minPrice) && minPrice >= 0) {
      andConditions.push({ price: { gte: minPrice } });
    }
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
      andConditions.push({ price: { lte: maxPrice } });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const minDiscount = minDiscountParam ? parseFloat(minDiscountParam) : NaN;
    const needsDiscountFilter = Number.isFinite(minDiscount) && minDiscount > 0;
    const needsDiscountSort = sort === 'discount_desc';

    let orderBy: Prisma.ProductOrderByWithRelationInput | undefined;
    if (sort === 'price_asc') orderBy = { price: 'asc' };
    if (sort === 'price_desc') orderBy = { price: 'desc' };

    let products: Awaited<ReturnType<typeof prisma.product.findMany>>;
    let total: number;

    if (needsDiscountFilter || needsDiscountSort) {
      const allMatching = await prisma.product.findMany({ where, orderBy });
      const filtered = allMatching.filter((p: (typeof allMatching)[number]) => {
        if (!needsDiscountFilter) return true;
        if (!p.originalPrice || p.originalPrice <= p.price) return false;
        const pct = ((p.originalPrice - p.price) / p.originalPrice) * 100;
        return pct >= minDiscount;
      });

      if (needsDiscountSort) {
        filtered.sort((a: (typeof allMatching)[number], b: (typeof allMatching)[number]) => {
          const discA = a.originalPrice && a.originalPrice > a.price ? ((a.originalPrice - a.price) / a.originalPrice) * 100 : 0;
          const discB = b.originalPrice && b.originalPrice > b.price ? ((b.originalPrice - b.price) / b.originalPrice) * 100 : 0;
          return discB - discA;
        });
      }

      total = filtered.length;
      const skip = (page - 1) * limit;
      products = filtered.slice(skip, skip + limit);
    } else {
      const skip = (page - 1) * limit;
      [products, total] = await Promise.all([
        prisma.product.findMany({
          where,
          orderBy,
          skip,
          take: limit,
        }),
        prisma.product.count({ where }),
      ]);
    }

    let meta: {
      bestDeals: typeof products;
      categories: Array<{ name: string; count: number }>;
      categoryImages: Record<string, string>;
    } | undefined;

    if (includeMeta) {
      const allForMeta = await prisma.product.findMany({
        where: { inStock: true },
        take: 400,
      });

      const bestDeals = [...allForMeta]
        .filter((p) => p.originalPrice && p.originalPrice > p.price)
        .sort((a, b) => {
          const discA = a.originalPrice ? (a.originalPrice - a.price) / a.originalPrice : 0;
          const discB = b.originalPrice ? (b.originalPrice - b.price) / b.originalPrice : 0;
          return discB - discA;
        })
        .slice(0, 10);

      const categoryMap = new Map<string, number>();
      const categoryImages: Record<string, string> = {};
      for (const p of allForMeta) {
        if (p.category) {
          categoryMap.set(p.category, (categoryMap.get(p.category) || 0) + 1);
          if (!categoryImages[p.category] && p.imageUrl) {
            categoryImages[p.category] = p.imageUrl;
          }
        }
      }
      const categories = Array.from(categoryMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      meta = { bestDeals, categories, categoryImages };
    }

    return NextResponse.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      ...(meta ? { meta } : {}),
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}
