import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, Film, Globe2, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { pageMeta } from "@/lib/pageMeta";

function AboutPage() {
  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <PageHeader
        title="About AmaarAmi"
        subtitle="Bengali & South Asian cinema, web series, shorts, and live entertainment—curated for viewers worldwide."
      />

      <div className="mt-8 space-y-6">
        <section className="rounded-card border border-line bg-surface p-6">
          <div className="flex items-center gap-2.5 text-brand">
            <Film className="h-5 w-5" />
            <h2 className="font-display text-lg font-semibold text-ink">Our Streaming Service</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            AmaarAmi (<strong className="text-ink">amaarami.com</strong>) is a digital over-the-top (OTT) streaming
            platform dedicated to Bengali films, original web series, short films, and live television channels.
            It is free to watch, supported by advertising. A free account adds multi-profile household access and
            dedicated Kids controls.
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-card border border-line bg-surface p-6">
            <div className="flex items-center gap-2.5 text-brand">
              <Globe2 className="h-5 w-5" />
              <h2 className="font-display text-base font-semibold text-ink">Global Operations (UAE)</h2>
            </div>
            <p className="mt-2 text-sm font-semibold text-ink">OTT Arabia FZ-LLC</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              FDCW1097 Compass Building, Al Shohada Road, Al Hamra Industrial Zone-FZ, Ras Al Khaimah,
              United Arab Emirates, PO Box 50819.
            </p>
            <p className="mt-2 text-xs text-ink-subtle">
              Operates AmaarAmi for viewers in the United Arab Emirates and all international markets outside India.
            </p>
          </div>

          <div className="rounded-card border border-line bg-surface p-6">
            <div className="flex items-center gap-2.5 text-brand">
              <Building2 className="h-5 w-5" />
              <h2 className="font-display text-base font-semibold text-ink">India Operations</h2>
            </div>
            <p className="mt-2 text-sm font-semibold text-ink">OTT Solutions Private Limited</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              24B Nakuleswar Bhattacharjee Lane, Ground Floor, Kolkata - 700026, West Bengal, India.
            </p>
            <p className="mt-2 text-xs text-ink-subtle">
              Operates AmaarAmi for subscribers and viewers in India.
            </p>
          </div>
        </section>

        <section className="rounded-card border border-line bg-surface p-6">
          <div className="flex items-center gap-2.5 text-brand">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="font-display text-base font-semibold text-ink">Trust, Licensing & Viewer Safety</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            All titles on AmaarAmi are distributed under licensed agreements with rights holders, with clear maturity
            ratings, parental PIN controls, and transparent privacy practices. Have questions?{" "}
            <Link to="/contact" className="font-semibold text-brand hover:underline">
              Contact our support team
            </Link>{" "}
            or browse our{" "}
            <Link to="/help" className="font-semibold text-brand hover:underline">
              Help Center
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_subscriber/about")({
  head: () =>
    pageMeta(
      "About Us",
      "AmaarAmi is operated by OTT Arabia FZ-LLC (UAE) and OTT Solutions Private Limited (India), bringing Bengali films, web series, and shorts worldwide.",
    ),
  component: AboutPage,
});
