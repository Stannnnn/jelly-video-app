import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { useIsRestoring, useQueries } from '@tanstack/react-query'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { HorizontalScroller } from '../components/HorizontalScroller'
import { MediaList } from '../components/MediaList'
import { useJellyfinContext } from '../context/JellyfinContext/JellyfinContext'
import { usePlaybackContext } from '../context/PlaybackContext/PlaybackContext'
import { useSidenavContext } from '../context/SidenavContext/SidenavContext'
import { useJellyfinHighlyRated } from '../hooks/Jellyfin/useJellyfinHighlyRated'
import { useJellyfinNextUp } from '../hooks/Jellyfin/useJellyfinNextUp'
import { useJellyfinRecentlyAddedMovies } from '../hooks/Jellyfin/useJellyfinRecentlyAddedMovies'
import { useJellyfinRecentlyAddedSeries } from '../hooks/Jellyfin/useJellyfinRecentlyAddedSeries'
import { useJellyfinRecentlyPlayed } from '../hooks/Jellyfin/useJellyfinRecentlyPlayed'
import { useJellyfinSuggestions } from '../hooks/Jellyfin/useJellyfinSuggestions'
import { useJellyfinUserViews } from '../hooks/Jellyfin/useJellyfinUserViews'
import { useGridColumnCounts } from '../hooks/useGridColumnCounts'

const MAX_HOME_SECTION_ITEMS = 18
const MAX_CONTINUE_WATCHING_ITEMS = 16

