import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

type GridColumnCounts = {
    portrait: number
    landscape: number
}

const countColumns = (grid: HTMLElement) => {
    return window.getComputedStyle(grid).gridTemplateColumns.match(/[\d.]+px/g)?.length ?? 0
}

const getGridColumnCount = (container: HTMLElement, layout: keyof GridColumnCounts) => {
    const gridSelector =
        layout === 'portrait'
            ? '.media-list:has(.media-item.portrait) .virtuoso-grid-list, .media-list:has(.media-item > .skeleton-loading.portrait) .virtuoso-grid-list'
            : '.media-list:has(.media-item.landscape) .virtuoso-grid-list, .media-list:has(.media-item > .skeleton-loading.landscape) .virtuoso-grid-list'
    const grid = container.querySelector<HTMLElement>(gridSelector)
    if (!grid) return 0

    return countColumns(grid)
}

export const useGridColumnCount = <T extends HTMLElement>(
    containerRef: RefObject<T | null>,
    enabled: boolean,
    layoutKey?: string
) => {
    const [columnCount, setColumnCount] = useState(6)

    useLayoutEffect(() => {
        const container = containerRef.current
        if (!container || !enabled) return

        const updateColumnCount = () => {
            const grid = container.querySelector<HTMLElement>('.virtuoso-grid-list')
            if (!grid) return

            const nextColumnCount = countColumns(grid)
            if (nextColumnCount > 0) {
                setColumnCount(current => (current === nextColumnCount ? current : nextColumnCount))
            }
        }

        const observer = new ResizeObserver(updateColumnCount)
        observer.observe(container)
        updateColumnCount()

        return () => observer.disconnect()
    }, [containerRef, enabled, layoutKey])

    return columnCount
}

export const useGridColumnCounts = <T extends HTMLElement>(containerRef: RefObject<T | null>) => {
    const [columns, setColumns] = useState<GridColumnCounts>({ portrait: 6, landscape: 6 })

    useLayoutEffect(() => {
        const container = containerRef.current
        if (!container) return

        const updateColumns = () => {
            const portrait = getGridColumnCount(container, 'portrait')
            const landscape = getGridColumnCount(container, 'landscape')

            setColumns(current => {
                const next = {
                    portrait: portrait || current.portrait,
                    landscape: landscape || current.landscape,
                }

                return next.portrait === current.portrait && next.landscape === current.landscape ? current : next
            })
        }

        const observer = new ResizeObserver(updateColumns)
        observer.observe(container)
        updateColumns()

        return () => observer.disconnect()
    }, [containerRef])

    return columns
}
