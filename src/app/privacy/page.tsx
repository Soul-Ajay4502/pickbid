import { buildPageMetadata } from '@/lib/seo';

const PAGE_TITLE = 'Privacy Policy';
const PAGE_DESCRIPTION =
  'How Pickbid handles your data: what we collect when you sign in with ' +
  'Google, how league and player information is stored and shared, and the ' +
  'choices you have.';

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 animate-fade-in-up">
      <h1 className="text-3xl font-black tracking-tight text-gradient-green mb-2">Privacy Policy</h1>
      <p className="text-xs text-muted-foreground/60 mb-8">Last updated: 30 December 2026</p>

      <div className="space-y-5 text-sm text-muted-foreground leading-relaxed">
        <h2 className="text-lg font-bold text-foreground">What we collect</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong className="text-foreground">Account information.</strong> When you
            sign in with Google we receive your name, email address and profile
            photo. We use these to identify your account and show who created or
            joined a league. We never see your Google password.
          </li>
          <li>
            <strong className="text-foreground">League content.</strong> League names,
            team details, player names, roles, stats and player photos that you or
            your league organizer add to the platform.
          </li>
          <li>
            <strong className="text-foreground">Usage data.</strong> We use Vercel
            Analytics and Speed Insights to understand aggregate usage and
            performance. This data is anonymized and does not build advertising
            profiles.
          </li>
          <li>
            <strong className="text-foreground">Account activity.</strong> When you
            are signed in, we record the days you use Pickbid and the actions you
            take, such as signing in, creating a league, adding a player or
            recording a sale, with the time and the league involved. This is linked
            to your account. Only the Pickbid team can see this log, and we use it
            to understand how the app is used and to provide support. It is deleted
            if your account is deleted.
          </li>
        </ul>

        <h2 className="text-lg font-bold text-foreground pt-2">How your content is shared</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong className="text-foreground">Public leagues</strong> are visible to
            anyone: they appear on the Discover page, can be found through search
            engines, and their league name and organizer name may appear in search
            results and on the Global Leaderboard.
          </li>
          <li>
            <strong className="text-foreground">Private leagues</strong> are reachable
            only by people who have the link or join code, and we ask search
            engines not to index them.
          </li>
        </ul>

        <h2 className="text-lg font-bold text-foreground pt-2">Where data lives</h2>
        <p>
          The app is hosted on Vercel, league data is stored in a managed
          PostgreSQL database, and player photos are stored with Cloudinary. A
          session cookie keeps you signed in; your theme preference is stored in
          your browser. We do not sell your data.
        </p>

        <h2 className="text-lg font-bold text-foreground pt-2">Advertising</h2>
        <p>
          Pickbid shows ads served by Google AdSense. Third-party vendors,
          including Google, use cookies to serve ads based on your prior visits
          to this website or other websites. Google&apos;s use of advertising
          cookies enables it and its partners to serve ads to you based on your
          visits to Pickbid and/or other sites on the Internet. Ads are never
          shown on live-stream overlays, and we never share your league content,
          documents or contact details with advertisers.
        </p>
        <p>
          You can opt out of personalised advertising in{' '}
          <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline underline-offset-2">
            Google&apos;s Ads Settings
          </a>
          , or opt out of some third-party vendors&apos; cookies at{' '}
          <a href="https://www.aboutads.info/choices" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline underline-offset-2">
            aboutads.info
          </a>
          . Learn more in{' '}
          <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline underline-offset-2">
            how Google uses information from sites that use its services
          </a>
          .
        </p>

        <h2 className="text-lg font-bold text-foreground pt-2">Your choices</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>League creators can edit or delete their leagues, players and teams at any time.</li>
          <li>You can switch a league between public and private in its settings at any time.</li>
          <li>Signing out removes the session from your browser.</li>
          <li>
            You can delete your account from your profile page at any time. This removes
            your profile, identity proof, badges, messages and the leagues you created;
            cards you hold in other organizers&apos; leagues stay with those leagues, no
            longer linked to you. For any other data request, contact us at the address
            below.
          </li>
        </ul>

        <h2 className="text-lg font-bold text-foreground pt-2">Contact</h2>
        <p>
          Questions about this policy or your data:{' '}
          <a href="mailto:admin@pickbid.online" className="text-primary hover:underline underline-offset-2">
            admin@pickbid.online
          </a>
          .
        </p>

        <p className="pt-2 text-xs text-muted-foreground/60">
          We may update this policy as the product evolves; material changes will be
          reflected on this page with a new date.
        </p>
      </div>
    </div>
  );
}
