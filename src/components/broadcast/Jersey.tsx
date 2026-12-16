/** Stands in for a missing player photo: their shirt from behind, in the team's colour. Set `--team` and `--team-ink`. */
export default function Jersey({ name, number, className }: { name: string; number: number; className?: string }) {
  const label = name.split(' ')[0].slice(0, 12).toUpperCase();
  return (
    <svg viewBox="0 0 400 440" aria-hidden="true" className={className}>
      <path fill="var(--team)"
        d="M146 22 C168 44 232 44 254 22 L312 42 C342 54 356 78 364 108 L392 206 L322 230 L306 180 L310 440 H90 L94 180 L78 230 L8 206 L36 108 C44 78 58 54 88 42 Z" />
      {/* Sleeve ends, collar and side panels */}
      <path fill="var(--team-ink)" opacity="0.85" d="M14 187 L84 211 L78 230 L8 206 Z M386 187 L316 211 L322 230 L392 206 Z" />
      <path fill="none" stroke="var(--team-ink)" strokeOpacity="0.85" strokeWidth="9" d="M146 22 C168 44 232 44 254 22" />
      <path fill="#000" opacity="0.22" d="M94 180 L78 230 L98 150 C116 250 116 350 112 440 H90 Z M306 180 L322 230 L302 150 C284 250 284 350 288 440 H310 Z" />
      <g fill="var(--team-ink)" textAnchor="middle" className="tm-display">
        <text x="200" y="128" fontSize="38" {...(label.length > 7 && { textLength: 172, lengthAdjust: 'spacingAndGlyphs' })}>{label}</text>
        <text x="200" y="308" fontSize="200">{number}</text>
      </g>
    </svg>
  );
}
