/**
 * The participation certificate's designs. A style is the artwork's layout and
 * typography; its accent colour still comes from the league's card template
 * (templates.ts), so any style works with any template. Each id has a renderer
 * in `leagues/[id]/certificate/[playerId]/certificate.tsx`, and the compiler
 * holds the two lists together. Ids are stored on leagues: never rename one.
 *
 * Every style is printed on light paper on purpose — certificates get framed
 * and run through home inkjets, where a dark full bleed is wrong for both.
 */
export const CERTIFICATE_STYLES = [
  { id: 'classic',  name: 'Classic',  description: 'Double frame, centred crest' },
  { id: 'heritage', name: 'Heritage', description: 'Serif lettering, ornate corners' },
  { id: 'modern',   name: 'Modern',   description: 'Bold side band, clean type' },
  { id: 'stadium',  name: 'Stadium',  description: 'Sporty stripes, condensed caps' },
  { id: 'minimal',  name: 'Minimal',  description: 'Quiet, airy and understated' },
] as const;

export type CertificateStyleId = (typeof CERTIFICATE_STYLES)[number]['id'];

export const DEFAULT_CERTIFICATE_STYLE_ID: CertificateStyleId = 'classic';

export function isCertificateStyleId(value: unknown): value is CertificateStyleId {
  return CERTIFICATE_STYLES.some((s) => s.id === value);
}

/** A stored or requested value as a usable style; anything unknown is the default. */
export function toCertificateStyleId(value: unknown): CertificateStyleId {
  return isCertificateStyleId(value) ? value : DEFAULT_CERTIFICATE_STYLE_ID;
}
