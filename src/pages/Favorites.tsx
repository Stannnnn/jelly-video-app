import { MediaList } from '../components/MediaList'
import { KindState, useFilterContext } from '../context/FilterContext/FilterContext'
import { useJellyfinFavoritesData } from '../hooks/Jellyfin/Infinite/useJellyfinFavoritesData'

export const Favorites = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinFavoritesData()
    const { filter } = useFilterContext()

    const getMediaListType = () => {
        switch (filter.kind) {
            case KindState.Movies:
                return 'movie'
            case KindState.Series:
                return 'series'
            case KindState.Episodes:
                return 'episode'
            case KindState.Collections:
                return 'collection'
            case KindState.Playlists:
                return 'playlist'
            case KindState.Specials:
                return 'specials'
            default:
                return 'mixed'
        }
    }

    return (
        <div className="favorites-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type={getMediaListType()}
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
