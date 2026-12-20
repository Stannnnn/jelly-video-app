import { MediaList } from '../components/MediaList'
import { useJellyfinPlaylistsData } from '../hooks/Jellyfin/Infinite/useJellyfinPlaylistsData'

export const Playlists = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinPlaylistsData()

    return (
        <div className="playlists-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="playlist"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
