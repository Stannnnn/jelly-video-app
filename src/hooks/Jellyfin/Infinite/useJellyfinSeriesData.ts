import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { BrowseState, useFilterContext } from '../../../context/FilterContext/FilterContext'
import { useJellyfinContext } from '../../../context/JellyfinContext/JellyfinContext'
import { useJellyfinInfiniteData } from './useJellyfinInfiniteData'

export const useJellyfinSeriesData = () => {
    const api = useJellyfinContext()
    const { filter, jellySort, jellyFilters } = useFilterContext()
    const itemsPerPage = 36

    return useJellyfinInfiniteData({
        queryKey: ['series', jellySort.sortBy, jellySort.sortOrder, jellyFilters, filter.browse],
        queryFn: async ({ pageParam = 0 }) => {
            const startIndex = (pageParam as number) * itemsPerPage
            if (filter.browse === BrowseState.Suggestions) {
                return await api.getSuggestions(startIndex, itemsPerPage, [BaseItemKind.Series])
            }
            return await api.getSeries(startIndex, itemsPerPage, jellySort.sortBy, jellySort.sortOrder, jellyFilters)
        },
    })
}
