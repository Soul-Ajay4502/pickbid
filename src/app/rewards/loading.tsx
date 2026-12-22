import './rewards.css';

/**
 * Skeleton for the rewards screen. Besides the instant navigation feedback, it
 * is the prefetch boundary that keeps `page.tsx` — which writes — from running
 * on a mere link prefetch.
 */
export default function RewardsLoading() {
  return (
    <div className="rw-scope rw-page min-h-dvh" aria-busy="true">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-14 pt-6 sm:px-6 lg:grid-cols-12 lg:gap-7 lg:px-8">
        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="rw-level h-44 rounded-[1.75rem] opacity-70" />
          <div className="rw-card h-96 opacity-70" />
        </div>
        <div className="flex flex-col gap-3.5 lg:col-span-7">
          <div className="h-9 w-48 rounded-xl bg-white/8" />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="rw-card h-32 opacity-70" />
          ))}
        </div>
      </div>
    </div>
  );
}
