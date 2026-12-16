import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { BrowseState, useFilterContext } from '../../../context/FilterContext/FilterContext'
import { useJellyfinContext } from '../../../context/JellyfinContext/JellyfinContext'
import { useJellyfinInfiniteData } from './useJellyfinInfiniteData'

export const useJellyfinMoviesData = () => {
    const api = useJellyfinContext()
    const { filter, jellySort, jellyFilters } = useFilterContext()
    const itemsPerPage = 36

    return useJellyfinInfiniteData({
        queryKey: ['movies', jellySort.sortBy, jellySort.sortOrder, jellyFilters, filter.browse],
        queryFn: async ({ pageParam = 0 }) => {
            const startIndex = (pageParam as number) * itemsPerPage
            if (filter.browse === BrowseState.Suggestions) {
                return await api.getSuggestions(startIndex, itemsPerPage, [BaseItemKind.Movie])
            }
            return await api.getMovies(startIndex, itemsPerPage, jellySort.sortBy, jellySort.sortOrder, jellyFilters)
        },
    })
}
