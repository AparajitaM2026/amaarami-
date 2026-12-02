import { Toaster } from "@/components/ui/toaster";
import { toast, useToast } from "@/components/ui/use-toast";

/**
 * The single toast provider for the app. Mounted once in the root document.
 * Screens call `toast({ title, description })` or `useToast()`.
 */
export function AppToastProvider({ children }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}

export { toast, useToast };
export default AppToastProvider;