'use client';

import React from 'react';
import { cn } from '@/lib/cn';

/**
 * Original geometric map-pin + S-curve emblem styled for the Swiggy Hackathon
 * integration concept (not an official Swiggy trademark asset).
 */
export const SwiggyConceptMark: React.FC<{
  size?: number;
  inverted?: boolean;
  className?: string;
}> = ({ size = 38, inverted = false, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <rect
      x="1"
      y="1"
      width="38"
      height="38"
      rx="11"
      fill={inverted ? '#FFFFFF' : '#FC8019'}
    />
    <path
      d="M20 7.5C14.8 7.5 11 11.4 11 16.4C11 22.8 18.8 30.8 20 32.1C21.2 30.8 29 22.8 29 16.4C29 11.4 25.2 7.5 20 7.5Z"
      fill={inverted ? '#FC8019' : '#FFFFFF'}
    />
    <path
      d="M23.5 13.8H17.8C16.3 13.8 15.2 14.8 15.2 16.1C15.2 17.5 16.3 18.4 17.8 18.4H21.9C23.5 18.4 24.6 19.3 24.6 20.8C24.6 22.2 23.5 23.2 21.8 23.2H16.2"
      stroke={inverted ? '#FFFFFF' : '#FC8019'}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

export const StorefrontDisclaimer: React.FC<{ className?: string }> = ({ className }) => (
  <p
    className={cn(
      'text-[11px] leading-relaxed text-[#686b78] dark:text-[#9a9da8]',
      className,
    )}
  >
    Hackathon concept prototype demonstrating CampusPulse integrated inside a Swiggy-inspired storefront. Not affiliated with, endorsed by, or connected to live Swiggy services. All payments, vendor bids, orders, delivery updates, and Instamart checkouts are simulated.
  </p>
);
