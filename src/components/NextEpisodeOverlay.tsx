import { TriangleFillIcon } from '@primer/octicons-react'
import { MediaItem } from '../api/jellyfin'
import { getDisplayTitle } from '../hooks/useDisplayTitle'
import './NextEpisodeOverlay.css'

interface NextEpisodeOverlayProps {
    nextEpisode: MediaItem | undefined
    countdown: number
    onPlayNow: () => void
    onCancel: () => void
    isVisible: boolean
}

export const NextEpisodeOverlay = ({
    nextEpisode,
    countdown,
    onPlayNow,
    onCancel,
    isVisible,
}: NextEpisodeOverlayProps) => {
    const displayTitle = getDisplayTitle(nextEpisode)

    if (!nextEpisode) return null

    return (
        <div className={`next-episode-overlay ${isVisible ? 'visible' : ''}`} onDoubleClick={e => e.stopPropagation()}>
            {/*<div className="title">{nextEpisode.SeriesName ? 'Next Episode' : 'Up Next'}</div>*/}
            <div className="next-episode-container">
                <div className="credits-button" onClick={onCancel}>
                    <div className="title">View Credits</div>
                </div>
                <div className="next-episode-button" onClick={onPlayNow}>
                    <div className="icon">
                        <TriangleFillIcon size={16} />
                    </div>
                    <div className="title">Next Episode</div>
                    <div className="countdown">{String(countdown).padStart(2, '0')}s</div>
                </div>
            </div>
        </div>
    )
}
