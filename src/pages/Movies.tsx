import { MediaList } from '../components/MediaList'
import { BrowseState, useFilterContext } from '../context/FilterContext/FilterContext'
import { useJellyfinMoviesData } from '../hooks/Jellyfin/Infinite/useJellyfinMoviesData'
import { MovieGenres } from './MovieGenres'

export const Movies = () => {
    const { filter } = useFilterContext()

    return filter.browse === BrowseState.Genres ? <MovieGenres /> : <MovieList />
}

const MovieList = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinMoviesData()

    return (
        <div className="movies-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="movie"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
