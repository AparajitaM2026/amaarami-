import { Tabs as RadixTabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/**
 * Tabs with a fixed set of items: `items={[{ value, label }]}`.
 * Renders the tab list; panels go in <TabPanel value="…">.
 */
export function Tabs({ items = [], value, defaultValue, onValueChange, className, children }) {
  return (
    <RadixTabs
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      className={cn("w-full", className)}
    >
      <TabsList
        className="h-auto w-full justify-start gap-1 rounded-field border border-line bg-surface p-1"
        aria-label="Tabs"
      >
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className="rounded-[6px] px-3 py-1.5 text-sm text-ink-muted transition-colors duration-150 data-[state=active]:bg-surface-elevated data-[state=active]:text-ink data-[state=active]:shadow-sm"
          >
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </RadixTabs>
  );
}

export function TabPanel({ value, className, children }) {
  return (
    <TabsContent value={value} className={cn("mt-4 text-sm text-ink-muted", className)}>
      {children}
    </TabsContent>
  );
}

export default Tabs;