import { NotFound } from "@/components/NotFound";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useEnvironment } from "@/hooks/useEnvironment";

/** Renders its children outside production; the 404 page once it is live. */
export function DevOnly({ children }) {
  const { isProduction, isLoading } = useEnvironment();

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-content p-6">
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (isProduction) return <NotFound />;

  return children;
}

export default DevOnly;