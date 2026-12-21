import SeoPage, { seoPageMetadata, type SeoPageContent } from '@/components/seo/SeoPage';
import { SITE_NAME } from '@/lib/seo';

const CONTENT: SeoPageContent = {
  path: '/resources/live-stream-cricket-match',
  title: 'How to Live Stream a Cricket Match on YouTube with a Score Overlay',
  metaDescription:
    'Stream a local cricket match to YouTube with live score graphics: set up the ' +
    'channel, add the score overlay to OBS or a phone streaming app, test it, and ' +
    'fix the errors that stop most first streams.',
  breadcrumb: 'Live stream a cricket match',
  kicker: 'Guide',
  h1: 'How to Live Stream a Cricket Match on YouTube',
  intro: [
    'YouTube carries the video and stores it afterwards, free. ' +
      `${SITE_NAME} adds the score: a broadcast strip along the bottom of the picture ` +
      'with the score, both batters, the bowler and the over, plus a graphic for every ' +
      'six, four and wicket. It updates from the ball-by-ball scorer, so nobody edits ' +
      'graphics during the match.',
    'The video never passes through us. The overlay is a see-through web page that ' +
      'your streaming app lays over the camera, so the setup is the same whether you ' +
      'stream from a laptop or a phone.',
  ],
  sections: [
    {
      heading: 'What you need',
      body: ['Gather these before match day. The first one takes the longest.'],
      points: [
        {
          term: 'A YouTube channel with live streaming switched on',
          description:
            'YouTube can take up to 24 hours to enable it the first time, so do it at ' +
            'least a day ahead. A brand-new channel with no subscribers is fine — see ' +
            'Step 1.',
        },
        {
          term: 'A laptop with OBS Studio, or a phone with Prism Live Studio',
          description:
            'Both are free. A laptop gives better quality and more control; a phone on a ' +
            'tripod is simpler to carry to the ground.',
        },
        {
          term: 'A camera',
          description:
            'On a laptop: a webcam, a camera through a capture card, or a phone used as a ' +
            'webcam (DroidCam or Camo). On a phone: the phone’s own camera.',
        },
        {
          term: 'Upload speed of at least 5 Mbps',
          description:
            'Enough for 720p. Aim for 8–10 Mbps for 1080p. Test the hotspot or Wi-Fi you ' +
            'will actually use, at the ground.',
        },
        {
          term: 'A second phone for scoring',
          description:
            'The graphics follow the ball-by-ball scorer, so whoever runs the camera ' +
            'should not also be scoring.',
        },
        {
          term: 'Power and a tripod',
          description:
            'A three-hour stream drains a phone and a laptop battery. Bring a power bank ' +
            'or an extension cord.',
        },
      ],
    },
    {
      heading: 'Step 1: Switch on live streaming in YouTube',
      body: [
        'Open YouTube Studio on a computer and choose Create → Go live. Verify your ' +
          'phone number if YouTube asks. If it says live streaming will be available in ' +
          '24 hours, that is the wait — nothing else will connect until it ends.',
        'You don’t need any subscribers to stream from OBS or Prism. The 50-subscriber ' +
          'rule only applies to going live from YouTube’s own phone app.',
      ],
      points: [
        {
          term: 'Streaming from OBS or Prism: no subscriber minimum',
          description:
            'These send the video as an encoder stream, which any verified channel can ' +
            'do — even one created today with zero subscribers.',
        },
        {
          term: 'Going live from the YouTube app: 50 subscribers',
          description:
            'YouTube’s own phone app only allows live streaming once the channel has at ' +
            'least 50 subscribers. This is why a new league channel should use Prism on ' +
            'the phone instead.',
        },
        {
          term: 'What every channel needs',
          description:
            'A verified phone number, live streaming enabled (the 24-hour wait), and no ' +
            'live-streaming restrictions on the channel in the last 90 days.',
        },
      ],
    },
    {
      heading: `Step 2: Copy the overlay link from ${SITE_NAME}`,
      body: [
        'Open the match in your league’s Matches screen and tap Stream overlay, then ' +
          'Copy. Only the league’s organizers see the button.',
        'Each match has its own link, so copy it again for the next match. Before the ' +
          'first ball the overlay shows the two teams and the toss; once scoring starts ' +
          'it switches to the live strip by itself.',
      ],
    },
    {
      heading: 'Step 3, on a laptop: set up OBS Studio',
      body: ['Install OBS Studio from obsproject.com, then:'],
      points: [
        {
          term: '1. Connect YouTube',
          description:
            'The first time OBS opens it offers the Auto-Configuration Wizard. Choose ' +
            '“Optimize for streaming”, service “YouTube - RTMPS”, then Connect Account and ' +
            'sign in with the channel’s Google account. Leave “Prefer hardware encoding” ' +
            'ticked.',
        },
        {
          term: '2. Pick the quality',
          description:
            'Let the wizard’s bandwidth test choose, or set it yourself: Settings → Video, ' +
            '1280×720 (or 1920×1080) at 30 fps; Settings → Output, about 2500 kbps for ' +
            '720p or 4500 kbps for 1080p.',
        },
        {
          term: '3. Add the camera',
          description: 'Sources → + → Video Capture Device, and pick your camera.',
        },
        {
          term: '4. Add the score overlay',
          description:
            'Sources → + → Browser. Paste the overlay link into URL and set the width ' +
            'and height to your video size (1920 × 1080 or 1280 × 720). In the Sources ' +
            'list, drag it above the camera.',
        },
        {
          term: '5. Check the preview',
          description:
            'You should see the camera picture with the score strip along the bottom and ' +
            'the league name at the top left.',
        },
      ],
    },
    {
      heading: 'Step 3, on a phone: set up Prism Live Studio',
      body: [
        'Install Prism Live Studio and sign in to YouTube inside the app. Turn the phone ' +
          'to landscape and set the resolution to 720p.',
        'Open Widgets and add a Web widget, paste the overlay link and stretch it over ' +
          'the whole picture. If your version of the app has no web widget, stream from ' +
          'a laptop with OBS instead — the overlay needs an app that can show a web page ' +
          'over the camera.',
      ],
    },
    {
      heading: 'Step 4: Test before the real match',
      body: [
        'Do a five-minute rehearsal a day or two before. In YouTube Studio set the stream ' +
          'to Unlisted, start streaming from OBS or Prism, and within about twenty ' +
          'seconds YouTube Studio shows your picture and a connection status.',
        'Score a few balls in a practice match while you watch: the strip should update ' +
          'within a couple of seconds, and a six should bring up the big SIX graphic. ' +
          'Then delete the practice scorecard.',
      ],
    },
    {
      heading: 'Step 5: On match day',
      body: [
        'Start the stream ten minutes before the toss so viewers can join. Set the ' +
          'visibility to Public and share the YouTube link in your league’s group.',
        'From then on the graphics run themselves: the strip during each innings, a ' +
          'SIX, FOUR or OUT graphic on those balls, the innings-break card with the ' +
          'target, and the result with the player of the match at the end. If the ' +
          'scorer loses signal, their phone keeps the balls and the stream catches up ' +
          'when they sync.',
        'When the match ends, stop the stream. YouTube keeps the recording on your ' +
          'channel, graphics included.',
      ],
    },
    {
      heading: 'When something goes wrong',
      body: ['The problems first streams actually hit, and the fix for each.'],
      points: [
        {
          term: '“Failed to connect to any servers” in the OBS wizard',
          description:
            'Usually live streaming isn’t enabled on the channel yet (see Step 1), or a ' +
            'VPN, firewall or office Wi-Fi is blocking OBS. Go Back, untick the bandwidth ' +
            'test, apply the settings, and try Start Streaming on a phone hotspot.',
        },
        {
          term: 'The overlay is a black or white box',
          description:
            'Check the link is the overlay link (it ends in /overlay), not the match page. ' +
            'In OBS, right-click the Browser source → Refresh.',
        },
        {
          term: 'The score stops updating',
          description:
            'Check the scorer’s phone is online and the match is being scored in ' +
            `${SITE_NAME}. The overlay follows the scorer, so nothing changes until a ` +
            'ball is entered.',
        },
        {
          term: 'The stream keeps buffering',
          description:
            'Your upload can’t keep up. Drop to 720p and 2500 kbps, move closer to the ' +
            'hotspot, or get the other phones off that connection.',
        },
        {
          term: 'The graphics are cut off or too small',
          description:
            'Make the Browser source the same size as the video in Settings → Video, and ' +
            'stretch it edge to edge.',
        },
      ],
    },
  ],
  faqs: [
    {
      question: 'Do I need subscribers to live stream on YouTube?',
      answer:
        'Not when you stream from OBS on a laptop or Prism Live Studio on a phone — a new ' +
        'channel with zero subscribers can go live once streaming is enabled. Only going ' +
        'live from YouTube’s own phone app needs at least 50 subscribers.',
    },
    {
      question: 'Does it cost anything to live stream a cricket match this way?',
      answer:
        `No. YouTube, OBS Studio, Prism Live Studio and the ${SITE_NAME} overlay are all ` +
        'free. The only costs are your own camera, tripod and mobile data.',
    },
    {
      question: 'Can I stream with just one phone?',
      answer:
        'Yes, with Prism Live Studio and its web widget. Use a second phone for scoring ' +
        'though — the camera phone is busy streaming, and the graphics come from the ' +
        'scorer.',
    },
    {
      question: 'How much mobile data does a stream use?',
      answer:
        'At 720p and 2500 kbps, roughly 1.1 GB an hour of upload. A three-hour match is ' +
        'around 3.5 GB, so check the hotspot’s data plan.',
    },
    {
      question: 'Does the video go through Pickbid?',
      answer:
        'No. Your streaming app sends the video straight to YouTube. The overlay is only ' +
        'the score graphics, loaded from the same live score the match centre shows.',
    },
    {
      question: 'Can I stream to Facebook instead of YouTube?',
      answer:
        'Yes. The overlay works with any platform your streaming app can send to; in ' +
        'OBS, pick Facebook Live as the service instead of YouTube.',
    },
    {
      question: 'Can people follow the score without watching the stream?',
      answer:
        'Yes. Every match has a public match centre with the live score, scorecard and ' +
        'ball-by-ball commentary. Share it alongside the YouTube link for anyone on a ' +
        'weak connection.',
    },
  ],
  cta: {
    heading: 'Score your next match live',
    body:
      'Set up the league and fixtures, score the match ball by ball, and the stream ' +
      'graphics come with it.',
    href: '/leagues/new',
    label: 'Create a league free',
  },
  related: [
    {
      href: '/cricket-tournament-management',
      label: 'Cricket tournament management',
      description: 'Fixtures, ball-by-ball scoring, points table and stats in one place.',
    },
    {
      href: '/tools/cricket-fixture-generator',
      label: 'Cricket fixture generator',
      description: 'A round-robin schedule for the matches you’re going to stream.',
    },
    {
      href: '/resources/how-to-organize-cricket-auction',
      label: 'How to organize a cricket auction',
      description: 'The run sheet for auction night, before the season starts.',
    },
  ],
};

export const metadata = seoPageMetadata(CONTENT);

export default function LiveStreamCricketMatchPage() {
  return <SeoPage content={CONTENT} />;
}
