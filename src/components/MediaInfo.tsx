import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import {
    CheckCircleFillIcon,
    CheckCircleIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    HeartFillIcon,
    HeartIcon,
    StarFillIcon,
} from '@primer/octicons-react'
import { ask } from '@tauri-apps/plugin-dialog'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MediaItem } from '../api/jellyfin'
import { useAudioStorageContext } from '../context/AudioStorageContext/AudioStorageContext'
import { useDownloadContext } from '../context/DownloadContext/DownloadContext'
import { useSidenavContext } from '../context/SidenavContext/SidenavContext'
import { useJellyfinCollections } from '../hooks/Jellyfin/useJellyfinCollections'
import { useJellyfinNextEpisode } from '../hooks/Jellyfin/useJellyfinNextEpisode'
import { useJellyfinPlaylists } from '../hooks/Jellyfin/useJellyfinPlaylists'
import { useJellyfinServerConfiguration } from '../hooks/Jellyfin/useJellyfinServerConfiguration'
import { useCollections } from '../hooks/useCollections'
import { useDisplayTitle } from '../hooks/useDisplayTitle'
import { useFavorites } from '../hooks/useFavorites'
import { useJellyfinSortedVideoSources } from '../hooks/useJellyfinSortedVideoSources'
import { usePlaylists } from '../hooks/usePlaylists'
import { useWatchedState } from '../hooks/useWatchedState'
import { formatDuration } from '../utils/formatDuration'
import { formatDurationReadable } from '../utils/formatDurationReadable'
import { getVideoQuality } from '../utils/getVideoQuality'
import { InlineLoader } from './InlineLoader'
import { JellyImg } from './JellyImg'
import './MediaInfo.css'
import { DownloadedIcon, DownloadingIcon, MoreIcon, PlayIcon } from './SvgIcons'

