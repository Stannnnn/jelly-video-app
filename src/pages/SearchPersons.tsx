import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { MediaList } from '../components/MediaList'
import { usePageTitle } from '../context/PageTitleContext/PageTitleContext'
import { useJellyfinSearchPeopleData } from '../hooks/Jellyfin/Infinite/useJellyfinSearchPeopleData'

export const SearchPersons = () => {
    const { query } = useParams<{ query: string }>()
    const { setPageTitle } = usePageTitle()
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinSearchPeopleData(query || '')

    useEffect(() => {
        if (query) {
            setPageTitle(`People matching '${query}'`)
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
                        type="person"
                        hideSubtitle={true}
                        loadMore={loadMore}
                        loadingRows={1}
                    />
                )}

                {items.length === 0 && !isLoading && <div>No people found for '{query}'.</div>}
            </div>
        </div>
    )
}
