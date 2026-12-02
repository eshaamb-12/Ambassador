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

function splitIntoRows<T>(items: T[], rowCount: number): T[][] {
  if (rowCount < 1 || items.length === 0) return [items];
  const rows: T[][] = Array.from({ length: rowCount }, () => []);
  items.forEach((item, index) => {
    rows[index % rowCount].push(item);
  });
  return rows;
}

const logoRows = splitIntoRows(logos, LOGO_ROWS);

interface LogoCardProps {
  logo: { id: string; logo: string; name: string };
}

const LogoCard = ({ logo }: LogoCardProps) => (
  <div className="group flex shrink-0 items-center justify-center px-1 sm:px-1.5">
    <Image
      src={logo.logo}
      alt={logo.name}
      width={400}
      height={160}
      className="
        h-auto w-auto max-h-11 max-w-[6.5rem] object-contain object-center
        sm:max-h-12 sm:max-w-[7.5rem]
        md:max-h-14 md:max-w-[8.5rem]
        lg:max-h-16 lg:max-w-[9.5rem]
        transition-transform duration-300 group-hover:scale-[1.03]
      "
      sizes="(max-width: 1023px) 120px, 160px"
      draggable={false}
      onError={(e) => {
        (e.target as HTMLImageElement).src = `https://placehold.co/160x64/EBF0F4/0F4C69?text=${logo.id}`;
      }}
    />
  </div>
);

interface ClientLogosSliderProps {
  intro?: HomeClientLogosContent;
  /** `full` shows section heading; `strip` is heading + compact band (home default). */
  variant?: 'strip' | 'full';
}

const ClientLogosSlider = ({
  intro: introProp,
  variant = 'strip',
}: ClientLogosSliderProps) => {
  const intro = introProp ?? DEFAULT_HOME_PAGE_CONFIG.clientLogos;
  const compact = variant === 'strip';

  return (
    <section
      className={`border-[#0F4C69]/10 bg-[#EBF0F4] border-y ${
        compact ? 'py-6 sm:py-7 md:py-8' : 'py-8 sm:py-10 md:py-12 lg:py-14'
      }`}
    >
      <div className="container mx-auto px-4">
        {!compact ? (
          <div className="mb-6 text-center sm:mb-8 md:mb-10">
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

        <div className="mx-auto flex max-w-6xl flex-col gap-5 sm:gap-6 md:gap-7 lg:gap-8">
          {logoRows.map((row, rowIndex) => (
            <div
              key={`logo-row-${rowIndex}`}
              className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 sm:gap-x-7 sm:gap-y-4 md:gap-x-8 lg:gap-x-10"
            >
              {row.map((item) => (
                <LogoCard key={item.id} logo={item} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ClientLogosSlider;