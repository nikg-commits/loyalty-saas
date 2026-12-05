import { readableTextColor } from "@/lib/contrast";

export interface StampCardBusiness {
  name: string;
  slug: string;
  brandPrimary: string;
  brandBackground: string;
  logoVersion: number | null;
}

export function logoUrl(b: Pick<StampCardBusiness, "slug" | "logoVersion">): string | null {
  return b.logoVersion === null ? null : `/api/logo/${encodeURIComponent(b.slug)}?v=${b.logoVersion}`;
}

/** Visual card. Pure presentation, used on the customer page, in settings preview and on the scanner. */
export function StampCard(props: {
  business: StampCardBusiness;
  stampCount: number;
  threshold: number;
  reward: string;
  eligible: boolean;
  blocked?: boolean;
  compact?: boolean;
}) {
  const { business, stampCount, threshold, reward, eligible, blocked, compact } = props;
  const text = readableTextColor(business.brandBackground);
  const filled = Math.min(stampCount, threshold);
  const logo = logoUrl(business);
  return (
    <section
      aria-label={`Stempelkarte ${business.name}`}
      className="relative overflow-hidden rounded-3xl border border-black/5 p-5 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.25)]"
      style={{ backgroundColor: business.brandBackground, color: text }}
    >
      <div className="flex items-center gap-3">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- small, already size-limited logo served from our API
          <img src={logo} alt="" className="h-12 w-12 rounded-xl bg-white object-contain p-1" />
        ) : (
          <div
            aria-hidden
            className="flex h-12 w-12 items-center justify-center rounded-xl font-display text-xl font-bold"
            style={{ backgroundColor: business.brandPrimary, color: readableTextColor(business.brandPrimary) }}
          >
            {business.name.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-bold leading-tight">{business.name}</h2>
          <p className="text-sm opacity-80">
            {threshold} Stempel = {reward}
          </p>
        </div>
      </div>

      <ol
        className={`mt-5 grid gap-2 ${threshold > 12 ? "grid-cols-6" : "grid-cols-5"}`}
        aria-label={`${filled} von ${threshold} Stempeln`}
      >
        {Array.from({ length: threshold }, (_, i) => {
          const on = i < filled;
          return (
            <li
              key={i}
              aria-hidden
              className={`flex aspect-square items-center justify-center rounded-full border-2 text-sm font-bold ${compact ? "" : "text-base"}`}
              style={{
                borderColor: business.brandPrimary,
                backgroundColor: on ? business.brandPrimary : "transparent",
                color: on ? readableTextColor(business.brandPrimary) : business.brandPrimary,
              }}
            >
              {on ? "✓" : i + 1}
            </li>
          );
        })}
      </ol>

      <p className="mt-4 text-lg font-semibold" aria-live="polite">
        {blocked
          ? "Diese Karte ist gesperrt."
          : eligible
            ? `Karte voll: ${reward} einlösbar!`
            : `${filled} von ${threshold} Stempeln`}
        {stampCount > threshold && !blocked ? ` (+${stampCount - threshold} für die nächste Runde)` : ""}
      </p>
    </section>
  );
}
