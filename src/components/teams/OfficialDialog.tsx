'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { checkImageFile, formatIndianPhone, sanitizeFolder, uploadFile } from '@/lib/utils';
import type { Team, TeamOfficial } from '@/lib/types';

const inputClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm';

/** Adds a coach, manager or owner. Squad-poster only; never affects the auction. */
export default function OfficialDialog({ leagueId, leagueName, team, onAdded, onClose }: {
  leagueId: string;
  leagueName: string;
  team: Team;
  onAdded: (official: TeamOfficial) => void;
  onClose: () => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [contact, setContact] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const problem = checkImageFile(picked);
    if (problem) {
      // Clearing the input lets them re-pick the same file after resizing it.
      e.target.value = '';
      toast.error(problem);
      return;
    }
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) { toast.error('Enter the official’s name'); return; }
    setSaving(true);
    try {
      const photo = file ? await uploadFile(file, `${sanitizeFolder(leagueName)}/officials`) : '';
      const res = await fetch(`/api/leagues/${leagueId}/officials`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId: team.id,
          name: name.trim(),
          role: role.trim() || 'Official',
          contactNumber: formatIndianPhone(contact) || null,
          photo,
        }),
      });
      if (!res.ok) throw new Error();
      const created: TeamOfficial = await res.json();
      toast.success(`${created.name} added to ${team.name}`);
      onAdded(created);
    } catch {
      toast.error('Could not add the official. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent initialFocus={nameRef} className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Add an official to {team.name}</DialogTitle>
          <DialogDescription>Officials appear on the squad poster and take no part in the auction.</DialogDescription>
        </div>
        <form onSubmit={handleSubmit} className="contents">
          <div className="flex items-center gap-4">
            <label title="Upload photo"
              className="relative shrink-0 cursor-pointer rounded-full focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-popover">
              <span className="flex size-16 items-center justify-center rounded-full border border-dashed border-border bg-muted bg-cover bg-center transition-colors hover:border-primary"
                style={preview ? { backgroundImage: `url(${preview})`, borderStyle: 'solid' } : undefined}>
                {!preview && <ImagePlus className="size-5 text-muted-foreground" />}
              </span>
              <input type="file" accept="image/*" className="sr-only" aria-label="Photo" onChange={pickPhoto} />
            </label>
            <label className="block min-w-0 flex-1 space-y-1.5">
              <span className="block text-sm font-medium">Name</span>
              <input ref={nameRef} value={name} onChange={e => setName(e.target.value)} required className={inputClass} />
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">Role</span>
            <input value={role} onChange={e => setRole(e.target.value)} placeholder="e.g. Coach, Manager, Owner" className={inputClass} />
          </label>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">Contact number</span>
            <span className="flex h-10 overflow-hidden rounded-lg border border-border bg-background focus-within:border-primary">
              <span className="flex select-none items-center border-r border-border bg-muted px-3 text-sm text-muted-foreground">+91</span>
              <input value={contact} onChange={e => setContact(e.target.value.replace(/\D/g, '').slice(0, 10))}
                inputMode="numeric" maxLength={10} className="min-w-0 flex-1 bg-transparent px-3 text-sm" />
            </span>
            <span className="block text-xs text-muted-foreground">Kept for your records. It isn’t printed on the poster.</span>
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" size="lg" disabled={saving}>{saving ? 'Adding…' : 'Add official'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
