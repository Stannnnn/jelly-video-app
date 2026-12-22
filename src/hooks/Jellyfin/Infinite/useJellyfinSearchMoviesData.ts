import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models'
import { useAudioStorageContext } from '../../../context/AudioStorageContext/AudioStorageContext'
import { useJellyfinContext } from '../../../context/JellyfinContext/JellyfinContext'
import { useJellyfinInfiniteData } from './useJellyfinInfiniteData'

export const useJellyfinSearchMoviesData = (searchQuery: string) => {
    const api = useJellyfinContext()
    const audioStorage = useAudioStorageContext()
    const itemsPerPage = 36

    return useJellyfinInfiniteData({
        queryKey: ['search-movies', searchQuery],
        queryFn: async ({ pageParam = 0 }) => {
            if (!searchQuery) return []

            const startIndex = (pageParam as number) * itemsPerPage

            if (navigator.onLine) {
                if (!api.auth.serverUrl || !api.auth.token || !api.auth.userId) {
                    return []
                }

                return await api.searchItems(searchQuery, itemsPerPage, [BaseItemKind.Movie], startIndex)
            }

            const offlineItems = await audioStorage.searchOfflineItems(searchQuery)

            return offlineItems.filter(item => item.Type === 'Movie').slice(startIndex, startIndex + itemsPerPage)
        },
        enabled: !!searchQuery,
    })
}
