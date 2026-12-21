import { ItemSortBy, SortOrder } from '@jellyfin/sdk/lib/generated-client'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useAudioStorageContext } from '../../context/AudioStorageContext/AudioStorageContext'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'
import { getDownloadedEpisodes } from '../../utils/getDownloadedEpisodes'

export const useJellyfinEpisodes = (
    seasonId: string | null,
    sortBy?: ItemSortBy[],
    sortOrder?: SortOrder[],
    offlineOnly = false
) => {
    const api = useJellyfinContext()
    const audioStorage = useAudioStorageContext()

    const { data, isFetching, isPending, error, refetch } = useQuery({
        queryKey: ['season-episodes', seasonId, sortBy, sortOrder, offlineOnly],
        queryFn: async () => {
            if (!seasonId) throw new Error('Season ID is required')

            const getOfflineEpisodes = async () => {
                const episodes = await getDownloadedEpisodes(audioStorage.getPageFromIndexedDb)
                return episodes
                    .filter(episode => episode.SeasonId === seasonId)
                    .sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0))
            }

            if (offlineOnly || !(await api.checkServerReachability())) {
                return await getOfflineEpisodes()
            }

            try {
                return await api.getEpisodes(seasonId, undefined, undefined, sortBy, sortOrder)
            } catch {
                return await getOfflineEpisodes()
            }
        },
        enabled: !!seasonId,
        retry: false,
    })

    useEffect(() => {
        const refetchForNetworkChange = () => {
            void refetch()
        }

        window.addEventListener('online', refetchForNetworkChange)
        window.addEventListener('offline', refetchForNetworkChange)
        return () => {
            window.removeEventListener('online', refetchForNetworkChange)
            window.removeEventListener('offline', refetchForNetworkChange)
        }
    }, [refetch])

    return {
        episodes: data,
        isLoading: isFetching || isPending,
        error: error ? error.message : null,
    }
}
