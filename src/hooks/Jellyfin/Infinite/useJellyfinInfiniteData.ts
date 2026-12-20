import { QueryFunction, useInfiniteQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import { ApiError, MediaItem } from '../../../api/jellyfin'
import { getAllItems } from '../../../utils/getAllItems'

export type IJellyfinInfiniteProps = Parameters<typeof useJellyfinInfiniteData>[0]

export const useJellyfinInfiniteData = ({
    queryKey,
    queryFn,
    initialPageParam = 0,
    allowDuplicates = false,
    enabled = true,
    staleTime,
    itemsPerPage = 36,
}: {
    queryKey: unknown[]
    queryFn: QueryFunction<MediaItem[], readonly unknown[], unknown>
    initialPageParam?: number
    allowDuplicates?: boolean
    enabled?: boolean
    staleTime?: number
    itemsPerPage?: number
}) => {
    const { data, isFetching, isPending, error, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery<
        MediaItem[],
        ApiError
    >({
        queryKey,
        queryFn,
        getNextPageParam: (lastPage, pages) => (lastPage.length >= itemsPerPage ? pages.length : undefined),
        initialPageParam,
        enabled,
        ...(staleTime !== undefined ? { staleTime } : {}),
    })

    useEffect(() => {
        if (error instanceof ApiError) {
            if (error.response?.status === 401) {
                localStorage.removeItem('auth')
                window.location.href = '/login'
            }
        }
    }, [error])

    const allTracks = useMemo(() => {
        return getAllItems(data, allowDuplicates)
    }, [data, allowDuplicates])

    const loadMore = useCallback(async () => {
        if (hasNextPage && !isFetchingNextPage) {
            return getAllItems((await fetchNextPage()).data)
        }
    }, [hasNextPage, isFetchingNextPage, fetchNextPage])

    return {
        items: allTracks,
        infiniteData: data,
        isLoading: isFetching || isPending,
        isLoadingNextPage: isFetchingNextPage,
        error: error ? error.message : null,
        hasNextPage,
        loadMore,
    }
}
