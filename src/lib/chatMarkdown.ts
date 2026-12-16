/**
 * Markdown as plain strings: writing it safely for the notices Pickbid posts,
 * and flattening it for one-line previews. Rendering is `ChatMarkdown`.
 * Pure and dependency-free, so `npm test` covers it.
 */

/**
 * User-written text made inert inside a markdown message. Names come from
 * anonymous registration forms, and a notice speaks as Pickbid, so a team
 * called `[Claim prize](https://…)` must never become a link. Escaping handles
 * the syntax; the invisible word joiner also breaks up bare web and email
 * addresses, which GFM links on sight whether escaped or not.
 */
export function escapeMarkdown(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[!-/:-@[-`{-~]/g, '\\$&')
    .replace(/\\[.:@](?=\S)/g, '⁠$&');
}

/** What a message says without its markup, on one line, for an inbox row. */
export function markdownPreview(body: string): string {
  return body
    .slice(0, 400)
    .replace(/^\s*(```|~~~).*$/gm, '')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/^\s*([-*_]\s*){3,}$/gm, '')
    .replace(/(?<!\\)!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(?<!\\)(\*\*|__|~~)(?=\S)(.+?)(?<=[^\s\\])\1/g, '$2')
    .replace(/(?<![\\\w*])([*_])(?=\S)(.+?)(?<=[^\s\\])\1(?![\w*])/g, '$2')
    .replace(/(?<!\\)`([^`]+)`/g, '$1')
    .replace(/\\([!-/:-@[-`{-~])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The notice a player gets from Pickbid when a team buys them. */
export function soldNotice(d: {
  playerName: string; teamName: string; leagueName: string;
  /** Already formatted, e.g. ₹1,50,000; null when they joined for nothing */
  price: string | null;
  leagueUrl: string;
}): string {
  const [player, team, league] = [d.playerName, d.teamName, d.leagueName].map(escapeMarkdown);
  return [
    '🎉 **You’ve been sold!**',
    `Hi ${player}, **${team}** signed you${d.price ? ` for **${d.price}**` : ''} in **${league}**.`,
    `[Open the league](${d.leagueUrl})`,
  ].join('\n\n');
}
