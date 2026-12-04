import type { NextRequest } from 'next/server';
import { getAdminLeagues } from '@/lib/store';
import { ADMIN_LEAGUE_FILTERS, ADMIN_LEAGUE_SORTS } from '@/lib/types';
import { adminListResponse } from '../listQuery';

export const dynamic = 'force-dynamic';

/** One page of every league on the platform: `?page&size&q&filter&sort` (or `export=1`). */
export function GET(request: NextRequest) {
  return adminListResponse(request, ADMIN_LEAGUE_FILTERS, ADMIN_LEAGUE_SORTS, getAdminLeagues, 'leagues');
}
