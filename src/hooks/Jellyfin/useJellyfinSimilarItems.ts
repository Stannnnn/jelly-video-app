import { useQuery } from '@tanstack/react-query'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'

export const useJellyfinSimilarItems = (itemId: string | undefined, limit = 18) => {
    const api = useJellyfinContext()

    const { data, isFetching, isPending, error } = useQuery({
        queryKey: ['similarItems', itemId, limit],
        queryFn: async () => {
            if (!itemId) throw new Error('Item ID is required')
            if (!navigator.onLine) return []

            try {
                return await api.getSimilarItems(itemId, limit)
            } catch {
                return []
            }
        },
        enabled: !!itemId,
        retry: false,
    })

    return {
        similarItems: data,
        isLoading: !!itemId && (isFetching || isPending),
        error: error ? error.message : null,
    }
}
