import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium leading-none transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-ink text-white",
        accent: "border-transparent bg-terracotta-600 text-white",
        soft: "border-transparent bg-terracotta-50 text-terracotta-700",
        outline: "border-line bg-white text-ink",
        glass: "border-white/40 bg-white/85 text-ink",
        sand: "border-transparent bg-sand text-ink",
        sky: "border-transparent bg-sky text-ink",
        success: "border-transparent bg-emerald-50 text-emerald-800",
      },
    },
    defaultVariants: { variant: "outline" },
  },
);

function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
