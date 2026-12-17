import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail, MapPin, MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { pageMeta } from "@/lib/pageMeta";

function ContactPage() {
  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <PageHeader
        title="Contact Us"
        subtitle="Reach the AmaarAmi support, licensing, or grievance team."
      />

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <section className="rounded-card border border-line bg-surface p-6">
          <div className="flex items-center gap-2.5 text-brand">
            <Mail className="h-5 w-5" />
            <h2 className="font-display text-base font-semibold text-ink">Support & Inquiries</h2>
          </div>
          <p className="mt-3 text-sm text-ink-muted">
            For account help, copyright notices, or general inquiries:
          </p>
          <div className="mt-4 space-y-2 text-sm">
            <p>
              <span className="text-ink-subtle">Support Email: </span>
              <a href="mailto:support@amaarami.com" className="font-semibold text-brand hover:underline">
                support@amaarami.com
              </a>
            </p>
            <p>
              <span className="text-ink-subtle">Corporate Email: </span>
              <a href="mailto:info@ottsol.com" className="font-semibold text-brand hover:underline">
                info@ottsol.com
              </a>
            </p>
          </div>
          <Link
            to="/help/contact"
            className="mt-5 inline-flex h-9 items-center gap-2 rounded-field bg-brand px-4 text-sm font-semibold text-brand-on transition-colors hover:bg-brand-hover"
          >
            <MessageSquare className="h-4 w-4" />
            Submit Support Ticket
          </Link>
        </section>

        <section className="rounded-card border border-line bg-surface p-6">
          <div className="flex items-center gap-2.5 text-brand">
            <MapPin className="h-5 w-5" />
            <h2 className="font-display text-base font-semibold text-ink">Registered Offices</h2>
          </div>
          <div className="mt-3 space-y-4 text-sm">
            <div>
              <p className="font-semibold text-ink">OTT Arabia FZ-LLC (UAE & International)</p>
              <p className="mt-1 text-ink-muted">
                FDCW1097 Compass Building, Al Shohada Road, Al Hamra Industrial Zone-FZ, Ras Al Khaimah,
                United Arab Emirates, PO Box 50819
              </p>
            </div>
            <div className="border-t border-line pt-3">
              <p className="font-semibold text-ink">OTT Solutions Private Limited (India)</p>
              <p className="mt-1 text-ink-muted">
                24B Nakuleswar Bhattacharjee Lane, Ground Floor, Kolkata - 700026, West Bengal, India
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_subscriber/contact")({
  head: () =>
    pageMeta(
      "Contact Us",
      "Contact OTT Arabia FZ-LLC and OTT Solutions Private Limited for AmaarAmi support and corporate inquiries.",
    ),
  component: ContactPage,
});
