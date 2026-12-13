'use client';

import { useState } from 'react';
import { getImageUrl } from '@/lib/getImageUrl';

interface ProductImageProps {
  product: { name: string; imageUrl?: string | null };
  width?: number;
  height?: number;
  className?: string;
}

export function ProductImage({ product, width = 400, height = 300, className = "" }: ProductImageProps) {
  const fallbackSrc = getImageUrl(product.name, width, height);
  const proxiedSrc = product.imageUrl
    ? (product.imageUrl.startsWith('http://img')
        ? `https://images.weserv.nl/?url=${encodeURIComponent(product.imageUrl)}`
        : product.imageUrl)
    : fallbackSrc;

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const isError = failedSrc === proxiedSrc;

  return (
    <img 
      src={isError ? fallbackSrc : proxiedSrc} 
      alt={product.name} 
      className={className} 
      onError={() => {
        if (!isError) {
          setFailedSrc(proxiedSrc);
        }
      }}
      loading="lazy"
    />
  );
}
