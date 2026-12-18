import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
    {
        variants: {
            variant: {
                default: "bg-primary text-primary-foreground hover:bg-terracotta-700",
                ink: "bg-ink text-white hover:bg-ink-soft",
                destructive:
                    "bg-destructive text-destructive-foreground hover:bg-destructive/90",
                outline:
                    "border border-line bg-white text-ink hover:border-ink/30 hover:bg-paper",
                "outline-light":
                    "border border-white/60 bg-transparent text-white hover:bg-white/10",
                secondary:
                    "bg-mist text-ink hover:bg-line",
                ghost: "text-ink hover:bg-mist",
                link: "text-primary underline-offset-4 hover:underline rounded-none",
            },
            size: {
                default: "h-11 px-5",
                sm: "h-9 px-4 text-[13px]",
                lg: "h-12 px-7 text-[15px]",
                icon: "h-11 w-11",
                "icon-sm": "h-9 w-9",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    }
)

const Button = React.forwardRef(
    ({ className, variant, size, asChild = false, ...props }, ref) => {
        const Comp = asChild ? Slot : "button"
        return (
            <Comp
                className={cn(buttonVariants({ variant, size, className }))}
                ref={ref}
                {...props}
            />
        )
    }
)
Button.displayName = "Button"

export { Button, buttonVariants }
