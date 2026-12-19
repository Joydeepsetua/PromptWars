import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";
const variants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-60",
  {
    variants: {
      variant: {
        primary: "bg-primary text-[#19132e] hover:bg-violet-200",
        secondary: "border border-line bg-surface hover:bg-white/10",
        danger: "bg-rose-300 text-rose-950",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);
export function Button({
  className,
  variant,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof variants>) {
  return (
    <button
      type={type}
      className={cn(variants({ variant }), className)}
      {...props}
    />
  );
}
