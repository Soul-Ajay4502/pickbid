// X/Twitter shares the same branded card as Open Graph. Route segment config
// can't be re-exported, so it is repeated here.
export const runtime = 'nodejs';
export const revalidate = 3600;
export { default, alt, size, contentType } from './opengraph-image';
