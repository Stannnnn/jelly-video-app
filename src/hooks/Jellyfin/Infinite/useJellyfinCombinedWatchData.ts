import { useJellyfinContext } from '../../../context/JellyfinContext/JellyfinContext'
import { useJellyfinInfiniteData } from './useJellyfinInfiniteData'

export const useJellyfinCombinedWatchData = () => {
    const api = useJellyfinContext()
    const itemsPerPage = 36

    const recentlyPlayed = useJellyfinInfiniteData({
        queryKey: ['recentlyPlayed'],
        queryFn: async ({ pageParam = 0 }) => {
            const startIndex = (pageParam as number) * itemsPerPage
            return await api.getRecentlyPlayed(startIndex, itemsPerPage)
        },
    })

    const nextUp = useJellyfinInfiniteData({
        queryKey: ['nextUp'],
        queryFn: async ({ pageParam = 0 }) => {
            const startIndex = (pageParam as number) * itemsPerPage
            return await api.getNextUp(startIndex, itemsPerPage)
        },
    })

    return {
        items: [...recentlyPlayed.items, ...nextUp.items],
        isLoading: recentlyPlayed.isLoading || nextUp.isLoading,
        isLoadingNextPage: recentlyPlayed.isLoadingNextPage || nextUp.isLoadingNextPage,
        error: recentlyPlayed.error || nextUp.error,
        loadMore: async () => {
            await Promise.all([recentlyPlayed.loadMore(), nextUp.loadMore()])
        },
    }
}
