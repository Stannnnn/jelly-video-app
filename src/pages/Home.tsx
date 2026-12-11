import { Link } from 'react-router-dom'
import { HorizontalScroller } from '../components/HorizontalScroller'
import { MediaList } from '../components/MediaList'
import { usePlaybackContext } from '../context/PlaybackContext/PlaybackContext'
import { useJellyfinNextUp } from '../hooks/Jellyfin/useJellyfinNextUp'
import { useJellyfinRecentlyAddedMovies } from '../hooks/Jellyfin/useJellyfinRecentlyAddedMovies'
import { useJellyfinRecentlyAddedSeries } from '../hooks/Jellyfin/useJellyfinRecentlyAddedSeries'
import { useJellyfinRecentlyPlayed } from '../hooks/Jellyfin/useJellyfinRecentlyPlayed'

export const Home = () => {
    const { combineHomeSections } = usePlaybackContext()
    const {
        recentlyPlayed,
        isLoading: isLoadingRecentlyPlayed,
        error: errorRecentlyPlayed,
    } = useJellyfinRecentlyPlayed()
    const { nextUp, isLoading: isLoadingNextUp, error: errorNextUp } = useJellyfinNextUp()
    const { recentlyAddedMovies, isLoading: isLoadingMovies, error: errorMovies } = useJellyfinRecentlyAddedMovies()
    const { recentlyAddedSeries, isLoading: isLoadingSeries, error: errorSeries } = useJellyfinRecentlyAddedSeries()

    const error = errorRecentlyPlayed || errorNextUp || errorMovies || errorSeries

    if (error) {
        return <div className="error">{error}</div>
    }

    const isHomeLoading = isLoadingRecentlyPlayed || isLoadingMovies || isLoadingSeries || isLoadingNextUp

    const combinedWatchItems = [...(recentlyPlayed ?? []), ...(nextUp ?? [])]
    const isCombinedWatchLoading = isLoadingRecentlyPlayed || isLoadingNextUp

    const hasHomeContent =
        (recentlyPlayed?.length ?? 0) > 0 ||
        (recentlyAddedMovies?.length ?? 0) > 0 ||
        (recentlyAddedSeries?.length ?? 0) > 0 ||
        (nextUp?.length ?? 0) > 0

    return (
        <div className="home-page">
            {!isHomeLoading && !hasHomeContent ? (
                <div className="empty">There's nothing to watch here just yet</div>
            ) : (
                <>
                    {(isLoadingRecentlyPlayed ||
                        (recentlyPlayed && recentlyPlayed.length > 0) ||
                        (combineHomeSections && (isLoadingNextUp || (nextUp && nextUp.length > 0)))) && (
                        <div className="section continue-watching">
                            <div className="container">
                                <div className="title">
                                    {combineHomeSections ? 'Continue Watching & Next Up' : 'Continue Watching'}
                                </div>
                                {(combineHomeSections
                                    ? combinedWatchItems.length >= 12
                                    : recentlyPlayed && recentlyPlayed.length >= 12) && (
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

                    {(isLoadingMovies || (recentlyAddedMovies && recentlyAddedMovies.length > 0)) && (
                        <div className="section">
                            <div className="container">
                                <div className="title">Latest Movies</div>
                                {recentlyAddedMovies && recentlyAddedMovies.length >= 18 && (
                                    <Link to="/recently-added-movies" className="see-more noSelect">
                                        See more
                                    </Link>
                                )}
                            </div>
                            <MediaList items={recentlyAddedMovies} isLoading={isLoadingMovies} type="movie" />
                        </div>
                    )}

                    {(isLoadingSeries || (recentlyAddedSeries && recentlyAddedSeries.length > 0)) && (
                        <div className="section">
                            <div className="container">
                                <div className="title">Latest Series</div>
                                {recentlyAddedSeries && recentlyAddedSeries.length >= 18 && (
                                    <Link to="/recently-added-series" className="see-more noSelect">
                                        See more
                                    </Link>
                                )}
                            </div>
                            <MediaList items={recentlyAddedSeries} isLoading={isLoadingSeries} type="series" />
                        </div>
                    )}

                    {!combineHomeSections && (isLoadingNextUp || (nextUp && nextUp.length > 0)) && (
                        <div className="section">
                            <div className="container">
                                <div className="title">Next Up</div>
                                {nextUp && nextUp.length >= 12 && (
                                    <Link to="/next-up" className="see-more noSelect">
                                        See more
                                    </Link>
                                )}
                            </div>
                            <MediaList items={nextUp} isLoading={isLoadingNextUp} type="mixedSmall" />
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
