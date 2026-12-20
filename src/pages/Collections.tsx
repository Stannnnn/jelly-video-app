import { MediaList } from '../components/MediaList'
import { useJellyfinCollectionsData } from '../hooks/Jellyfin/Infinite/useJellyfinCollectionsData'

export const Collections = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinCollectionsData()

    return (
        <div className="collections-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="collection"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
