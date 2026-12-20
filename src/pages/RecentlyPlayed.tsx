import { MediaList } from '../components/MediaList'
import { useJellyfinRecentlyPlayedData } from '../hooks/Jellyfin/Infinite/useJellyfinRecentlyPlayedData'

export const RecentlyPlayed = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinRecentlyPlayedData()

    return (
        <div className="recently-played-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="mixedSmall"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
