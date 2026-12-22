import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getProfile, setProfile, setProfilePublic, cleanupImages } from '@/lib/store';
import { logActivity } from '@/lib/activityLog';
import { parseIdProofType } from '@/lib/types';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
  const profile = await getProfile(session.user.id);
  return NextResponse.json(profile ?? null);
}

export async function PUT(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
  const data = await request.json();

  // Identity proof is optional, but a malformed one is a 400 rather than a
  // silently dropped field — a league that requires proof reads these two.
  const idProofType = parseIdProofType(data.idProofType);
  if (idProofType === undefined) {
    return NextResponse.json({ error: 'Invalid identity proof type' }, { status: 400 });
  }
  if (data.idProofUrl != null && (typeof data.idProofUrl !== 'string' || data.idProofUrl.length > 1000)) {
    return NextResponse.json({ error: 'Invalid identity proof URL' }, { status: 400 });
  }
  const idProofUrl = (typeof data.idProofUrl === 'string' && data.idProofUrl.trim()) || null;
  if (idProofUrl && !idProofType) {
    return NextResponse.json({ error: 'Choose which document this is' }, { status: 400 });
  }

  const previous = await getProfile(session.user.id);
  const profile = await setProfile(session.user.id, session.user.email ?? '', {
    ...data,
    idProofType: idProofUrl ? idProofType : null,
    idProofUrl,
  });
  // Photo replaced → drop the old Cloudinary asset unless a player card still uses it
  if (previous?.photo && typeof data.photo === 'string' && data.photo !== previous.photo) {
    await cleanupImages([previous.photo]);
  }
  // Same for a replaced or removed identity document — it has no other referent
  if (previous?.idProofUrl && previous.idProofUrl !== idProofUrl) {
    await cleanupImages([previous.idProofUrl]);
  }
  logActivity(session.user.id, 'account.profile_updated');
  return NextResponse.json(profile);
}

// The account-visibility switch on /profile. Saved on its own, away from the
// cricket-profile form, so a toggle never needs the whole form to validate.
export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }
    const data = await request.json().catch(() => null);
    if (typeof data?.profilePublic !== 'boolean') {
      return NextResponse.json({ error: 'profilePublic must be true or false' }, { status: 400 });
    }
    if (!(await setProfilePublic(session.user.id, data.profilePublic))) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }
    logActivity(session.user.id, 'account.visibility_changed', { subject: data.profilePublic ? 'Public' : 'Private' });
    return NextResponse.json({ profilePublic: data.profilePublic });
  } catch (error) {
    console.error('Error updating account visibility:', error);
    return NextResponse.json({ error: 'Failed to update account visibility' }, { status: 500 });
  }
}
