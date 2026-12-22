import { Lilita_One, Nunito } from 'next/font/google';

/**
 * The rewards page's game look: a chunky display face for numbers and titles,
 * and a rounded body face. In their own file, like the broadcast face, so only
 * this route preloads them.
 */
export const rewardsDisplay = Lilita_One({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-rw-display',
  display: 'swap',
});

export const rewardsBody = Nunito({
  subsets: ['latin'],
  variable: '--font-rw-body',
  display: 'swap',
});

/** Both variables — put on the page root and on anything portalled out of it. */
export const REWARDS_FONTS = `${rewardsDisplay.variable} ${rewardsBody.variable}`;
