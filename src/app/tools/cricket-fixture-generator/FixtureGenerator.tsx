'use client';

import { useMemo, useState } from 'react';
import { Copy, Check, Shuffle } from 'lucide-react';
import { copyToClipboard } from '@/lib/utils';
import { buildManualFixture, generateTournament, listNumber, randomSeed, slotTeams, type FixtureMatch } from '@/lib/fixtures';
import { MATCH_STAGE_LABEL } from '@/lib/tournament';
import FixtureOptions, { DEFAULT_FIXTURE_FORM, toFixtureConfig, toKnockoutConfig, type FixtureFormState } from '@/components/fixtures/FixtureOptions';
import FixturePreview from '@/components/fixtures/FixturePreview';
import FixturePosterDialog from '@/components/fixtures/FixturePosterDialog';

/**
 * The public fixture-generator tool: paste team names, pick a format, get the
 * fixture. It runs the same engine as a league's matches screen
 * (`@/lib/fixtures`), with the names themselves as the team ids.
 *
 * Entirely client-side; nothing is uploaded.
 */

function parseTeams(raw: string): string[] {
  const seen = new Set<string>();
  const teams: string[] = [];
  for (const line of raw.split(/[\n,]/)) {
    const name = line.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue; // a duplicated name would play itself
    seen.add(key);
    teams.push(name);
  }
  return teams;
}

function asPlainText(matches: FixtureMatch[], teams: string[]): string {
  const slots = new Map(slotTeams(matches, listNumber).map((s) => [s.id, s.name]));
  const name = (id: string) => slots.get(id) ?? id;
  const rounds = new Map<string, { lines: string[]; playing: Set<string>; knockout: boolean }>();
  matches.forEach((m, i) => {
    // By round and stage: a final and a third-place play-off share a round
    const key = `${m.round}:${m.stage ?? ''}`;
    const heading = m.stage ? MATCH_STAGE_LABEL[m.stage] : `Round ${m.round}`;
    const round = rounds.get(key) ?? { lines: [heading], playing: new Set(), knockout: !!m.stage };
    round.lines.push(`  ${i + 1}. ${name(m.teamAId)} v ${name(m.teamBId)}`);
    round.playing.add(m.teamAId).add(m.teamBId);
    rounds.set(key, round);
  });
  return [...rounds.values()]
    .map(({ lines, playing, knockout }) => {
      const resting = knockout ? [] : teams.filter((t) => !playing.has(t));
      if (resting.length > 0 && resting.length <= 3) lines.push(`  Resting: ${resting.join(', ')}`);
      return lines.join('\n');
    })
    .join('\n\n');
}

const PLACEHOLDER = `Mumbai Strikers
Chennai Chargers
Kochi Kings
Delhi Dynamos`;

export default function FixtureGenerator() {
  const [raw, setRaw] = useState(PLACEHOLDER);
  const [form, setForm] = useState<FixtureFormState>(DEFAULT_FIXTURE_FORM);
  const [seed, setSeed] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const names = useMemo(() => parseTeams(raw), [raw]);
  const teams = useMemo(() => names.map((name) => ({ id: name, name })), [names]);
  const result = useMemo(
    () => {
      if (names.length < 2) return null;
      if (form.mode === 'manual') return buildManualFixture(form.manual, names);
      return generateTournament(
        names,
        { league: toFixtureConfig(form, names), knockout: toKnockoutConfig(form, names, seed) },
        { randomize: seed !== null, seed: seed ?? undefined },
      );
    },
    [names, form, seed],
  );

  async function handleCopy() {
    if (!result?.success) return;
    const ok = await copyToClipboard(asPlainText(result.matches, names));
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border/60 bg-card/30 p-4 sm:p-6 space-y-5">
        <div>
          <label htmlFor="fixture-teams" className="block text-sm font-semibold text-foreground">
            Team names
          </label>
          <p className="mt-1 text-xs text-muted-foreground">
            One per line, or separated by commas.
          </p>
          <textarea
            id="fixture-teams"
            rows={6}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            spellCheck={false}
            className="mt-2.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors duration-200 focus:border-primary/50"
          />
        </div>

        <FixtureOptions teams={teams} value={form} onChange={setForm} result={result} />
      </div>

      {result?.success && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-sm font-semibold text-foreground">
              Your fixture list
            </h3>
            <div className="flex flex-wrap gap-2">
              <FixturePosterDialog
                teams={teams}
                matches={result.matches}
                defaultTitle="Tournament Fixtures"
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors duration-200 hover:bg-primary/15"
              />
              {form.mode !== 'manual' && <button
                type="button"
                onClick={() => setSeed(randomSeed())}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors duration-200 hover:text-foreground hover:border-primary/30"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
              </button>}
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors duration-200 hover:text-foreground hover:border-primary/30"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy as text'}
              </button>
            </div>
          </div>
          <FixturePreview matches={result.matches} teams={teams} />
        </div>
      )}
    </div>
  );
}
