'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { checkImageFile, cloudinaryImage, sanitizeFolder, uploadFile } from '@/lib/utils';
import type { Sponsor } from '@/lib/types';

const inputClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm';

/** "example.com" → "https://example.com"; anything with a scheme is left alone. */
function withScheme(url: string): string {
  const u = url.trim();
  return !u || /^[a-z][a-z\d+.-]*:\/\//i.test(u) ? u : `https://${u}`;
}

/** Adds a sponsor, or edits one when `sponsor` is given. */
export default function SponsorDialog({ leagueId, leagueName, sponsor, onSaved, onClose }: {
  leagueId: string;
  leagueName: string;
  sponsor: Sponsor | null;
  onSaved: (saved: Sponsor) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(sponsor?.name ?? '');
  const [website, setWebsite] = useState(sponsor?.website ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(sponsor?.logoUrl ? cloudinaryImage(sponsor.logoUrl, { w: 480, h: 300, mode: 'fit' }) : '');
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // A picked file's preview is an object URL; free it when replaced or closed
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const tooBig = checkImageFile(f);
    if (tooBig) {
      // Clearing the input lets them re-pick the same file after resizing it
      e.target.value = '';
      toast.error(tooBig);
      return;
    }
    setFile(f);
    setRemoveLogo(false);
    setPreview(URL.createObjectURL(f));
  }

  function clearLogo() {
    setFile(null);
    setPreview('');
    setRemoveLogo(true);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) { toast.error('Sponsor name is required'); return; }
    setSaving(true);
    try {
      // Edits send a logo only when it changed, so an untouched one is kept
      let logoUrl: string | undefined = sponsor && !removeLogo ? undefined : '';
      if (file) logoUrl = await uploadFile(file, `${sanitizeFolder(leagueName)}/sponsors`);
      const body = {
        name: name.trim(),
        website: withScheme(website) || null,
        ...(logoUrl !== undefined ? { logoUrl } : {}),
      };
      const res = await fetch(`/api/leagues/${leagueId}/sponsors`, {
        method: sponsor ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sponsor ? { sponsorId: sponsor.id, ...body } : body),
      });
      if (!res.ok) throw new Error();
      onSaved(await res.json());
      toast.success(sponsor ? 'Sponsor updated' : 'Sponsor added');
    } catch {
      toast.error(sponsor ? 'Failed to update sponsor' : 'Failed to add sponsor');
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>{sponsor ? `Edit ${sponsor.name}` : 'Add a sponsor'}</DialogTitle>
          <DialogDescription>Their logo scrolls on the sponsor wall and the Tournament Hub.</DialogDescription>
        </div>
        <form onSubmit={handleSubmit} className="contents">
          <div>
            <button type="button" onClick={() => fileRef.current?.click()} disabled={saving}
              aria-label={preview ? 'Change logo' : 'Upload logo'}
              className="group relative flex aspect-16/9 w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-white transition-colors hover:border-primary/50">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="max-h-[80%] max-w-[80%] object-contain" />
              ) : (
                <span className="flex flex-col items-center gap-1.5 text-sm font-medium text-slate-500">
                  <ImagePlus className="size-6" />Upload logo
                  <span className="text-xs font-normal text-slate-400">PNG with a transparent background looks best</span>
                </span>
              )}
              {preview && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                  Change logo
                </span>
              )}
            </button>
            {preview && (
              <button type="button" onClick={clearLogo} disabled={saving}
                className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive">
                <X className="size-3" />Remove logo
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickFile} />
          </div>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus
              placeholder="e.g. Malabar Sports" className={inputClass} />
          </label>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">Website <span className="font-normal text-muted-foreground">(optional)</span></span>
            <input value={website} onChange={(e) => setWebsite(e.target.value)} inputMode="url" autoComplete="url"
              placeholder="example.com" className={inputClass} />
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" size="lg" disabled={saving}>{saving ? 'Saving…' : sponsor ? 'Save changes' : 'Add sponsor'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
