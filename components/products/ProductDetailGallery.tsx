'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import ProductMediaImage from '@/components/products/ProductMediaImage';
import ProductVideoPlayer from '@/components/products/ProductVideoPlayer';
import ProductMediaLightbox from '@/components/products/ProductMediaLightbox';
import {
  buildProductMediaItems,
  cloudinaryVideoThumbnail,
  normalizeMediaUrl,
  PRODUCT_PLACEHOLDER,
  type ProductMediaItem,
} from '@/utils/productMedia.util';

type ProductDetailGalleryProps = {
  productName: string;
  images: string[];
  videos: string[];
  productModel?: string;
  categoryTitle?: string;
};

const HERO_HEIGHT = 'min(600px, 70vh)';

export default function ProductDetailGallery({
  productName,
  images,
  videos,
  productModel,
  categoryTitle,
}: ProductDetailGalleryProps) {
  const mediaItems = useMemo(
    () => buildProductMediaItems(images, videos),
    [images, videos],
  );

  const [mediaIndex, setMediaIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setMediaIndex(0);
  }, [images, videos]);

  useEffect(() => {
    if (mediaIndex >= mediaItems.length) setMediaIndex(0);
  }, [mediaItems.length, mediaIndex]);

  const currentMedia = mediaItems[mediaIndex] ?? mediaItems[0];
  const hasMultiple = mediaItems.length > 1;

  const goPrev = useCallback(() => {
    setMediaIndex((i) => (i - 1 + mediaItems.length) % mediaItems.length);
  }, [mediaItems.length]);

  const goNext = useCallback(() => {
    setMediaIndex((i) => (i + 1) % mediaItems.length);
  }, [mediaItems.length]);

  const openLightbox = () => setLightboxOpen(true);

  const heroSrc =
    currentMedia?.kind === 'image'
      ? normalizeMediaUrl(currentMedia.src) ?? PRODUCT_PLACEHOLDER
      : PRODUCT_PLACEHOLDER;

  return (
    <div className="w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        {hasMultiple ? (
          <div
            className="order-2 flex gap-2 overflow-x-auto pb-1 sm:order-1 sm:max-h-[min(600px,70vh)] sm:w-[76px] sm:shrink-0 sm:flex-col sm:overflow-y-auto sm:overflow-x-hidden sm:pb-0"
            aria-label="Product media thumbnails"
          >
            {mediaItems.map((item) => (
              <ThumbButton
                key={`${item.kind}-${item.index}-${item.src}`}
                item={item}
                isActive={mediaIndex === item.index}
                productName={productName}
                onSelect={() => setMediaIndex(item.index)}
                compact
              />
            ))}
          </div>
        ) : null}

        <div className="relative order-1 min-w-0 flex-1 sm:order-2">
          <div
            className="relative w-full overflow-hidden rounded-lg bg-[#EEF5F9]"
            style={{ height: HERO_HEIGHT, minHeight: 280 }}
          >
            {currentMedia?.kind === 'image' ? (
              <>
                {/* Plain img — reliable in all layouts (Next/Image fill was not painting here) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={heroSrc}
                  alt={productName}
                  className="absolute inset-0 h-full w-full cursor-zoom-in object-cover object-center"
                  onClick={openLightbox}
                  onError={(e) => {
                    if (e.currentTarget.src !== PRODUCT_PLACEHOLDER) {
                      e.currentTarget.src = PRODUCT_PLACEHOLDER;
                    }
                  }}
                />
                <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/50 px-2.5 py-0.5 text-xs text-white">
                  {mediaIndex + 1} / {mediaItems.length}
                </div>
              </>
            ) : currentMedia?.kind === 'video' ? (
              <ProductVideoPlayer
                key={currentMedia.src}
                src={currentMedia.src}
                className="h-full w-full"
                videoClassName="h-full w-full bg-[#E5E5E5] object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={PRODUCT_PLACEHOLDER}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}

            <button
              type="button"
              onClick={openLightbox}
              className="absolute right-3 top-3 z-10 rounded-full bg-white/95 p-2 shadow-md hover:bg-white"
              aria-label="Open full gallery"
            >
              <svg className="h-5 w-5 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                />
              </svg>
            </button>

            {hasMultiple ? (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-md hover:bg-white"
                  aria-label="Previous"
                >
                  <svg className="h-5 w-5 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-md hover:bg-white"
                  aria-label="Next"
                >
                  <svg className="h-5 w-5 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <ProductMediaLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        productName={productName}
        mediaItems={mediaItems}
        initialIndex={mediaIndex}
        productModel={productModel}
        categoryTitle={categoryTitle}
      />
    </div>
  );
}

function ThumbButton({
  item,
  isActive,
  productName,
  onSelect,
  isVideo,
  compact,
}: {
  item: ProductMediaItem;
  isActive: boolean;
  productName: string;
  onSelect: () => void;
  isVideo?: boolean;
  compact?: boolean;
}) {
  const video = isVideo || item.kind === 'video';
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative shrink-0 overflow-hidden rounded-lg border-2 bg-[#E5E5E5] transition-all ${
        isActive ? 'border-[#E36630]' : 'border-gray-200 hover:border-gray-300'
      } ${compact ? 'h-[72px] w-[72px]' : 'aspect-square w-full'}`}
    >
      {video ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloudinaryVideoThumbnail(item.src)}
            alt={`${productName} video`}
            className="h-full w-full object-cover"
            onError={(e) => {
              if (!e.currentTarget.src.includes(PRODUCT_PLACEHOLDER)) {
                e.currentTarget.src = PRODUCT_PLACEHOLDER;
              }
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/85 shadow">
              <svg className="ml-0.5 h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </div>
        </>
      ) : (
        <ProductMediaImage
          src={item.src}
          alt={`${productName} thumbnail`}
          fill
          className="object-cover"
          sizes="80px"
        />
      )}
    </button>
  );
}