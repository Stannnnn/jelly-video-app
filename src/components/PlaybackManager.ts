import { invoke, isTauri } from '@tauri-apps/api/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
    command,
    destroy,
    getProperty,
    init,
    observeProperties,
    setProperty,
    type MpvObservableProperty,
} from 'tauri-plugin-libmpv-api'
import { MediaItem } from '../api/jellyfin'
import { useAudioStorageContext } from '../context/AudioStorageContext/AudioStorageContext'
import { useJellyfinContext } from '../context/JellyfinContext/JellyfinContext'
import { useJellyfinServerConfiguration } from '../hooks/Jellyfin/useJellyfinServerConfiguration'
import { useWatchedState } from '../hooks/useWatchedState'
import { parseMpvConf } from '../utils/parseMpvConf'
import {
    getPendingPlaybackUpdates,
    queuePendingPlaybackUpdate,
    savePendingPlaybackUpdates,
    type PendingPlaybackUpdate,
} from '../utils/playbackUpdateQueue'

async function initMpvWithConfig(useConfig: boolean) {
    let userOptions: Record<string, string | boolean | number> = {}
    if (useConfig) {
        try {
            const [mpvConfContent, inputConfContent, configPath] = await Promise.all([
                invoke<string>('mpv_config_read', { filename: 'mpv.conf' }),
                invoke<string>('mpv_config_read', { filename: 'input.conf' }),
                invoke<string>('mpv_config_path'),
            ])
            if (mpvConfContent) {
                userOptions = parseMpvConf(mpvConfContent)
                console.log('[MPV] Loaded user mpv.conf options:', userOptions)
            }

            if (inputConfContent) {
                userOptions['input-conf'] = configPath + '/input.conf'
                console.log('[MPV] Loaded user input.conf from:', userOptions['input-conf'])
            }
        } catch (e) {
            console.warn('[MPV] Failed to load user config:', e)
        }
    } else {
        console.log('[MPV] MPV config override is disabled, using defaults')
    }

    await init({
        initialOptions: {
            vo: 'gpu-next',
            hwdec: 'auto-safe',
            ...userOptions,
            'keep-open': 'yes',
            'force-window': 'yes',
            ...(import.meta.env.DEV ? { 'msg-level': 'all=v', terminal: 'yes', 'msg-color': 'yes' } : {}),
        },
        observedProperties: OBSERVED_PROPERTIES,
    })
}

let mpvInitPromise: Promise<void> | null = null
let mpvConsumerCount = 0

const acquireMpv = async (useConfig: boolean) => {
    mpvConsumerCount += 1

    if (!mpvInitPromise) {
        mpvInitPromise = initMpvWithConfig(useConfig)
    }

    try {
        await mpvInitPromise
    } catch (error) {
        mpvInitPromise = null
        throw error
    }
}

const releaseMpv = () => {
    mpvConsumerCount = Math.max(0, mpvConsumerCount - 1)
    if (mpvConsumerCount > 0) return

    queueMicrotask(async () => {
        if (mpvConsumerCount > 0) return

        try {
            await mpvInitPromise
            await destroy()
        } catch (error) {
            console.error('Failed to destroy MPV:', error)
        } finally {
            mpvInitPromise = null
        }
    })
}

// Define observed properties with their types
const OBSERVED_PROPERTIES = [
    ['pause', 'flag'],
    ['time-pos', 'double', 'none'],
    ['duration', 'double', 'none'],
    ['track-list', 'node'],
    ['sid', 'int64'],
    ['aid', 'int64'],
    ['volume', 'int64'],
    ['speed', 'double'],
    ['video-codec', 'string'],
    ['audio-codec', 'string'],
    ['width', 'int64'],
    ['height', 'int64'],
    ['estimated-vf-fps', 'double'],
    ['video-bitrate', 'double'],
    ['audio-bitrate', 'double'],
    ['audio-params/channel-count', 'int64'],
    ['audio-params/samplerate', 'int64'],
    ['hwdec-current', 'string'],
    ['container-fps', 'double'],
    ['video-format', 'string'],
    ['audio-codec-name', 'string'],
    ['file-size', 'int64'],
    ['paused-for-cache', 'flag'],
    ['demuxer-cache-duration', 'double'],
] as const satisfies MpvObservableProperty[]

export interface SubtitleTrack {
    id: number
    'ff-index': number
    type: string
    title?: string
    lang?: string
    selected?: boolean
    external?: boolean
    default?: boolean
}

export interface AudioTrack {
    id: number
    'ff-index': number
    type: string
    title?: string
    lang?: string
    selected?: boolean
}

export type PlaybackManagerProps = {
    initialVolume: number
    clearOnLogout?: boolean
}

const getSessionPlayCountKey = (serverUrl: string, userId: string) =>
    `sessionPlayCount:${JSON.stringify([serverUrl, userId])}`

const readSessionPlayCount = (key: string) => {
    const saved = localStorage.getItem(key)
    if (!saved) return 0

    const count = Number(saved)
    return Number.isFinite(count) ? count : 0
}

type EpisodeTrackPreferences = {
    subtitle?: SubtitleTrack | null
    audio?: AudioTrack | null
}

