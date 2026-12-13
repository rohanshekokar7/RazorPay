import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import { ProductDetailClient } from '@/components/ProductDetailClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    select: { name: true, description: true },
  });
  if (!product) {
    return { title: 'Product Not Found' };
  }
  return {
    title: product.name,
    description: product.description?.slice(0, 155) || `${product.name} on BuyBuddy AI`,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
  });

  if (!product) {
    notFound();
  }

  const [similarProducts, accessoryProduct] = await Promise.all([
    product.category
      ? prisma.product.findMany({
          where: {
            category: product.category,
            id: { not: product.id },
            inStock: true,
          },
          take: 4,
        })
      : Promise.resolve([]),
    product.accessoryId
      ? prisma.product.findUnique({ where: { id: product.accessoryId } })
      : Promise.resolve(null),
  ]);

  return (
    <ProductDetailClient
      product={product}
      similarProducts={similarProducts}
      accessoryProduct={accessoryProduct}
    />
  );
}
