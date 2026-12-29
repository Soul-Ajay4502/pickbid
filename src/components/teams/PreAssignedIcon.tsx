import { Crown, Shield, Star } from 'lucide-react';
import { cn, preAssignedKind, type PreAssignedKind } from '@/lib/utils';

const GLYPH: Record<PreAssignedKind, typeof Star> = { icon: Star, owner: Crown, custom: Shield };

/** Star for an icon, crown for an owner, shield for a custom role — filled, to sit in a chip. */
export default function PreAssignedIcon({ role, className }: { role?: string | null; className?: string }) {
  const Glyph = GLYPH[preAssignedKind(role)];
  return <Glyph aria-hidden="true" className={cn('fill-current', className)} />;
}
