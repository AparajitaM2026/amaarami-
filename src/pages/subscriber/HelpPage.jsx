import { LifeBuoy } from "lucide-react";
import { PlaceholderPage } from "@/pages/subscriber/PlaceholderPage";

export function HelpPage() {
  return (
    <PlaceholderPage titleKey="pages.help.title" subtitleKey="pages.help.subtitle" icon={LifeBuoy} />
  );
}

export default HelpPage;