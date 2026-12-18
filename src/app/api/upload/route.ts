import { NextRequest, NextResponse } from 'next/server';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from '@/lib/utils';
import { withinRateLimit, clientIp, RATE_LIMITED } from '@/lib/rateLimit';

// Anonymous card creation is a supported flow, so this endpoint can't require
// a session — instead it strictly limits what can be uploaded and where.
// The pickers check the same ceiling client-side; this is the one that counts.
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

/** Mirror of the client-side sanitizeFolder rule, enforced server-side. */
function sanitizeFolder(raw: string): string {
  return (
    raw
      .split('/')
      .filter(Boolean)
      .slice(0, 3)
      .map((seg) => seg.toLowerCase().replace(/[^a-z0-9_-]+/g, '_'))
      .join('/') || 'uploads'
  );
}

export async function POST(request: NextRequest) {
  try {
    // Anonymous by design, so the limit is per IP. Generous, because a bulk
    // photo upload and a registration drive behind one mobile-carrier IP are
    // both real, but a script can't fill the Cloudinary account
    if (!(await withinRateLimit('upload', clientIp(request), 300, 10 * 60))) {
      return NextResponse.json(RATE_LIMITED, { status: 429 });
    }
    const form = await request.formData();
    const file = form.get('file') as File | null;
    const folder = sanitizeFolder((form.get('folder') as string | null) ?? 'uploads');

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Only image uploads are allowed' }, { status: 415 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: `Image must be under ${MAX_UPLOAD_LABEL}` },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await uploadToCloudinary(buffer, folder);

    return NextResponse.json({ url });
  } catch (error) {
    // Cloudinary answers 400 for a file whose real format isn't an allowed image
    if ((error as { http_code?: number } | null)?.http_code === 400) {
      return NextResponse.json({ error: 'Only image uploads are allowed' }, { status: 415 });
    }
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
