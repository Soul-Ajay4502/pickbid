import type { Metadata, Viewport } from 'next';
import { displaySerif } from '@/components/landing/fonts';
import { cn } from '@/lib/utils';
import { CONSOLE_APP } from '@/lib/consoleApp';

// The console installs as its own app: these replace the main app's manifest
// and icons on every /admin page, so "Install" here adds a second icon
// rather than offering the main app again. See lib/consoleApp.ts.
export const metadata: Metadata = {
  manifest: CONSOLE_APP.manifest,
  applicationName: CONSOLE_APP.name,
  appleWebApp: { capable: true, title: CONSOLE_APP.shortName, statusBarStyle: 'black-translucent' },
  icons: {
    icon: `${CONSOLE_APP.icon}?size=192`,
    apple: `${CONSOLE_APP.icon}?size=180`,
  },
};

export const viewport: Viewport = { themeColor: CONSOLE_APP.bg };

/**
 * The owner console's art direction: the landing's premium-classic palette
 * (shared through `.admin-scope` in globals.css) and its serif display face,
 * loaded here so no other app screen preloads it. `NavBar` steps aside on
 * `/admin`, so the console carries its own header.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={cn('admin-scope min-h-screen', displaySerif.variable)}>{children}</div>;
}
