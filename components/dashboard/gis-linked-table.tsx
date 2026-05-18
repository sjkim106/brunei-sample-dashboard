"use client"

import { cn } from "@/lib/utils"
import { useGis } from "@/lib/gis-context"
import { MapPin } from "lucide-react"

export interface GISTableColumn<T> {
  key: keyof T | string
  header: string
  width?: string
  render?: (item: T) => React.ReactNode
}

interface GISLinkedTableProps<T extends { id: string; lat?: number; lng?: number }> {
  data: T[]
  columns: GISTableColumn<T>[]
  itemType: "incident" | "team" | "sensor" | "alert"
  maxHeight?: string
  onRowClick?: (item: T) => void
}

export function GISLinkedTable<T extends { id: string; lat?: number; lng?: number }>({
  data,
  columns,
  itemType,
  maxHeight = "300px",
  onRowClick,
}: GISLinkedTableProps<T>) {
  const { selection, hover, selectItem, hoverItem, clearHover, focusOnLocation } = useGis()

  const handleRowClick = (item: T) => {
    selectItem(itemType, item.id)
    if (item.lat && item.lng) {
      focusOnLocation(item.lat, item.lng, 16)
    }
    onRowClick?.(item)
  }

  const handleRowHover = (item: T | null) => {
    if (item) {
      hoverItem(itemType, item.id)
    } else {
      clearHover()
    }
  }

  const isSelected = (id: string) => selection.type === itemType && selection.id === id
  const isHovered = (id: string) => hover.type === itemType && hover.id === id

  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-secondary/50 border-b border-border">
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className="px-3 py-2 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide"
                  style={{ width: col.width }}
                >
                  {col.header}
                </th>
              ))}
              <th className="px-3 py-2 w-10"></th>
            </tr>
          </thead>
        </table>
      </div>
      <div style={{ maxHeight }} className="overflow-y-auto">
        <table className="w-full text-sm">
          <tbody>
            {data.map((item) => (
              <tr
                key={item.id}
                onClick={() => handleRowClick(item)}
                onMouseEnter={() => handleRowHover(item)}
                onMouseLeave={() => handleRowHover(null)}
                className={cn(
                  "border-b border-border/50 cursor-pointer transition-colors",
                  "hover:bg-secondary/30",
                  isSelected(item.id) && "bg-primary/10 border-primary/30",
                  isHovered(item.id) && !isSelected(item.id) && "bg-secondary/50"
                )}
              >
                {columns.map((col) => (
                  <td
                    key={String(col.key)}
                    className="px-3 py-2.5"
                    style={{ width: col.width }}
                  >
                    {col.render
                      ? col.render(item)
                      : String((item as Record<string, unknown>)[col.key as string] ?? "")}
                  </td>
                ))}
                <td className="px-3 py-2.5 w-10">
                  {item.lat && item.lng && (
                    <MapPin
                      className={cn(
                        "h-4 w-4 transition-colors",
                        isSelected(item.id)
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
