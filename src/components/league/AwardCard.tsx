'use client';

import { useRef, type PointerEvent, type ReactNode } from 'react';
import {
  motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform,
} from 'motion/react';
import Link from 'next/link';
import { Crown, Flame, Medal, Shield, Sparkles, Target, Trophy } from 'lucide-react';
import { awardTone, type AwardTone } from '@/lib/awardTheme';
import { cloudinaryImage, cn } from '@/lib/utils';
import type { LeagueAward } from '@/lib/types';

/** The live name when the award is linked, else the name saved with it. Empty = not announced yet. */
export function awardRecipient(award: LeagueAward): string {
  return award.player?.name ?? award.team?.name ?? award.recipientName;
}

/** What to print under the name: a player's team, or that a team award went to the whole side. */
export function awardSubline(award: LeagueAward): { text: string; color: string | null } | null {
  if (award.player?.teamName) return { text: award.player.teamName, color: award.player.teamColor };
  if (award.team) return { text: 'Team award', color: award.team.colorHex };
  return null;
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
}

// Literal class strings, so Tailwind sees every one of them.
export interface ToneStyle {
  Icon: typeof Trophy;
  /** Card border and the tinted wash across its top. */
  border: string;
  wash: string;
  /** The blurred light behind the portrait. */
  glow: string;
  /** The title ribbon. */
  chip: string;
  /** The medallion badge on the portrait, and the fallback portrait fill. */
  metal: string;
  /** The oversized icon watermark. */
  mark: string;
  /** The metallic ring that turns slowly around the portrait. */
  halo: string;
  /** Colours of the sparks a celebrated award bursts with. */
  sparks: [string, string, string];
}

