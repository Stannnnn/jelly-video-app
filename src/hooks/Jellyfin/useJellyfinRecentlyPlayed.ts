import { useQuery } from '@tanstack/react-query'
import { MediaItem } from '../../api/jellyfin'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'

export const useJellyfinRecentlyPlayed = (startIndex = 0, limit = 16) => {
    const api = useJellyfinContext()

    const { data, isLoading, isFetching, error } = useQuery<MediaItem[], Error>({
        queryKey: ['recentlyPlayed', startIndex, limit],
        queryFn: async () => {
            return await api.getRecentlyPlayed(startIndex, limit)
        },
    })

    return {
        recentlyPlayed: data,
        isLoading,
        isFetching,
        error: error ? error.message : null,
    }
}
