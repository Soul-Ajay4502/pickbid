'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, X, UserCheck, History } from 'lucide-react';
import type { LeagueUserCandidate, Player } from '@/lib/types';
import { cloudinaryImage } from '@/lib/utils';

/** What the organizer picked: a card from one of their earlier leagues, or a Pickbid account. */
export type SearchPick =
  | { kind: 'card'; player: Player }
  | { kind: 'account'; account: LeagueUserCandidate };

interface PlayerSearchPickerProps {
  leagueId: string;
  onSelect: (pick: SearchPick) => void;
}

const fetchList = <T,>(url: string): Promise<T[]> =>
  fetch(url)
    .then((r) => (r.ok ? r.json() : []))
    .then((data) => (Array.isArray(data) ? data : []))
    .catch(() => []);

/**
 * Finds a player to prefill the form from, in two places at once: cards in
 * other leagues this organizer created (`players/search`), and Pickbid
 * accounts not yet in this league (`players/candidates`, the same list as
 * *Add from Accounts*). Searching only earlier cards found nothing at all for
 * an organizer's first league, which read as a broken search.
 */
export default function PlayerSearchPicker({ leagueId, onSelect }: PlayerSearchPickerProps) {
  const [query, setQuery] = useState('');
  const [cards, setCards] = useState<Player[]>([]);
  const [accounts, setAccounts] = useState<LeagueUserCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    // A slower earlier search must not overwrite a newer one's results
    let current = true;
    const handle = setTimeout(() => {
      setLoading(true);
      setOpen(true);
      const param = encodeURIComponent(q);
      Promise.all([
        fetchList<Player>(`/api/leagues/${leagueId}/players/search?q=${param}`),
        fetchList<LeagueUserCandidate>(`/api/leagues/${leagueId}/players/candidates?q=${param}`),
      ]).then(([foundCards, foundAccounts]) => {
        if (!current) return;
        setCards(foundCards);
        // An account whose earlier card is already listed would be the same person twice
        const linked = new Set(foundCards.map((p) => p.userId).filter(Boolean));
        setAccounts(foundAccounts.filter((a) => !linked.has(a.userId)));
        setLoading(false);
      });
    }, 300);
    return () => { current = false; clearTimeout(handle); };
  }, [query, leagueId]);

  function reset() {
    setQuery('');
    setCards([]);
    setAccounts([]);
    setOpen(false);
    setLoading(false);
  }

  function handleQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setQuery(value);
    if (value.trim().length < 2) {
      setCards([]);
      setAccounts([]);
      setOpen(false);
      setLoading(false);
    }
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function pick(choice: SearchPick) {
    onSelect(choice);
    reset();
  }

  const hasResults = cards.length > 0 || accounts.length > 0;

  return (
    <div ref={containerRef} className="relative z-30">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={handleQueryChange}
          onFocus={() => hasResults && setOpen(true)}
          placeholder="Search a player by name, email or phone…"
          aria-label="Search for a player to prefill the form"
          className="w-full h-10 pl-9 pr-9 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={reset}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute mt-1.5 w-full rounded-xl border border-border bg-popover shadow-xl overflow-hidden max-h-96 overflow-y-auto">
          {loading && !hasResults ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">Searching…</p>
          ) : !hasResults ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">No player or account matches — fill in the form below.</p>
          ) : (
            <>
              {cards.length > 0 && (
                <Group label="Your earlier cards">
                  {cards.map((p) => (
                    <Row key={p.id} name={p.name} photo={p.photo}
                      detail={`${p.role}${p.isWicketKeeper ? ' · WK' : ''}`}
                      icon={<History className="w-4 h-4" />}
                      onClick={() => pick({ kind: 'card', player: p })} />
                  ))}
                </Group>
              )}
              {accounts.length > 0 && (
                <Group label="Pickbid accounts">
                  {accounts.map((a) => (
                    <Row key={a.userId} name={a.name} photo={a.photo}
                      detail={[a.role, a.email].filter(Boolean).join(' · ')}
                      icon={<UserCheck className="w-4 h-4" />}
                      onClick={() => pick({ kind: 'account', account: a })} />
                  ))}
                </Group>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="sticky top-0 bg-muted/90 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground backdrop-blur">{label}</p>
      {children}
    </div>
  );
}

function Row({ name, photo, detail, icon, onClick }: { name: string; photo: string; detail: string; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60 transition-colors border-b border-border last:border-b-0"
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cloudinaryImage(photo, { w: 96, h: 96 })} alt=""
          loading="lazy" decoding="async" className="w-9 h-9 rounded-full object-cover shrink-0" />
      ) : (
        <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0 text-xs font-semibold text-muted-foreground">
          {name.slice(0, 1).toUpperCase()}
        </div>
      )}
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-foreground truncate">{name}</span>
        <span className="block text-xs text-muted-foreground truncate">{detail}</span>
      </span>
      <span className="text-muted-foreground shrink-0">{icon}</span>
    </button>
  );
}
