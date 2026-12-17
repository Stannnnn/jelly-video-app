import { useQuery } from '@tanstack/react-query'
import { MediaItem } from '../../api/jellyfin'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'

export const useJellyfinSuggestions = (startIndex = 0, limit = 18) => {
    const api = useJellyfinContext()

    const { data, isLoading, isFetching, error } = useQuery<MediaItem[], Error>({
        queryKey: ['suggestions', startIndex, limit],
        queryFn: async () => {
            return await api.getSuggestions(startIndex, limit)
        },
        // staleTime: 0,
    })

    return {
        suggestions: data,
        isLoading,
        isFetching,
        error: error ? error.message : null,
    }
}
