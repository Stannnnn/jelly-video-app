import { MediaList } from '../components/MediaList'
import { useJellyfinRecentlyAddedSeriesData } from '../hooks/Jellyfin/Infinite/useJellyfinRecentlyAddedSeriesData'

export const RecentlyAddedSeries = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinRecentlyAddedSeriesData()

    return (
        <div className="latest-series-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="series"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
