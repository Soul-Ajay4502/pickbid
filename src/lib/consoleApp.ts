/**
 * The owner console installs as its own app, beside the main Pickbid one. It
 * needs its own manifest `id` and scope to count as a separate app, and both
 * its manifest and icon are served from *outside* `/admin/`: the proxy sends
 * every `/admin/*` request without a session to the login page, and a
 * browser fetches the manifest without cookies.
 */
export const CONSOLE_APP = {
  name: 'Pickbid Console',
  shortName: 'Console',
  manifest: '/admin.webmanifest',
  icon: '/admin-icon',
  // Pavilion green and antique gold, the console's own palette
  bg: '#0e1611',
  green: '#1d4a35',
  gold: '#d1ad5a',
} as const;

/** The icon sizes the console's manifest and pages ask for. */
export const CONSOLE_ICON_SIZES = [180, 192, 512] as const;
