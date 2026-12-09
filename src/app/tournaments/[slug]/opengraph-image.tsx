import { ImageResponse } from 'next/og';
import { SITE_HOST } from '@/lib/seo';
import { TOURNAMENT_STATUS_LABEL, formatDateRange } from '@/lib/tournament';
import { loadTournament } from '@/lib/tournamentHub';

export const runtime = 'nodejs';
export const alt = 'Cricket tournament on Pickbid';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// The card names the status and the champion, so it can't be cached forever —
// but a crawler fetching it twice a minute doesn't need a fresh render either.
export const revalidate = 300;

/** Inline a remote logo so satori never fetches (or throws) mid-render. */
async function loadImage(url?: string | null): Promise<string | null> {
  if (!url || !/^https?:\/\//.test(url)) return null;
  try {
    const sized = url.includes('/upload/') && !/\/upload\/(f_|q_|w_|h_|c_)/.test(url)
      ? url.replace('/upload/', '/upload/f_png,w_320,h_320,c_fit/')
      : url;
    const res = await fetch(sized);
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || 'image/png';
    if (!type.startsWith('image/') || type.includes('svg')) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

function nameSize(name: string): number {
  if (name.length > 40) return 52;
  if (name.length > 28) return 62;
  if (name.length > 18) return 74;
  return 88;
}

const Brand = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 9999,
      backgroundImage: 'linear-gradient(145deg, #fb7185, #9f1239)', boxShadow: '0 10px 30px rgba(225,29,72,0.45)',
    }}>
      <div style={{ width: 0, height: 28, borderLeft: '3px dashed rgba(255,255,255,0.9)', transform: 'rotate(10deg)' }} />
    </div>
    <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: -1, color: '#ffffff' }}>Pickbid</span>
  </div>
);

const Chip = ({ label, color }: { label: string; color: string }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: 10, padding: '12px 22px', borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
  }}>
    <div style={{ width: 10, height: 10, borderRadius: 9999, backgroundColor: color }} />
    <span style={{ fontSize: 26, fontWeight: 700, color: 'rgba(255,255,255,0.9)' }}>{label}</span>
  </div>
);

/**
 * The link preview WhatsApp, X, LinkedIn and Facebook show for a tournament:
 * its name, season, team count, format and dates — only the facts the
 * organizers entered — with the champion once there is one. A private or
 * unknown slug gets the plain brand card, so the image never confirms a
 * private tournament exists.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hub = await loadTournament(slug).catch(() => null);

  const shell = (...children: React.ReactNode[]) => (
    <div style={{
      position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      justifyContent: 'space-between', padding: 64, backgroundColor: '#0a0b10', fontFamily: 'sans-serif', overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundImage: 'radial-gradient(circle at 8% 0%, rgba(16,185,129,0.32), transparent 45%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundImage: 'radial-gradient(circle at 100% 100%, rgba(56,189,248,0.18), transparent 42%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 6, backgroundImage: 'linear-gradient(90deg, #16a34a, #059669, #0d9488)' }} />
      {/* A real column box, not a fragment: satori lays a fragment out as one flex row. */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1 }}>
        {children}
      </div>
    </div>
  );

  if (!hub) {
    return new ImageResponse(shell(
      <div key="brand" style={{ position: 'relative', display: 'flex' }}><Brand /></div>,
      <div key="title" style={{ position: 'relative', display: 'flex', fontSize: 80, fontWeight: 900, letterSpacing: -3, color: '#f5f5f7' }}>
        Cricket tournaments, live.
      </div>,
      <div key="host" style={{ position: 'relative', display: 'flex', fontSize: 24, color: 'rgba(255,255,255,0.5)' }}>{SITE_HOST}</div>,
    ), { ...size });
  }

  const { league } = hub;
  const logo = await loadImage(league.logoUrl);
  const eyebrow = [league.shortName, league.season].filter(Boolean).join(' · ') || 'Cricket tournament';
  const dates = formatDateRange(league.startDate, league.endDate);
  const chips = [
    hub.teams.length > 0 ? { label: `${hub.teams.length} Teams`, color: '#34d399' } : null,
    league.overs ? { label: `${league.overs} Overs`, color: '#fbbf24' } : null,
    dates ? { label: dates, color: '#38bdf8' } : null,
  ].filter((c): c is { label: string; color: string } => c !== null);
  const status = hub.champion ? `Champions: ${hub.champion.name}` : TOURNAMENT_STATUS_LABEL[hub.status];
  const live = hub.status === 'auction-live' || hub.matches.some((m) => m.status === 'live');

  return new ImageResponse(shell(
      <div key="top" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Brand />
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px', borderRadius: 9999,
          border: `1px solid ${live ? 'rgba(239,68,68,0.6)' : hub.champion ? 'rgba(251,191,36,0.5)' : 'rgba(34,197,94,0.4)'}`,
          backgroundColor: live ? 'rgba(220,38,38,0.85)' : hub.champion ? 'rgba(251,191,36,0.14)' : 'rgba(34,197,94,0.12)',
        }}>
          <span style={{ fontSize: 20, letterSpacing: 2, textTransform: 'uppercase', fontWeight: 800, color: live ? '#ffffff' : hub.champion ? '#fde68a' : '#86efac' }}>
            {status}
          </span>
        </div>
      </div>,

      <div key="name" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 36 }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} width={176} height={176} alt=""
            style={{ width: 176, height: 176, borderRadius: 32, objectFit: 'contain', backgroundColor: 'rgba(255,255,255,0.06)', border: '2px solid rgba(255,255,255,0.12)' }} />
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: logo ? 860 : 1060 }}>
          <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: 6, textTransform: 'uppercase', color: '#34d399' }}>{eyebrow}</span>
          <span style={{ marginTop: 12, fontSize: nameSize(league.name), fontWeight: 900, letterSpacing: -2, lineHeight: 1.02, color: '#f5f5f7' }}>
            {league.name}
          </span>
          {league.venue ? <span style={{ marginTop: 14, fontSize: 26, color: 'rgba(255,255,255,0.6)' }}>{league.venue}</span> : null}
        </div>
      </div>,

      <div key="footer" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 14 }}>
          {chips.map((c) => <Chip key={c.label} label={c.label} color={c.color} />)}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
          <span style={{ fontSize: 20, color: 'rgba(255,255,255,0.55)' }}>Powered by Pickbid</span>
          <span style={{ fontSize: 20, color: 'rgba(255,255,255,0.4)' }}>{SITE_HOST}</span>
        </div>
      </div>,
  ), { ...size });
}
