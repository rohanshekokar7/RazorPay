import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import prisma from '@/lib/prisma';
import { OrderListClient } from '@/components/OrderListClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My Orders',
};

export default async function OrdersPage() {
  const dbOrders = await prisma.order.findMany({
    orderBy: {
      orderDate: 'desc',
    },
  });

  const allProducts = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      imageUrl: true,
      inStock: true,
    },
  });

  const ordersWithProduct = dbOrders.map((order: (typeof dbOrders)[number]) => {
    const cleanName = order.itemName.split(' (x')[0].trim().toLowerCase();
    const matchedProduct =
      allProducts.find((p: (typeof allProducts)[number]) => p.name.toLowerCase() === cleanName) ||
      allProducts.find((p: (typeof allProducts)[number]) => cleanName.includes(p.name.toLowerCase())) ||
      null;
    return {
      ...order,
      matchedProduct,
    };
  });

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      <Navbar />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-6 py-10">
        <OrderListClient orders={ordersWithProduct} />
      </main>
      <Footer />
    </div>
  );
}
