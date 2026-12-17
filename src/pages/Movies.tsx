import { BrowseState, useFilterContext } from '../context/FilterContext/FilterContext'
import { MediaList } from '../components/MediaList'
import { useJellyfinMoviesData } from '../hooks/Jellyfin/Infinite/useJellyfinMoviesData'
import { MovieGenres } from './MovieGenres'

export const Movies = () => {
    const { filter } = useFilterContext()

    return filter.browse === BrowseState.Genres ? <MovieGenres /> : <MovieList />
}

const MovieList = () => {
    const { items, isLoading, error, loadMore } = useJellyfinMoviesData()

    return (
        <div className="movies-page">
            <MediaList items={items} isLoading={isLoading} type="movie" loadMore={loadMore} />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
