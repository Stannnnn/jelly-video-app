import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useJellyfinContext } from '../context/JellyfinContext/JellyfinContext'
import { MediaList } from './MediaList'

const ITEMS_PER_GENRE = 6

export const GenreSections = ({ itemKind, mediaType }: { itemKind: BaseItemKind; mediaType: 'movie' | 'series' }) => {
    const api = useJellyfinContext()
    const {
        data: genres,
        isLoading: isLoadingGenres,
        error: genresError,
    } = useQuery({
        queryKey: ['genres', itemKind],
        queryFn: () => api.getGenres(itemKind),
    })
    const genreQueries = useQueries({
        queries: (genres ?? []).map(genre => ({
            queryKey: ['genreItems', genre.Id, itemKind, 'section'],
            queryFn: () => api.getItemsByGenre(genre.Id, itemKind, 0, ITEMS_PER_GENRE + 1),
        })),
    })

    const error = genresError?.message || genreQueries.find(query => query.error)?.error?.message
    if (error) {
        return <div className="error">{error}</div>
    }

    if (isLoadingGenres && !genres) {
        return (
            <div className="media-genres-row">
                <div className="section">
                    <div className="container">
                        <div className="title">Genres</div>
                    </div>
                    <MediaList items={[]} isLoading={true} type={mediaType} />
                </div>
            </div>
        )
    }

    if (!isLoadingGenres && (!genres || genres.length === 0)) {
        return <div className="empty">No genres found</div>
    }

    return (
        <div className="media-genres-row">
            {genres?.map((genre, index) => {
                const query = genreQueries[index]
                const items = query?.data
                if (!query?.isLoading && (!items || items.length === 0)) {
                    return null
                }

                return (
                    <div className="section" key={genre.Id}>
                        <div className="container">
                            <div className="title">{genre.Name}</div>
                            {items && items.length > ITEMS_PER_GENRE && (
                                <Link
                                    to={`/${mediaType === 'movie' ? 'movies' : 'series'}/genre/${encodeURIComponent(genre.Id)}`}
                                    className="see-more noSelect"
                                >
                                    See more
                                </Link>
                            )}
                        </div>
                        <MediaList
                            items={items?.slice(0, ITEMS_PER_GENRE)}
                            isLoading={query?.isLoading ?? true}
                            type={mediaType}
                        />
                    </div>
                )
            })}
        </div>
    )
}
