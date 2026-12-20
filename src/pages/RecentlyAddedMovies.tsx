import { MediaList } from '../components/MediaList'
import { useJellyfinRecentlyAddedMoviesData } from '../hooks/Jellyfin/Infinite/useJellyfinRecentlyAddedMoviesData'

export const RecentlyAddedMovies = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinRecentlyAddedMoviesData()

    return (
        <div className="latest-movies-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="movie"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
