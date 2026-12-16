import type { ReactNode } from "react";

interface PageProps {
  children: ReactNode;
  wide?: boolean;
  className?: string;
}

export function Page({ children, wide = false, className = "" }: PageProps) {
  const classes = ["page", wide && "page-wide", className]
    .filter(Boolean)
    .join(" ");
  return <main className={classes}>{children}</main>;
}
