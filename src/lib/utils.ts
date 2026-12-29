import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function generateToken(): string {
  return crypto.randomUUID();
}

/**
 * SHA-256 (hex) of a card's `creatorToken`, which is what `Player` carries as
 * `creatorTokenHash`. A browser hashes the token it kept and compares, so it
 * can tell its own cards apart without the server ever handing a token out.
 * Must stay in step with `cardTokenHash` in store.ts (the same digest, computed
 * synchronously with node:crypto).
 */
export async function hashCardToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getOrCreateToken(key: string): string {
  if (typeof window === 'undefined') return '';
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const token = generateToken();
  localStorage.setItem(key, token);
  return token;
}

/**
 * Extract the 10-digit national part of a phone number, stripping any country
 * code / spaces / punctuation. Accepts values like "+91 9846027693",
 * "9846027693", "+919846027693" → "9846027693".
 */
export function localPhoneDigits(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '');
  return digits.slice(-10);
}

/** Format a 10-digit national number with the fixed +91 prefix, or '' if empty. */
export function formatIndianPhone(local: string): string {
  const digits = local.replace(/\D/g, '');
  return digits ? `+91 ${digits}` : '';
}

/**
 * Copy text to the clipboard across browsers and platforms.
 *
 * Prefers the async Clipboard API (HTTPS / localhost), and falls back to a
 * hidden <textarea> + execCommand for non-secure contexts — e.g. a phone
 * hitting the dev server over a LAN IP, where navigator.clipboard is undefined.
 * Returns whether the copy succeeded.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the legacy path below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.setAttribute('readonly', '');
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Indian-style rupee formatting, matching the auction UI (₹1,50,000). */
export function formatINR(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

/**
 * The "player sold" announcement organizers paste into their league's
 * WhatsApp group. Keep this exact 3-line structure — it's the agreed format.
 */
export function buildPlayerSoldMessage(d: { playerName: string; soldPrice: number; teamName: string }): string {
  return `Player name: ${d.playerName}\nSold Price: ${formatINR(d.soldPrice)}\nSold To: ${d.teamName}`;
}

/**
 * WhatsApp click-to-chat link with no fixed recipient, so it opens the
 * share sheet / contact picker (WhatsApp app on mobile, WhatsApp Web on
 * desktop). encodeURIComponent handles apostrophes, emojis and newlines.
 */
export function whatsappShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * WhatsApp click-to-chat link to one Indian mobile number, with the message
 * already typed. Returns null when the stored value doesn't hold a full
 * ten-digit number — a link to a wrong number is worse than no link.
 *
 * This opens the *organizer's own* WhatsApp, which is the point: a reminder is
 * free-form text, and the Cloud API in `whatsapp.ts` can only send a
 * pre-approved template outside a 24-hour reply window.
 */
export function whatsappChatLink(contactNumber: string | null | undefined, message: string): string | null {
  const digits = localPhoneDigits(contactNumber);
  if (digits.length !== 10) return null;
  return `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
}

/** What a player on the document register still owes the organizers. */
export interface ReminderNeeds {
  /** The organizer hasn't ticked their entry fee as received. */
  fee: boolean;
  /** The league requires a payment receipt and the card has none. */
  receipt: boolean;
  /** The league requires an identity proof and their account has none. */
  idProof: boolean;
}

/**
 * The reminder an organizer sends a player from the document register. Plain
 * and specific: it names the league and lists only what is actually missing,
 * so nobody is chased for something they've already done.
 */
export function buildReminderMessage(d: { playerName: string; leagueName: string; needs: ReminderNeeds; leagueUrl?: string }): string {
  const items: string[] = [];
  if (d.needs.fee) items.push(d.needs.receipt ? 'Pay the entry fee and upload the payment receipt on your player card' : 'Pay the entry fee');
  else if (d.needs.receipt) items.push('Upload your entry-fee payment receipt on your player card');
  if (d.needs.idProof) items.push('Add your identity proof on your Pickbid profile');
  const first = cleanPlayerName(d.playerName).split(' ')[0] || d.playerName;
  const list = items.length === 1 ? items[0].charAt(0).toLowerCase() + items[0].slice(1) : `\n${items.map((t) => `• ${t}`).join('\n')}`;
  return (
    `Hi ${first}, a reminder from the organizers of ${d.leagueName}. ` +
    (items.length === 1 ? `Please ${list}.` : `Please complete the following:${list}`) +
    (d.leagueUrl ? `\n\n${d.leagueUrl}` : '') +
    '\n\nThank you!'
  );
}

// Organizers routinely bake serial numbers and phone numbers into the name they
// type — "111.Amal Kannan (6282148147)". These two helpers clean that up for
// display and for matching one person across leagues; the stored name is never
// rewritten.
const NAME_JUNK = /[^\p{L}\s'’-]+/gu;                    // digits, dots, brackets, …
const NAME_DANGLING = /(?<!\p{L})['’-]+|['’-]+(?!\p{L})/gu; // punctuation not joining two letters

/**
 * A player name with everything but letters stripped, keeping the hyphens and
 * apostrophes real names use (Jean-Pierre, D'Souza). Junk becomes a space so
 * the surrounding words don't run together. A name written entirely in digits
 * keeps its raw form rather than rendering blank.
 */
export function cleanPlayerName(name: string): string {
  const cleaned = name.replace(NAME_JUNK, ' ').replace(NAME_DANGLING, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || name;
}

/** Case- and punctuation-insensitive key for matching one person across leagues. */
export function playerNameKey(name: string): string {
  return cleanPlayerName(name).toLowerCase();
}

/**
 * Blank the fields on a player card that only a league's organizers may see:
 * the contact number and the entry-fee receipt. Every handler returning players
 * to someone who can't manage the league must run them through this — keeping
 * it in one place is what stops the next private field being remembered at
 * three of the four call sites.
 */
export function stripOrganizerFields<T extends { contactNumber?: string | null; paymentProofUrl?: string | null }>(
  player: T
): T {
  return { ...player, contactNumber: null, paymentProofUrl: null };
}

/**
 * The slice of a roster a given viewer may see when the league has
 * `rosterVisibleToPlayers` switched off.
 *
 * Two kinds of card survive. Icon players are announced signings — the
 * organizer put them on a team before the auction precisely so everyone knows
 * they're in it — so hiding them would defeat the point. And the viewer's own
 * cards, matched on `userId`: a player must always be able to find, open and
 * edit their own.
 *
 * Anonymous cards (no `userId`) can't be matched to a viewer here — a browser's
 * `creatorToken` never reaches a league-wide GET — so they're withheld like
 * anyone else's. Callers must only apply this to requesters who can't manage
 * the league; organizers and the platform owner always get the full roster.
 */
export function visibleRoster<T extends { isIcon?: boolean; userId?: string | null }>(
  players: T[],
  viewerUserId: string | null | undefined
): T[] {
  return players.filter((p) => p.isIcon || (!!viewerUserId && p.userId === viewerUserId));
}

/** The longest role an organizer can type for a pre-assigned player (the column's width). */
export const PRE_ASSIGNED_ROLE_MAX = 24;
/** The stored role of an owner who also plays. Any other text is a custom role. */
export const OWNER_ROLE = 'Owner';

export type PreAssignedKind = 'icon' | 'owner' | 'custom';

/**
 * A typed role as it is stored: null for a plain icon, `OWNER_ROLE` however
 * "owner" was typed, otherwise the text with its spacing tidied. The modal and
 * the player PUT both run it, so they agree on what a custom role becomes.
 */
export function normalizePreAssignedRole(role: string | null | undefined): string | null {
  const text = (role ?? '').trim().replace(/\s+/g, ' ');
  if (!text || /^icon$/i.test(text)) return null;
  if (/^owner$/i.test(text)) return OWNER_ROLE;
  return text;
}

/** Which of the modal's three choices a stored role is. */
export function preAssignedKind(role: string | null | undefined): PreAssignedKind {
  return role == null ? 'icon' : role === OWNER_ROLE ? 'owner' : 'custom';
}

/**
 * 'icon' or 'owner' when every one of these pre-assigned players is that,
 * else null — custom roles can each say something different, so they never
 * share a group name.
 */
export function sharedPreAssignedKind(players: { preAssignedRole?: string | null }[]): 'icon' | 'owner' | null {
  const kinds = new Set(players.map((p) => preAssignedKind(p.preAssignedRole)));
  if (kinds.size !== 1 || kinds.has('custom')) return null;
  return kinds.has('owner') ? 'owner' : 'icon';
}

/**
 * What to call a player who joined their team before the auction instead of
 * through it — "Icon", "Owner" or their custom role — or null for anyone who
 * didn't. `isIcon` is what marks them all, so the label never decides a rule.
 */
export function preAssignedLabel(p: { isIcon?: boolean; preAssignedRole?: string | null }): string | null {
  if (!p.isIcon) return null;
  return p.preAssignedRole ?? 'Icon';
}

/**
 * A Cloudinary delivery URL sized for where the image is actually rendered.
 *
 * `uploadToCloudinary` stores the original bytes untouched, so a 5MB photo
 * straight off a phone stays a 5MB photo: anything rendering `player.photo`
 * raw ships the whole upload to the browser, dozens of times over on a league
 * page. Rewriting the URL asks Cloudinary for a resized, re-encoded copy
 * instead — `f_auto,q_auto` alone typically takes a JPEG to a third of its
 * size by serving WebP or AVIF to browsers that accept them.
 *
 * `w`/`h` are the size the image is *rendered* at, in device pixels — pass the
 * CSS size multiplied by the pixel density you need to survive. `mode` mirrors
 * Cloudinary's crop: `fill` crops to the exact box (with `g_auto`, so the crop
 * lands on the subject rather than the centre of the frame), `fit` shrinks the
 * whole image inside it, `limit` is `fit` that never upscales. `pad` (for
 * logos, needs `h`) fits the image a little inside the box and fills the rest
 * with its own edge colour, so a logo drawn on its own background fills a tile
 * with no frame of another colour, and a transparent one keeps a margin.
 *
 * URLs that already carry a transformation are returned untouched, so this is
 * safe to call on a URL some other caller already sized, and a non-Cloudinary
 * URL (a Google avatar) passes straight through.
 */
export function cloudinaryImage(
  url: string,
  { w, h, mode = 'fill' }: { w: number; h?: number; mode?: 'fill' | 'fit' | 'limit' | 'pad' }
): string {
  if (!url || !url.includes('/upload/')) return url;
  // Matches every transformation this codebase produces, old and new.
  if (/\/upload\/(f_|q_|w_|h_|c_)/.test(url)) return url;
  if (mode === 'pad' && h) {
    // Two steps: fit inside a box 6% in from each edge, then pad out to the full
    // box with b_auto — the image's own border colour, or transparent.
    const inset = (n: number) => Math.round(n * 0.88);
    return url.replace('/upload/', `/upload/f_auto,q_auto,w_${inset(w)},h_${inset(h)},c_fit/w_${w},h_${h},c_pad,b_auto/`);
  }
  const size = h ? `w_${w},h_${h}` : `w_${w}`;
  // Subject-aware cropping only means anything when pixels are being discarded.
  const gravity = mode === 'fill' ? ',g_auto' : '';
  return url.replace('/upload/', `/upload/f_auto,q_auto,${size},c_${mode}${gravity}/`);
}

/** Convert a league name to a safe Cloudinary folder segment */
export function sanitizeFolder(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'league'
  );
}

/**
 * The ceiling on every image upload, shared by the pickers and `/api/upload`.
 *
 * Cloudinary stores whatever arrives untouched and the whole file travels
 * through a serverless function body, so the limit is about the write path, not
 * about how the image is eventually served — `cloudinaryImage` already shrinks
 * delivery. 5MB clears a phone camera's own JPEG with room to spare while
 * keeping an unedited DSLR frame or a screenshot burst out of the pipe.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = '5MB';

/**
 * Validate a picked file before it is previewed or uploaded.
 *
 * This is the fast, friendly copy of the check — the one that matters runs in
 * `/api/upload`, which anyone can post to directly.
 *
 * @returns a message to show the user, or null when the file is fine.
 */
export function checkImageFile(file: File): string | null {
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return `Image must be under ${MAX_UPLOAD_LABEL} — this one is ${mb}MB.`;
  }
  return null;
}

/**
 * Upload a File to Cloudinary via the /api/upload route.
 * @param file    The image File to upload
 * @param folder  Cloudinary folder path (e.g. "premier_league/players")
 * @returns       The Cloudinary secure URL
 */
export async function uploadFile(file: File, folder: string): Promise<string> {
  // Backstop for a file that reached here without passing a picker's check.
  const tooBig = checkImageFile(file);
  if (tooBig) throw new Error(tooBig);

  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const res = await fetch('/api/upload', { method: 'POST', body: fd });
  if (!res.ok) {
    // Callers toast `err.message`, so pass the handler's reason through.
    const { error } = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(error || 'Image upload failed');
  }
  const { url } = (await res.json()) as { url: string };
  return url;
}
