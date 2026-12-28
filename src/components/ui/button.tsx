import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full cursor-pointer transition-transform duration-300 outline-none focus-visible:ring-1 focus-visible:ring-foreground",
  {
    variants: {
      variant: {
        glass: "liquid-glass text-foreground hover:scale-[1.03]",
        solid: "bg-primary text-primary-foreground hover:scale-[1.03]",
      },
    },
    defaultVariants: { variant: "glass" },
  }
);

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, asChild, ...props }: Props) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant }), className)} {...props} />;
}
