import type { ReactNode } from "react";

interface PageProps {
  children: ReactNode;
  wide?: boolean;
}

export function Page({ children, wide = false }: PageProps) {
  return <main className={wide ? "page page-wide" : "page"}>{children}</main>;
}