export const MediaInfo = ({
    item,
    playParentId,
    showEpisodeLabel = false,
}: {
    item: MediaItem
    playParentId?: string
    showEpisodeLabel?: boolean
}) => {
    const navigate = useNavigate()
    const { addToFavorites, removeFromFavorites } = useFavorites()
    const { markAsPlayed, markAsUnplayed } = useWatchedState()
    const { addToDownloads, removeFromDownloads, downloadProgress } = useDownloadContext()
    const audioStorage = useAudioStorageContext()
    const { enablePlaylists } = useSidenavContext()
    const { addToCollection, createCollection, renameCollection, deleteCollection } = useCollections()
    const { collections, isLoading: isLoadingCollections } = useJellyfinCollections()
    const { addToPlaylist, createPlaylist, renamePlaylist, deletePlaylist } = usePlaylists()
    const { playlists, isLoading: isLoadingPlaylists } = useJellyfinPlaylists()
    const { nextEpisode, isLoading: isLoadingNextEpisode } = useJellyfinNextEpisode(item)
    const {
        configuration: { minResumePercentage, maxResumePercentage },
    } = useJellyfinServerConfiguration()
    const [isFavorited, setIsFavorited] = useState(item.UserData?.IsFavorite || false)
    const [isTogglingFavorite, setIsTogglingFavorite] = useState(false)
    const [isPlayed, setIsPlayed] = useState(item.UserData?.Played || false)
    const [isTogglingWatched, setIsTogglingWatched] = useState(false)
    const [isMoreDropdownOpen, setIsMoreDropdownOpen] = useState(false)
    const [isCollectionDropdownOpen, setIsCollectionDropdownOpen] = useState(false)
    const [collectionName, setCollectionName] = useState('')
    const [isCreatingCollection, setIsCreatingCollection] = useState(false)
    const [loadingCollectionId, setLoadingCollectionId] = useState<string | null>(null)
    const [isPlaylistDropdownOpen, setIsPlaylistDropdownOpen] = useState(false)
    const [playlistName, setPlaylistName] = useState('')
    const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false)
    const [loadingPlaylistId, setLoadingPlaylistId] = useState<string | null>(null)
    const [isVersionDropdownOpen, setIsVersionDropdownOpen] = useState(false)
    const [isDownloadDropdownOpen, setIsDownloadDropdownOpen] = useState(false)
    const [renameCollectionName, setRenameCollectionName] = useState('')
    const [isRenamingCollection, setIsRenamingCollection] = useState(false)
    const [isRenamingCollectionOpen, setIsRenamingCollectionOpen] = useState(false)
    const [isDeletingCollection, setIsDeletingCollection] = useState(false)
    const [renamePlaylistName, setRenamePlaylistName] = useState('')
    const [isRenamingPlaylist, setIsRenamingPlaylist] = useState(false)
    const [isRenamingPlaylistOpen, setIsRenamingPlaylistOpen] = useState(false)
    const [isDeletingPlaylist, setIsDeletingPlaylist] = useState(false)
    const [downloadedMediaSourceId, setDownloadedMediaSourceId] = useState<string | undefined>(undefined)
    const moreButtonRef = useRef<HTMLDivElement>(null)
    const versionButtonRef = useRef<HTMLDivElement>(null)
    const downloadButtonRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        setIsFavorited(item.UserData?.IsFavorite || false)
    }, [item.Id, item.UserData?.IsFavorite])

    useEffect(() => {
        setIsPlayed(item.UserData?.Played || false)
    }, [item.Id, item.UserData?.Played])

    // Load downloaded media source ID
    useEffect(() => {
        const loadDownloadedSource = async () => {
            if (item.offlineState === 'downloaded') {
                const track = await audioStorage.getTrack(item.Id)
                if (track && track.type === 'video') {
                    setDownloadedMediaSourceId(track.mediaSourceId)
                    return
                }
            }

            setDownloadedMediaSourceId(undefined)
        }
        loadDownloadedSource()
    }, [item.Id, item.offlineState, audioStorage])

    const closeMoreSubdropdowns = () => {
        setIsCollectionDropdownOpen(false)
        setIsPlaylistDropdownOpen(false)
        setIsDownloadDropdownOpen(false)
        setIsRenamingCollectionOpen(false)
        setIsRenamingPlaylistOpen(false)
    }

    const closeMoreDropdown = useCallback(() => {
        setIsMoreDropdownOpen(false)
        closeMoreSubdropdowns()
    }, [])

    const toggleFavorite = async (e: React.MouseEvent) => {
        e.stopPropagation()
        if (isTogglingFavorite) return

        setIsTogglingFavorite(true)
        const newFavoriteState = !isFavorited

        // Optimistically update UI
        setIsFavorited(newFavoriteState)

        try {
            if (newFavoriteState) {
                await addToFavorites(item)
            } else {
                await removeFromFavorites(item)
            }
        } catch (error) {
            // Revert on error
            setIsFavorited(!newFavoriteState)
            console.error('Failed to toggle favorite:', error)
        } finally {
            setIsTogglingFavorite(false)
        }
    }

    const toggleWatched = async (e: React.MouseEvent) => {
        e.stopPropagation()
        if (isTogglingWatched) return

        setIsTogglingWatched(true)
        const newWatchedState = !isPlayed

        // Optimistically update UI
        setIsPlayed(newWatchedState)

        try {
            if (newWatchedState) {
                await markAsPlayed(item, playParentId)
            } else {
                await markAsUnplayed(item, playParentId)
            }
        } catch (error) {
            // Revert on error
            setIsPlayed(!newWatchedState)
            console.error('Failed to toggle watched state:', error)
        } finally {
            setIsTogglingWatched(false)
        }
    }

    const toggleDownload = async (e: React.MouseEvent, mediaSourceId?: string) => {
        e.stopPropagation()

        // Disable action if currently downloading or deleting
        if (item.offlineState === 'downloading' || item.offlineState === 'deleting') {
            return
        }

        if (!item.offlineState) {
            addToDownloads([item], undefined, mediaSourceId)
        } else {
            removeFromDownloads([item], undefined, mediaSourceId)
        }

        closeMoreDropdown()
    }

    const toggleDownloadDropdown = (e: React.MouseEvent) => {
        e.stopPropagation()
        closeMoreSubdropdowns()
        setIsDownloadDropdownOpen(!isDownloadDropdownOpen)
    }

    const handlePlayClick = (mediaSourceId?: string) => {
        const itemId = nextEpisode?.episodeId || item.Id
        if (playParentId) {
            navigate(`/play/${itemId}/${mediaSourceId || 'default'}/${playParentId}`)
        } else if (mediaSourceId !== undefined) {
            navigate(`/play/${itemId}/${mediaSourceId}`)
        } else {
            navigate(`/play/${itemId}`)
        }
    }

    const toggleVersionDropdown = (e: React.MouseEvent) => {
        e.stopPropagation()
        setIsVersionDropdownOpen(!isVersionDropdownOpen)
    }

    const toggleMoreDropdown = (e: React.MouseEvent) => {
        e.stopPropagation()
        setIsMoreDropdownOpen(!isMoreDropdownOpen)
    }

    const handleAddToCollection = (e: React.MouseEvent) => {
        e.stopPropagation()
        closeMoreSubdropdowns()
        setIsCollectionDropdownOpen(!isCollectionDropdownOpen)
    }

    const handleCollectionNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setCollectionName(e.target.value)
    }

    const handleCollectionInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && collectionName.trim()) {
            handleCreateCollection()
        }
    }

    const handleCreateCollection = async () => {
        if (!collectionName.trim() || isCreatingCollection) return

        setIsCreatingCollection(true)
        try {
            const newCollection = await createCollection(collectionName.trim(), item.Id)
            await addToCollection(item, newCollection.Id)
            setCollectionName('')
            closeMoreDropdown()
        } catch (error) {
            console.error('Failed to create collection:', error)
        } finally {
            setIsCreatingCollection(false)
        }
    }

    const handleSelectCollection = async (collectionId: string) => {
        setLoadingCollectionId(collectionId)
        try {
            await addToCollection(item, collectionId)
            closeMoreDropdown()
        } catch (error) {
            console.error('Failed to add to collection:', error)
        } finally {
            setLoadingCollectionId(null)
        }
    }

    const handleAddToPlaylist = (e: React.MouseEvent) => {
        e.stopPropagation()
        closeMoreSubdropdowns()
        setIsPlaylistDropdownOpen(!isPlaylistDropdownOpen)
    }

    const handlePlaylistNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPlaylistName(e.target.value)
    }

    const handlePlaylistInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && playlistName.trim()) {
            handleCreatePlaylist()
        }
    }

    const handleCreatePlaylist = async () => {
        if (!playlistName.trim() || isCreatingPlaylist) return

        setIsCreatingPlaylist(true)
        try {
            const newPlaylist = await createPlaylist(playlistName.trim())
            await addToPlaylist(item, newPlaylist.Id)
            setPlaylistName('')
            closeMoreDropdown()
        } catch (error) {
            console.error('Failed to create playlist:', error)
        } finally {
            setIsCreatingPlaylist(false)
        }
    }

    const handleSelectPlaylist = async (playlistId: string) => {
        setLoadingPlaylistId(playlistId)
        try {
            await addToPlaylist(item, playlistId)
            closeMoreDropdown()
        } catch (error) {
            console.error('Failed to add to playlist:', error)
        } finally {
            setLoadingPlaylistId(null)
        }
    }

    const handleRenameCollection = async () => {
        if (!renameCollectionName.trim() || isRenamingCollection) return

        setIsRenamingCollection(true)
        try {
            await renameCollection(item.Id, renameCollectionName.trim())
            setRenameCollectionName('')
            closeMoreDropdown()
        } catch (error) {
            console.error('Failed to rename collection:', error)
        } finally {
            setIsRenamingCollection(false)
        }
    }

    const handleRenameInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && renameCollectionName.trim()) {
            handleRenameCollection()
        }
    }

    const handleDeleteCollection = async () => {
        if (isDeletingCollection) return

        const confirmed = await ask(`Are you sure you want to delete "${item.Name}"? This cannot be undone.`, {
            title: 'Delete Collection',
            kind: 'warning',
        })
        if (!confirmed) return

        setIsDeletingCollection(true)
        try {
            await deleteCollection(item.Id)
            closeMoreDropdown()
            // Navigate back to collections page
            navigate('/collections')
        } catch (error) {
            console.error('Failed to delete collection:', error)
            setIsDeletingCollection(false)
        }
    }

    const handleRenamePlaylist = async () => {
        if (!renamePlaylistName.trim() || isRenamingPlaylist) return

        setIsRenamingPlaylist(true)
        try {
            await renamePlaylist(item.Id, renamePlaylistName.trim())
            setRenamePlaylistName('')
            closeMoreDropdown()
        } catch (error) {
            console.error('Failed to rename playlist:', error)
        } finally {
            setIsRenamingPlaylist(false)
        }
    }

    const handleRenamePlaylistInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && renamePlaylistName.trim()) {
            handleRenamePlaylist()
        }
    }

    const handleDeletePlaylist = async () => {
        if (isDeletingPlaylist) return

        const confirmed = await ask(`Are you sure you want to delete "${item.Name}"? This cannot be undone.`, {
            title: 'Delete Playlist',
            kind: 'warning',
        })
        if (!confirmed) return

        setIsDeletingPlaylist(true)
        try {
            await deletePlaylist(item.Id)
            closeMoreDropdown()
            // Navigate back to playlists page
            navigate('/playlists')
        } catch (error) {
            console.error('Failed to delete playlist:', error)
            setIsDeletingPlaylist(false)
        }
    }

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (moreButtonRef.current && !moreButtonRef.current.contains(event.target as Node)) {
                closeMoreDropdown()
            }
            if (versionButtonRef.current && !versionButtonRef.current.contains(event.target as Node)) {
                setIsVersionDropdownOpen(false)
            }
            if (downloadButtonRef.current && !downloadButtonRef.current.contains(event.target as Node)) {
                setIsDownloadDropdownOpen(false)
            }
        }

        if (isMoreDropdownOpen || isVersionDropdownOpen || isDownloadDropdownOpen) {
            document.addEventListener('mousedown', handleClickOutside)
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
        }
    }, [closeMoreDropdown, isDownloadDropdownOpen, isMoreDropdownOpen, isVersionDropdownOpen])

    const downloadPercentage = downloadProgress?.total
        ? Math.min(100, Math.round((downloadProgress.downloaded / downloadProgress.total) * 100))
        : 0

    //const genres = item.Genres?.join(',') || ''
    const year = item.PremiereDate ? new Date(item.PremiereDate).getFullYear() : item.ProductionYear
    const endyear = item.EndDate ? new Date(item.EndDate).getFullYear() : item.ProductionYear
    //const officialRating = item.OfficialRating || ''
    const communityRating = item.CommunityRating ? item.CommunityRating.toFixed(1) : null
    const videoQuality = getVideoQuality(item)

    const displayTitle = useDisplayTitle(item)
    const episodeLabel =
        showEpisodeLabel &&
        item.Type === BaseItemKind.Episode &&
        item.ParentIndexNumber != null &&
        item.IndexNumber != null
            ? `S${String(item.ParentIndexNumber).padStart(2, '0')} E${String(item.IndexNumber).padStart(2, '0')}`
            : null
    const runTimeTicks = item.RunTimeTicks || 0

    const { sortedVideoSources } = useJellyfinSortedVideoSources(item)

    const defaultMediaSourceId = item.MediaSources?.[0]?.Id ?? undefined

    const playedPercentage = item.UserData?.PlayedPercentage || 0
    const hasProgressbar = item.UserData?.Played || (playedPercentage > 0 && playedPercentage < 100)
    const progressbarPercentage =
        item.UserData?.PlayedPercentage ?? (item.UserData?.Played ? 100 : playedPercentage)

    const shouldShowResume =
        !item.UserData?.Played &&
        playedPercentage >= minResumePercentage &&
        playedPercentage <= maxResumePercentage
    const resumeLabel =
        (item.Type === BaseItemKind.Movie || item.Type === BaseItemKind.Episode) &&
        item.UserData?.PlaybackPositionTicks
            ? `Resume ${formatDuration(item.UserData.PlaybackPositionTicks)}`
            : 'Resume'

    return (
        <div className="media-info">
            <div className="media-header">
                <div className="backdrop-container noSelect">
                    <div className="backdrop">
                        <JellyImg item={item} type={'Backdrop'} width={1920} height={1080} />
                    </div>
                </div>
                <div className="banner-content">
                    <div
                        className={`logo noSelect ${item.Type === BaseItemKind.Episode && item.SeriesId ? 'link' : ''}`}
                        onClick={() => {
                            if (item.Type === BaseItemKind.Episode && item.SeriesId) {
                                navigate(`/series/${item.SeriesId}`)
                            }
                        }}
                    >
                        <JellyImg
                            item={item}
                            type={'Logo'}
                            width={360}
                            height={120}
                            fallback={
                                <div className="fallback-logo" title={displayTitle}>
                                    {displayTitle}
                                </div>
                            }
                        />
                    </div>
                    <div className="details">
                        <div className="statistics noSelect">
                            {episodeLabel && (
                                <div className="episode-label" title="Current episode">
                                    {episodeLabel}
                                </div>
                            )}
                            {runTimeTicks > 0 && item.Type !== BaseItemKind.Series && (
                                <div className="duration" title="Duration">
                                    {formatDurationReadable(runTimeTicks)}
                                </div>
                            )}
                            {year && (
                                <div className="date">
                                    <div className="premiere" title="Released">
                                        {year}
                                    </div>
                                    {endyear && endyear !== year && (
                                        <>
                                            <div className="divider">-</div>
                                            <div className="enddate" title="Ended">
                                                {endyear}
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                            {(item.Type === BaseItemKind.BoxSet || item.Type === BaseItemKind.Playlist) &&
                                item.ChildCount != null && (
                                    <div className="items" title="Items">
                                        {item.ChildCount} {item.ChildCount === 1 ? 'item' : 'items'}
                                    </div>
                                )}
                            {communityRating && (
                                <div className="rating" title="Rating">
                                    <StarFillIcon size={14} /> {communityRating}
                                </div>
                            )}
                            {/*
                            {officialRating && (
                                <span className="rated" title="Official rating">
                                    {officialRating}
                                </span>
                            )}
                            */}
                            {videoQuality && (
                                <div className="quality" title="Quality">
                                    {videoQuality}
                                </div>
                            )}
                            {item.Genres && item.Genres.length > 0 && (
                                <div className="genres" title={item.Genres?.join(', ')}>
                                    {item.Genres?.join(', ')}
                                </div>
                            )}
                        </div>
                        {item.Overview && (
                            <div className="description" title={item.Overview}>
                                {item.Overview}
                            </div>
                        )}
                    </div>
                    {hasProgressbar && (
                        <div
                            className="progress-indicator"
                            title={`${Math.round(progressbarPercentage)}% watched`}
                            style={{ '--progress-percent': `${progressbarPercentage}%` } as React.CSSProperties}
                        />
                    )}
                </div>
            </div>
            <div className="media-actions noSelect">
                <div className="actions">
                    <div className="primary">
                        <div className={`play-media ${isLoadingNextEpisode ? 'disabled' : ''}`}>
                            <div
                                className="container"
                                onClick={() => !isLoadingNextEpisode && handlePlayClick(defaultMediaSourceId)}
                            >
                                <PlayIcon className="play-icon" width={16} height={16} />
                                <div className="text">
                                    {item.Type === BaseItemKind.Series && nextEpisode && shouldShowResume
                                        ? `Resume S${String(nextEpisode.seasonNumber || 0).padStart(
                                              2,
                                              '0'
                                          )} E${String(nextEpisode.episodeNumber || 0).padStart(2, '0')}`
                                        : item.Type === BaseItemKind.Series && nextEpisode
                                          ? `Play S${String(nextEpisode.seasonNumber || 0).padStart(
                                                2,
                                                '0'
                                            )} E${String(nextEpisode.episodeNumber || 0).padStart(2, '0')}`
                                          : shouldShowResume
                                            ? resumeLabel
                                            : 'Play'}
                                </div>
                            </div>
                            {sortedVideoSources.length > 1 && (
                                <div className="version-container" ref={versionButtonRef}>
                                    <div
                                        className={`version-select ${isVersionDropdownOpen ? 'active' : ''}`}
                                        onClick={toggleVersionDropdown}
                                        title="Select version"
                                    >
                                        <ChevronDownIcon size={16} />
                                    </div>
                                    <div className={`version-dropdown ${isVersionDropdownOpen ? 'open' : ''}`}>
                                        {sortedVideoSources.map((source, index) => {
                                            const videoStream = source.MediaStreams?.find(s => s.Type === 'Video')
                                            const baseName =
                                                source.Name || videoStream?.DisplayTitle || `Version ${index + 1}`

                                            const bitrate = source.Bitrate || videoStream?.BitRate
                                            const bitrateMbps = bitrate ? (bitrate / 1_000_000).toFixed(1) : null

                                            let qualityBadge = getVideoQuality(item, false, source.Id || undefined)

                                            if (videoStream?.VideoRange === 'HDR' && qualityBadge) {
                                                qualityBadge = `${qualityBadge} HDR`
                                            }

                                            const fileSize = source.Size
                                                ? source.Size >= 1e9
                                                    ? `${(source.Size / 1e9).toFixed(1)} GB`
                                                    : `${(source.Size / 1e6).toFixed(0)} MB`
                                                : null

                                            const details = [
                                                bitrateMbps ? `${bitrateMbps} Mbps` : null,
                                                qualityBadge,
                                                fileSize,
                                            ]
                                                .filter(Boolean)
                                                .join(', ')

                                            const displayName = details ? `${baseName} (${details})` : baseName

                                            return (
                                                <div
                                                    key={source.Id || index}
                                                    className="version-dropdown-item"
                                                    onClick={() => {
                                                        handlePlayClick(source.Id || undefined)
                                                        setIsVersionDropdownOpen(false)
                                                    }}
                                                    title={displayName}
                                                >
                                                    {displayName}
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div
                            className={isPlayed ? 'watch-state icon watched' : 'watch-state icon'}
                            onClick={toggleWatched}
                            title={isPlayed ? 'Mark as unwatched' : 'Mark as watched'}
                        >
                            {isPlayed ? <CheckCircleFillIcon size={16} /> : <CheckCircleIcon size={16} />}
                        </div>
                        <div
                            className={`favorite-state icon ${isFavorited ? 'favorited' : ''}`}
                            onClick={toggleFavorite}
                            title={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
                        >
                            {isFavorited ? <HeartFillIcon size={16} /> : <HeartIcon size={16} />}
                        </div>
                    </div>
                    <div className="secondary">
                        {item.offlineState &&
                            (item.offlineState === 'downloaded' || item.offlineState === 'downloading') && (
                                <Link
                                    to="/downloads"
                                    className={`download-state ${
                                        item.offlineState === 'downloaded' ? 'downloaded' : 'downloading'
                                    }`}
                                    title={
                                        item.offlineState === 'downloaded'
                                            ? 'Downloaded'
                                            : `Downloading ${downloadPercentage}%`
                                    }
                                >
                                    {item.offlineState === 'downloaded' ? (
                                        <DownloadedIcon width={18} height={18} />
                                    ) : (
                                        <DownloadingIcon width={18} height={18} />
                                    )}
                                </Link>
                            )}
                        <div className="more-container" ref={moreButtonRef}>
                            <div
                                className={`more ${isMoreDropdownOpen ? 'active' : ''}`}
                                onClick={toggleMoreDropdown}
                                title="More"
                            >
                                <MoreIcon width={14} height={14} />
                            </div>
                            <div className={`more-dropdown ${isMoreDropdownOpen ? 'open' : ''}`}>
                                {(item.Type === BaseItemKind.Movie ||
                                    item.Type === BaseItemKind.Video ||
                                    item.Type === BaseItemKind.Episode) && (
                                    <>
                                        <div
                                            className={`more-dropdown-item ${sortedVideoSources.length > 1 ? 'download-item' : ''} ${item.offlineState === 'downloaded' ? 'delete-item' : ''} ${item.offlineState === 'downloading' || item.offlineState === 'deleting' ? 'disabled' : ''}`}
                                            ref={downloadButtonRef}
                                            onClick={e =>
                                                sortedVideoSources.length > 1
                                                    ? toggleDownloadDropdown(e)
                                                    : toggleDownload(e, defaultMediaSourceId)
                                            }
                                        >
                                            <div className="text">
                                                {item.offlineState === 'downloaded'
                                                    ? 'Remove download'
                                                    : item.offlineState === 'deleting'
                                                      ? 'Removing...'
                                                      : item.offlineState === 'downloading'
                                                        ? 'Downloading...'
                                                        : 'Download'}
                                            </div>

                                            {sortedVideoSources.length > 1 && (
                                                <>
                                                    <div className="icon">
                                                        <ChevronLeftIcon size={14} />
                                                    </div>
                                                    <div
                                                        className={`sub-dropdown ${isDownloadDropdownOpen ? 'open' : ''}`}
                                                        onClick={e => e.stopPropagation()}
                                                    >
                                                        <div className="dropdown-content">
                                                            {sortedVideoSources
                                                                .filter(
                                                                    source =>
                                                                        !item.offlineState ||
                                                                        source.Id === downloadedMediaSourceId
                                                                )
                                                                .map((source, index) => {
                                                                    const videoStream = source.MediaStreams?.find(
                                                                        s => s.Type === 'Video'
                                                                    )
                                                                    const baseName =
                                                                        source.Name ||
                                                                        videoStream?.DisplayTitle ||
                                                                        `Version ${index + 1}`

                                                                    const bitrate =
                                                                        source.Bitrate || videoStream?.BitRate
                                                                    const bitrateMbps = bitrate
                                                                        ? (bitrate / 1_000_000).toFixed(1)
                                                                        : null

                                                                    let qualityBadge = getVideoQuality(
                                                                        item,
                                                                        false,
                                                                        source.Id || undefined
                                                                    )

                                                                    if (
                                                                        videoStream?.VideoRange === 'HDR' &&
                                                                        qualityBadge
                                                                    ) {
                                                                        qualityBadge = `${qualityBadge} HDR`
                                                                    }

                                                                    const fileSize = source.Size
                                                                        ? source.Size >= 1e9
                                                                            ? `${(source.Size / 1e9).toFixed(1)} GB`
                                                                            : `${(source.Size / 1e6).toFixed(0)} MB`
                                                                        : null

                                                                    const details = [
                                                                        bitrateMbps ? `${bitrateMbps} Mbps` : null,
                                                                        qualityBadge,
                                                                        fileSize,
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(', ')

                                                                    const displayName = details
                                                                        ? `${baseName} (${details})`
                                                                        : baseName

                                                                    return (
                                                                        <div
                                                                            key={source.Id || index}
                                                                            className="dropdown-item"
                                                                            onClick={e => {
                                                                                toggleDownload(
                                                                                    e,
                                                                                    source.Id || undefined
                                                                                )
                                                                                setIsDownloadDropdownOpen(false)
                                                                                setIsMoreDropdownOpen(false)
                                                                            }}
                                                                            title={displayName}
                                                                        >
                                                                            {displayName}
                                                                        </div>
                                                                    )
                                                                })}
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                        <div className="dropdown-separator" />
                                    </>
                                )}
                                <div
                                    className="more-dropdown-item collection-item add-item"
                                    onClick={handleAddToCollection}
                                >
                                    <div className="text">Add to collection</div>
                                    <div className="icon">
                                        <ChevronLeftIcon size={14} />
                                    </div>
                                    <div
                                        className={`sub-dropdown ${isCollectionDropdownOpen ? 'open' : ''}`}
                                        onClick={e => e.stopPropagation()}
                                    >
                                        <div className="input-container">
                                            <input
                                                value={collectionName}
                                                onChange={handleCollectionNameChange}
                                                onKeyDown={handleCollectionInputKeyDown}
                                                onClick={e => e.stopPropagation()}
                                                placeholder="New collection..."
                                                className={`input${collectionName.trim() ? ' has-text' : ''}`}
                                                disabled={isCreatingCollection}
                                            />
                                            {isCreatingCollection && (
                                                <div className="loading">
                                                    <InlineLoader />
                                                </div>
                                            )}
                                            {!isCreatingCollection && collectionName.trim() && (
                                                <button className="create-btn" onClick={handleCreateCollection}>
                                                    Create
                                                </button>
                                            )}
                                        </div>
                                        {collections.length > 0 && <div className="dropdown-separator" />}

                                        {(isLoadingCollections || collections.length > 0) && (
                                            <div className="dropdown-content" onClick={e => e.stopPropagation()}>
                                                {isLoadingCollections && collections.length === 0 && (
                                                    <div className="loading">
                                                        <InlineLoader />
                                                    </div>
                                                )}
                                                {collections.map(collection => (
                                                    <div
                                                        key={collection.Id}
                                                        className="dropdown-item"
                                                        onClick={() => handleSelectCollection(collection.Id)}
                                                    >
                                                        <div className="text">{collection.Name}</div>
                                                        {loadingCollectionId === collection.Id && (
                                                            <div className="loading">
                                                                <InlineLoader />
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {enablePlaylists && (
                                    <div
                                        className="more-dropdown-item playlist-item add-item"
                                        onClick={handleAddToPlaylist}
                                    >
                                        <div className="text">Add to playlist</div>
                                        <div className="icon">
                                            <ChevronLeftIcon size={14} />
                                        </div>
                                        <div
                                            className={`sub-dropdown ${isPlaylistDropdownOpen ? 'open' : ''}`}
                                            onClick={e => e.stopPropagation()}
                                        >
                                            <div className="input-container">
                                                <input
                                                    value={playlistName}
                                                    onChange={handlePlaylistNameChange}
                                                    onKeyDown={handlePlaylistInputKeyDown}
                                                    onClick={e => e.stopPropagation()}
                                                    placeholder="New playlist..."
                                                    className={`input${playlistName.trim() ? ' has-text' : ''}`}
                                                    disabled={isCreatingPlaylist}
                                                />
                                                {isCreatingPlaylist && (
                                                    <div className="loading">
                                                        <InlineLoader />
                                                    </div>
                                                )}
                                                {!isCreatingPlaylist && playlistName.trim() && (
                                                    <button className="create-btn" onClick={handleCreatePlaylist}>
                                                        Create
                                                    </button>
                                                )}
                                            </div>
                                            {isLoadingPlaylists && (
                                                <div className="loading-container">
                                                    <InlineLoader />
                                                </div>
                                            )}
                                            {!isLoadingPlaylists && (
                                                <>
                                                    {playlists.length > 0 && (
                                                        <>
                                                            <div className="dropdown-separator" />
                                                            <div className="dropdown-content">
                                                                {/*
                                                                {playlists.length === 0 && (
                                                                    <div className="dropdown-item empty">
                                                                        No playlists found
                                                                    </div>
                                                                )}
                                                                */}
                                                                {playlists.map(playlist => (
                                                                    <div
                                                                        key={playlist.Id}
                                                                        className="dropdown-item"
                                                                        onClick={() =>
                                                                            handleSelectPlaylist(playlist.Id)
                                                                        }
                                                                    >
                                                                        <div className="text">{playlist.Name}</div>
                                                                        {loadingPlaylistId === playlist.Id && (
                                                                            <div className="loading">
                                                                                <InlineLoader />
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}
                                {item.Type === BaseItemKind.BoxSet && (
                                    <>
                                        <div className="dropdown-separator" />
                                        <div
                                            className="more-dropdown-item rename-item"
                                            onClick={e => {
                                                e.stopPropagation()
                                                closeMoreSubdropdowns()
                                                setIsRenamingCollectionOpen(!isRenamingCollectionOpen)
                                            }}
                                        >
                                            <div className="text">Rename collection</div>
                                            <div className="icon">
                                                <ChevronLeftIcon size={14} />
                                            </div>

                                            <div
                                                className={`sub-dropdown ${isRenamingCollectionOpen ? 'open' : ''}`}
                                                onClick={e => e.stopPropagation()}
                                            >
                                                <div className="input-container">
                                                    <input
                                                        value={renameCollectionName}
                                                        onChange={e => setRenameCollectionName(e.target.value)}
                                                        onKeyDown={handleRenameInputKeyDown}
                                                        onClick={e => e.stopPropagation()}
                                                        placeholder={item.Name || 'New name...'}
                                                        className={`input${renameCollectionName.trim() ? ' has-text' : ''}`}
                                                        disabled={isRenamingCollection}
                                                    />
                                                    {isRenamingCollection && (
                                                        <div className="loading">
                                                            <InlineLoader />
                                                        </div>
                                                    )}
                                                    {!isRenamingCollection && renameCollectionName.trim() && (
                                                        <button className="create-btn" onClick={handleRenameCollection}>
                                                            Rename
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div
                                            className={`more-dropdown-item delete-item ${isDeletingCollection ? 'disabled' : ''}`}
                                            onClick={handleDeleteCollection}
                                        >
                                            <div className="text">
                                                {isDeletingCollection ? 'Deleting...' : 'Delete collection'}
                                            </div>
                                        </div>
                                    </>
                                )}
                                {item.Type === BaseItemKind.Playlist && (
                                    <>
                                        <div className="dropdown-separator" />
                                        <div
                                            className="more-dropdown-item rename-item"
                                            onClick={e => {
                                                e.stopPropagation()
                                                closeMoreSubdropdowns()
                                                setIsRenamingPlaylistOpen(!isRenamingPlaylistOpen)
                                            }}
                                        >
                                            <div className="text">Rename playlist</div>
                                            <div className="icon">
                                                <ChevronLeftIcon size={14} />
                                            </div>

                                            <div
                                                className={`sub-dropdown ${isRenamingPlaylistOpen ? 'open' : ''}`}
                                                onClick={e => e.stopPropagation()}
                                            >
                                                <div className="input-container">
                                                    <input
                                                        value={renamePlaylistName}
                                                        onChange={e => setRenamePlaylistName(e.target.value)}
                                                        onKeyDown={handleRenamePlaylistInputKeyDown}
                                                        onClick={e => e.stopPropagation()}
                                                        placeholder={item.Name || 'New name...'}
                                                        className={`input${renamePlaylistName.trim() ? ' has-text' : ''}`}
                                                        disabled={isRenamingPlaylist}
                                                    />
                                                    {isRenamingPlaylist && (
                                                        <div className="loading">
                                                            <InlineLoader />
                                                        </div>
                                                    )}
                                                    {!isRenamingPlaylist && renamePlaylistName.trim() && (
                                                        <button className="create-btn" onClick={handleRenamePlaylist}>
                                                            Rename
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div
                                            className={`more-dropdown-item delete-item ${isDeletingPlaylist ? 'disabled' : ''}`}
                                            onClick={handleDeletePlaylist}
                                        >
                                            <div className="text">
                                                {isDeletingPlaylist ? 'Deleting...' : 'Delete playlist'}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