export const Home = () => {
    const { combineHomeSections } = usePlaybackContext()
    const { enableLibraries } = useSidenavContext()
    const isRestoring = useIsRestoring()
    const homeRef = useRef<HTMLDivElement>(null)
    const { portrait: portraitColumns, landscape: landscapeColumns } = useGridColumnCounts(homeRef)
    const portraitItemCount = Math.min(portraitColumns * 2, MAX_HOME_SECTION_ITEMS)
    const landscapeItemCount = Math.min(landscapeColumns * 2, MAX_HOME_SECTION_ITEMS)
    const api = useJellyfinContext()
    const {
        views: libraries,
        isLoading: isLoadingLibraries,
        isFetching: isFetchingLibraries,
        error: errorLibraries,
    } = useJellyfinUserViews()
    const {
        recentlyPlayed,
        isLoading: isLoadingRecentlyPlayed,
        isFetching: isFetchingRecentlyPlayed,
        error: errorRecentlyPlayed,
    } = useJellyfinRecentlyPlayed(0, MAX_CONTINUE_WATCHING_ITEMS)
    const {
        nextUp,
        isLoading: isLoadingNextUp,
        isFetching: isFetchingNextUp,
        error: errorNextUp,
    } = useJellyfinNextUp(0, combineHomeSections ? MAX_CONTINUE_WATCHING_ITEMS : MAX_HOME_SECTION_ITEMS + 1)
    const hasNoWatchContent =
        !isLoadingRecentlyPlayed &&
        !isFetchingRecentlyPlayed &&
        (recentlyPlayed?.length ?? 0) === 0 &&
        (!combineHomeSections || (!isLoadingNextUp && !isFetchingNextUp && (nextUp?.length ?? 0) === 0))
    const {
        highlyRated,
        isLoading: isLoadingHighlyRated,
        isFetching: isFetchingHighlyRated,
        error: errorHighlyRated,
    } = useJellyfinHighlyRated(hasNoWatchContent)
    const {
        recentlyAddedMovies,
        isLoading: isLoadingMovies,
        isFetching: isFetchingMovies,
        error: errorMovies,
    } = useJellyfinRecentlyAddedMovies(0, MAX_HOME_SECTION_ITEMS + 1, !enableLibraries)
    const {
        recentlyAddedSeries,
        isLoading: isLoadingSeries,
        isFetching: isFetchingSeries,
        error: errorSeries,
    } = useJellyfinRecentlyAddedSeries(0, MAX_HOME_SECTION_ITEMS + 1, !enableLibraries)
    const {
        suggestions,
        isLoading: isLoadingSuggestions,
        isFetching: isFetchingSuggestions,
        error: errorSuggestions,
    } = useJellyfinSuggestions(0, MAX_HOME_SECTION_ITEMS + 1)
    const splitLibraries = libraries.filter(
        library => library.CollectionType === 'movies' || library.CollectionType === 'tvshows'
    )
    const splitLibraryQueries = useQueries({
        queries: splitLibraries.map(library => ({
            queryKey: ['recentlyAddedLibrary', library.Id],
            queryFn: () =>
                api.getRecentlyAdded(
                    0,
                    MAX_HOME_SECTION_ITEMS + 1,
                    library.CollectionType === 'movies' ? BaseItemKind.Movie : BaseItemKind.Series,
                    library.Id
                ),
            enabled: enableLibraries,
        })),
    })
    const splitLibrarySections = splitLibraries.map((library, index) => ({
        library,
        items: splitLibraryQueries[index]?.data,
        isLoading: splitLibraryQueries[index]?.isLoading ?? false,
        isFetching: splitLibraryQueries[index]?.isFetching ?? false,
    }))

    const error =
        errorRecentlyPlayed ||
        errorNextUp ||
        errorHighlyRated ||
        errorSuggestions ||
        (!enableLibraries && (errorMovies || errorSeries)) ||
        (enableLibraries && (errorLibraries || splitLibraryQueries.find(query => query.error)?.error?.message)) ||
        null

    if (error) {
        return <div className="error">{error}</div>
    }

    const isHomeLoading =
        isLoadingRecentlyPlayed ||
        isFetchingRecentlyPlayed ||
        isLoadingMovies ||
        isFetchingMovies ||
        isLoadingSeries ||
        isFetchingSeries ||
        isLoadingNextUp ||
        isFetchingNextUp ||
        isLoadingSuggestions ||
        isFetchingSuggestions ||
        isLoadingHighlyRated ||
        isFetchingHighlyRated ||
        (enableLibraries &&
            (isLoadingLibraries ||
                isFetchingLibraries ||
                splitLibrarySections.some(section => section.isLoading || section.isFetching)))

    const combinedWatchItems = [...(recentlyPlayed ?? []), ...(nextUp ?? [])].slice(0, MAX_CONTINUE_WATCHING_ITEMS)
    const isCombinedWatchLoading = isLoadingRecentlyPlayed || isLoadingNextUp

    const hasHomeContent =
        (recentlyPlayed?.length ?? 0) > 0 ||
        (enableLibraries
            ? splitLibrarySections.some(section => (section.items?.length ?? 0) > 0)
            : (recentlyAddedMovies?.length ?? 0) > 0 || (recentlyAddedSeries?.length ?? 0) > 0) ||
        (nextUp?.length ?? 0) > 0 ||
        (highlyRated?.length ?? 0) > 0 ||
        (suggestions?.length ?? 0) > 0
    const hasCheckedHomeContent = !isRestoring && !isHomeLoading

    return (
        <div className="home-page" ref={homeRef}>
            {hasCheckedHomeContent && !hasHomeContent ? (
                <div className="empty">There's nothing to watch here just yet</div>
            ) : (
                <>
                    {hasNoWatchContent &&
                        (isLoadingHighlyRated || isFetchingHighlyRated || (highlyRated && highlyRated.length > 0)) && (
                            <div className="section continue-watching">
                                <div className="container">
                                    <div className="title">Highly Rated</div>
                                </div>
                                <HorizontalScroller
                                    items={highlyRated}
                                    isLoading={
                                        isLoadingHighlyRated ||
                                        (isFetchingHighlyRated && (highlyRated?.length ?? 0) === 0)
                                    }
                                    type="mixed"
                                    itemWidth={304}
                                    loadingItemCount={MAX_CONTINUE_WATCHING_ITEMS}
                                />
                            </div>
                        )}

                    {(isLoadingRecentlyPlayed ||
                        (recentlyPlayed && recentlyPlayed.length > 0) ||
                        (combineHomeSections && (isLoadingNextUp || (nextUp && nextUp.length > 0)))) && (
                        <div className="section continue-watching">
                            <div className="container">
                                <div className="title">
                                    {combineHomeSections ? 'Continue Watching & Next Up' : 'Continue Watching'}
                                </div>
                                {(combineHomeSections
                                    ? combinedWatchItems.length >= MAX_CONTINUE_WATCHING_ITEMS
                                    : recentlyPlayed && recentlyPlayed.length >= MAX_CONTINUE_WATCHING_ITEMS) && (
                                    <Link
                                        to={combineHomeSections ? '/continue-watching' : '/recently-played'}
                                        className="see-more noSelect"
                                    >
                                        See more
                                    </Link>
                                )}
                            </div>
                            <HorizontalScroller
                                items={combineHomeSections ? combinedWatchItems : recentlyPlayed}
                                isLoading={combineHomeSections ? isCombinedWatchLoading : isLoadingRecentlyPlayed}
                                type="mixed"
                                itemWidth={304}
                            />
                        </div>
                    )}

                    {!combineHomeSections && (isLoadingNextUp || (nextUp && nextUp.length > 0)) && (
                        <div className="section">
                            <div className="container">
                                <div className="title">Next Up</div>
                                {nextUp && nextUp.length > landscapeItemCount && (
                                    <Link to="/next-up" className="see-more noSelect">
                                        See more
                                    </Link>
                                )}
                            </div>
                            <MediaList
                                items={nextUp?.slice(0, landscapeItemCount)}
                                isLoading={isLoadingNextUp}
                                type="mixedSmall"
                                loadingItemCount={landscapeItemCount}
                            />
                        </div>
                    )}

                    {!enableLibraries &&
                        (isLoadingMovies || (recentlyAddedMovies && recentlyAddedMovies.length > 0)) && (
                            <div className="section">
                                <div className="container">
                                    <div className="title">Latest Movies</div>
                                    {recentlyAddedMovies && recentlyAddedMovies.length > portraitItemCount && (
                                        <Link to="/recently-added-movies" className="see-more noSelect">
                                            See more
                                        </Link>
                                    )}
                                </div>
                                <MediaList
                                    items={recentlyAddedMovies?.slice(0, portraitItemCount)}
                                    isLoading={isLoadingMovies}
                                    type="movie"
                                    loadingItemCount={portraitItemCount}
                                />
                            </div>
                        )}

                    {!enableLibraries &&
                        (isLoadingSeries || (recentlyAddedSeries && recentlyAddedSeries.length > 0)) && (
                            <div className="section">
                                <div className="container">
                                    <div className="title">Latest Series</div>
                                    {recentlyAddedSeries && recentlyAddedSeries.length > portraitItemCount && (
                                        <Link to="/recently-added-series" className="see-more noSelect">
                                            See more
                                        </Link>
                                    )}
                                </div>
                                <MediaList
                                    items={recentlyAddedSeries?.slice(0, portraitItemCount)}
                                    isLoading={isLoadingSeries}
                                    type="series"
                                    loadingItemCount={portraitItemCount}
                                />
                            </div>
                        )}

                    {enableLibraries &&
                        splitLibrarySections.map(({ library, items, isLoading }) => {
                            const isMovieLibrary = library.CollectionType === 'movies'
                            return (
                                (isLoading || (items && items.length > 0)) && (
                                    <div className="section" key={library.Id}>
                                        <div className="container">
                                            <div className="title">Latest {library.Name}</div>
                                            {items && items.length > portraitItemCount && (
                                                <Link to={`/library/${library.Id}`} className="see-more noSelect">
                                                    See more
                                                </Link>
                                            )}
                                        </div>
                                        <MediaList
                                            items={items?.slice(0, portraitItemCount)}
                                            isLoading={isLoading}
                                            type={isMovieLibrary ? 'movie' : 'series'}
                                            loadingItemCount={portraitItemCount}
                                        />
                                    </div>
                                )
                            )
                        })}

                    {(isLoadingSuggestions || (suggestions && suggestions.length > 0)) && (
                        <div className="section">
                            <div className="container">
                                <div className="title">Suggestions</div>
                                {suggestions && suggestions.length > portraitItemCount && (
                                    <Link to="/suggestions" className="see-more noSelect">
                                        See more
                                    </Link>
                                )}
                            </div>
                            <MediaList
                                items={suggestions?.slice(0, portraitItemCount)}
                                isLoading={isLoadingSuggestions}
                                type="mixedPortrait"
                                loadingItemCount={portraitItemCount}
                            />
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
