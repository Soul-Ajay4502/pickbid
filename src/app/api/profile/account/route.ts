import { NextRequest, NextResponse, after } from 'next/server';
import { auth } from '@/auth';
import { cleanupImages, deleteAccount, getAccountDeletionPreview } from '@/lib/store';
import { revalidateHub } from '@/lib/tournamentHub';
import { removeResendContact } from '@/lib/resendContacts';

/** The word the user types to confirm, checked here as well as in the dialog. */
const CONFIRM_WORD = 'DELETE';

// What deleting this account would remove, for the confirmation dialog
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }
    const preview = await getAccountDeletionPreview(session.user.id);
    return NextResponse.json(preview, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error loading account deletion preview:', error);
    return NextResponse.json({ error: 'Failed to load account details' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }
    const data = await request.json().catch(() => null);
    if (data?.confirm !== CONFIRM_WORD) {
      return NextResponse.json({ error: `Type ${CONFIRM_WORD} to confirm` }, { status: 400 });
    }

    const deleted = await deleteAccount(session.user.id);
    if (!deleted) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }
    // Nothing is logged to user_activity: the account's rows went with it
    revalidateHub(...deleted.leagueSlugs);
    removeResendContact(deleted.email);
    // A creator's leagues can carry hundreds of photos; don't hold the reply for them
    after(() => cleanupImages(deleted.imageUrls));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting account:', error);
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 });
  }
}
