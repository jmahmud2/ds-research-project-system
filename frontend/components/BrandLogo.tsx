/** Department lockup. Light and dark SVG swap with the html.dark class. */
import { withBasePath } from "@/lib/basePath";

export function BrandLogo({ className = "h-14 w-auto max-w-full" }: { className?: string }) {
  return (
    <>
      <img
        src={withBasePath("/ds-logo.svg")}
        alt="Department of Data Science, City University of Hong Kong"
        className={`dark:hidden ${className}`}
      />
      <img
        src={withBasePath("/ds-logo-dark.svg")}
        alt="Department of Data Science, City University of Hong Kong"
        className={`hidden dark:block ${className}`}
      />
    </>
  );
}
