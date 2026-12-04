import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { ADMIN_EXPORT_CAP } from '@/lib/store';
import type { AdminListQuery, AdminPage } from '@/lib/types';

const DEFAULT_SIZE = 25;
const MAX_SIZE = 100;

/**
 * Reads `?page&size&q&filter&sort` for a console list. Filter and sort fall
 * back to the first allowed value, so the store only ever sees whitelisted
 * names. `export=1` is the CSV download: every matching row, up to a cap.
 */
export function readListQuery<F extends string, S extends string>(
  request: NextRequest, filters: readonly F[], sorts: readonly S[]
): AdminListQuery<F, S> {
  const sp = request.nextUrl.searchParams;
  const pick = <T extends string>(value: string | null, allowed: readonly T[]): T =>
    (allowed as readonly string[]).includes(value ?? '') ? (value as T) : allowed[0];
  const whole = (value: string | null, fallback: number) => {
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n >= 1 ? n : fallback;
  };
  const exporting = sp.get('export') === '1';
  return {
    page:   exporting ? 1 : whole(sp.get('page'), 1),
    size:   exporting ? ADMIN_EXPORT_CAP : Math.min(MAX_SIZE, whole(sp.get('size'), DEFAULT_SIZE)),
    q:      (sp.get('q') ?? '').trim().slice(0, 100),
    filter: pick(sp.get('filter'), filters),
    sort:   pick(sp.get('sort'), sorts),
  };
}

/** The whole GET for a console list: admin gate, parse, page, no caching. */
export async function adminListResponse<T, F extends string, S extends string>(
  request: NextRequest,
  filters: readonly F[],
  sorts: readonly S[],
  load: (query: AdminListQuery<F, S>) => Promise<AdminPage<T, F>>,
  what: string,
) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    const page = await load(readListQuery(request, filters, sorts));
    return NextResponse.json(page, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error(`Error loading admin ${what}:`, error);
    return NextResponse.json({ error: `Failed to load ${what}` }, { status: 500 });
  }
}
