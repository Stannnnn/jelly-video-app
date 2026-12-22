import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Loader } from '../components/Loader'
import { MediaList } from '../components/MediaList'
import { usePageTitle } from '../context/PageTitleContext/PageTitleContext'
import { useJellyfinSearchDetailed } from '../hooks/Jellyfin/useJellyfinSearchDetailed'
import { useJellyfinServerReachability } from '../hooks/Jellyfin/useJellyfinServerReachability'
import { useGridColumnCounts } from '../hooks/useGridColumnCounts'

export const SearchResults = () => {
    const { query } = useParams<{ query: string }>()
    const { setPageTitle } = usePageTitle()
    const { results, loading, error } = useJellyfinSearchDetailed(query)
    const searchResultsRef = useRef<HTMLDivElement>(null)
    const { portrait: portraitColumns, square: squareColumns } = useGridColumnCounts(searchResultsRef, !loading)
    const portraitItemCount = Math.min(portraitColumns * 2, 18)
    const personItemCount = Math.min(squareColumns * 2, 24)
    const { status: serverStatus } = useJellyfinServerReachability()

    useEffect(() => {
        if (query) {
            setPageTitle(`Search results for '${query}'`)
        }

        return () => setPageTitle('')
    }, [query, setPageTitle])

    if (loading) return <Loader />
    if (error) return <div>{error}</div>
    if (!query) return <div>Enter a search query to see results.</div>

    return (
        <div className="search-results-page" ref={searchResultsRef}>
            {results.movies.length > 0 && (
                <div className="section movies">
                    <div className="container">
                        <div className="title">Movies</div>
                        {results.movies.length > portraitItemCount && (
                            <Link to={`/search/${encodeURIComponent(query)}/movies`} className="see-more noSelect">
                                See more
                            </Link>
                        )}
                    </div>
                    <MediaList items={results.movies.slice(0, portraitItemCount)} isLoading={loading} type="movie" />
                </div>
            )}

            {serverStatus === 'offline' && results.episodes.length > 0 && (
                <div className="section episodes">
                    <div className="container">
                        <div className="title">Episodes</div>
                        {results.episodes.length > portraitItemCount && (
                            <Link to={`/search/${encodeURIComponent(query)}/episodes`} className="see-more noSelect">
                                See more
                            </Link>
                        )}
                    </div>
                    <MediaList
                        items={results.episodes.slice(0, portraitItemCount)}
                        isLoading={loading}
                        type="episode"
                    />
                </div>
            )}

            {results.series.length > 0 && (
                <div className="section series">
                    <div className="container">
                        <div className="title">Series</div>
                        {results.series.length > portraitItemCount && (
                            <Link to={`/search/${encodeURIComponent(query)}/series`} className="see-more noSelect">
                                See more
                            </Link>
                        )}
                    </div>
                    <MediaList items={results.series.slice(0, portraitItemCount)} isLoading={loading} type="series" />
                </div>
            )}

            {results.collections.length > 0 && (
                <div className="section collections">
                    <div className="container">
                        <div className="title">Collections</div>
                        {results.collections.length > portraitItemCount && (
                            <Link to={`/search/${encodeURIComponent(query)}/collections`} className="see-more noSelect">
                                See more
                            </Link>
                        )}
                    </div>
                    <MediaList
                        items={results.collections.slice(0, portraitItemCount)}
                        isLoading={loading}
                        type="collection"
                    />
                </div>
            )}

            {results.persons.length > 0 && (
                <div className="section persons">
                    <div className="container">
                        <div className="title">People</div>
                        {results.persons.length > personItemCount && (
                            <Link to={`/search/${encodeURIComponent(query)}/persons`} className="see-more noSelect">
                                See more
                            </Link>
                        )}
                    </div>
                    <MediaList
                        items={results.persons.slice(0, personItemCount)}
                        isLoading={loading}
                        type="person"
                        hideSubtitle={true}
                    />
                </div>
            )}

            {results.movies.length === 0 &&
                results.series.length === 0 &&
                (serverStatus !== 'offline' || results.episodes.length === 0) &&
                results.collections.length === 0 &&
                results.persons.length === 0 && <div>No results found for '{query}'.</div>}
        </div>
    )
}
