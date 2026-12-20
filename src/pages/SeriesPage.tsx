import { ItemSortBy, SortOrder } from '@jellyfin/sdk/lib/generated-client'
import { ChevronDownIcon } from '@primer/octicons-react'
import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { MediaItem } from '../api/jellyfin'
import { Loader } from '../components/Loader'
import { MediaFooter } from '../components/MediaFooter'
import { MediaInfo } from '../components/MediaInfo'
import { MediaList } from '../components/MediaList'
import { SortingIcon } from '../components/SvgIcons'
import { useJellyfinCastCrew } from '../hooks/Jellyfin/useJellyfinCastCrew'
import { useJellyfinEpisodes } from '../hooks/Jellyfin/useJellyfinEpisodes'
import { useJellyfinMediaItem } from '../hooks/Jellyfin/useJellyfinMediaItem'
import { useJellyfinNextEpisode } from '../hooks/Jellyfin/useJellyfinNextEpisode'
import { useJellyfinSeasons } from '../hooks/Jellyfin/useJellyfinSeasons'
import { useJellyfinSimilarItems } from '../hooks/Jellyfin/useJellyfinSimilarItems'
import { useJellyfinSpecials } from '../hooks/Jellyfin/useJellyfinSpecials'
import { useGridColumnCounts } from '../hooks/useGridColumnCounts'
import './MediaPages.css'

export const SeriesPage = () => {
    const { id } = useParams<{ id: string }>()
    const seriesPageRef = useRef<HTMLDivElement>(null)

    const [seasonSelection, setSeasonSelection] = useState<{ seriesId: string; seasonId: string | null }>({
        seriesId: id || '',
        seasonId: null,
    })
    const [uiSortBy, setUiSortBy] = useState<ItemSortBy>(ItemSortBy.IndexNumber)
    const [sortBy, setSortBy] = useState<ItemSortBy[]>([ItemSortBy.IndexNumber])
    const [sortOrder, setSortOrder] = useState<SortOrder[]>([SortOrder.Descending])

    const { mediaItem: series, isLoading: isLoadingSeries, error: seriesError } = useJellyfinMediaItem(id)
    const { portrait: portraitColumns, square: squareColumns } = useGridColumnCounts(seriesPageRef, !!series)
    const { people, isLoading: isLoadingCastCrew } = useJellyfinCastCrew(id)
    const { similarItems, isLoading: isLoadingSimilar } = useJellyfinSimilarItems(id, 18)
    const recommendedItemCount = Math.min(portraitColumns * 2, 18)
    const castCrewItemCount = Math.min(squareColumns * 2, 24)

    const { seasons, isLoading: isLoadingSeasons, error: seasonsError } = useJellyfinSeasons(id)
    const { nextEpisode, isLoading: isLoadingNextEpisode } = useJellyfinNextEpisode(series)

    /* Flipping sort order for PremiereDate so it makes sense visually */
    const effectiveSortOrder =
        sortBy[0] === ItemSortBy.IndexNumber
            ? sortOrder[0] === SortOrder.Descending
                ? SortOrder.Ascending
                : SortOrder.Descending
            : sortOrder[0]

    const effectiveSortBy = sortBy.concat(ItemSortBy.IndexNumber)

    const currentSeasonId = seasonSelection.seriesId === id ? seasonSelection.seasonId : null
    const savedSeasonId = id ? localStorage.getItem(`selectedSeason:${id}`) : null
    const selectedSeason =
        seasons?.find(season => season.Id === currentSeasonId) ||
        (nextEpisode?.isComplete ? seasons?.find(season => season.Id === nextEpisode.seasonId) : undefined) ||
        seasons?.find(season => season.Id === savedSeasonId) ||
        (!isLoadingNextEpisode ? seasons?.find(season => season.Id === nextEpisode?.seasonId) : undefined) ||
        seasons?.[0]
    const selectedSeasonId = selectedSeason?.Id || null

    const { episodes, isLoading: isLoadingEpisodes } = useJellyfinEpisodes(selectedSeasonId, effectiveSortBy, [
        effectiveSortOrder,
    ])

    const { specials, isLoading: isLoadingSpecials } = useJellyfinSpecials(id)

    if (isLoadingSeries) {
        return <Loader />
    }

    if (seriesError || !series) {
        return <div className="error">{seriesError || 'Series not found'}</div>
    }

    const handleSeasonChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSeasonSelection({ seriesId: id || '', seasonId: e.target.value })
        localStorage.setItem(`selectedSeason:${id}`, e.target.value)
    }

    const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value as ItemSortBy
        setUiSortBy(value)
        setSortBy([value])
    }

    const handleSortOrderToggle = () => {
        setSortOrder(prev => (prev[0] === SortOrder.Ascending ? [SortOrder.Descending] : [SortOrder.Ascending]))
    }

    return (
        <div className="media-page series" ref={seriesPageRef}>
            <MediaInfo item={series} />
            <div className="media-content">
                <div className="section options">
                    <div className="container">
                        {seasons && seasons.length > 0 && (
                            <>
                                <div className="option primary">
                                    <div className="sorting seasons">
                                        <div className="filter">
                                            <select value={selectedSeasonId || ''} onChange={handleSeasonChange}>
                                                {seasons.map((season: MediaItem) => (
                                                    <option key={season.Id} value={season.Id}>
                                                        {season.Name}
                                                    </option>
                                                ))}
                                            </select>
                                            <div className="icon">
                                                <ChevronDownIcon size={12} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="option secondary">
                                    <div className="sorting date">
                                        <div className="filter">
                                            <select value={uiSortBy} onChange={handleSortChange}>
                                                <option value={ItemSortBy.IndexNumber}>Premiered</option>
                                                <option value={ItemSortBy.Runtime}>Runtime</option>
                                                <option value={ItemSortBy.Name}>Name</option>
                                                <option value={ItemSortBy.DateCreated}>Added</option>
                                            </select>
                                            <div className="icon">
                                                <ChevronDownIcon size={12} />
                                            </div>
                                        </div>
                                        <div
                                            className="sort"
                                            onClick={handleSortOrderToggle}
                                            title={sortOrder[0] === SortOrder.Ascending ? 'Ascending' : 'Descending'}
                                        >
                                            <div
                                                className={
                                                    'icon' + (sortOrder[0] === SortOrder.Ascending ? ' active' : '')
                                                }
                                            >
                                                <SortingIcon width={12} height={12} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                    {!isLoadingSeasons && !seasonsError && (
                        <MediaList
                            items={episodes || []}
                            isLoading={isLoadingEpisodes}
                            type="episode"
                            loadingRows={2}
                        />
                    )}
                </div>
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
                            type="series"
                            loadingItemCount={recommendedItemCount}
                        />
                    </div>
                )}
            </div>
            <MediaFooter item={series} />
        </div>
    )
}