const TONES: Record<AwardTone, ToneStyle> = {
  gold: {
    Icon: Trophy,
    border: 'border-amber-400/45',
    wash: 'from-amber-400/25 via-amber-500/[0.07] to-transparent',
    glow: 'bg-amber-400/40',
    chip: 'bg-amber-400/15 text-amber-700 ring-amber-500/35 dark:text-amber-300',
    metal: 'from-yellow-200 via-amber-400 to-amber-700',
    mark: 'text-amber-500',
    halo: 'conic-gradient(#fef3c7, #f59e0b, #fffbeb, #b45309, #fcd34d, #fef3c7)',
    sparks: ['#fde68a', '#f59e0b', '#fffbeb'],
  },
  silver: {
    Icon: Medal,
    border: 'border-slate-400/45',
    wash: 'from-slate-300/25 via-slate-400/[0.07] to-transparent',
    glow: 'bg-slate-300/35',
    chip: 'bg-slate-400/15 text-slate-700 ring-slate-400/35 dark:text-slate-200',
    metal: 'from-white via-slate-300 to-slate-500',
    mark: 'text-slate-400',
    halo: 'conic-gradient(#f8fafc, #94a3b8, #ffffff, #64748b, #e2e8f0, #f8fafc)',
    sparks: ['#f8fafc', '#cbd5e1', '#94a3b8'],
  },
  bronze: {
    Icon: Medal,
    border: 'border-orange-700/45',
    wash: 'from-orange-600/25 via-orange-800/[0.07] to-transparent',
    glow: 'bg-orange-600/35',
    chip: 'bg-orange-700/15 text-orange-800 ring-orange-700/35 dark:text-orange-300',
    metal: 'from-orange-200 via-orange-500 to-amber-900',
    mark: 'text-orange-600',
    halo: 'conic-gradient(#fed7aa, #c2410c, #ffedd5, #7c2d12, #fb923c, #fed7aa)',
    sparks: ['#fed7aa', '#ea580c', '#fdba74'],
  },
  mvp: {
    Icon: Crown,
    border: 'border-fuchsia-500/40',
    wash: 'from-fuchsia-500/20 via-pink-500/[0.06] to-transparent',
    glow: 'bg-fuchsia-500/35',
    chip: 'bg-fuchsia-500/15 text-fuchsia-700 ring-fuchsia-500/35 dark:text-fuchsia-300',
    metal: 'from-pink-200 via-fuchsia-500 to-purple-800',
    mark: 'text-fuchsia-500',
    halo: 'conic-gradient(#fbcfe8, #d946ef, #fdf4ff, #7e22ce, #f0abfc, #fbcfe8)',
    sparks: ['#f0abfc', '#d946ef', '#fde68a'],
  },
  batting: {
    Icon: Flame,
    border: 'border-orange-500/40',
    wash: 'from-orange-500/20 via-orange-500/[0.06] to-transparent',
    glow: 'bg-orange-500/35',
    chip: 'bg-orange-500/15 text-orange-700 ring-orange-500/35 dark:text-orange-300',
    metal: 'from-yellow-200 via-orange-500 to-red-700',
    mark: 'text-orange-500',
    halo: 'conic-gradient(#fef08a, #f97316, #fff7ed, #b91c1c, #fdba74, #fef08a)',
    sparks: ['#fef08a', '#f97316', '#fdba74'],
  },
  bowling: {
    Icon: Target,
    border: 'border-violet-500/40',
    wash: 'from-violet-500/20 via-violet-500/[0.06] to-transparent',
    glow: 'bg-violet-500/35',
    chip: 'bg-violet-500/15 text-violet-700 ring-violet-500/35 dark:text-violet-300',
    metal: 'from-violet-200 via-violet-500 to-indigo-800',
    mark: 'text-violet-500',
    halo: 'conic-gradient(#ddd6fe, #8b5cf6, #f5f3ff, #3730a3, #c4b5fd, #ddd6fe)',
    sparks: ['#ddd6fe', '#8b5cf6', '#c4b5fd'],
  },
  fielding: {
    Icon: Shield,
    border: 'border-cyan-500/40',
    wash: 'from-cyan-500/20 via-cyan-500/[0.06] to-transparent',
    glow: 'bg-cyan-500/35',
    chip: 'bg-cyan-500/15 text-cyan-700 ring-cyan-500/35 dark:text-cyan-300',
    metal: 'from-cyan-100 via-cyan-500 to-teal-800',
    mark: 'text-cyan-500',
    halo: 'conic-gradient(#cffafe, #06b6d4, #ecfeff, #115e59, #67e8f9, #cffafe)',
    sparks: ['#cffafe', '#06b6d4', '#67e8f9'],
  },
  honour: {
    Icon: Sparkles,
    border: 'border-emerald-500/40',
    wash: 'from-emerald-500/20 via-emerald-500/[0.06] to-transparent',
    glow: 'bg-emerald-500/35',
    chip: 'bg-emerald-500/15 text-emerald-700 ring-emerald-500/35 dark:text-emerald-300',
    metal: 'from-emerald-100 via-emerald-500 to-teal-800',
    mark: 'text-emerald-500',
    halo: 'conic-gradient(#d1fae5, #10b981, #ecfdf5, #115e59, #6ee7b7, #d1fae5)',
    sparks: ['#d1fae5', '#10b981', '#6ee7b7'],
  },
};

/** Only the headline honours burst into sparks — on every card it would stop meaning anything. */
const CELEBRATED: ReadonlySet<AwardTone> = new Set(['gold', 'mvp']);

/** A 3px ring cut out of the conic gradient, so only the halo's edge shows. */
const HALO_MASK = 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))';

/** Physical motion (tilt, the pointer's glare) settles on a spring, since a pointer interrupts it constantly. */
const POINTER_SPRING = { stiffness: 220, damping: 22, mass: 0.6 };

// Spark directions are fixed, not random: render must stay pure, and a burst
// that looks the same on every visit reads as designed rather than glitchy.
const SPARKS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2) * 0.22;
  const distance = 0.75 + (i % 3) * 0.22;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, size: 4 + (i % 3) * 2, delay: (i % 4) * 0.04 };
});

export function awardToneStyle(title: string): ToneStyle {
  return TONES[awardTone(title)];
}

