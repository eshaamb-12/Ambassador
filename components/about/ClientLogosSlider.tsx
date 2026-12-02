'use client';

import Image from 'next/image';
import { DEFAULT_HOME_PAGE_CONFIG } from '@/lib/homePage.defaults';
import type { HomeClientLogosContent } from '@/lib/sitePages.types';
import {
  homeSectionDescriptionLight,
  homeSectionEyebrowLight,
  homeSectionTitleLight,
} from '@/lib/homeSectionTypography';

/**
 * Client logos — edit this list to swap images or reorder.
 * Paths are under `/public` (leading `/` in URL).
 */
const CLIENT_LOGO_IMAGES: string[] = [
  '/Images/SizeUpdated/Avari-Xpress.png',
  '/Images/SizeUpdated/BABA-BAKERS.png',
  '/Images/SizeUpdated/Baked.png',
  '/Images/SizeUpdated/Bamboo-Union.png',
  '/Images/SizeUpdated/Brim.png',
  '/Images/SizeUpdated/Burger-Lab-Logo.png',
  '/Images/SizeUpdated/Cafe-Aylanto.png',
  '/Images/SizeUpdated/Cafe-Brie.png',
  '/Images/SizeUpdated/CarreFour.png',
  '/Images/SizeUpdated/Cheezious-Logo.png',
  '/Images/SizeUpdated/CN.png',
  '/Images/SizeUpdated/CoThm-College.png',
  '/Images/SizeUpdated/Crave-Kitchen.png',
  '/Images/SizeUpdated/DAHLIA.png',
  '/Images/SizeUpdated/DAN-And-DAN.png',
  '/Images/SizeUpdated/Dominos.png',
  '/Images/SizeUpdated/DOUBLESHOT.png',
  '/Images/SizeUpdated/Drip.png',
  '/Images/SizeUpdated/English-Tea-House.png',
  '/Images/SizeUpdated/FRED.png',
  '/Images/SizeUpdated/Fuoco.png',
  '/Images/SizeUpdated/Howdy.png',
  '/Images/SizeUpdated/Jalal-Sons.png',
  '/Images/SizeUpdated/Johnny-Jugnu.png',
  '/Images/SizeUpdated/Khan-baba.png',
  '/Images/SizeUpdated/KITE.png',
  '/Images/SizeUpdated/LUMS-UNI.png',
  '/Images/SizeUpdated/MANDARIN-ORIENTAL.png',
  '/Images/SizeUpdated/MarriottHotel.png',
  '/Images/SizeUpdated/Nisa-Sultan.png',
  '/Images/SizeUpdated/Pc-Hotel.png',
  '/Images/SizeUpdated/Poly-MATH.png',
  '/Images/SizeUpdated/Pop-Up-Kitchen.png',
  '/Images/SizeUpdated/Rina-Kitchen.png',
  '/Images/SizeUpdated/Salt-Logo.png',
  '/Images/SizeUpdated/Sarpinos.png',
  '/Images/SizeUpdated/Sashas.png',
  '/Images/SizeUpdated/Serena-Hotel.png',
  '/Images/SizeUpdated/Steak-Away.png',
  '/Images/SizeUpdated/Subway.png',
  '/Images/SizeUpdated/Suleman-Logo.png',
  '/Images/SizeUpdated/Sumo.png',
  '/Images/SizeUpdated/Tariq-Sweets.png',
  '/Images/SizeUpdated/The-Cakery.png',
  '/Images/SizeUpdated/The-Coffee-Bean.png',
  '/Images/SizeUpdated/Third-Culture.png',
  '/Images/SizeUpdated/TLT.png',
];

const LOGO_ROWS = 3;

