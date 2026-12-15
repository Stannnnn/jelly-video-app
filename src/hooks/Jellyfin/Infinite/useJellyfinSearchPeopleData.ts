import { useJellyfinContext } from '../../../context/JellyfinContext/JellyfinContext'
import { useJellyfinInfiniteData } from './useJellyfinInfiniteData'

export const useJellyfinSearchPeopleData = (searchQuery: string) => {
    const api = useJellyfinContext()
    const itemsPerPage = 64

    return useJellyfinInfiniteData({
        queryKey: ['search-people', searchQuery],
        queryFn: async ({ pageParam = 0 }) => {
            if (!searchQuery || !api.auth.serverUrl || !api.auth.token || !api.auth.userId) {
                return []
            }
            const startIndex = (pageParam as number) * itemsPerPage
            return await api.searchPeoplePage(searchQuery, itemsPerPage, startIndex)
        },
        enabled: !!searchQuery,
        itemsPerPage,
    })
}
