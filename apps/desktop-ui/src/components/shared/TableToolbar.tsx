import { type ReactNode } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface TableToolbarProps {
  search: string
  onSearch: (value: string) => void
  placeholder?: string
  children?: ReactNode
  className?: string
}

export function TableToolbar({
  search,
  onSearch,
  placeholder = "Search…",
  children,
  className,
}: TableToolbarProps) {
  return (
    <div className={cn("flex items-center gap-3 mb-4", className)}>
      <div className="relative max-w-xs w-full">
        <Search
          size={14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
        />
        <Input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          className="pl-8 text-xs"
        />
      </div>
      {children}
    </div>
  )
}
