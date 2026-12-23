import { CheckCircleFillIcon, HeartFillIcon } from '@primer/octicons-react'
import { ReactNode, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { VirtuosoHandle } from 'react-virtuoso'
import { MediaItem } from '../api/jellyfin'
import { useDisplayItems } from '../hooks/useDisplayItems'
import { useGridColumnCount } from '../hooks/useGridColumnCounts'
import { JellyImg } from './JellyImg'
import { Skeleton } from './Skeleton'
import { DownloadedIcon, DownloadingIcon, VideoPlayIcon } from './SvgIcons'
import { VirtuosoWindow } from './VirtuosoWindow'

export const MediaList = ({
    items = [],
    isLoading,
    isLoadingNextPage = false,
    type,
    virtuosoType,
    loadMore,
    disableActions = false,
    disableEvents = false,
    hideSubtitle = false,
    removeButton,
    className,
    parentItem,
    progressBarRef,
    currentDownloadingId,
    downloadPercentage,
    virtuosoRef,
    onRangeChange,
    overscan,
    playParentId,
    loadingItemCount,
    loadingRows,
}: {
    items: MediaItem[] | undefined
    isLoading: boolean
    isLoadingNextPage?: boolean
    type:
        | 'movie'
        | 'series'
        | 'episode'
        | 'collection'
        | 'playlist'
        | 'mixed'
        | 'mixedPortrait'
        | 'mixedSmall'
        | 'specials'
        | 'person'
    virtuosoType?: 'vertical' | 'horizontal' | 'grid'
    loadMore?: () => void
    disableActions?: boolean
    disableEvents?: boolean
    hideSubtitle?: boolean
    removeButton?: (item: MediaItem) => ReactNode
    className?: string
    parentItem?: MediaItem
    progressBarRef?: React.RefObject<HTMLDivElement | null>
    currentDownloadingId?: string
    downloadPercentage?: number
    virtuosoRef?: React.RefObject<VirtuosoHandle | null>
    onRangeChange?: (range: { startIndex: number; endIndex: number }) => void
    overscan?: number
    /** When set, play navigations will include this parent (playlist/collection) ID */
    playParentId?: string
    loadingItemCount?: number
    loadingRows?: number
}) => {
    const mediaListRef = useRef<HTMLUListElement>(null)
    const columnCount = useGridColumnCount(
        mediaListRef,
        isLoading && loadingRows !== undefined && loadingItemCount === undefined,
        type
    )
    const skeletonCount =
        loadingItemCount ??
        (loadingRows === undefined
            ? undefined
            : isLoadingNextPage
              ? columnCount * loadingRows
              : Math.max(0, columnCount * loadingRows - items.length))
    const { displayItems, setRowRefs } = useDisplayItems(items, isLoading, type, skeletonCount)
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const isPlaylistPage = pathname.startsWith('/playlist/')

    const handleItemClick = (item: MediaItem) => {
        // Determine the route based on item type
        const itemType = item.Type?.toLowerCase()

        if (type === 'specials') {
            navigate(`/special/${item.Id}`)
        } else if (itemType === 'movie') {
            navigate(`/movie/${item.Id}`)
        } else if (itemType === 'series') {
            navigate(`/series/${item.Id}`)
        } else if (itemType === 'episode') {
            navigate(`/episode/${item.Id}`)
        } else if (itemType === 'boxset') {
            navigate(`/collection/${item.Id}`)
        } else if (itemType === 'playlist') {
            navigate(`/playlist/${item.Id}`)
        } else if (itemType === 'collectionfolder' || itemType === 'userview') {
            navigate(`/library/${item.Id}`)
        } else if (itemType === 'person' || type === 'person') {
            navigate(`/person/${item.Id}`)
        } else {
            // Fallback to play route for other types
            navigate(playParentId ? `/play/${item.Id}/default/${playParentId}` : `/play/${item.Id}`)
        }
    }

    const renderItem = (index: number, item: MediaItem | { isPlaceholder: true } | undefined) => {
        if (!item || 'isPlaceholder' in item) {
            return (
                <div className={`media-item ${className || ''}`} ref={el => setRowRefs(index, el)}>
                    <Skeleton type={type} hideSubtitle={hideSubtitle} />
                </div>
            )
        }

        if (type === 'movie' || type === 'series' || type === 'collection' || type === 'mixedPortrait') {
            //  const isSeriesLike = type === 'series' || (type === 'collection' && item.CollectionType === 'tvshows')
            const isSeriesLike =
                type === 'series' || type === 'collection' || (type === 'mixedPortrait' && item.Type === 'Series')

            return (
                <div
                    className={`media-item portrait ${isSeriesLike ? 'series-item' : 'movie-item'} ${className || ''}`}
                    ref={el => setRowRefs(index, el)}
                    {...(disableEvents
                        ? {}
                        : {
                              onClick: () => handleItemClick(item),
                          })}
                >
                    <div className="media-thumbnail">
                        <JellyImg item={item} type={'Primary'} width={180} height={270} />
                        <MediaIndicators item={item} disableActions={disableActions} removeButton={removeButton} />
                        {currentDownloadingId === item.Id && item.offlineState === 'downloading' && (
                            <>
                                <div className="overlay" />
                                <div className="progress-title">
                                    <span className="text">Downloading</span>
                                    <span className="number">{downloadPercentage ?? 0}</span>%
                                </div>
                                <div
                                    ref={progressBarRef as React.RefObject<HTMLDivElement>}
                                    className="progress-indicator"
                                    style={
                                        {
                                            '--progress-percent': `${downloadPercentage ?? 0}%`,
                                        } as React.CSSProperties
                                    }
                                />
                            </>
                        )}
                        <div className="border" />
                    </div>
                    <div className="media-details">
                        <span className="title" title={item.Name}>
                            {item.Name}
                        </span>
                        {(item.PremiereDate || item.ProductionYear) && (
                            <div className="container">
                                <div
                                    className="subtitle date premiere"
                                    title={String(
                                        item.PremiereDate
                                            ? new Date(item.PremiereDate).getFullYear()
                                            : item.ProductionYear
                                    )}
                                >
                                    {item.PremiereDate
                                        ? new Date(item.PremiereDate).getFullYear()
                                        : item.ProductionYear}
                                </div>

                                {isSeriesLike &&
                                    item.EndDate &&
                                    new Date(item.EndDate).getFullYear() !==
                                        (item.PremiereDate
                                            ? new Date(item.PremiereDate).getFullYear()
                                            : item.ProductionYear) && (
                                        <>
                                            <div className="divider">-</div>
                                            <div
                                                className="subtitle date end"
                                                title={new Date(item.EndDate).getFullYear().toString()}
                                            >
                                                {new Date(item.EndDate).getFullYear()}
                                            </div>
                                        </>
                                    )}
                            </div>
                        )}
                    </div>
                </div>
            )
        } else if (type === 'playlist') {
            return (
                <div
                    className={`media-item playlist-item ${className || ''}`}
                    ref={el => setRowRefs(index, el)}
                    {...(disableEvents ? {} : { onClick: () => handleItemClick(item) })}
                >
                    <div className="media-thumbnail">
                        <JellyImg item={item} type={'Primary'} width={170} height={170} />
                        <MediaIndicators item={item} disableActions={disableActions} removeButton={removeButton} />
                        {currentDownloadingId === item.Id && item.offlineState === 'downloading' && (
                            <div
                                ref={progressBarRef as React.RefObject<HTMLDivElement>}
                                className="progress-indicator"
                                title="Download progress"
                                style={{ '--progress-percent': '0%' } as React.CSSProperties}
                            />
                        )}
                        <div className="border" />
                    </div>
                    <div className="media-details">
                        <span className="title" title={item.Name}>
                            {item.Name}
                        </span>
                        {/*
                        <div className="container">
                            <div className="subtitle date created">{new Date(item.DateCreated ?? 0).getFullYear()}</div>
                        </div>
                        */}
                    </div>
                </div>
            )
        } else if (type === 'episode') {
            const isActive = parentItem && item.Id === parentItem.Id

            return (
                <div
                    className={`media-item landscape episode-item ${isActive ? 'active' : ''} ${className || ''}`}
                    ref={el => setRowRefs(index, el)}
                >
                    <div
                        className="media-thumbnail"
                        {...(disableEvents
                            ? {}
                            : {
                                  onClick: () => {
                                      navigate(`/play/${item.Id}`)
                                  },
                              })}
                    >
                        <JellyImg item={item} type={'Primary'} width={320} height={180} />
                        <MediaIndicators item={item} disableActions={disableActions} removeButton={removeButton} />
                        <div className="overlay">
                            <div className="play">
                                <VideoPlayIcon width={24} height={24} />
                            </div>
                        </div>
                        <ProgressBar item={item} />
                        <div className="border" />
                    </div>
                    <div
                        className="media-details"
                        {...(disableEvents
                            ? {}
                            : {
                                  onClick: () => handleItemClick(item),
                              })}
                    >
                        <span className="title" title={item.Name}>
                            {item.Name}
                        </span>
                        {item.IndexNumber !== undefined && item.IndexNumber !== null && (
                            <div className="container">
                                <div className="subtitle episode-number" title={`Episode ${item.IndexNumber}`}>
                                    Episode {item.IndexNumber}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )
        } else if (type === 'mixed') {
            return (
                <div
                    className={`media-item landscape continue-watching ${className || ''}`}
                    ref={el => setRowRefs(index, el)}
                >
                    <div
                        className="media-thumbnail"
                        {...(disableEvents
                            ? {}
                            : {
                                  onClick: () => {
                                      navigate(
                                          playParentId ? `/play/${item.Id}/default/${playParentId}` : `/play/${item.Id}`
                                      )
                                  },
                              })}
                    >
                        <JellyImg
                            item={item}
                            type={item.Type === 'Episode' || item.Type === 'Video' ? 'Primary' : 'Backdrop'}
                            width={280}
                            height={158}
                            fallback={
                                item.Type !== 'Episode' &&
                                item.Type !== 'Video' && (
                                    <JellyImg
                                        item={item}
                                        type="Thumb"
                                        width={280}
                                        height={158}
                                        fallback={<JellyImg item={item} type="Primary" width={280} height={158} />}
                                    />
                                )
                            }
                        />
                        <MediaIndicators item={item} disableActions={disableActions} removeButton={removeButton} />
                        <div className="overlay">
                            <div className="play">
                                <VideoPlayIcon width={28} height={28} />
                            </div>
                        </div>
                        <ProgressBar item={item} />
                        <div className="border" />
                    </div>
                    <div
                        className="media-details"
                        {...(disableEvents
                            ? {}
                            : {
                                  onClick: () => handleItemClick(item),
                              })}
                    >
                        {item.Type === 'Episode' ? (
                            <>
                                <span className="title" title={item.SeriesName?.toString()}>
                                    {item.SeriesName}
                                </span>
                                <div className="container">
                                    <div
                                        className="subtitle season-episode"
                                        title={`Season ${String(item.ParentIndexNumber)} - Episode ${String(
                                            item.IndexNumber
                                        )}`}
                                    >
                                        S{String(item.ParentIndexNumber).padStart(2, '0')} E
                                        {String(item.IndexNumber).padStart(2, '0')}
                                    </div>
                                    {item.Name && (
                                        <>
                                            <div className="dot"></div>
                                            <div className="subtitle episode-name" title={item.Name}>
                                                {item.Name}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        ) : (
                            <span className="title" title={item.Name}>
                                {item.Name}
                            </span>
                        )}
                        {((item.Type === 'Movie' && item.PremiereDate) ||
                            (item.Type === 'Movie' && item.ProductionYear)) &&
                            item.ProductionYear && (
                                <div
                                    className="subtitle date premiere"
                                    title={String(
                                        item.PremiereDate
                                            ? new Date(item.PremiereDate).getFullYear()
                                            : item.ProductionYear
                                    )}
                                >
                                    {item.PremiereDate
                                        ? new Date(item.PremiereDate).getFullYear()
                                        : item.ProductionYear}
                                </div>
                            )}
                    </div>
                </div>
            )
        } else if (type === 'mixedSmall') {
            return (
                <div className={`media-item landscape small ${className || ''}`} ref={el => setRowRefs(index, el)}>
                    <div
                        className="media-thumbnail"
                        {...(disableEvents
                            ? {}
                            : {
                                  onClick: () => {
                                      navigate(
                                          playParentId ? `/play/${item.Id}/default/${playParentId}` : `/play/${item.Id}`
                                      )
                                  },
                              })}
                    >
                        <JellyImg
                            item={item}
                            type={
                                item.Type === 'Episode' || item.Type === 'Video'
                                    ? 'Primary'
                                    : isPlaylistPage
                                      ? item.ImageTags?.Thumb
                                          ? 'Thumb'
                                          : 'Backdrop'
                                      : 'Backdrop'
                            }
                            width={320}
                            height={180}
                            fallback={
                                isPlaylistPage &&
                                item.Type !== 'Episode' &&
                                item.Type !== 'Video' && (
                                    <JellyImg item={item} type="Primary" width={320} height={180} />
                                )
                            }
                        />
                        <MediaIndicators item={item} disableActions={disableActions} removeButton={removeButton} />
                        <div className="overlay">
                            <div className="play">
                                <VideoPlayIcon width={24} height={24} />
                            </div>
                        </div>
                        <ProgressBar item={item} />
                        <div className="border" />
                    </div>
                    <div
                        className="media-details"
                        {...(disableEvents
                            ? {}
                            : {
                                  onClick: () => handleItemClick(item),
                              })}
                    >
                        {item.Type === 'Episode' ? (
                            <>
                                <span className="title" title={item.SeriesName?.toString()}>
                                    {item.SeriesName}
                                </span>
                                <div className="container">
                                    <div
                                        className="subtitle season-episode"
                                        title={`Season ${String(item.ParentIndexNumber)} - Episode ${String(
                                            item.IndexNumber
                                        )}`}
                                    >
                                        S{String(item.ParentIndexNumber).padStart(2, '0')} E
                                        {String(item.IndexNumber).padStart(2, '0')}
                                    </div>
                                    {item.Name && (
                                        <>
                                            <div className="dot"></div>
                                            <div className="subtitle episode-name" title={item.Name}>
                                                {item.Name}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        ) : (
                            <span className="title" title={item.Name}>
                                {item.Name}
                            </span>
                        )}
                        {((item.Type === 'Movie' && item.PremiereDate) ||
                            (item.Type === 'Movie' && item.ProductionYear)) &&
                            item.ProductionYear && (
                                <div
                                    className="subtitle date premiere"
                                    title={String(
                                        item.PremiereDate
                                            ? new Date(item.PremiereDate).getFullYear()
                                            : item.ProductionYear
                                    )}
                                >
                                    {item.PremiereDate
                                        ? new Date(item.PremiereDate).getFullYear()
                                        : item.ProductionYear}
                                </div>
                            )}
                    </div>
                </div>
            )
        } else if (type === 'specials') {
            return (
                <div className={`media-item landscape specials ${className || ''}`} ref={el => setRowRefs(index, el)}>
                    <div
                        className="media-thumbnail"
                        {...(disableEvents
                            ? {}
                            : {
                                  onClick: () =>
                                      navigate(
                                          playParentId ? `/play/${item.Id}/default/${playParentId}` : `/play/${item.Id}`
                                      ),
                              })}
                    >
                        <JellyImg
                            item={item}
                            type={item.Type === 'Episode' || item.Type === 'Video' ? 'Primary' : 'Backdrop'}
                            width={320}
                            height={180}
                        />
                        <MediaIndicators item={item} disableActions={disableActions} removeButton={removeButton} />
                        <div className="overlay">
                            <div className="play">
                                <VideoPlayIcon width={24} height={24} />
                            </div>
                        </div>
                        <ProgressBar item={item} />
                        <div className="border" />
                    </div>
                    <div className="media-details" {...(disableEvents ? {} : { onClick: () => handleItemClick(item) })}>
                        {item.Type === 'Episode' ? (
                            <>
                                <span className="title" title={item.Name}>
                                    {item.Name}
                                </span>
                                <div className="container">
                                    <div className="subtitle season-episode">
                                        S{String(item.ParentIndexNumber).padStart(2, '0')} E
                                        {String(item.IndexNumber).padStart(2, '0')}
                                    </div>
                                    {item.Name && (
                                        <>
                                            <div className="dot"></div>
                                            <div className="subtitle episode-name" title={item.Name}>
                                                {item.Name}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        ) : (
                            <span className="title" title={item.Name}>
                                {item.Name}
                            </span>
                        )}
                        {item.Type === 'Movie' && item.PremiereDate && (
                            <div className="subtitle date premiere">{new Date(item.PremiereDate).getFullYear()}</div>
                        )}
                    </div>
                </div>
            )
        } else if (type === 'person') {
            return (
                <div
                    className={`media-item square person-item ${className || ''}`}
                    ref={el => setRowRefs(index, el)}
                    {...(disableEvents
                        ? {}
                        : {
                              onClick: () => handleItemClick(item),
                          })}
                >
                    <div className="media-thumbnail">
                        <JellyImg item={item} type={'Primary'} width={120} height={120} />
                        <div className="border" />
                    </div>
                    <div className="media-details">
                        <span className="title" title={item.Name}>
                            {item.Name}
                        </span>
                        {!hideSubtitle && (item as any).Role && (
                            <div className="subtitle role" title={(item as any).Role}>
                                {(item as any).Role}
                            </div>
                        )}
                    </div>
                </div>
            )
        }
    }

    if (items.length === 0 && !isLoading) {
        const emptyMessage = {
            movie: 'No movies were found',
            series: 'No series were found',
            episode: 'No episodes were found',
            collection: 'No items were found',
            playlist: 'No playlists were found',
            mixed: 'No items were found',
            mixedPortrait: 'No items were found',
            mixedSmall: 'No items were found',
            specials: 'No specials were found',
            person: 'No people were found',
        }[type]

        return <div className="empty">{emptyMessage}</div>
    }

    if (!displayItems.length) {
        return null
    }

    return (
        <ul className="media-list noSelect" ref={mediaListRef}>
            <VirtuosoWindow
                type={virtuosoType || 'grid'}
                data={displayItems}
                itemContent={renderItem}
                endReached={loadMore}
                overscan={overscan || 800}
                virtuosoRef={virtuosoRef}
                onRangeChange={onRangeChange}
            />
        </ul>
    )
}

const MediaIndicators = ({
    item,
    disableActions,
    removeButton,
}: {
    item: MediaItem
    disableActions: boolean
    removeButton?: (item: MediaItem) => ReactNode
}) => {
    return (
        <div className="media-indicators">
            {item.offlineState &&
                (item.offlineState === 'downloaded' || item.offlineState === 'downloading') &&
                location.pathname !== '/downloads' && (
                    <div
                        className={`icon download-state ${
                            item.offlineState === 'downloaded'
                                ? 'icon download-state downloaded'
                                : 'icon download-state downloading'
                        }`}
                        title={item.offlineState === 'downloaded' ? 'Downloaded' : 'Downloading'}
                    >
                        {item.offlineState === 'downloaded' ? (
                            <DownloadedIcon width={16} height={16} />
                        ) : (
                            <DownloadingIcon width={16} height={16} />
                        )}
                    </div>
                )}
            {removeButton && removeButton(item)}
            {!disableActions && item.UserData?.Played && (
                <div className="icon watched" title="Watched">
                    <CheckCircleFillIcon size={16} />
                </div>
            )}
            {!disableActions && item.UserData?.IsFavorite && location.pathname !== '/favorites' && (
                <div className="icon favorited" title="Favorited">
                    <HeartFillIcon size={16} />
                </div>
            )}
        </div>
    )
}

const ProgressBar = ({ item }: { item: MediaItem }) => {
    const playedPercentage = item.UserData?.PlayedPercentage ?? 0

    return (
        <>
            {playedPercentage > 0 && playedPercentage < 100 && (
                <div
                    className="progress-indicator"
                    title={`${Math.round(playedPercentage)}% watched`}
                    style={
                        {
                            '--progress-percent': `${playedPercentage}%`,
                        } as React.CSSProperties
                    }
                />
            )}
        </>
    )
}
