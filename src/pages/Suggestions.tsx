import { MediaList } from '../components/MediaList'
import { useJellyfinSuggestionsData } from '../hooks/Jellyfin/Infinite/useJellyfinSuggestionsData'

export const Suggestions = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinSuggestionsData()

    return (
        <div className="suggestions-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="mixedPortrait"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
