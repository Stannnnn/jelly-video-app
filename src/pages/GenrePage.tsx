import { BaseItemKind, ItemSortBy, SortOrder } from '@jellyfin/sdk/lib/generated-client'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { MediaList } from '../components/MediaList'
import { useJellyfinContext } from '../context/JellyfinContext/JellyfinContext'
import { usePageTitle } from '../context/PageTitleContext/PageTitleContext'
import { useJellyfinInfiniteData } from '../hooks/Jellyfin/Infinite/useJellyfinInfiniteData'

export const GenrePage = ({ itemKind, mediaType }: { itemKind: BaseItemKind; mediaType: 'movie' | 'series' }) => {
    const { genreId } = useParams()
    const api = useJellyfinContext()
    const { setPageTitle } = usePageTitle()
    const {
        data: genres,
        isLoading: isLoadingGenres,
        error: genresError,
    } = useQuery({
        queryKey: ['genres', itemKind],
        queryFn: () => api.getGenres(itemKind),
    })
    const genre = genres?.find(item => item.Id === genreId)
    const itemsPerPage = 36
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinInfiniteData({
        queryKey: ['genreItems', genreId, itemKind, 'page'],
        enabled: !!genreId,
        itemsPerPage,
        queryFn: async ({ pageParam = 0 }) =>
            api.getItemsByGenre(
                genreId || '',
                itemKind,
                (pageParam as number) * itemsPerPage,
                itemsPerPage,
                [ItemSortBy.DateCreated],
                [SortOrder.Descending]
            ),
    })

    useEffect(() => {
        if (genre?.Name) {
            setPageTitle(`${genre.Name} ${mediaType === 'movie' ? 'Movies' : 'Series'}`)
        }
    }, [genre?.Name, mediaType, setPageTitle])

    if (genresError || error) {
        return <div className="error">{genresError?.message || error}</div>
    }

    if (!isLoadingGenres && !genre) {
        return <div className="empty">Genre not found</div>
    }

    return (
        <div className="media-genres-page">
            <MediaList
                items={items}
                isLoading={isLoading || isLoadingGenres || !genre}
                isLoadingNextPage={isLoadingNextPage}
                type={mediaType}
                loadMore={loadMore}
                loadingRows={1}
            />
        </div>
    )
}
