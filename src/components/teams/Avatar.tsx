import { initials } from '@/components/chat/format';
import { cloudinaryImage, cn } from '@/lib/utils';

/** A small round photo, or the person's initials when there isn't one. */
export default function Avatar({ name, photo, className }: { name: string; photo: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full bg-muted bg-cover bg-center text-[11px] font-bold text-muted-foreground',
        className,
      )}
      style={photo ? { backgroundImage: `url(${JSON.stringify(cloudinaryImage(photo, { w: 96, h: 96 }))})` } : undefined}
    >
      {!photo && initials(name)}
    </span>
  );
}
