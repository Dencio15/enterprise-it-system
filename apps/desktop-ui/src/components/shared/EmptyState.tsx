import { type ElementType } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon: ElementType
  heading: string
  body?: string
  action?: { label: string; onClick: () => void }
  className?: string
}

export function EmptyState({ icon: Icon, heading, body, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground",
        className
      )}
    >
      <Icon size={32} className="opacity-30" />
      <p className="text-sm font-medium text-foreground">{heading}</p>
      {body && <p className="text-sm text-muted-foreground">{body}</p>}
      {action && (
        <Button
          variant="link"
          size="sm"
          className="text-xs h-auto p-0"
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      )}
    </div>
  )
}
