'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import ProductVideoPlayer from '@/components/products/ProductVideoPlayer';
import {
  cloudinaryVideoThumbnail,
  normalizeMediaUrl,
  PRODUCT_PLACEHOLDER,
  type ProductMediaItem,
} from '@/utils/productMedia.util';

type MediaTab = 'images' | 'videos';

type ProductMediaLightboxProps = {
  open: boolean;
  onClose: () => void;
  productName: string;
  mediaItems: ProductMediaItem[];
  initialIndex: number;
  productModel?: string;
  categoryTitle?: string;
};

export default function ProductMediaLightbox({
  open,
  onClose,
  productName,
  mediaItems,
  initialIndex,
  productModel,
  categoryTitle,
}: ProductMediaLightboxProps) {
  const imageItems = useMemo(() => mediaItems.filter((m) => m.kind === 'image'), [mediaItems]);
  const videoItems = useMemo(() => mediaItems.filter((m) => m.kind === 'video'), [mediaItems]);

  const initialItem = mediaItems[initialIndex] ?? mediaItems[0];
  const initialTab: MediaTab =
    initialItem?.kind === 'video' && videoItems.length > 0 ? 'videos' : 'images';

  const [tab, setTab] = useState<MediaTab>(initialTab);
  const [indexInTab, setIndexInTab] = useState(0);

  const tabItems = tab === 'videos' ? videoItems : imageItems;
  const current = tabItems[indexInTab] ?? tabItems[0];

  const syncFromGlobalIndex = useCallback(
    (globalIndex: number) => {
      const item = mediaItems[globalIndex];
      if (!item) return;
      if (item.kind === 'video' && videoItems.length > 0) {
        setTab('videos');
        const i = videoItems.findIndex((v) => v.index === item.index);
        setIndexInTab(i >= 0 ? i : 0);
      } else {
        setTab('images');
        const i = imageItems.findIndex((v) => v.index === item.index);
        setIndexInTab(i >= 0 ? i : 0);
      }
    },
    [imageItems, mediaItems, videoItems],
  );

  useEffect(() => {
    if (!open) return;
    syncFromGlobalIndex(initialIndex);
  }, [open, initialIndex, syncFromGlobalIndex]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        setIndexInTab((i) => (i - 1 + tabItems.length) % tabItems.length);
      }
      if (e.key === 'ArrowRight') {
        setIndexInTab((i) => (i + 1) % tabItems.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, tabItems.length]);

  useEffect(() => {
    if (indexInTab >= tabItems.length) setIndexInTab(0);
  }, [tab, tabItems.length, indexInTab]);

  if (!open || mediaItems.length === 0) return null;

  const showImagesTab = imageItems.length > 0;
  const showVideosTab = videoItems.length > 0;
  const hasThumbs = tabItems.length > 0;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-0 sm:p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} media gallery`}
      onClick={onClose}
    >
      <div
        className="flex h-[100dvh] w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl sm:h-[min(92vh,880px)] sm:rounded-md"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-5 sm:gap-8">
            {showVideosTab ? (
              <TabButton
                active={tab === 'videos'}
                onClick={() => {
                  setTab('videos');
                  setIndexInTab(0);
                }}
              >
                VIDEOS
              </TabButton>
            ) : null}
            {showImagesTab ? (
              <TabButton
                active={tab === 'images'}
                onClick={() => {
                  setTab('images');
                  setIndexInTab(0);
                }}
              >
                IMAGES
              </TabButton>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            aria-label="Close gallery"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <h2 className="sr-only">{productName}</h2>

          <LightboxMain
            productName={productName}
            current={current}
            tabItems={tabItems}
            indexInTab={indexInTab}
            setIndexInTab={setIndexInTab}
            showDesktopNav={!hasThumbs || tabItems.length === 1}
          />

          {hasThumbs ? (
            <aside className="flex max-h-[38vh] min-h-0 shrink-0 flex-col border-t border-gray-200 md:max-h-none md:w-[min(100%,300px)] md:border-l md:border-t-0 lg:w-[320px]">
              <div className="shrink-0 border-b border-gray-100 px-4 py-3">
                <p className="line-clamp-3 text-sm font-medium leading-snug text-gray-900">{productName}</p>
                {(productModel || categoryTitle) && (
                  <div className="mt-2 space-y-0.5 text-xs text-gray-600">
                    {productModel ? (
                      <p>
                        <span className="font-semibold text-gray-800">Model: </span>
                        {productModel}
                      </p>
                    ) : null}
                    {categoryTitle ? (
                      <p>
                        <span className="font-semibold text-gray-800">Category: </span>
                        {categoryTitle}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
              <div
                className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
                aria-label={tab === 'videos' ? 'Video thumbnails' : 'Image thumbnails'}
              >
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-2 md:gap-2.5">
                  {tabItems.map((item, i) => (
                    <GridThumb
                      key={`${item.kind}-${item.src}-${i}`}
                      item={item}
                      productName={productName}
                      isActive={i === indexInTab}
                      onSelect={() => setIndexInTab(i)}
                    />
                  ))}
                </div>
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-xs font-bold tracking-wider sm:text-sm ${
        active
          ? 'border-b-2 border-gray-900 pb-1 text-gray-900'
          : 'border-b-2 border-transparent pb-1 text-gray-500 hover:text-gray-800'
      }`}
    >
      {children}
    </button>
  );
}

