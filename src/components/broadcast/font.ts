import { Saira } from 'next/font/google';

/**
 * The broadcast display face, on the landing and the Teams screen. Its squared
 * curves are those of match graphics, and the width axis lets it run narrow, so
 * headlines stay strong without taking over the page. In its own file so a
 * screen can use it without preloading the serif in fonts.ts.
 */
export const displayBroadcast = Saira({
  axes: ['wdth'],
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});
