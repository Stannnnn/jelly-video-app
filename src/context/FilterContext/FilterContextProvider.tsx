import { BaseItemKind, ItemFilter, ItemSortBy, SortOrder } from '@jellyfin/sdk/lib/generated-client'
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { usePlaybackContext } from '../PlaybackContext/PlaybackContext'
import {
    BrowseState,
    FilterContext,
    FilterState,
    getSavedFilterPath,
    initialSortMap,
    isValidBrowseValue,
    isValidKindValue,
    isValidOrderValue,
    isValidSortValue,
    KindState,
    OrderState,
    SortState,
} from './FilterContext'

export type IFilterContext = ReturnType<typeof useInitialState>

const useInitialState = () => {
    const location = useLocation()
    const [searchParams, setSearchParams] = useSearchParams()
    const playback = usePlaybackContext()
    const querySort = searchParams.get('sort')
    const queryOrder = searchParams.get('order')
    const queryKind = searchParams.get('kind')
    const queryBrowse = searchParams.get('browse')

    const filterFromQuery =
        querySort && isValidSortValue(querySort)
            ? (Object.values(SortState).find(v => v.toLowerCase() === querySort.toLowerCase()) as SortState)
            : null

    const orderFromQuery =
        queryOrder && isValidOrderValue(queryOrder)
            ? (Object.values(OrderState).find(v => v.toLowerCase() === queryOrder.toLowerCase()) as OrderState)
            : null

    const kindFromQuery =
        queryKind && isValidKindValue(queryKind)
            ? (Object.values(KindState).find(v => v.toLowerCase() === queryKind.toLowerCase()) as KindState)
            : null

    const browseFromQuery =
        queryBrowse && isValidBrowseValue(queryBrowse)
            ? (Object.values(BrowseState).find(v => v.toLowerCase() === queryBrowse.toLowerCase()) as BrowseState)
            : null

    const pathFallback = (() => {
        if (location.pathname.startsWith('/playlist')) {
            return SortState.Inherit
        }
        return initialSortMap[location.pathname] || SortState.None
    })()

    const orderFallback =
        pathFallback === SortState.Added || pathFallback === SortState.None
            ? OrderState.Descending
            : OrderState.Ascending

    const kindFallback = KindState.Movies
    const browseFallback = BrowseState.Browse

    const [filter, _setFilter] = useState<FilterState>({
        sort: (filterFromQuery || pathFallback) as SortState,
        order: (orderFromQuery || orderFallback) as OrderState,
        kind: (kindFromQuery || kindFallback) as KindState,
        browse: (browseFromQuery || browseFallback) as BrowseState,
    })

    const setFilter = useCallback(
        (updater: (prev: FilterState) => FilterState) => {
            const newState = updater(filter)

            if (playback.rememberFilters) {
                localStorage.setItem(
                    `rememberFilters_${getSavedFilterPath(location.pathname)}`,
                    JSON.stringify(newState)
                )
            }

            const params = new URLSearchParams()

            if (initialSortMap[location.pathname] !== newState.sort && newState.sort) {
                params.set('sort', newState.sort)
            }

            if (orderFallback !== newState.order && newState.order) {
                params.set('order', newState.order)
            }

            if (kindFallback !== newState.kind && newState.kind) {
                params.set('kind', newState.kind)
            }

            if (browseFallback !== newState.browse && newState.browse) {
                params.set('browse', newState.browse)
            }

            setSearchParams(params)
            _setFilter(newState)
        },
        [
            filter,
            playback.rememberFilters,
            location.pathname,
            orderFallback,
            kindFallback,
            browseFallback,
            setSearchParams,
        ]
    )

    useEffect(() => {
        const currentSort = searchParams.get('sort') || pathFallback
        const currentOrder = searchParams.get('order') || orderFallback
        const currentKind = searchParams.get('kind') || kindFallback
        const currentBrowse = searchParams.get('browse') || browseFallback

        _setFilter({
            sort: isValidSortValue(currentSort) ? (currentSort as SortState) : SortState.None,
            order: isValidOrderValue(currentOrder) ? (currentOrder as OrderState) : OrderState.None,
            kind: isValidKindValue(currentKind) ? (currentKind as KindState) : KindState.None,
            browse: isValidBrowseValue(currentBrowse) ? (currentBrowse as BrowseState) : BrowseState.Browse,
        })
    }, [searchParams, pathFallback, orderFallback, kindFallback, browseFallback])

    const jellySort = useMemo(() => {
        let newSortBy: ItemSortBy[]

        switch (filter.sort) {
            case SortState.Added:
                newSortBy = [ItemSortBy.DateCreated]
                break
            case SortState.Released:
                newSortBy = [ItemSortBy.PremiereDate]
                break
            case SortState.Runtime:
                newSortBy = [ItemSortBy.Runtime]
                break
            case SortState.Random:
                newSortBy = [ItemSortBy.Random]
                break
            case SortState.Name:
                newSortBy = [ItemSortBy.Name]
                break
            case SortState.Inherit:
                newSortBy = 'Inherit' as unknown as ItemSortBy[] // This is a special case to use a different endpoint for the playlist tracks
                break
            default:
                newSortBy = [ItemSortBy.DateCreated]
        }

        const newSortOrder = filter.order === OrderState.Ascending ? [SortOrder.Ascending] : [SortOrder.Descending]

        return { sortBy: newSortBy, sortOrder: newSortOrder }
    }, [filter.order, filter.sort])

    const jellyItemKind = useMemo(() => {
        switch (filter.kind) {
            case KindState.Series:
                return BaseItemKind.Series
            case KindState.Episodes:
                return BaseItemKind.Episode
            case KindState.Collections:
                return BaseItemKind.BoxSet
            case KindState.Playlists:
                return BaseItemKind.Playlist
            case KindState.Specials:
                return BaseItemKind.Video
            case KindState.Movies:
            default:
                return BaseItemKind.Movie
        }
    }, [filter.kind])

    const jellyFilters = useMemo(() => {
        switch (filter.browse) {
            case BrowseState.Watched:
                return [ItemFilter.IsPlayed]
            case BrowseState.Unwatched:
                return [ItemFilter.IsUnplayed]
            default:
                return undefined
        }
    }, [filter.browse])

    return {
        filter,
        setFilter,
        jellySort,
        jellyItemKind,
        jellyFilters,
    }
}

export const FilterContextProvider = ({ children }: { children: ReactNode }) => {
    const initialState = useInitialState()

    return <FilterContext.Provider value={initialState}>{children}</FilterContext.Provider>
}
