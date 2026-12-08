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
  <div className="flex w-full min-w-0 items-center justify-center px-0.5 sm:px-1">
    <div
      className="
        relative h-12 w-full max-w-[5.75rem]
        sm:h-14 sm:max-w-[6.75rem]
        md:h-16 md:max-w-[8rem]
        lg:h-[4.75rem] lg:max-w-[9.5rem]
        xl:h-[5.75rem] xl:max-w-[11.5rem]
        2xl:h-24 2xl:max-w-[13rem]
      "
    >
      <Image
        src={logo.logo}
        alt={logo.name}
        fill
        className="object-contain object-center p-0.5 transition-transform duration-300 hover:scale-[1.05]"
        sizes="(max-width: 768px) 88px, (max-width: 1280px) 120px, 160px"
        draggable={false}
        onError={(e) => {
          (e.target as HTMLImageElement).src = `https://placehold.co/160x64/FFFFFF/0F4C69?text=${logo.id}`;
        }}
      />
    </div>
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

      <div className="flex w-full flex-col gap-7 sm:gap-9 md:gap-11 lg:gap-14">
        {logoRows.map((row, rowIndex) => (
          <div
            key={`logo-row-${rowIndex}`}
            className="w-full overflow-x-auto px-3 [-ms-overflow-style:none] [scrollbar-width:none] sm:overflow-visible sm:px-6 md:px-10 lg:px-12 xl:px-14 2xl:px-16 [&::-webkit-scrollbar]:hidden"
          >
            <div
              className="mx-auto grid w-full max-w-[112rem] items-center gap-x-1.5 sm:gap-x-2 md:gap-x-3 lg:gap-x-4"
              style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}
            >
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