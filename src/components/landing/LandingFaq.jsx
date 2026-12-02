import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { t } from "@/i18n";

const QUESTIONS = ["what", "cost", "devices", "kids", "cancel", "quality"];

/** Placeholder FAQ — six questions, translated through one key family. */
export function LandingFaq() {
  return (
    <section className="page-x border-t border-line py-14 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-display text-d4 font-semibold text-ink">{t("landing.faq.title")}</h2>
        <Accordion type="single" collapsible className="mt-6">
          {QUESTIONS.map((key) => (
            <AccordionItem key={key} value={key} className="border-line">
              <AccordionTrigger className="text-start text-sm font-medium text-ink hover:no-underline">
                {t(`landing.faq.${key}.q`)}
              </AccordionTrigger>
              <AccordionContent className="text-sm leading-relaxed text-ink-muted">
                {t(`landing.faq.${key}.a`)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <p className="mt-6 text-[12px] text-ink-subtle">{t("landing.faq.note")}</p>
      </div>
    </section>
  );
}

export default LandingFaq;