import { createContext, useContext } from 'react'
import { IFilterContext } from './FilterContextProvider'

export const FilterContext = createContext<IFilterContext | undefined>(undefined)

export const useFilterContextUnsafe = () => {
    return useContext(FilterContext)
}

export const useFilterContext = () => {
    const context = useFilterContextUnsafe()

    if (!context) {
        throw new Error('useFilterContext must be used within a FilterContextProvider')
    }

    return context
}

export enum SortState {
    Added = 'Added',
    Released = 'Released',
    Runtime = 'Runtime',
    Random = 'Random',
    Name = 'Name',
    None = '',
    Inherit = 'Inherit',
}

export enum OrderState {
    Ascending = 'Ascending',
    Descending = 'Descending',
    None = '',
}

export enum KindState {
    Movies = 'Movies',
    Series = 'Series',
    Episodes = 'Episodes',
    Collections = 'Collections',
    Playlists = 'Playlists',
    Specials = 'Specials',
    None = '',
}

export enum BrowseState {
    Browse = 'Browse',
    Genres = 'Genres',
    Suggestions = 'Suggestions',
    Watched = 'Watched',
    Unwatched = 'Unwatched',
}

export const initialSortMap: Record<string, SortState> = {
    '/movies': SortState.Added,
    '/series': SortState.Added,
    '/collections': SortState.Added,
    '/favorites': SortState.Added,
}

export const isValidSortValue = (val: string): val is SortState => {
    return Object.values(SortState)
        .map(v => v.toLowerCase())
        .includes(val.toLowerCase())
}

export const isValidOrderValue = (val: string): val is OrderState => {
    return Object.values(OrderState)
        .map(v => v.toLowerCase())
        .includes(val.toLowerCase())
}

export const isValidKindValue = (val: string): val is KindState => {
    return Object.values(KindState)
        .map(v => v.toLowerCase())
        .includes(val.toLowerCase())
}

export const isValidBrowseValue = (val: string): val is BrowseState => {
    return Object.values(BrowseState)
        .map(v => v.toLowerCase())
        .includes(val.toLowerCase())
}

export type FilterState = {
    sort: string
    order: string
    kind: string
    browse: string
}

export const getSavedFilter = (path: string) => {
    const rememberFilters = localStorage.getItem('rememberFilters') === 'on'
    if (!rememberFilters) return

    const saved = localStorage.getItem(`rememberFilters_${path}`)
    if (!saved) return

    try {
        const parsed = JSON.parse(saved)

        return {
            sort: isValidSortValue(parsed.sort) ? parsed.sort : '',
            order: isValidOrderValue(parsed.order) ? parsed.order : '',
            kind: isValidKindValue(parsed.kind) ? parsed.kind : '',
            browse: isValidBrowseValue(parsed.browse) ? parsed.browse : '',
        } as FilterState
    } catch (e) {
        console.error('Failed to parse saved filter:', e)
        return
    }
}

export const getSavedFilterPath = (path: string) => {
    return path.split('/').slice(0, 2).join('/')
}

export const buildUrlWithSavedFilters = (path: string) => {
    const savedFilterPath = getSavedFilterPath(path)
    const savedFilter = getSavedFilter(savedFilterPath)
    if (!savedFilter) return path

    const params = new URLSearchParams()
    const pathFallback = initialSortMap[path] || SortState.None
    const orderFallback =
        pathFallback === SortState.Added || pathFallback === SortState.None
            ? OrderState.Descending
            : OrderState.Ascending
    const kindFallback = KindState.Movies
    const browseFallback = BrowseState.Browse

    if (pathFallback !== savedFilter.sort && savedFilter.sort) {
        params.set('sort', savedFilter.sort)
    }

    if (orderFallback !== savedFilter.order && savedFilter.order) {
        params.set('order', savedFilter.order)
    }

    if (kindFallback !== savedFilter.kind && savedFilter.kind) {
        params.set('kind', savedFilter.kind)
    }

    if (browseFallback !== savedFilter.browse && savedFilter.browse) {
        params.set('browse', savedFilter.browse)
    }

    const queryString = params.toString()
    return queryString ? `${path}?${queryString}` : path
}