export const usePlaybackManager = ({ initialVolume, clearOnLogout }: PlaybackManagerProps) => {
    const api = useJellyfinContext()
    const { markAsPlayed, markAsUnplayed, markAsProgress } = useWatchedState()
    const {
        configuration: { minResumePercentage, maxResumePercentage },
    } = useJellyfinServerConfiguration()

    // Session based play count for settings page
    const sessionPlayCountKey = getSessionPlayCountKey(api.auth.serverUrl, api.auth.userId)
    const [profilePlayCount, setProfilePlayCount] = useState(() => ({
        key: sessionPlayCountKey,
        count: readSessionPlayCount(sessionPlayCountKey),
    }))
    const sessionPlayCount =
        profilePlayCount.key === sessionPlayCountKey
            ? profilePlayCount.count
            : readSessionPlayCount(sessionPlayCountKey)

    const setSessionPlayCount = useCallback(
        (value: number | ((previous: number) => number)) => {
            setProfilePlayCount(current => {
                const currentCount =
                    current.key === sessionPlayCountKey ? current.count : readSessionPlayCount(sessionPlayCountKey)
                const nextCount = typeof value === 'function' ? value(currentCount) : value
                return { key: sessionPlayCountKey, count: nextCount }
            })
        },
        [sessionPlayCountKey]
    )

    // UI Settings
    const [rememberFilters, setRememberFilters] = useState(localStorage.getItem('rememberFilters') === 'on')
    useEffect(() => localStorage.setItem('rememberFilters', rememberFilters ? 'on' : 'off'), [rememberFilters])

    const [combineHomeSections, setCombineHomeSections] = useState(
        localStorage.getItem('combineHomeSections') !== 'off'
    )
    useEffect(
        () => localStorage.setItem('combineHomeSections', combineHomeSections ? 'on' : 'off'),
        [combineHomeSections]
    )

    const [rememberSubtitleTrack, setRememberSubtitleTrack] = useState(
        localStorage.getItem('rememberSubtitleTrack') !== 'off'
    )
    useEffect(
        () => localStorage.setItem('rememberSubtitleTrack', rememberSubtitleTrack ? 'on' : 'off'),
        [rememberSubtitleTrack]
    )

    const [enableFluentScrollbars, setEnableFluentScrollbarsState] = useState(
        localStorage.getItem('enableFluentScrollbars') === 'on'
    )
    useEffect(() => {
        const root = document.documentElement
        const supportsFluentScrollbars = isTauri() && /Windows/i.test(navigator.userAgent)

        root.classList.toggle('fluent-scroll', supportsFluentScrollbars && enableFluentScrollbars)
        return () => root.classList.remove('fluent-scroll')
    }, [enableFluentScrollbars])

    useEffect(() => {
        if (!isTauri()) return

        invoke<boolean>('get_fluent_scrollbars_enabled')
            .then(enabled => {
                setEnableFluentScrollbarsState(enabled)
                localStorage.setItem('enableFluentScrollbars', enabled ? 'on' : 'off')
            })
            .catch(error => console.error('Failed to load Fluent scrollbar preference:', error))
    }, [])

    const setEnableFluentScrollbars = useCallback(async (enabled: boolean) => {
        if (isTauri()) {
            await invoke('set_fluent_scrollbars_enabled', { enabled })
        }
        localStorage.setItem('enableFluentScrollbars', enabled ? 'on' : 'off')
        setEnableFluentScrollbarsState(enabled)
    }, [])

    const [alwaysEnableSubtitles, setAlwaysEnableSubtitles] = useState(
        localStorage.getItem('alwaysEnableSubtitles') === 'on'
    )
    useEffect(
        () => localStorage.setItem('alwaysEnableSubtitles', alwaysEnableSubtitles ? 'on' : 'off'),
        [alwaysEnableSubtitles]
    )

    const [preferredSubtitleLanguage, setPreferredSubtitleLanguage] = useState(
        localStorage.getItem('preferredSubtitleLanguage') || ''
    )
    useEffect(
        () => localStorage.setItem('preferredSubtitleLanguage', preferredSubtitleLanguage),
        [preferredSubtitleLanguage]
    )

    const [rememberAudioTrack, setRememberAudioTrack] = useState(localStorage.getItem('rememberAudioTrack') !== 'off')
    useEffect(() => localStorage.setItem('rememberAudioTrack', rememberAudioTrack ? 'on' : 'off'), [rememberAudioTrack])

    // Next Episode Autoplay Settings
    const [autoplayNextEpisode, setAutoplayNextEpisode] = useState(
        localStorage.getItem('autoplayNextEpisode') !== 'off'
    )
    useEffect(
        () => localStorage.setItem('autoplayNextEpisode', autoplayNextEpisode ? 'on' : 'off'),
        [autoplayNextEpisode]
    )

    // Next Title Autoplay Settings (playlist/collection)
    const [autoplayNextTitle, setAutoplayNextTitle] = useState(localStorage.getItem('autoplayNextTitle') !== 'off')
    useEffect(() => localStorage.setItem('autoplayNextTitle', autoplayNextTitle ? 'on' : 'off'), [autoplayNextTitle])

    // Skip Intro Settings
    const [skipIntro, setSkipIntro] = useState(localStorage.getItem('skipIntro') !== 'off')
    useEffect(() => localStorage.setItem('skipIntro', skipIntro ? 'on' : 'off'), [skipIntro])

    // Skip Outro Settings
    const [skipOutro, setSkipOutro] = useState(localStorage.getItem('skipOutro') !== 'off')
    useEffect(() => localStorage.setItem('skipOutro', skipOutro ? 'on' : 'off'), [skipOutro])

    // Next Episode Overlay State
    const [showNextEpisodeOverlay, setShowNextEpisodeOverlay] = useState(false)
    const [nextEpisodeCountdown, setNextEpisodeCountdown] = useState(20)
    const nextEpisodeTimerRef = useRef<number | null>(null)

    // MPV state
    const [isPaused, setIsPaused] = useState(false)
    const [timePos, setTimePos] = useState(0)
    const [duration, setDuration] = useState(0)
    const timePosRef = useRef(timePos)
    const durationRef = useRef(duration)
    useEffect(() => {
        timePosRef.current = timePos
    }, [timePos])
    useEffect(() => {
        durationRef.current = duration
    }, [duration])
    const [isInitialized, setIsInitialized] = useState(false)
    const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrack[]>([])
    const [currentSubtitleId, setCurrentSubtitleId] = useState<number | null>(null)
    const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([])
    const [currentAudioTrackId, setCurrentAudioTrackId] = useState<number | null>(null)
    const [speed, setSpeed] = useState(1.0)
    const [videoLoaded, setVideoLoaded] = useState(false)
    const [isPending, setIsPending] = useState(true)
    const [isBuffering, setIsBuffering] = useState(false)
    const [cacheDuration, setCacheDuration] = useState(0)
    const [mpvError, setMpvError] = useState<string | null>(null)

    // Video statistics
    const [videoCodec, setVideoCodec] = useState<string>('N/A')
    const [audioCodec, setAudioCodec] = useState<string>('N/A')
    const [videoWidth, setVideoWidth] = useState<number>(0)
    const [videoHeight, setVideoHeight] = useState<number>(0)
    const [fps, setFps] = useState<number>(0)
    const [videoBitrate, setVideoBitrate] = useState<number>(0)
    const [audioBitrate, setAudioBitrate] = useState<number>(0)
    const [audioChannels, setAudioChannels] = useState<number>(0)
    const [audioSampleRate, setAudioSampleRate] = useState<number>(0)
    const [hwdec, setHwdec] = useState<string>('N/A')
    const [containerFps, setContainerFps] = useState<number>(0)
    const [videoFormat, setVideoFormat] = useState<string>('N/A')
    const [audioCodecName, setAudioCodecName] = useState<string>('N/A')
    const [fileSize, setFileSize] = useState<number>(0)

    // UI state
    const [showControls, setShowControls] = useState(true)
    const [isFullscreen, setIsFullscreen] = useState(false)
    const [showMenu, setShowMenu] = useState(false)
    const hideControlsTimeoutRef = useRef<number | null>(null)
    const tracklistRef = useRef<{
        restored?: boolean
        firstSid?: number
        isLoading?: boolean
        matched?: boolean
    }>({})
    const episodeTrackPreferencesRef = useRef<EpisodeTrackPreferences | undefined>(undefined)
    const forceCompleteNextEpisodeRef = useRef(false)
    const rememberSubtitleTrackRef = useRef(rememberSubtitleTrack)
    const rememberAudioTrackRef = useRef(rememberAudioTrack)
    const alwaysEnableSubtitlesRef = useRef(alwaysEnableSubtitles)
    const preferredSubtitleLanguageRef = useRef(preferredSubtitleLanguage)

    useEffect(() => {
        rememberSubtitleTrackRef.current = rememberSubtitleTrack
        rememberAudioTrackRef.current = rememberAudioTrack
        alwaysEnableSubtitlesRef.current = alwaysEnableSubtitles
        preferredSubtitleLanguageRef.current = preferredSubtitleLanguage
    }, [alwaysEnableSubtitles, preferredSubtitleLanguage, rememberAudioTrack, rememberSubtitleTrack])

    const [volume, setVolume] = useState(() => {
        const savedVolume = localStorage.getItem('volume')
        return savedVolume ? parseFloat(savedVolume) : initialVolume
    })

    const [previousVolume, setPreviousVolume] = useState(() => {
        const savedPreviousVolume = localStorage.getItem('previousVolume')
        if (savedPreviousVolume) {
            return parseFloat(savedPreviousVolume)
        }
        const savedVolume = localStorage.getItem('volume')
        return savedVolume ? parseFloat(savedVolume) : initialVolume
    })

    const [bitrate, setBitrate] = useState(Number(localStorage.getItem('bitrate')))

    const audioStorage = useAudioStorageContext()

    const abortControllerRef = useRef<AbortController | null>(null)

    const [userInteracted, setUserInteracted] = useState(false)

    // Update Checker Setting
    const [checkForUpdates, setCheckForUpdates] = useState(localStorage.getItem('checkForUpdates') === 'on')

    useEffect(() => localStorage.setItem('checkForUpdates', checkForUpdates ? 'on' : 'off'), [checkForUpdates])

    // MPV Config Override Setting
    const [showMpvConfig, setShowMpvConfig] = useState(localStorage.getItem('showMpvConfig') === 'on')
    useEffect(() => localStorage.setItem('showMpvConfig', showMpvConfig ? 'on' : 'off'), [showMpvConfig])
    const showMpvConfigRef = useRef(showMpvConfig)
    useEffect(() => {
        showMpvConfigRef.current = showMpvConfig
    }, [showMpvConfig])

    // Subtitle Settings
    const [subtitleFontSize, setSubtitleFontSize] = useState(localStorage.getItem('subtitleFontSize') || 'normal')
    useEffect(() => localStorage.setItem('subtitleFontSize', subtitleFontSize), [subtitleFontSize])

    const [subtitleFontWeight, setSubtitleFontWeight] = useState(localStorage.getItem('subtitleFontWeight') || 'normal')
    useEffect(() => localStorage.setItem('subtitleFontWeight', subtitleFontWeight), [subtitleFontWeight])

    const [subtitleFontColor, setSubtitleFontColor] = useState(localStorage.getItem('subtitleFontColor') || 'white')
    useEffect(() => localStorage.setItem('subtitleFontColor', subtitleFontColor), [subtitleFontColor])

    const [subtitlePosition, setSubtitlePosition] = useState(Number(localStorage.getItem('subtitlePosition')) || 100)
    useEffect(() => localStorage.setItem('subtitlePosition', String(subtitlePosition)), [subtitlePosition])

    // Seek Increment Settings
    const [seekBackIncrement, setSeekBackIncrement] = useState(Number(localStorage.getItem('seekBackIncrement')) || 5)
    useEffect(() => localStorage.setItem('seekBackIncrement', String(seekBackIncrement)), [seekBackIncrement])

    const [seekForwardIncrement, setSeekForwardIncrement] = useState(
        Number(localStorage.getItem('seekForwardIncrement')) || 5
    )
    useEffect(() => localStorage.setItem('seekForwardIncrement', String(seekForwardIncrement)), [seekForwardIncrement])

    // Track user-initiated pause to prevent unwanted auto-resume on devicechange
    const lastUserPauseRef = useRef<number>(0)

    // Track previous track and last reported stopped track to avoid duplicate reports
    const previousTrackRef = useRef<MediaItem | undefined>(undefined)
    const lastStoppedTrackIdRef = useRef<string | undefined>(undefined)
    const isPlayingTrackRef = useRef<string | undefined>(undefined)

    const [currentTrack, setCurrentTrack] = useState<MediaItem | undefined>(undefined)
    const [currentMediaSourceId, setCurrentMediaSourceId] = useState<string | undefined>(undefined)
    const currentTrackRef = useRef<MediaItem | undefined>(undefined)
    const activeTrackRef = useRef<MediaItem | undefined>(undefined)
    const activeMediaSourceIdRef = useRef<string | undefined>(undefined)
    const activePlayParentIdRef = useRef<string | undefined>(undefined)
    const trackTransitionRef = useRef(Promise.resolve())
    const pendingFlushRef = useRef(false)
    const loadRequestRef = useRef(0)

    const queueTrackTransition = useCallback((operation: () => Promise<void>) => {
        const transition = trackTransitionRef.current.then(operation, operation)
        trackTransitionRef.current = transition.catch(error => {
            console.error('Track transition failed:', error)
        })
        return transition
    }, [])

    // Helper function to report playback stopped, avoiding duplicate reports
    const reportTrackStopped = useCallback(
        async (
            track: MediaItem | undefined,
            currentTime: number,
            signal?: AbortSignal,
            mediaSourceId?: string,
            forceComplete = false,
            playParentId?: string,
            durationToReport?: number,
            allowDuplicate = false
        ) => {
            if (!track || (!allowDuplicate && track.Id === lastStoppedTrackIdRef.current)) {
                return
            }

            await api.reportPlaybackStopped(track.Id, currentTime, signal, mediaSourceId)
            lastStoppedTrackIdRef.current = track.Id

            if (forceComplete) {
                await markAsPlayed(track, playParentId ?? activePlayParentIdRef.current)
            } else if (durationToReport ?? durationRef.current) {
                // Update cached item with new progress percentage
                const positionTicks = currentTime * 10000000
                const playedPercentage = track.RunTimeTicks ? (positionTicks / track.RunTimeTicks) * 100 : 0

                // Calculate Played status based on min/max resume percentages
                const isPlayedComplete = playedPercentage > maxResumePercentage
                const isPlayedStart = playedPercentage < minResumePercentage

                if (isPlayedComplete) {
                    await markAsPlayed(track, playParentId ?? activePlayParentIdRef.current)
                } else if (isPlayedStart) {
                    await markAsUnplayed(track, playParentId ?? activePlayParentIdRef.current)
                } else {
                    await markAsProgress(
                        track,
                        positionTicks,
                        playedPercentage,
                        playParentId ?? activePlayParentIdRef.current,
                        activeMediaSourceIdRef.current || mediaSourceId
                    )
                }
            }
        },
        [api, markAsPlayed, markAsProgress, markAsUnplayed, maxResumePercentage, minResumePercentage]
    )

    const reportPlaybackProgressIfReachable = useCallback(
        async (position: number, isPaused: boolean) => {
            if (!(await api.checkServerReachability())) return
            await api.reportPlaybackProgress(
                currentTrackRef.current?.Id || '',
                position,
                isPaused,
                activeMediaSourceIdRef.current
            )
        },
        [api]
    )

    const flushPendingPlaybackUpdates = useCallback(async () => {
        if (pendingFlushRef.current) return

        pendingFlushRef.current = true
        const pendingUpdates = getPendingPlaybackUpdates()
        const remainingUpdates: PendingPlaybackUpdate[] = []

        try {
            for (const update of pendingUpdates) {
                try {
                    await reportTrackStopped(
                        update.track,
                        update.position,
                        undefined,
                        update.mediaSourceId,
                        update.forceComplete,
                        update.playParentId,
                        update.duration,
                        true
                    )
                } catch (error) {
                    console.error('Failed to flush pending playback update:', error)
                    remainingUpdates.push(update)
                }
            }
        } finally {
            savePendingPlaybackUpdates(remainingUpdates)
            pendingFlushRef.current = false
        }
    }, [reportTrackStopped])

    useEffect(() => {
        const flushWhenOnline = async () => {
            if (await api.checkServerReachability()) {
                await flushPendingPlaybackUpdates()
            }
        }

        void flushWhenOnline()
        window.addEventListener('online', flushWhenOnline)
        return () => window.removeEventListener('online', flushWhenOnline)
    }, [api, flushPendingPlaybackUpdates])

    // Update Media Session metadata
    const updateMediaSessionMetadata = useCallback(
        (track: MediaItem) => {
            if ('mediaSession' in navigator) {
                const artworkUrl = api.getImageUrl(track, 'Primary', { width: 512, height: 512 })

                navigator.mediaSession.metadata = new MediaMetadata({
                    title: track.Name || 'Unknown Track',
                    artist: track.Artists?.join(', ') || track.AlbumArtist || 'Unknown Artist',
                    album: track.Album || 'Unknown Album',
                    artwork: artworkUrl
                        ? [
                              {
                                  src: artworkUrl,
                                  sizes: '512x512',
                                  type: 'image/webp',
                              },
                          ]
                        : [],
                })
            }
        },
        [api]
    )

    const handleSeekTo = useCallback(
        async (details: MediaSessionActionDetails) => {
            if (details.seekTime !== undefined && isInitialized) {
                try {
                    await setProperty('time-pos', details.seekTime)
                    setTimePos(details.seekTime)
                } catch (error) {
                    console.error('Failed to seek:', error)
                }
            }
        },
        [isInitialized]
    )

    const getExternalSubtitles = (track: MediaItem | undefined) => {
        return (
            track?.MediaStreams?.filter(
                stream =>
                    stream.Type === 'Subtitle' &&
                    (stream.DeliveryMethod === 'External' || stream.IsExternal) &&
                    stream.Index !== undefined
            ) || []
        )
    }

    // Helper function to apply subtitle settings to MPV
    const applySubtitleSettings = useCallback(async () => {
        if (!isInitialized) return

        try {
            // Convert font size to MPV scale
            const fontSizeMap: Record<string, number> = {
                smallest: 0.48,
                smaller: 0.6,
                small: 0.7,
                normal: 0.9,
                large: 1,
                larger: 1.2,
                largest: 1.4,
            }
            const fontSize = fontSizeMap[subtitleFontSize] || 1.0

            // Convert font weight to MPV bold flag
            const isBold = subtitleFontWeight === 'bold'

            // Convert color to hex (MPV uses &HAABBGGRR format)
            const colorMap: Record<string, string> = {
                white: '#FFFFFF',
                yellow: '#eecf1d',
                green: '#1d881a',
                blue: '#2a4fb6',
                magenta: '#b919b9',
                red: '#c21e1e',
            }
            const color = colorMap[subtitleFontColor] || '#FFFFFF'

            // Convert opacity percentage to hex alpha (00-FF)

            // Apply settings to MPV
            await setProperty('sub-scale', fontSize)
            await setProperty('sub-bold', isBold)
            await setProperty('sub-color', color)
            // await setProperty('sub-border-color', '#000000')
            // await setProperty('sub-border-size', 3)
            // await setProperty('sub-shadow-offset', 1)
            // await setProperty('sub-shadow-color', '#000000')
            await setProperty('sub-pos', subtitlePosition)

            console.log('[MPV] Applied subtitle settings:', {
                fontSize,
                isBold,
                color,
                position: subtitlePosition,
            })
        } catch (error) {
            console.error('Failed to apply subtitle settings:', error)
        }
    }, [isInitialized, subtitleFontSize, subtitleFontWeight, subtitleFontColor, subtitlePosition])

    // Apply subtitle settings when they change
    useEffect(() => {
        applySubtitleSettings()
    }, [applySubtitleSettings])

    // Initialize MPV and observe properties
    useEffect(() => {
        let cancelled = false

        const initMpv = async () => {
            try {
                // Wait a bit for the window to be fully ready
                await new Promise(resolve => setTimeout(resolve, 200))
                if (cancelled) return

                await acquireMpv(showMpvConfigRef.current)
                if (cancelled) {
                    return
                }
                setIsInitialized(true)
                setMpvError(null)
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : 'Failed to initialize MPV'
                console.error('Failed to initialize mpv:', error)
                setMpvError(errorMessage)
                setIsPending(false)
            }
        }

        if (isTauri()) {
            void initMpv()
        }

        return () => {
            cancelled = true
            if (isTauri()) {
                releaseMpv()
            }
        }
    }, [])

    // Initialize MPV and observe properties
    useEffect(() => {
        let unlisten: (() => void) | undefined

        async function initListen() {
            // Listen to property changes
            unlisten = await observeProperties(OBSERVED_PROPERTIES, ({ name, data }) => {
                // console.log(`[MPV] Property changed: ${name} =`, data)

                switch (name) {
                    case 'pause':
                        if (typeof data === 'boolean') {
                            setIsPaused(data)
                        }
                        break
                    case 'time-pos':
                        if (typeof data === 'number') {
                            setTimePos(data)
                        }
                        break
                    case 'duration':
                        if (typeof data === 'number') {
                            setDuration(data)
                            if (data > 0) {
                                setVideoLoaded(true)
                                setIsPending(false)
                            }
                        }
                        break
                    case 'track-list':
                        if (Array.isArray(data)) {
                            const subs = data.filter((track: any) => track.type === 'sub')
                            setSubtitleTracks(subs)

                            const audio = data.filter((track: any) => track.type === 'audio')
                            setAudioTracks(audio)

                            const selectedSubtitle = subs.find((track: any) => track.selected)

                            if (selectedSubtitle) {
                                setCurrentSubtitleId(selectedSubtitle.id)
                            }

                            const selectedAudio = audio.find((track: any) => track.selected)

                            if (selectedAudio) {
                                setCurrentAudioTrackId(selectedAudio.id)
                            }

                            // Restore saved track selections
                            const currentTrackSnapshot = currentTrackRef.current
                            const externalSubtitles = getExternalSubtitles(currentTrackSnapshot)

                            if (
                                subs.filter(s => s.external).length === externalSubtitles.length &&
                                tracklistRef.current.isLoading &&
                                !tracklistRef.current.restored &&
                                (subs.length > 0 || audio.length > 0)
                            ) {
                                tracklistRef.current.restored = true

                                const inheritedPreferences = episodeTrackPreferencesRef.current
                                const savedSubtitleJson = localStorage.getItem('last_track_subtitle')
                                const savedAudioTrackJson = localStorage.getItem('last_track_audio')
                                let subtitleSelectionHandled = false

                                if (
                                    subs.length > 0 &&
                                    rememberSubtitleTrackRef.current &&
                                    (inheritedPreferences?.subtitle !== undefined || savedSubtitleJson)
                                ) {
                                    try {
                                        const savedSubtitle = savedSubtitleJson
                                            ? JSON.parse(savedSubtitleJson)
                                            : inheritedPreferences?.subtitle
                                        let matchingSub

                                        // If trackId matches exactly, use the saved subtitleTrackId directly
                                        if (
                                            savedSubtitle &&
                                            'trackId' in savedSubtitle &&
                                            savedSubtitle.trackId === currentTrackSnapshot?.Id
                                        ) {
                                            matchingSub = subs.find((t: any) => t.id === savedSubtitle.subtitleTrackId)
                                        } else if (savedSubtitle) {
                                            // Otherwise, try to find a matching subtitle by language/title
                                            matchingSub = savedSubtitle.title
                                                ? subs.find(
                                                      (t: any) =>
                                                          t.title === savedSubtitle.title &&
                                                          (!savedSubtitle.lang || t.lang === savedSubtitle.lang)
                                                  )
                                                : subs.find((t: any) => t.lang === savedSubtitle.lang)
                                        }

                                        if (inheritedPreferences?.subtitle === null) {
                                            tracklistRef.current.matched = true
                                            subtitleSelectionHandled = true
                                            command('set', ['sid', 'no']).catch(console.error)
                                        } else if (matchingSub) {
                                            tracklistRef.current.matched = true
                                            subtitleSelectionHandled = true
                                            // console.log(
                                            //     `[MPV] Restoring subtitle track: ${matchingSub.id}`,
                                            //     matchingSub
                                            // )
                                            command('set', ['sid', matchingSub.id.toString()]).catch(console.error)
                                        }
                                    } catch (e) {
                                        console.error('[MPV] Failed to parse saved subtitle:', e)
                                    }
                                }

                                if (subs.length > 0 && alwaysEnableSubtitlesRef.current && !subtitleSelectionHandled) {
                                    const preferredCodes = preferredSubtitleLanguageRef.current
                                        .toLowerCase()
                                        .split('|')
                                        .filter(Boolean)
                                    const preferredTrack = preferredCodes.length
                                        ? subs.find((track: SubtitleTrack) => {
                                              const trackLanguage = track.lang?.toLowerCase().split(/[-_]/)[0]
                                              return trackLanguage ? preferredCodes.includes(trackLanguage) : false
                                          })
                                        : undefined
                                    const subtitleToSelect =
                                        preferredTrack ?? subs.find((track: SubtitleTrack) => track.default) ?? subs[0]

                                    tracklistRef.current.matched = true
                                    command('set', ['sid', subtitleToSelect.id.toString()]).catch(console.error)
                                }

                                if (
                                    audio.length > 0 &&
                                    rememberAudioTrackRef.current &&
                                    (inheritedPreferences?.audio !== undefined || savedAudioTrackJson)
                                ) {
                                    try {
                                        const savedAudioTrack = savedAudioTrackJson
                                            ? JSON.parse(savedAudioTrackJson)
                                            : inheritedPreferences?.audio
                                        let matchingAudio

                                        // If trackId matches exactly, use the saved audioTrackId directly
                                        if (
                                            savedAudioTrack &&
                                            'trackId' in savedAudioTrack &&
                                            savedAudioTrack.trackId === currentTrackSnapshot?.Id
                                        ) {
                                            matchingAudio = audio.find(
                                                (t: any) => t.id === savedAudioTrack.audioTrackId
                                            )
                                        } else if (savedAudioTrack) {
                                            // Otherwise, try to find a matching audio track by language/title
                                            matchingAudio = savedAudioTrack.title
                                                ? audio.find(
                                                      (t: any) =>
                                                          t.title === savedAudioTrack.title &&
                                                          (!savedAudioTrack.lang || t.lang === savedAudioTrack.lang)
                                                  )
                                                : audio.find((t: any) => t.lang === savedAudioTrack.lang)
                                        }

                                        if (matchingAudio) {
                                            // console.log(
                                            //     `[MPV] Restoring audio track: ${matchingAudio.id}`,
                                            //     matchingAudio
                                            // )
                                            command('set', ['aid', matchingAudio.id.toString()]).catch(console.error)
                                        }
                                    } catch (e) {
                                        console.error('[MPV] Failed to parse saved audio track:', e)
                                    }
                                }

                                episodeTrackPreferencesRef.current = undefined
                            }
                        }
                        break
                    case 'sid':
                        if (typeof data === 'number' || data === null) {
                            if (
                                !tracklistRef.current.isLoading &&
                                (tracklistRef.current.firstSid === undefined || tracklistRef.current.firstSid === null)
                            ) {
                                tracklistRef.current.firstSid = data || undefined
                            }

                            setCurrentSubtitleId(data)
                        }
                        break
                    case 'aid':
                        if (typeof data === 'number' || data === null) {
                            setCurrentAudioTrackId(data)
                        }
                        break
                    case 'volume':
                        if (typeof data === 'number') {
                            setVolume(data)
                        }
                        break
                    case 'speed':
                        if (typeof data === 'number') {
                            setSpeed(data)
                        }
                        break
                    case 'video-codec':
                        if (typeof data === 'string') {
                            setVideoCodec(data)
                        }
                        break
                    case 'audio-codec':
                        if (typeof data === 'string') {
                            setAudioCodec(data)
                        }
                        break
                    case 'width':
                        if (typeof data === 'number') {
                            setVideoWidth(data)
                        }
                        break
                    case 'height':
                        if (typeof data === 'number') {
                            setVideoHeight(data)
                        }
                        break
                    case 'estimated-vf-fps':
                        if (typeof data === 'number') {
                            setFps(data)
                        }
                        break
                    case 'video-bitrate':
                        if (typeof data === 'number') {
                            setVideoBitrate(data)
                        }
                        break
                    case 'audio-bitrate':
                        if (typeof data === 'number') {
                            setAudioBitrate(data)
                        }
                        break
                    case 'audio-params/channel-count':
                        if (typeof data === 'number') {
                            setAudioChannels(data)
                        }
                        break
                    case 'audio-params/samplerate':
                        if (typeof data === 'number') {
                            setAudioSampleRate(data)
                        }
                        break
                    case 'hwdec-current':
                        if (typeof data === 'string') {
                            setHwdec(data)
                        }
                        break
                    case 'container-fps':
                        if (typeof data === 'number') {
                            setContainerFps(data)
                        }
                        break
                    case 'video-format':
                        if (typeof data === 'string') {
                            setVideoFormat(data)
                        }
                        break
                    case 'audio-codec-name':
                        if (typeof data === 'string') {
                            setAudioCodecName(data)
                        }
                        break
                    case 'file-size':
                        if (typeof data === 'number') {
                            setFileSize(data)
                        }
                        break
                    case 'paused-for-cache':
                        if (typeof data === 'boolean') {
                            setIsBuffering(data)
                        }
                        break
                    case 'demuxer-cache-duration':
                        if (typeof data === 'number') {
                            setCacheDuration(data)
                        }
                        break
                }
            })
        }

        if (isTauri() && isInitialized) {
            initListen()
        }

        return () => {
            if (unlisten) {
                unlisten()
            }
        }
    }, [isInitialized])

    useEffect(() => {
        if (!isInitialized || !currentTrack) return

        let cancelled = false

        const syncMpvState = async () => {
            try {
                const [position, durationValue, paused] = await Promise.all([
                    getProperty<number>('time-pos', 'double'),
                    getProperty<number>('duration', 'double'),
                    getProperty<boolean>('pause', 'flag'),
                ])

                if (cancelled) return
                if (typeof position === 'number' && Number.isFinite(position)) setTimePos(position)
                if (typeof durationValue === 'number' && Number.isFinite(durationValue)) {
                    setDuration(durationValue)
                }
                if (typeof paused === 'boolean') setIsPaused(paused)
            } catch (error) {
                if (!cancelled) {
                    console.error('Failed to sync MPV state:', error)
                }
            }
        }

        void syncMpvState()
        const interval = window.setInterval(() => {
            void syncMpvState()
        }, 250)

        return () => {
            cancelled = true
            window.clearInterval(interval)
        }
    }, [currentTrack, isInitialized])

    // Report playback progress to Jellyfin
    useEffect(() => {
        if (isPaused || !currentTrack) return

        const interval = setInterval(() => {
            void reportPlaybackProgressIfReachable(timePos, false)
        }, 10000)

        return () => clearInterval(interval)
    }, [timePos, currentTrack, isPaused, reportPlaybackProgressIfReachable])

    // Sync active profile play count to localStorage
    useEffect(() => {
        if (profilePlayCount.key === sessionPlayCountKey) {
            localStorage.setItem(sessionPlayCountKey, profilePlayCount.count.toString())
        }
    }, [profilePlayCount, sessionPlayCountKey])

    // Force session play count to reset
    const resetSessionCount = () => {
        setSessionPlayCount(0)
        localStorage.removeItem(sessionPlayCountKey)
    }

    const loadVideoAndPlay = useCallback(
        async (track: MediaItem, mediaSourceId?: string, requestId?: number) => {
            if (!isInitialized) return

            try {
                const storedTrack = await audioStorage.getTrack(track.Id)
                const storedMediaSourceId = storedTrack?.type === 'video' ? storedTrack.mediaSourceId : undefined
                const requestedMediaSourceId = mediaSourceId === track.Id ? undefined : mediaSourceId
                const isDownloadedVersion =
                    storedTrack &&
                    (!storedMediaSourceId ||
                        !requestedMediaSourceId ||
                        storedMediaSourceId === requestedMediaSourceId)
                const offlineFilePath = isDownloadedVersion ? await audioStorage.getFilePath(track.Id) : undefined
                const streamUrl = api.getStreamUrl(track.Id, bitrate, requestedMediaSourceId)

                const videoUrl = offlineFilePath || streamUrl

                if (!offlineFilePath && !navigator.onLine) {
                    throw new Error('Downloaded video file is unavailable')
                }

                setIsPending(true)
                await setProperty('save-position-on-quit', false)

                const positionTicks = track.UserData?.PlaybackPositionTicks
                let setStart = false

                if (positionTicks && positionTicks > 0 && track.RunTimeTicks) {
                    const playedPercentage = (positionTicks / track.RunTimeTicks) * 100

                    // Only resume if percentage is within the resume range
                    const shouldSeek =
                        playedPercentage >= minResumePercentage &&
                        playedPercentage <= maxResumePercentage &&
                        positionTicks > 10000000 && // More than 1 second
                        positionTicks < track.RunTimeTicks - 10000000 // Less than 1 second from end

                    if (shouldSeek) {
                        const positionSeconds = positionTicks / 10000000
                        await setProperty('start', `+${positionSeconds}`)
                        setStart = true
                    }
                }

                if (!setStart) {
                    await setProperty('start', `+0`)
                }

                tracklistRef.current.isLoading = true
                await command('loadfile', [videoUrl, 'replace'])

                if (requestId !== undefined && requestId !== loadRequestRef.current) {
                    await command('stop', [])
                    await command('playlist-clear', [])
                    return false
                }

                // External subtitle URLs require the server. Loading them offline can block MPV's command queue.
                const canLoadExternalSubtitles = await api.checkServerReachability()

                if (canLoadExternalSubtitles && track.MediaStreams && Array.isArray(track.MediaStreams)) {
                    const externalSubtitles = getExternalSubtitles(track)

                    for (const subtitle of externalSubtitles) {
                        try {
                            const subtitleUrl = `${api.auth.serverUrl}/Videos/${track.Id}/${requestedMediaSourceId || track.Id}/Subtitles/${subtitle.Index}/Stream.${subtitle.Codec || 'srt'}`

                            // Add subtitle with title if available
                            const title = subtitle.DisplayTitle || subtitle.Language || `Subtitle ${subtitle.Index}`
                            await command('sub-add', [subtitleUrl, 'cached', title])

                            // console.log(`[MPV] Added external subtitle: ${title}`, subtitle)
                        } catch (error) {
                            console.error(`[MPV] Failed to add external subtitle ${subtitle.Index}:`, error)
                        }
                    }

                    if (
                        externalSubtitles.length > 0 &&
                        !tracklistRef.current.matched &&
                        episodeTrackPreferencesRef.current === undefined
                    ) {
                        if (tracklistRef.current.firstSid !== undefined) {
                            await command('set', ['sid', tracklistRef.current.firstSid])
                        } else {
                            await command('set', ['sid', 'no'])
                        }
                    }
                }

                await setProperty('pause', false)

                setVideoLoaded(true)
                return true
            } catch (error) {
                console.error('Failed to load video:', error)
                setIsPending(false)
                return false
            }
        },
        [api, audioStorage, bitrate, isInitialized, minResumePercentage, maxResumePercentage]
    )

    const playTrack = useCallback(async () => {
        if (!currentTrack || !isInitialized) {
            return
        }

        const requestId = ++loadRequestRef.current

        abortControllerRef.current?.abort('abort')
        abortControllerRef.current = new AbortController()
        const signal = abortControllerRef.current.signal

        if (!isPaused && previousTrackRef.current) {
            reportTrackStopped(previousTrackRef.current, timePos, signal, currentMediaSourceId)
        }

        previousTrackRef.current = currentTrack

        try {
            const loaded = await loadVideoAndPlay(currentTrack, currentMediaSourceId, requestId)
            if (!loaded || requestId !== loadRequestRef.current) {
                return
            }

            setSessionPlayCount(prev => prev + 1)

            updateMediaSessionMetadata(currentTrack)

            // Report playback start to Jellyfin
            void api.checkServerReachability().then(reachable => {
                if (reachable) {
                    api.reportPlaybackStart(currentTrack.Id, signal, currentMediaSourceId)
                }
            })
        } catch (error) {
            console.error('Error playing track:', error)
        }
    }, [
        api,
        currentTrack,
        currentMediaSourceId,
        isPaused,
        isInitialized,
        loadVideoAndPlay,
        reportTrackStopped,
        setSessionPlayCount,
        timePos,
        updateMediaSessionMetadata,
    ])

    const togglePlayPause = useCallback(async () => {
        setUserInteracted(true)

        if (!isInitialized) {
            console.warn('MPV not initialized yet')
            return
        }

        if (currentTrack) {
            try {
                console.log('Toggling play/pause. Current state:', isPaused)
                const nextPaused = !isPaused
                await setProperty('pause', nextPaused)
                setIsPaused(nextPaused)

                if (nextPaused) {
                    lastUserPauseRef.current = Date.now()
                    void reportPlaybackProgressIfReachable(timePos, true)
                } else {
                    void reportPlaybackProgressIfReachable(timePos, false)
                    updateMediaSessionMetadata(currentTrack)
                }
            } catch (error) {
                console.error('Failed to toggle play/pause:', error)
            }
        }
    }, [
        currentTrack,
        isPaused,
        isInitialized,
        timePos,
        updateMediaSessionMetadata,
        reportPlaybackProgressIfReachable,
    ])

    const protectedPlay = useCallback(async () => {
        const timeSinceLastPause = Date.now() - lastUserPauseRef.current

        if (timeSinceLastPause < 2000) {
            console.info('Ignoring automatic play request - user recently paused')
            return
        }

        await togglePlayPause()
    }, [togglePlayPause])

    // Play track when currentTrack changes
    useEffect(() => {
        if (!currentTrack?.Id || !isInitialized) return

        // Prevent double execution for the same track
        if (isPlayingTrackRef.current === currentTrack.Id) {
            return
        }

        isPlayingTrackRef.current = currentTrack.Id
        playTrack()
    }, [currentTrack?.Id, isInitialized]) // eslint-disable-line react-hooks/exhaustive-deps

    const formatTime = (seconds: number) => {
        if (isNaN(seconds) || seconds === 0) return '0:00'
        const hrs = Math.floor(seconds / 3600)
        const mins = Math.floor((seconds % 3600) / 60)
        const secs = Math.floor(seconds % 60)

        if (hrs > 0) {
            return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`
        }
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`
    }

    // Set initial volume in MPV
    useEffect(() => {
        if (isInitialized) {
            setProperty('volume', volume).catch(console.error)
        }
    }, [isInitialized]) // eslint-disable-line react-hooks/exhaustive-deps

    // Set up Media Session API for next/previous actions
    useEffect(() => {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.setActionHandler('play', protectedPlay)
            navigator.mediaSession.setActionHandler('pause', togglePlayPause)
            navigator.mediaSession.setActionHandler('seekto', handleSeekTo)

            return () => {
                navigator.mediaSession.setActionHandler('nexttrack', null)
                navigator.mediaSession.setActionHandler('previoustrack', null)
                navigator.mediaSession.setActionHandler('play', null)
                navigator.mediaSession.setActionHandler('pause', null)
                navigator.mediaSession.setActionHandler('seekto', null)
            }
        }
    }, [protectedPlay, togglePlayPause, handleSeekTo])

    // Handle cleanup on logout
    useEffect(() => {
        if (clearOnLogout && currentTrack) {
            reportTrackStopped(currentTrack, timePos, undefined, currentMediaSourceId)
            if (isInitialized) {
                command('stop', []).catch(console.error)
            }
        }
    }, [clearOnLogout, currentTrack, isInitialized, reportTrackStopped, timePos, currentMediaSourceId])

    // Video control functions
    const handleSeek = useCallback(
        async (newTime: number) => {
            if (isInitialized) {
                try {
                    await setProperty('time-pos', newTime)
                    setTimePos(newTime)
                } catch (error) {
                    console.error('Failed to seek:', error)
                }
            }
        },
        [isInitialized]
    )

    const handleSubtitleChange = useCallback(
        async (subtitleId: string) => {
            if (isInitialized) {
                try {
                    if (subtitleId === 'no') {
                        await command('set', ['sid', 'no'])
                        localStorage.removeItem('last_track_subtitle')
                    } else {
                        await command('set', ['sid', subtitleId])

                        // Find the subtitle track to save its details
                        const selectedTrack = subtitleTracks.find(t => t.id.toString() === subtitleId)
                        if (selectedTrack && currentTrack) {
                            const trackInfo = {
                                trackId: currentTrack.Id,
                                subtitleTrackId: selectedTrack.id,
                                lang: selectedTrack.lang || null,
                                title: selectedTrack.title || null,
                            }
                            localStorage.setItem('last_track_subtitle', JSON.stringify(trackInfo))
                        }
                    }
                } catch (error) {
                    console.error('Failed to change subtitle track:', error)
                }
            }
        },
        [isInitialized, subtitleTracks, currentTrack]
    )

    const handleAudioTrackChange = useCallback(
        async (audioTrackId: string) => {
            if (isInitialized) {
                try {
                    await command('set', ['aid', audioTrackId])

                    // Find the audio track to save its details
                    const selectedTrack = audioTracks.find(t => t.id.toString() === audioTrackId)
                    if (selectedTrack && currentTrack) {
                        const trackInfo = {
                            trackId: currentTrack.Id,
                            audioTrackId: selectedTrack.id,
                            lang: selectedTrack.lang || null,
                            title: selectedTrack.title || null,
                        }
                        localStorage.setItem('last_track_audio', JSON.stringify(trackInfo))
                    }
                } catch (error) {
                    console.error('Failed to change audio track:', error)
                }
            }
        },
        [isInitialized, audioTracks, currentTrack]
    )

    const handleVolumeChange = useCallback(
        async (newVolume: number) => {
            if (isInitialized) {
                try {
                    // Save previous volume before changing (unless muting)
                    if (newVolume > 0 && volume > 0) {
                        setPreviousVolume(volume)
                        localStorage.setItem('previousVolume', volume.toString())
                    }
                    await setProperty('volume', newVolume)
                    localStorage.setItem('volume', newVolume.toString())
                    // Let MPV observer update the state to avoid race conditions
                } catch (error) {
                    console.error('Failed to change volume:', error)
                }
            }
        },
        [isInitialized, volume]
    )

    const toggleMute = useCallback(async () => {
        if (!isInitialized) return

        if (volume === 0) {
            // Unmuting: restore previous volume
            const newValue = previousVolume > 0 ? previousVolume : 100
            await setProperty('volume', newValue)
            localStorage.setItem('volume', newValue.toString())
        } else {
            // Muting: save current volume and set to 0
            setPreviousVolume(volume)
            localStorage.setItem('previousVolume', volume.toString())
            await setProperty('volume', 0)
            localStorage.setItem('volume', '0')
        }
        // Let MPV observer update the state to avoid race conditions
    }, [isInitialized, volume, previousVolume])

    const handleSpeedChange = useCallback(
        async (newSpeed: number) => {
            if (isInitialized) {
                try {
                    await setProperty('speed', newSpeed)
                } catch (error) {
                    console.error('Failed to change speed:', error)
                }
            }
        },
        [isInitialized]
    )

    const toggleFullscreen = useCallback(async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen()
                setIsFullscreen(true)
            } else {
                await document.exitFullscreen()
                setIsFullscreen(false)
            }
        } catch (error) {
            console.error('Failed to toggle fullscreen:', error)
        }
    }, [])

    const skip = useCallback(
        async (seconds: number) => {
            if (isInitialized) {
                try {
                    const nextTime = Math.max(0, timePos + seconds)
                    await setProperty('time-pos', nextTime)
                    setTimePos(nextTime)
                } catch (error) {
                    console.error('Failed to skip:', error)
                }
            }
        },
        [isInitialized, timePos]
    )

    const handleMouseMove = useCallback(() => {
        setShowControls(true)
        if (hideControlsTimeoutRef.current) {
            clearTimeout(hideControlsTimeoutRef.current)
        }
        hideControlsTimeoutRef.current = window.setTimeout(() => {
            if (!isPaused) {
                setShowControls(false)
            }
        }, 2000)
    }, [isPaused])

    const toggleMenu = useCallback(() => {
        setShowMenu(v => !v)
    }, [])

    const cancelNextEpisodeCountdown = useCallback(() => {
        if (nextEpisodeTimerRef.current) {
            clearInterval(nextEpisodeTimerRef.current)
            nextEpisodeTimerRef.current = null
        }
        setShowNextEpisodeOverlay(false)
        setNextEpisodeCountdown(20)
    }, [])

    const startNextEpisodeCountdown = useCallback(() => {
        setShowNextEpisodeOverlay(true)
        setNextEpisodeCountdown(20)

        if (nextEpisodeTimerRef.current) {
            clearInterval(nextEpisodeTimerRef.current)
        }

        nextEpisodeTimerRef.current = window.setInterval(() => {
            setNextEpisodeCountdown(prev => {
                if (prev <= 1) {
                    if (nextEpisodeTimerRef.current) {
                        clearInterval(nextEpisodeTimerRef.current)
                        nextEpisodeTimerRef.current = null
                    }
                    return 0
                }
                return prev - 1
            })
        }, 1000)
    }, [])

    // Cleanup countdown on unmount or when track changes
    useEffect(() => {
        return () => {
            cancelNextEpisodeCountdown()
        }
    }, [cancelNextEpisodeCountdown, currentTrack])

    const reloadMpv = useCallback(async () => {
        if (!isTauri()) return
        try {
            setIsInitialized(false)
            await destroy()
        } catch (e) {
            console.warn('[MPV] reloadMpv: destroy failed:', e)
        }
        try {
            await initMpvWithConfig(showMpvConfigRef.current)
            setIsInitialized(true)
            setMpvError(null)
            console.log('[MPV] reloadMpv: reinitialized successfully')
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Failed to reinitialize MPV'
            console.error('[MPV] reloadMpv: failed to reinitialize:', error)
            setMpvError(errorMessage)
        }
    }, [])

    const clearStates = useCallback(() => {
        // Reset playback state
        setTimePos(0)
        setDuration(0)
        setIsPaused(false)
        setIsPending(true)

        // Clear subtitle state
        setSubtitleTracks([])
        setCurrentSubtitleId(null)

        // Clear audio track state
        setAudioTracks([])
        setCurrentAudioTrackId(null)

        // Clear video statistics
        setVideoCodec('N/A')
        setAudioCodec('N/A')
        setVideoWidth(0)
        setVideoHeight(0)
        setFps(0)
        setVideoBitrate(0)
        setAudioBitrate(0)
        setAudioChannels(0)
        setAudioSampleRate(0)
        setHwdec('N/A')
        setContainerFps(0)
        setVideoFormat('N/A')
        setAudioCodecName('N/A')
        setFileSize(0)

        // Clear buffering state
        setIsBuffering(false)
        setCacheDuration(0)

        cancelNextEpisodeCountdown()
    }, [cancelNextEpisodeCountdown])

    const clearCurrentTrack = useCallback(
        async (exitFullscreen: boolean = true, forceComplete = false) => {
            await queueTrackTransition(async () => {
                loadRequestRef.current += 1
                const trackToClear = activeTrackRef.current || currentTrack
                if (!trackToClear) return

                const positionToReport = timePosRef.current
                const mediaSourceIdToReport = activeMediaSourceIdRef.current || currentMediaSourceId
                const playParentIdToReport = activePlayParentIdRef.current
                const durationToReport = durationRef.current

                // Exit fullscreen only if it was enabled by the app and exitFullscreen is true
                if (exitFullscreen && isFullscreen && document.fullscreenElement) {
                    try {
                        await document.exitFullscreen()
                        setIsFullscreen(false)
                    } catch (error) {
                        console.error('Failed to exit fullscreen:', error)
                    }
                }

                // Stop playback immediately while the stop report is in flight
                if (isInitialized) {
                    try {
                        await setProperty('pause', true)
                    } catch (error) {
                        console.error('Failed to pause playback before stopping:', error)
                    }

                    try {
                        await command('stop', [])
                        await command('playlist-clear', [])
                        setVideoLoaded(false)
                    } catch (error) {
                        console.error('Failed to stop playback:', error)
                    }
                }

                // Clear the current track
                setCurrentTrack(undefined)
                setCurrentMediaSourceId(undefined)
                activeTrackRef.current = undefined
                activeMediaSourceIdRef.current = undefined
                activePlayParentIdRef.current = undefined
                previousTrackRef.current = undefined
                isPlayingTrackRef.current = undefined
                lastStoppedTrackIdRef.current = undefined
                tracklistRef.current = {}

                // Abort any ongoing API requests
                abortControllerRef.current?.abort('clearCurrentTrack')
                abortControllerRef.current = null

                clearStates()

                // Clear Media Session metadata
                if ('mediaSession' in navigator) {
                    navigator.mediaSession.metadata = null
                }

                if (await api.checkServerReachability()) {
                    try {
                        await reportTrackStopped(
                            trackToClear,
                            positionToReport,
                            undefined,
                            mediaSourceIdToReport,
                            forceComplete,
                            playParentIdToReport,
                            durationToReport
                        )
                    } catch (error) {
                        console.error('Failed to report stopped playback:', error)
                    }

                    void flushPendingPlaybackUpdates()
                } else {
                    queuePendingPlaybackUpdate({
                        track: trackToClear,
                        position: positionToReport,
                        forceComplete,
                        playParentId: playParentIdToReport,
                        mediaSourceId: mediaSourceIdToReport,
                        duration: durationToReport,
                    })
                }
            })
        },
        [
            clearStates,
            api,
            currentMediaSourceId,
            currentTrack,
            flushPendingPlaybackUpdates,
            isFullscreen,
            isInitialized,
            queueTrackTransition,
            reportTrackStopped,
        ]
    )

    return {
        // Track info
        currentTrack,
        currentMediaSourceId,

        // Playback state
        isPaused,
        isInitialized,
        videoLoaded,
        isPending,
        isBuffering,
        cacheDuration,
        timePos,
        duration,
        mpvError,

        // Playback controls
        togglePlayPause,
        setForceCompleteNextEpisode: (forceComplete: boolean) => {
            forceCompleteNextEpisodeRef.current = forceComplete
        },
        playTrack: async (track: MediaItem, mediaSourceId?: string, playParentId?: string) => {
            const previousTrack = activeTrackRef.current || currentTrack
            const isEpisodeTransition = previousTrack?.Type === 'Episode' && track.Type === 'Episode'
            const forceComplete = isEpisodeTransition && forceCompleteNextEpisodeRef.current
            forceCompleteNextEpisodeRef.current = false

            episodeTrackPreferencesRef.current = isEpisodeTransition
                ? {
                      ...(rememberSubtitleTrack
                          ? {
                                subtitle: subtitleTracks.find(track => track.id === currentSubtitleId) ?? null,
                            }
                          : {}),
                      ...(rememberAudioTrack
                          ? {
                                audio: audioTracks.find(track => track.id === currentAudioTrackId) ?? null,
                            }
                          : {}),
                  }
                : undefined

            await clearCurrentTrack(false, forceComplete)
            activeTrackRef.current = track
            activeMediaSourceIdRef.current = mediaSourceId || track.Id
            activePlayParentIdRef.current = playParentId
            currentTrackRef.current = track
            setUserInteracted(true)
            setCurrentTrack(track)
            setCurrentMediaSourceId(mediaSourceId || track.Id)
        },
        clearCurrentTrack,
        handleSeek,
        skip,
        formatTime,

        // Volume controls
        volume,
        setVolume,
        handleVolumeChange,
        toggleMute,

        // Video controls
        speed,
        handleSpeedChange,

        // Subtitle controls
        subtitleTracks,
        currentSubtitleId,
        handleSubtitleChange,

        // Subtitle settings
        subtitleFontSize,
        setSubtitleFontSize,
        subtitleFontWeight,
        setSubtitleFontWeight,
        subtitleFontColor,
        setSubtitleFontColor,
        subtitlePosition,
        setSubtitlePosition,

        // Seek increment settings
        seekBackIncrement,
        setSeekBackIncrement,
        seekForwardIncrement,
        setSeekForwardIncrement,

        // Audio track controls
        audioTracks,
        currentAudioTrackId,
        handleAudioTrackChange,

        // UI state
        showControls,
        isFullscreen: isFullscreen || document.fullscreenElement,
        showMenu,
        handleMouseMove,
        toggleFullscreen,
        toggleMenu,

        // Session
        sessionPlayCount,
        resetSessionCount,

        // Settings
        bitrate,
        setBitrate,
        rememberFilters,
        setRememberFilters,
        combineHomeSections,
        setCombineHomeSections,
        rememberSubtitleTrack,
        setRememberSubtitleTrack,
        alwaysEnableSubtitles,
        setAlwaysEnableSubtitles,
        preferredSubtitleLanguage,
        setPreferredSubtitleLanguage,
        enableFluentScrollbars,
        setEnableFluentScrollbars,
        rememberAudioTrack,
        setRememberAudioTrack,

        // Next Episode Autoplay
        autoplayNextEpisode,
        setAutoplayNextEpisode,
        autoplayNextTitle,
        setAutoplayNextTitle,
        showNextEpisodeOverlay,
        nextEpisodeCountdown,
        startNextEpisodeCountdown,
        cancelNextEpisodeCountdown,

        // Skip Intro/Outro
        skipIntro,
        setSkipIntro,
        skipOutro,
        setSkipOutro,

        // Video statistics
        videoCodec,
        audioCodec,
        videoWidth,
        videoHeight,
        fps,
        videoBitrate,
        audioBitrate,
        audioChannels,
        audioSampleRate,
        hwdec,
        containerFps,
        videoFormat,
        audioCodecName,
        fileSize,

        checkForUpdates,
        setCheckForUpdates,

        showMpvConfig,
        setShowMpvConfig,

        reloadMpv,
    }
}