function LightboxMain({
  productName,
  current,
  tabItems,
  indexInTab,
  setIndexInTab,
  showDesktopNav,
}: {
  productName: string;
  current: ProductMediaItem | undefined;
  tabItems: ProductMediaItem[];
  indexInTab: number;
  setIndexInTab: React.Dispatch<React.SetStateAction<number>>;
  showDesktopNav: boolean;
}) {
  const hasMultiple = tabItems.length > 1;
  const goPrev = () => setIndexInTab((i) => (i - 1 + tabItems.length) % tabItems.length);
  const goNext = () => setIndexInTab((i) => (i + 1) % tabItems.length);

  const imageSrc =
    current?.kind === 'image'
      ? normalizeMediaUrl(current.src) ?? PRODUCT_PLACEHOLDER
      : PRODUCT_PLACEHOLDER;

  const navBtn =
    'absolute top-1/2 z-10 -translate-y-1/2 rounded-full border border-gray-200 bg-white p-2 shadow-md hover:bg-gray-50';

  return (
    <div className="relative flex min-h-[45vh] min-w-0 flex-1 items-center justify-center bg-white p-4 sm:p-6 md:min-h-0">
      {!current ? (
        <p className="text-sm text-gray-500">No media in this tab.</p>
      ) : current.kind === 'image' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={imageSrc}
          src={imageSrc}
          alt={productName}
          className="max-h-[min(58vh,720px)] w-full max-w-full object-contain object-center md:max-h-[min(72vh,760px)]"
          onError={(e) => {
            if (e.currentTarget.src !== PRODUCT_PLACEHOLDER) {
              e.currentTarget.src = PRODUCT_PLACEHOLDER;
            }
          }}
        />
      ) : (
        <LightboxVideo key={current.src} src={current.src} />
      )}

      {hasMultiple ? (
        <>
          <button
            type="button"
            onClick={goPrev}
            className={`${navBtn} left-2 md:left-4 ${showDesktopNav ? '' : 'md:hidden'}`}
            aria-label="Previous"
          >
            <svg className="h-5 w-5 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={goNext}
            className={`${navBtn} right-2 md:right-4 ${showDesktopNav ? '' : 'md:hidden'}`}
            aria-label="Next"
          >
            <svg className="h-5 w-5 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-black/50 px-2 py-0.5 text-xs text-white md:hidden">
            {indexInTab + 1} / {tabItems.length}
          </div>
        </>
      ) : null}
    </div>
  );
}

function LightboxVideo({ src }: { src: string }) {
  return (
    <div className="h-full w-full max-h-[min(58vh,640px)] max-w-4xl md:max-h-[min(72vh,680px)]">
      <ProductVideoPlayer
        src={src}
        className="h-full w-full"
        videoClassName="h-full w-full max-h-[min(72vh,680px)] bg-black object-contain"
      />
    </div>
  );
}

function GridThumb({
  item,
  productName,
  isActive,
  onSelect,
}: {
  item: ProductMediaItem;
  productName: string;
  isActive: boolean;
  onSelect: () => void;
}) {
  const isVideo = item.kind === 'video';
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative aspect-square w-full overflow-hidden rounded-sm border bg-gray-50 transition-all ${
        isActive
          ? 'border-gray-900 ring-1 ring-gray-900/30'
          : 'border-gray-200 hover:border-gray-400'
      }`}
    >
      {isVideo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloudinaryVideoThumbnail(item.src)}
            alt=""
            className="h-full w-full object-cover"
            onError={(e) => {
              if (e.currentTarget.src !== PRODUCT_PLACEHOLDER) e.currentTarget.src = PRODUCT_PLACEHOLDER;
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 shadow">
              <svg className="ml-0.5 h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </div>
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={normalizeMediaUrl(item.src) ?? PRODUCT_PLACEHOLDER}
          alt={`${productName} thumbnail`}
          className="h-full w-full object-contain p-0.5"
          onError={(e) => {
            if (e.currentTarget.src !== PRODUCT_PLACEHOLDER) {
              e.currentTarget.src = PRODUCT_PLACEHOLDER;
            }
          }}
        />
      )}
    </button>
  );
}