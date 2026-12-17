import { MediaList } from '../components/MediaList'
import { useJellyfinCombinedWatchData } from '../hooks/Jellyfin/Infinite/useJellyfinCombinedWatchData'

export const CombinedWatch = () => {
    const { items, isLoading, error, loadMore } = useJellyfinCombinedWatchData()

    return (
        <div className="combined-watch-page">
            <MediaList items={items} isLoading={isLoading} type="mixedSmall" loadMore={loadMore} loadingRows={1} />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
