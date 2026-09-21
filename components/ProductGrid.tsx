'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ChevronLeft, ChevronRight, Package, Tag, ExternalLink, Info, Plus, Zap } from 'lucide-react';
import { getImageUrl } from '@/lib/getImageUrl';
import { ProductImage } from '@/components/ProductImage';
import { useCart } from '@/context/CartContext';

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  inStock: boolean;
}

interface ProductGridProps {
  searchQuery?: string;
  activeCategory?: string;
  onAskAi?: (text: string) => void;
}

export function ProductGrid({ 
  searchQuery = '', 
  activeCategory = '',
  onAskAi 
}: ProductGridProps) {
  const { cart, addToCart } = useCart();
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Debounce search from prop
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1); // Reset to page 1 on new search
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset to page 1 on category change
  useEffect(() => {
    setPage(1);
  }, [activeCategory]);

  useEffect(() => {
    fetchProducts();
  }, [page, debouncedSearch, activeCategory]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/products?page=${page}&limit=24&search=${encodeURIComponent(debouncedSearch)}&category=${encodeURIComponent(activeCategory)}`);
      const data = await res.json();
      setProducts(data.products || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Failed to fetch products', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative">

      {/* Product Details Modal */}
      {selectedProduct && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="h-64 relative bg-white">
              <ProductImage 
                product={selectedProduct} 
                width={800} height={600}
                className="w-full h-full object-contain p-2"
              />
              <button 
                onClick={() => setSelectedProduct(null)}
                className="absolute top-4 right-4 bg-white/80 hover:bg-white text-gray-900 rounded-full w-8 h-8 flex items-center justify-center font-bold shadow transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 leading-tight">{selectedProduct.name}</h2>
                <p className="text-2xl font-extrabold text-[#B12704] mt-2">₹{selectedProduct.price.toFixed(2)}</p>
              </div>
              <div className="prose prose-sm text-gray-600 max-h-40 overflow-y-auto pr-2">
                <p>{selectedProduct.description !== 'No description available' ? selectedProduct.description : 'Detailed description not available for this item.'}</p>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap justify-between items-center gap-3">
                <button 
                  onClick={() => {
                    if (onAskAi) {
                      onAskAi(`I want to buy the ${selectedProduct.name} priced at ₹${selectedProduct.price.toFixed(2)}`);
                    }
                    setSelectedProduct(null);
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-full font-medium shadow-md transition-colors flex items-center gap-2 text-sm"
                >
                  ✨ Ask AI to Buy
                </button>
                
                <div className="flex flex-wrap items-center gap-3">
                  {cart.some(item => item.id === selectedProduct.id) ? (
                    <button 
                      onClick={() => {
                        setSelectedProduct(null);
                        router.push('/cart');
                      }}
                      className="px-4 py-2 bg-[#ffd814] hover:bg-[#f7ca00] text-gray-900 rounded-full font-medium shadow-sm transition-colors border border-[#FCD200] text-sm"
                    >
                      Go to Cart
                    </button>
                  ) : (
                    <button 
                      onClick={() => {
                        addToCart({ ...selectedProduct, description: selectedProduct.description || "" });
                      }}
                      className="px-4 py-2 bg-[#ffd814] hover:bg-[#f7ca00] text-gray-900 rounded-full font-medium shadow-sm transition-colors border border-[#FCD200] text-sm"
                    >
                      Add to Cart
                    </button>
                  )}
                  <button 
                    onClick={() => {
                      addToCart({ ...selectedProduct, description: selectedProduct.description || "" });
                      setSelectedProduct(null);
                      router.push('/checkout');
                    }}
                    className="px-4 py-2 bg-[#ffa41c] hover:bg-[#fa8900] text-gray-900 rounded-full font-medium shadow-sm transition-colors border border-[#FF8F00] text-sm"
                  >
                    Buy Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <Package className="h-12 w-12 mb-4 text-gray-300" />
            <p className="text-lg font-medium">No products found</p>
            <p className="text-sm">Try adjusting your search terms</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product, index) => (
              <div key={product.id} className="bg-white rounded-[20px] border border-gray-200 overflow-hidden hover:shadow-lg transition-all duration-200 flex flex-col cursor-pointer" onClick={() => setSelectedProduct(product)}>
                <div className="h-52 m-1.5 rounded-2xl bg-[#f8f9fa] flex items-center justify-center overflow-hidden relative">
                   <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded shadow-sm flex items-center gap-1 z-10">
                     {index % 2 === 0 ? (
                       <Zap className="w-3.5 h-3.5 text-orange-500" fill="currentColor" />
                     ) : (
                       <Package className="w-3.5 h-3.5 text-purple-600" fill="currentColor" />
                     )}
                     <span className="text-xs font-semibold text-gray-800">
                       {index % 2 === 0 ? 'NexusStore' : 'PixelMart'}
                     </span>
                   </div>
                   <div className="absolute top-3 right-3 bg-[#0d9468] px-2 py-1 rounded shadow-sm z-10">
                     <span className="text-xs font-bold text-white">
                       {index % 2 === 0 ? '96%' : '95%'} Score
                     </span>
                   </div>
                   <ProductImage 
                      product={product} 
                      width={400} height={300}
                      className="w-full h-full object-cover mix-blend-multiply hover:scale-105 transition-transform duration-500" 
                   />
                </div>
                <div className="p-4 pt-3 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <h3 className={`font-bold text-lg leading-tight line-clamp-1 ${index % 2 !== 0 ? 'text-[#1a56db]' : 'text-gray-900'}`}>{product.name}</h3>
                    <ExternalLink className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                  </div>
                  
                  <div className="bg-[#FFFBF0] border border-[#F6E8C3] rounded-lg p-3 mb-2">
                    <p className="text-xs text-[#8B7B54] leading-relaxed">
                      <span className="font-bold text-[#7A6A42]">Why I recommend: </span>
                      High-performance tech hardware with verified specifications and top buyer ratings.
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-1.5 mb-5 mt-1">
                    <Info className="w-3.5 h-3.5 text-blue-500" />
                    <span className="text-xs font-medium text-blue-500">Why Bazaar recommended this</span>
                  </div>

                  <div className="flex items-end justify-between mt-auto">
                    <div className="flex flex-col">
                       <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">Price</span>
                       <span className="text-xl font-bold text-gray-900">₹{product.price.toLocaleString('en-IN')}</span>
                    </div>
                    <button 
                       className="px-4 py-2.5 bg-[#1a56db] hover:bg-[#1e429f] text-white text-sm font-semibold rounded-xl transition-colors shadow-sm flex items-center gap-2"
                       onClick={(e) => {
                         e.stopPropagation();
                         addToCart({ ...product, description: product.description || "" });
                       }}
                    >
                      <Plus className="w-4 h-4" />
                      Add to Basket
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="p-4 border-t border-gray-100 bg-white flex items-center justify-center">
        <div className="flex gap-2 items-center">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
            className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="h-4 w-4 text-gray-600" />
          </button>
          
          {(() => {
            const pages: (number | string)[] = [];
            if (totalPages <= 7) {
              for (let i = 1; i <= totalPages; i++) {
                pages.push(i);
              }
            } else {
              pages.push(1);
              let start = Math.max(2, page - 2);
              let end = Math.min(totalPages - 1, page + 2);
              
              if (page <= 3) {
                end = Math.min(totalPages - 1, 5);
              }
              if (page >= totalPages - 2) {
                start = Math.max(2, totalPages - 4);
              }
              
              if (start > 2) {
                pages.push('...');
              }
              
              for (let i = start; i <= end; i++) {
                pages.push(i);
              }
              
              if (end < totalPages - 1) {
                pages.push('...');
              }
              
              if (totalPages > 1) {
                pages.push(totalPages);
              }
            }
            
            return pages.map((p, index) => (
              p === '...' ? (
                <span key={`ellipsis-${index}`} className="px-2 text-gray-500">...</span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p as number)}
                  disabled={loading}
                  className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                    page === p 
                      ? 'bg-blue-600 text-white border border-blue-600' 
                      : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {p}
                </button>
              )
            ));
          })()}

          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || loading}
            className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="h-4 w-4 text-gray-600" />
          </button>
        </div>
      </div>
    </div>
  );
}