const logos = CLIENT_LOGO_IMAGES.map((logo, i) => ({
  id: String(i + 1),
  logo,
  name: logo.replace(/^.*\//, '').replace(/\.[^.]+$/, '').replace(/-/g, ' '),
}));

/** Split logos into exactly `rowCount` consecutive chunks (3 equal rows, no wrap rows). */
function splitIntoEqualRows<T>(items: T[], rowCount: number): T[][] {
  if (rowCount < 1 || items.length === 0) return [];
  const perRow = Math.ceil(items.length / rowCount);
  const rows: T[][] = [];
  for (let r = 0; r < rowCount; r++) {
    const chunk = items.slice(r * perRow, (r + 1) * perRow);
    if (chunk.length) rows.push(chunk);
  }
  return rows;
}

const logoRows = splitIntoEqualRows(logos, LOGO_ROWS);

interface LogoCardProps {
  logo: { id: string; logo: string; name: string };
}

const LogoCard = ({ logo }: LogoCardProps) => (
  <div className="flex min-w-0 flex-1 items-center justify-center px-0.5 sm:px-1">
    <Image
      src={logo.logo}
      alt={logo.name}
      width={400}
      height={160}
      className="
        h-auto w-full max-h-11 max-w-[6rem] object-contain object-center
        sm:max-h-14 sm:max-w-[7.5rem]
        md:max-h-16 md:max-w-[9rem]
        lg:max-h-[4.25rem] lg:max-w-[10.5rem]
        xl:max-h-20 xl:max-w-[12rem]
        transition-transform duration-300 hover:scale-[1.04]
      "
      sizes="(max-width: 640px) 96px, (max-width: 1024px) 144px, 192px"
      draggable={false}
      onError={(e) => {
        (e.target as HTMLImageElement).src = `https://placehold.co/160x64/EBF0F4/0F4C69?text=${logo.id}`;
      }}
    />
  </div>
);

interface ClientLogosSliderProps {
  intro?: HomeClientLogosContent;
  variant?: 'strip' | 'full';
}

const ClientLogosSlider = ({
  intro: introProp,
  variant = 'strip',
}: ClientLogosSliderProps) => {
  const intro = introProp ?? DEFAULT_HOME_PAGE_CONFIG.clientLogos;
  const showIntro = variant === 'full';

  return (
    <section className="w-full border-y border-gray-100 bg-white py-8 sm:py-10 md:py-12 lg:py-14">
      {showIntro ? (
        <div className="container mx-auto mb-6 px-4 text-center sm:mb-8 md:mb-10">
          <span className={`mb-3 inline-flex items-center gap-1.5 sm:mb-4 sm:gap-2 ${homeSectionEyebrowLight}`}>
            <span className="h-px w-6 bg-[#0F4C69] sm:w-8" />
            {intro.eyebrow}
            <span className="h-px w-6 bg-[#0F4C69] sm:w-8" />
          </span>
          <h2 className={`mb-3 sm:mb-4 ${homeSectionTitleLight}`}>
            {intro.title} <span className="text-[#E36630]">{intro.titleHighlight}</span>
          </h2>
          <p className={`mx-auto max-w-2xl px-1 ${homeSectionDescriptionLight}`}>{intro.description}</p>
          <div className="mx-auto mt-4 h-1 w-12 rounded-full bg-[#E36630] sm:mt-5 sm:w-16" />
        </div>
      ) : null}

      <div className="flex w-full flex-col gap-6 sm:gap-8 md:gap-10 lg:gap-12">
        {logoRows.map((row, rowIndex) => (
          <div
            key={`logo-row-${rowIndex}`}
            className="w-full overflow-x-auto px-3 [-ms-overflow-style:none] [scrollbar-width:none] sm:overflow-visible sm:px-6 md:px-10 lg:px-14 xl:px-16 [&::-webkit-scrollbar]:hidden"
          >
            <div className="mx-auto flex w-full min-w-[640px] max-w-[100rem] flex-nowrap items-center justify-between gap-2 sm:min-w-0 sm:gap-3 md:gap-4 lg:gap-5">
              {row.map((item) => (
                <LogoCard key={item.id} logo={item} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ClientLogosSlider;