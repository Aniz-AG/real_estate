import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
    return twMerge(clsx(inputs))
}

// "ready_to_move" -> "Ready To Move", "villa" -> "Villa". Safe for null/undefined.
export function formatLabel(value) {
    if (!value) return ""
    return String(value)
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
}

// usage_type ("sale" | "rent" | "lease") -> "For Sale" etc.
export function formatUsage(usage) {
    return usage ? `For ${formatLabel(usage)}` : ""
}
