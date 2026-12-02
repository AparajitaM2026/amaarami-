import { PageHeader } from "@/components/ui/PageHeader";
import { ContactSupportForm } from "@/components/help/ContactSupportForm";
import { useAuth } from "@/lib/AuthContext";
import { t } from "@/i18n";

export function HelpContactPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <PageHeader
        title={t("help.contact.title")}
        subtitle={isAuthenticated ? t("help.contact.subtitle") : t("help.contact.subtitle_public")}
      />
      <div className="mt-6 max-w-3xl rounded-card border border-line bg-surface p-5">
        <ContactSupportForm />
      </div>
    </div>
  );
}

export default HelpContactPage;