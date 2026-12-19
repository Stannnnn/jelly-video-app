import { useQuery } from '@tanstack/react-query'
import { MediaItem } from '../../api/jellyfin'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'

export const useJellyfinHighlyRated = (enabled: boolean, limit = 16) => {
    const api = useJellyfinContext()

    const { data, isLoading, isFetching, error } = useQuery<MediaItem[], Error>({
        queryKey: ['highlyRated', limit],
        queryFn: async () => {
            return await api.getHighlyRated(limit)
        },
        enabled,
    })

    return {
        highlyRated: data,
        isLoading,
        isFetching,
        error: error ? error.message : null,
    }
}
