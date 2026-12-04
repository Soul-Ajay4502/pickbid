import type { NextRequest } from 'next/server';
import { getAdminUsers } from '@/lib/store';
import { ADMIN_USER_FILTERS, ADMIN_USER_SORTS } from '@/lib/types';
import { adminListResponse } from '../listQuery';

export const dynamic = 'force-dynamic';

/** One page of every account on the platform: `?page&size&q&filter&sort` (or `export=1`). */
export function GET(request: NextRequest) {
  return adminListResponse(request, ADMIN_USER_FILTERS, ADMIN_USER_SORTS, getAdminUsers, 'users');
}
