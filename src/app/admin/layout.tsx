import { displaySerif } from '@/components/landing/fonts';
import { cn } from '@/lib/utils';

/**
 * The owner console's art direction: the landing's premium-classic palette
 * (shared through `.admin-scope` in globals.css) and its serif display face,
 * loaded here so no other app screen preloads it. `NavBar` steps aside on
 * `/admin`, so the console carries its own header.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={cn('admin-scope min-h-screen', displaySerif.variable)}>{children}</div>;
}