/** A one-off burst of sparks from the portrait's centre, the first time the card scrolls into view. */
function SparkBurst({ tone, size }: { tone: ToneStyle; size: number }) {
  return (
    <span aria-hidden className="absolute inset-0 pointer-events-none">
      {SPARKS.map((s, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: s.size, height: s.size, marginLeft: -s.size / 2, marginTop: -s.size / 2,
            background: tone.sparks[i % 3], boxShadow: `0 0 8px ${tone.sparks[i % 3]}`,
          }}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
          whileInView={{
            opacity: [0, 1, 0],
            x: [0, s.x * size],
            y: [0, s.y * size],
            scale: [0.3, 1.1, 0.4],
          }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 1.1, delay: 0.45 + s.delay, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </span>
  );
}

/**
 * A team's logo as a crest: the logo fills a glossy face inside a rim, the
 * way a photo fills a player's portrait. The rim and outer shadow come from
 * the caller.
 */
function CrestFace({ logoUrl, px, className }: { logoUrl: string; px: number; className?: string }) {
  return (
    <span className={cn('absolute rounded-full bg-white overflow-hidden', className)}>
      <span className="absolute inset-0 bg-center bg-no-repeat bg-cover"
        style={{ backgroundImage: `url("${cloudinaryImage(logoUrl, { w: px, h: px })}")` }} />
      <span aria-hidden className="absolute inset-x-[10%] top-0 h-[38%] rounded-b-full bg-linear-to-b from-white/35 to-transparent" />
      <span aria-hidden className="absolute inset-0 rounded-full" style={{ boxShadow: 'inset 0 -4px 10px rgb(0 0 0 / 0.18), inset 0 0 0 1px rgb(0 0 0 / 0.08)' }} />
    </span>
  );
}

/** The recipient's round portrait inside a turning metallic halo, with the award's medallion pinned to it. */
export function AwardPortrait({ award, tone, size, celebrate = CELEBRATED.has(awardTone(award.title)) }: {
  award: LeagueAward; tone: ToneStyle; size: number; celebrate?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const name = awardRecipient(award);
  const photo = award.player?.photo;
  // A team award shows its crest; a player award keeps the player's face
  const logo = !award.player ? award.team?.logoUrl : undefined;
  const badge = Math.round(size * 0.36);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div aria-hidden className={cn('absolute -inset-3 rounded-full blur-2xl opacity-70', tone.glow)} />
      {name && (
        <motion.span
          aria-hidden
          className="absolute -inset-[6px] rounded-full"
          style={{ background: tone.halo, WebkitMask: HALO_MASK, mask: HALO_MASK }}
          initial={{ transform: 'rotate(0deg)' }}
          animate={reduceMotion ? undefined : { transform: 'rotate(360deg)' }}
          transition={{ duration: 7, ease: 'linear', repeat: Infinity }}
        />
      )}
      {celebrate && name && !reduceMotion && <SparkBurst tone={tone} size={size} />}
      {name ? (
        <div
          className={cn(
            'relative w-full h-full rounded-full overflow-hidden flex items-center justify-center font-black text-white shadow-xl',
            !award.team && 'bg-linear-to-br',
            !award.team && tone.metal,
          )}
          style={{
            fontSize: size * 0.32,
            ...(award.team ? { background: `linear-gradient(145deg, ${award.team.colorHex}, color-mix(in oklch, ${award.team.colorHex} 55%, black))` } : {}),
          }}
        >
          {logo ? (
            // The team's colour stays on as the crest's rim
            <CrestFace logoUrl={logo} px={size * 2} className="inset-[8%]" />
          ) : (
            <span className="drop-shadow-sm">{initials(name)}</span>
          )}
          {photo && (
            <span className="absolute inset-0 bg-cover bg-top"
              style={{ backgroundImage: `url("${cloudinaryImage(photo, { w: size * 2, h: size * 2 })}")` }} />
          )}
        </div>
      ) : (
        <div className="relative w-full h-full rounded-full border-2 border-dashed border-muted-foreground/40 bg-muted/60 flex items-center justify-center text-muted-foreground font-black"
          style={{ fontSize: size * 0.36 }}>
          ?
        </div>
      )}
      <motion.span
        className={cn(
          'absolute -bottom-0.5 -right-0.5 rounded-full bg-linear-to-br flex items-center justify-center text-white shadow-lg ring-2 ring-card',
          tone.metal,
        )}
        style={{ width: badge, height: badge }}
        initial={{ scale: 0, rotate: -60 }}
        whileInView={{ scale: 1, rotate: 0 }}
        viewport={{ once: true }}
        transition={{ type: 'spring', bounce: 0.55, visualDuration: 0.5, delay: 0.3 }}
      >
        <tone.Icon style={{ width: badge * 0.55, height: badge * 0.55 }} className="drop-shadow" />
      </motion.span>
    </div>
  );
}

/**
 * Pointer-driven 3D tilt, glare and watermark parallax. Everything runs on
 * motion values, so a moving pointer never re-renders the card. Mouse and pen
 * only — a finger dragging across a card is scrolling, not inspecting it.
 */
function useTilt(maxDegrees: number) {
  const reduceMotion = useReducedMotion();
  const rect = useRef<DOMRect | null>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const hover = useMotionValue(0);
  const sx = useSpring(px, POINTER_SPRING);
  const sy = useSpring(py, POINTER_SPRING);
  const glareOpacity = useSpring(hover, POINTER_SPRING);
  const rotateY = useTransform(sx, [0, 1], [-maxDegrees, maxDegrees]);
  const rotateX = useTransform(sy, [0, 1], [maxDegrees, -maxDegrees]);
  const markX = useTransform(sx, [0, 1], [14, -14]);
  const markY = useTransform(sy, [0, 1], [14, -14]);
  const glareX = useTransform(sx, [0, 1], ['0%', '100%']);
  const glareY = useTransform(sy, [0, 1], ['0%', '100%']);
  const glare = useMotionTemplate`radial-gradient(420px circle at ${glareX} ${glareY}, rgb(255 255 255 / 0.16), transparent 45%)`;

  const handlers = reduceMotion ? {} : {
    onPointerEnter(e: PointerEvent<HTMLElement>) {
      if (e.pointerType === 'touch') return;
      // Measured once per visit, not per move: reading layout on every
      // pointermove would force a reflow each frame.
      rect.current = e.currentTarget.getBoundingClientRect();
      hover.set(1);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const r = rect.current;
      if (!r || e.pointerType === 'touch') return;
      px.set((e.clientX - r.left) / r.width);
      py.set((e.clientY - r.top) / r.height);
    },
    onPointerLeave() {
      rect.current = null;
      px.set(0.5);
      py.set(0.5);
      hover.set(0);
    },
  };
  return { rotateX, rotateY, markX, markY, glare, glareOpacity, handlers };
}

interface AwardCardProps {
  award: LeagueAward;
  /** Small controls pinned to the top-right corner — share, the organizer menu. */
  corner?: ReactNode;
  /** A call to action under the text, such as "Announce winner". */
  cta?: ReactNode;
  /** Makes the whole card a link (the overview's preview opens the full board). */
  href?: string;
  /** Pulses a ring round the card — the award a link just jumped to. */
  highlight?: boolean;
  className?: string;
  /** Place in its list, which staggers the entrance. */
  index?: number;
  /** Play the scroll-in entrance. Off for a card re-mounted by a reorder, which glides instead. */
  reveal?: boolean;
  /** Shared-layout id, so a card glides to its new place when the order changes. */
  layoutId?: string;
}

/**
 * One award, drawn as a trophy card themed by its title — gold for winners,
 * silver and bronze for the podium, the cap colours for batting and bowling.
 * Shared by the awards page, its editor's live preview and the overview.
 *
 * The entrance animates transform only, never opacity: on the league overview
 * these cards are server-rendered above the fold, and Chrome doesn't count an
 * element towards LCP while its opacity is 0.
 */
// The diagonal top edge of the name panel, broadcast lower-third style.
const SLAB_CLIP = 'polygon(0 22px, 100% 0, 100% 100%, 0 100%)';
const STRIPE_CLIP = 'polygon(0 14px, 100% -8px, 100% 100%, 0 100%)';

export default function AwardCard({
  award, corner, cta, href, highlight, className, index = 0, reveal = true, layoutId,
}: AwardCardProps) {
  const tone = awardToneStyle(award.title);
  const name = awardRecipient(award);
  const photo = award.player?.photo;
  // The poster is painted in the winner's team colour; the award's own colour
  // stands in for a winner with no team, or an award not yet announced.
  const teamName = award.player?.teamName ?? null;
  const paint = award.player?.teamColor ?? award.team?.colorHex ?? tone.sparks[1];
  const celebrated = CELEBRATED.has(awardTone(award.title));
  const reduceMotion = useReducedMotion();
  const tilt = useTilt(7);

  return (
    <motion.div
      id={`award-${award.id}`}
      layoutId={layoutId}
      className={cn('relative scroll-mt-24', className)}
      initial={reveal ? { y: 32, scale: 0.94 } : false}
      whileInView={{ y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      exit={{ scale: 0.85, opacity: 0, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', bounce: 0.28, visualDuration: 0.6, delay: reveal ? Math.min(index, 8) * 0.07 : 0 }}
    >
      <motion.article
        {...tilt.handlers}
        style={{ rotateX: tilt.rotateX, rotateY: tilt.rotateY, transformPerspective: 900 }}
        whileHover={{ y: -6 }}
        transition={{ type: 'spring', bounce: 0.3, visualDuration: 0.35 }}
        className="group relative h-full flex flex-col overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-black/10 transition-shadow duration-300 hover:shadow-2xl"
      >
        {/* Poster: team colour, diagonal light bands and a halftone, with the winner cut out on top */}
        <div className="relative aspect-[4/3.7] overflow-hidden"
          style={{ background: `linear-gradient(155deg, ${paint} 0%, color-mix(in oklab, ${paint} 62%, black) 100%)` }}>
          <div aria-hidden className="absolute -left-1/4 top-[8%] h-[34%] w-[150%] -rotate-[18deg] bg-white/15" />
          <div aria-hidden className={cn('absolute -left-1/4 top-[46%] h-[9%] w-[150%] -rotate-[18deg] bg-linear-to-r opacity-80', tone.metal)} />
          <div aria-hidden className="absolute inset-0 opacity-40 [background-image:radial-gradient(rgb(255_255_255/0.35)_1.2px,transparent_1.6px)] [background-size:9px_9px] [mask-image:linear-gradient(135deg,black,transparent_60%)]" />
          <motion.span aria-hidden style={{ x: tilt.markX, y: tilt.markY }}
            className="absolute pointer-events-none -right-8 top-6 w-40 h-40">
            <tone.Icon className="w-full h-full rotate-12 text-white opacity-[0.14]" />
          </motion.span>

          {!name ? (
            <div className="absolute inset-0 flex items-center justify-center pb-6">
              <span className="text-[7rem] leading-none font-black italic text-white/85 drop-shadow-[0_6px_0_rgb(0_0_0/0.18)]">?</span>
            </div>
          ) : photo ? (
            <span
              className="absolute inset-x-0 top-0 bottom-0 bg-cover bg-[center_15%] origin-bottom transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              style={{ backgroundImage: `url("${cloudinaryImage(photo, { w: 720, h: 666 })}")` }}
            />
          ) : !award.player && award.team?.logoUrl ? (
            <>
              {/* The logo again, oversized and multiplied into the team colour: its white ground vanishes, the mark stays as a tint */}
              <span aria-hidden className="absolute -left-[14%] -bottom-[18%] w-[72%] aspect-square -rotate-12 bg-center bg-no-repeat bg-contain opacity-20 mix-blend-multiply"
                style={{ backgroundImage: `url("${cloudinaryImage(award.team.logoUrl, { w: 480, h: 480, mode: 'fit' })}")` }} />
              {/* Raised clear of the award tag along the poster's foot */}
              <div className="absolute inset-x-0 top-0 bottom-[28%] flex items-center justify-center">
                <span className="relative h-[86%] aspect-square transition-transform duration-700 ease-out group-hover:scale-105">
                  <span aria-hidden className="absolute -inset-[22%] rounded-full bg-white/30 blur-2xl" />
                  <span aria-hidden className="absolute -inset-[9%] rounded-full border border-white/35" />
                  <span className={cn('absolute inset-0 rounded-full bg-linear-to-br shadow-[0_22px_44px_-14px_rgb(0_0_0/0.6)]', tone.metal)}>
                    <CrestFace logoUrl={award.team.logoUrl} px={400} className="inset-[6%]" />
                  </span>
                </span>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center pb-8">
              <span className="font-black italic text-white text-7xl sm:text-8xl tracking-tighter drop-shadow-[0_6px_0_rgb(0_0_0/0.2)] transition-transform duration-700 group-hover:scale-110">
                {initials(name)}
              </span>
            </div>
          )}

          {/* Pointer glare, and the foil sweep: once on arrival for the headline honours, and on every hover */}
          <motion.div aria-hidden className="absolute inset-0 pointer-events-none"
            style={{ background: tilt.glare, opacity: tilt.glareOpacity }} />
          <motion.span aria-hidden
            className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/40 to-transparent pointer-events-none"
            initial={{ x: '-120%' }}
            whileInView={celebrated && !reduceMotion ? { x: '420%' } : undefined}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1.3, delay: 0.5, ease: [0.16, 1, 0.3, 1] }} />
          <div aria-hidden
            className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/25 to-transparent -translate-x-full group-hover:translate-x-[400%] transition-transform duration-1000 ease-out" />

          {/* The award itself, as a broadcast tag along the foot of the poster — clear of the corner controls, so it never truncates */}
          <motion.div
            className="absolute bottom-11 left-3 max-w-[calc(100%-1.5rem)] flex items-stretch min-w-0 drop-shadow-lg"
            initial={{ x: -24, skewX: -10 }}
            whileInView={{ x: 0, skewX: -10 }}
            viewport={{ once: true }}
            transition={{ type: 'spring', bounce: 0.4, visualDuration: 0.5, delay: 0.2 }}
          >
            <span className={cn('shrink-0 flex items-center justify-center w-8 bg-linear-to-br text-white rounded-l-md', tone.metal)}>
              <tone.Icon className="w-4 h-4 skew-x-[10deg] drop-shadow" />
            </span>
            <span className="min-w-0 flex items-center bg-neutral-950 text-white rounded-r-md px-2.5 py-1.5">
              <span className="skew-x-[10deg] line-clamp-2 break-words leading-tight text-[10px] sm:text-[11px] font-black uppercase italic tracking-[0.12em]">{award.title}</span>
            </span>
          </motion.div>
        </div>

        {highlight && (
          <motion.span aria-hidden className="absolute inset-0 z-30 rounded-3xl ring-4 ring-inset ring-primary pointer-events-none"
            initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.35, 1, 0] }} transition={{ duration: 2.6, delay: 0.4 }} />
        )}

        {/* A stretched link makes the whole card clickable; the corner controls sit above it */}
        {href && (
          <Link href={href} aria-label={`${award.title}: ${name || 'to be announced'}`}
            className="absolute inset-0 z-10 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        )}
        {corner && <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1">{corner}</div>}

        {/* Name panel: a diagonal lower third over the poster, edged in the award's metal */}
        <div className="relative -mt-9 flex-1 flex flex-col">
          <div aria-hidden className={cn('absolute inset-0 bg-linear-to-r', tone.metal)} style={{ clipPath: STRIPE_CLIP }} />
          <div className="relative flex-1 flex flex-col gap-1.5 bg-white text-neutral-950 px-3.5 sm:px-5 pt-8 pb-4"
            style={{ clipPath: SLAB_CLIP }}>
            <h3 className={cn('font-black italic uppercase tracking-tight leading-[0.95] text-xl sm:text-[1.7rem] line-clamp-2 break-words',
              !name && 'text-neutral-400')}>
              {name || 'To be announced'}
            </h3>
            {(teamName || award.team) && (
              <span className="inline-flex max-w-full items-center gap-1.5 text-[10px] sm:text-[11px] font-black uppercase tracking-[0.14em] text-neutral-500">
                <span className="w-3 h-3 shrink-0 -skew-x-12" style={{ background: paint }} />
                <span className="truncate">{teamName ?? 'Team award'}</span>
              </span>
            )}
            {award.details && (
              <p className="self-start max-w-full mt-1 -skew-x-6 bg-neutral-950 text-white px-2.5 py-1 rounded-md text-xs sm:text-sm font-black italic tabular-nums line-clamp-2">
                <span className="inline-block skew-x-6">{award.details}</span>
              </p>
            )}
            {cta && <div className="relative z-20 mt-auto pt-1.5">{cta}</div>}
          </div>
        </div>
      </motion.article>
    </motion.div>
  );
}
