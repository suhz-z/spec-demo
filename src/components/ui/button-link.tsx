import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";

import { cn } from "@/lib/cn";

type ButtonLinkVariant = "primary" | "secondary" | "ghost";
type ButtonLinkSize = "md" | "lg";

export type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonLinkVariant;
  size?: ButtonLinkSize;
  block?: boolean;
  children: ReactNode;
};

export function ButtonLink({
  variant = "primary",
  size = "md",
  block = false,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      {...props}
      className={cn(
        buttonVariants({
          variant: variant === "primary" ? "default" : variant,
          size: size === "lg" ? "lg" : "default",
        }),
        "sg-button",
        `sg-button--${variant}`,
        block && "sg-button--block",
        className,
      )}
    >
      {children}
    </Link>
  );
}
