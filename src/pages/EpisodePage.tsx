import { useParams } from 'react-router-dom'
import { Loader } from '../components/Loader'
import { MediaFooter } from '../components/MediaFooter'
import { MediaInfo } from '../components/MediaInfo'
import { MediaList } from '../components/MediaList'
import { useJellyfinEpisodes } from '../hooks/Jellyfin/useJellyfinEpisodes'
import { useJellyfinMediaItem } from '../hooks/Jellyfin/useJellyfinMediaItem'
import { useJellyfinServerReachability } from '../hooks/Jellyfin/useJellyfinServerReachability'
import './MediaPages.css'

export const EpisodePage = () => {
    const { id } = useParams<{ id: string }>()

    const { mediaItem: episode, isLoading, error } = useJellyfinMediaItem(id)
    const { status: serverStatus } = useJellyfinServerReachability()

    const { episodes: seasonEpisodes, isLoading: isLoadingEpisodes } = useJellyfinEpisodes(
        episode?.SeasonId || null,
        undefined,
        undefined,
        serverStatus === 'offline'
    )

    if (isLoading) {
        return <Loader />
    }

    if (error || !episode) {
        return <div className="error">{error || 'Episode not found'}</div>
    }

    return (
        <div className="media-page episode">
            <MediaInfo item={episode} showEpisodeLabel />
            <div className="media-content">
                <div className="section more-episodes">
                    <div className="container">
                        <div className="title">More from {episode.SeasonName || 'Season'}</div>
                    </div>
                    <MediaList
                        parentItem={episode}
                        items={seasonEpisodes || []}
                        isLoading={isLoadingEpisodes}
                        type="episode"
                        loadingRows={2}
                    />
                </div>
            </div>
            <MediaFooter item={episode} />
        </div>
    )
}
