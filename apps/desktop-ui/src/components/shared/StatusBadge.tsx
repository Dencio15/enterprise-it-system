import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface StatusBadgeProps {
  status: string
  className?: string
}

type ColorConfig = {
  bg: string
  text: string
  border: string
}

const STATUS_MAP: Record<string, ColorConfig> = {
  // Employee statuses
  active:      { bg: "bg-emerald-900/30", text: "text-emerald-400", border: "border-emerald-700/30" },
  "on leave":  { bg: "bg-amber-900/30",   text: "text-amber-400",   border: "border-amber-700/30"   },
  terminated:  { bg: "bg-red-900/30",     text: "text-red-400",     border: "border-red-700/30"     },
  resigned:    { bg: "bg-slate-900/30",   text: "text-slate-400",   border: "border-slate-700/30"   },

  // Task statuses
  completed:   { bg: "bg-emerald-900/30", text: "text-emerald-400", border: "border-emerald-700/30" },
  failed:      { bg: "bg-red-900/30",     text: "text-red-400",     border: "border-red-700/30"     },
  running:     { bg: "bg-blue-900/40",    text: "text-blue-400",    border: "border-blue-700/40"    },
  pending:     { bg: "bg-amber-900/30",   text: "text-amber-400",   border: "border-amber-700/30"   },

  // Inventory statuses
  available:     { bg: "bg-emerald-900/30", text: "text-emerald-400", border: "border-emerald-700/30" },
  "in use":      { bg: "bg-blue-900/40",    text: "text-blue-400",    border: "border-blue-700/40"    },
  "under repair": { bg: "bg-amber-900/30",  text: "text-amber-400",   border: "border-amber-700/30"   },
  retired:       { bg: "bg-slate-900/30",   text: "text-slate-400",   border: "border-slate-700/30"   },
  lost:          { bg: "bg-red-900/30",     text: "text-red-400",     border: "border-red-700/30"     },

  // Form statuses
  draft:             { bg: "bg-slate-900/30", text: "text-slate-400", border: "border-slate-700/30"   },
  "pending approval": { bg: "bg-amber-900/30", text: "text-amber-400", border: "border-amber-700/30" },
  approved:          { bg: "bg-emerald-900/30", text: "text-emerald-400", border: "border-emerald-700/30" },
  rejected:          { bg: "bg-red-900/30",    text: "text-red-400",    border: "border-red-700/30"    },
}

const FALLBACK: ColorConfig = {
  bg: "bg-muted",
  text: "text-muted-foreground",
  border: "border-border",
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const key = status.toLowerCase().trim()
  const colors = STATUS_MAP[key] ?? FALLBACK

  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full text-xs capitalize",
        colors.bg,
        colors.text,
        colors.border,
        className
      )}
    >
      {status}
    </Badge>
  )
}
