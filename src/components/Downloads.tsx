import { XCircleIcon } from '@primer/octicons-react'
import { MediaList } from '../components/MediaList'
import { useDownloadContext } from '../context/DownloadContext/DownloadContext'
import { useFilterContext } from '../context/FilterContext/FilterContext'
import { useIndexedDbDownloadsData } from '../hooks/useIndexedDbDownloadsData'
import { formatFileSize } from '../utils/formatFileSize'
import { formatTimeRemaining } from '../utils/formatTimeRemaining'
import './Downloads.css'

export const Downloads = () => {
    const { items, isLoading, isLoadingNextPage, error, loadMore } = useIndexedDbDownloadsData()
    const { queue, removeFromQueue, progressBarRef, currentDownloadingId, downloadProgress } = useDownloadContext()
    const { jellyItemKind } = useFilterContext()

    const queueItems = queue.map(task => ({
        ...task.mediaItem,
        offlineState: (task.action === 'remove' ? 'deleting' : 'downloading') as 'downloading' | 'deleting',
    }))

    return (
        <div className="downloads-page">
            {error && <div className="error">{error}</div>}

            {queueItems.length > 0 && (
                <div className="queue-list">
                    {downloadProgress && currentDownloadingId && (
                        <div className="download-info">
                            <div className="time">{formatTimeRemaining(downloadProgress.timeRemaining)} left</div>
                            <div className="stats">
                                <div className="speed">{formatFileSize(downloadProgress.speed)}/s</div>-
                                <div className="progress">{formatFileSize(downloadProgress.downloaded)}</div>
                                of
                                <div className="total">{formatFileSize(downloadProgress.total)}</div>
                            </div>
                        </div>
                    )}
                    <MediaList
                        items={queueItems}
                        isLoading={false}
                        type={'movie'}
                        disableActions={true}
                        disableEvents={true}
                        progressBarRef={progressBarRef}
                        currentDownloadingId={currentDownloadingId}
                        downloadPercentage={
                            downloadProgress?.total
                                ? Math.round((downloadProgress.downloaded / downloadProgress.total) * 100)
                                : 0
                        }
                        removeButton={item => (
                            <div
                                className="icon remove"
                                onClick={() => removeFromQueue(item.Id)}
                                title="Remove from queue"
                            >
                                <XCircleIcon size={16} />
                            </div>
                        )}
                    />
                </div>
            )}

            <MediaList
                items={items}
                isLoading={isLoading && queueItems.length === 0}
                isLoadingNextPage={isLoadingNextPage}
                type={
                    jellyItemKind === 'Series'
                        ? 'series'
                        : jellyItemKind === 'BoxSet'
                          ? 'collection'
                          : jellyItemKind === 'Playlist'
                            ? 'playlist'
                            : jellyItemKind === 'Episode'
                              ? 'episode'
                              : jellyItemKind === 'Video'
                                ? 'specials'
                                : 'movie'
                }
                loadMore={loadMore}
                disableActions={true}
                loadingRows={1}
            />
        </div>
    )
}
