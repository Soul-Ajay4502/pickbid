import type { NextRequest } from 'next/server';
import { getAdminActivity } from '@/lib/store';
import { ADMIN_ACTIVITY_FILTERS, ADMIN_ACTIVITY_SORTS } from '@/lib/types';
import { adminListResponse } from '../listQuery';

export const dynamic = 'force-dynamic';

/** One page of the platform-wide auction log, newest first: `?page&size&q&filter`. */
export function GET(request: NextRequest) {
  return adminListResponse(request, ADMIN_ACTIVITY_FILTERS, ADMIN_ACTIVITY_SORTS, getAdminActivity, 'activity');
}
