import { BrowseState, useFilterContext } from '../context/FilterContext/FilterContext'
import { MediaList } from '../components/MediaList'
import { useJellyfinSeriesData } from '../hooks/Jellyfin/Infinite/useJellyfinSeriesData'
import { SeriesGenres } from './SeriesGenres'

export const Series = () => {
    const { filter } = useFilterContext()

    return filter.browse === BrowseState.Genres ? <SeriesGenres /> : <SeriesList />
}

const SeriesList = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useJellyfinSeriesData()

    return (
        <div className="series-page">
            <MediaList
                items={items}
                isLoading={isLoading}
                isLoadingNextPage={isLoadingNextPage}
                type="series"
                loadMore={loadMore}
                loadingRows={1}
            />
            {error && <div className="error">{error}</div>}
        </div>
    )
}
