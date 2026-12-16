import type { NextRequest } from 'next/server';
import { getAdminUserActivity } from '@/lib/store';
import { ADMIN_USER_ACTIVITY_FILTERS, ADMIN_USER_ACTIVITY_SORTS } from '@/lib/types';
import { adminListResponse } from '../listQuery';

export const dynamic = 'force-dynamic';

/** One page of what every account has done, newest first: `?page&size&q&filter`. */
export function GET(request: NextRequest) {
  return adminListResponse(request, ADMIN_USER_ACTIVITY_FILTERS, ADMIN_USER_ACTIVITY_SORTS, getAdminUserActivity, 'user activity');
}
