import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { MediaList } from '../components/MediaList'
import { usePageTitle } from '../context/PageTitleContext/PageTitleContext'
import { useJellyfinSearchCollectionsData } from '../hooks/Jellyfin/Infinite/useJellyfinSearchCollectionsData'

export const SearchCollections = () => {
    const { query } = useParams<{ query: string }>()
    const { setPageTitle } = usePageTitle()
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinSearchCollectionsData(
        query || ''
    )

    useEffect(() => {
        if (query) {
            setPageTitle(`Collections matching '${query}'`)
        }

        return () => setPageTitle('')
    }, [query, setPageTitle])

    if (error) return <div>{error}</div>
    if (!query) return <div>Enter a search query to see results.</div>

    return (
        <div className="search-results-media">
            <div className="search-content">
                {(isLoading || items.length > 0) && (
                    <MediaList
                        items={items}
                        isLoading={isLoading}
                        isLoadingNextPage={isLoadingNextPage}
                        type="collection"
                        loadMore={loadMore}
                        loadingRows={1}
                    />
                )}

                {items.length === 0 && !isLoading && <div>No collections found for '{query}'.</div>}
            </div>
        </div>
    )
}
