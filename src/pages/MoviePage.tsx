import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import { Loader } from '../components/Loader'
import { MediaFooter } from '../components/MediaFooter'
import { MediaInfo } from '../components/MediaInfo'
import { MediaList } from '../components/MediaList'
import { useJellyfinCastCrew } from '../hooks/Jellyfin/useJellyfinCastCrew'
import { useJellyfinMediaItem } from '../hooks/Jellyfin/useJellyfinMediaItem'
import { useJellyfinServerReachability } from '../hooks/Jellyfin/useJellyfinServerReachability'
import { useJellyfinSimilarItems } from '../hooks/Jellyfin/useJellyfinSimilarItems'
import { useJellyfinSpecials } from '../hooks/Jellyfin/useJellyfinSpecials'
import { useGridColumnCounts } from '../hooks/useGridColumnCounts'
import './MediaPages.css'

export const MoviePage = () => {
    const { id } = useParams<{ id: string }>()
    const moviePageRef = useRef<HTMLDivElement>(null)
    const { mediaItem: movie, isLoading, error } = useJellyfinMediaItem(id)
    const { portrait: portraitColumns, square: squareColumns } = useGridColumnCounts(moviePageRef, !!movie)
    const { status: serverStatus } = useJellyfinServerReachability()
    const onlineMovieId = serverStatus === 'online' ? id : undefined
    const { specials, isLoading: isLoadingSpecials } = useJellyfinSpecials(onlineMovieId)
    const { people, isLoading: isLoadingCastCrew } = useJellyfinCastCrew(onlineMovieId)
    const { similarItems, isLoading: isLoadingSimilar } = useJellyfinSimilarItems(onlineMovieId, 18)
    const recommendedItemCount = Math.min(portraitColumns * 2, 18)
    const castCrewItemCount = Math.min(squareColumns * 2, 24)

    if (isLoading) {
        return <Loader />
    }

    if (error || !movie) {
        return <div className="error">{error || 'Movie not found'}</div>
    }

    return (
        <div className="media-page movie" ref={moviePageRef}>
            <MediaInfo item={movie} />
            <div className="media-content">
                {(isLoadingSpecials || (specials && specials.length > 0)) && (
                    <div className="section specials">
                        <div className="container">
                            <div className="title">Specials</div>
                        </div>
                        <MediaList items={specials} isLoading={isLoadingSpecials} type="specials" loadingRows={1} />
                    </div>
                )}
                {(isLoadingCastCrew || (people && people.length > 0)) && (
                    <div className="section cast-crew">
                        <div className="container">
                            <div className="title">Cast & Crew</div>
                        </div>
                        <MediaList
                            items={people?.slice(0, castCrewItemCount)}
                            isLoading={isLoadingCastCrew}
                            type="person"
                            loadingItemCount={castCrewItemCount}
                        />
                    </div>
                )}
                {(isLoadingSimilar || (similarItems && similarItems.length > 0)) && (
                    <div className="section recommended">
                        <div className="container">
                            <div className="title">Recommended</div>
                        </div>
                        <MediaList
                            items={similarItems?.slice(0, recommendedItemCount)}
                            isLoading={isLoadingSimilar}
                            type="movie"
                            loadingItemCount={recommendedItemCount}
                        />
                    </div>
                )}
            </div>
            <MediaFooter item={movie} />
        </div>
    )
}
