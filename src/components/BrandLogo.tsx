import React from 'react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'h-7 w-7 rounded-[9px]',
  sm: 'h-8 w-8 rounded-[10px]',
  md: 'h-9 w-9 rounded-[11px]',
  lg: 'h-11 w-11 rounded-[14px]',
  xl: 'h-12 w-12 rounded-[15px]',
};

/**
 * Official PlanEFIcador brand mark: minimalist italic Charcoal (#2E2E2E) "P"
 * on Electric Lime (#C7FF2E) with dynamic forward motion slant.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', className = '' }) => {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden shadow-[0_1px_2px_rgba(15,15,15,0.12)] ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 512 512"
        fill="none"
        className="h-full w-full"
      >
        <rect width="512" height="512" fill="#C7FF2E" />
        <g transform="translate(248 256) skewX(-15) translate(-256 -256)">
          <path
            fill="#2E2E2E"
            fillRule="evenodd"
            clipRule="evenodd"
            d="M158 114H284C350 114 396 153 396 210C396 267 350 306 284 306H222V398H158V114ZM222 168V252H280C313 252 332 237 332 210C332 183 313 168 280 168H222Z"
          />
        </g>
      </svg>
    </span>
  );
};
