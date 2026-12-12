import type { CultureDto } from '@jellyfin/sdk/lib/generated-client/models'
import {
    ArrowDownIcon,
    ArrowLeftIcon,
    ArrowRightIcon,
    ArrowUpIcon,
    BellFillIcon,
    CheckIcon,
    ChevronDownIcon,
    CloudOfflineIcon,
    SyncIcon,
} from '@primer/octicons-react'
import { useQueryClient } from '@tanstack/react-query'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { ask } from '@tauri-apps/plugin-dialog'
import { open } from '@tauri-apps/plugin-shell'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAudioStorageContext } from '../context/AudioStorageContext/AudioStorageContext'
import { useDownloadContext } from '../context/DownloadContext/DownloadContext'
import { useJellyfinContext } from '../context/JellyfinContext/JellyfinContext'
import { usePlaybackContext } from '../context/PlaybackContext/PlaybackContext'
import { useSidenavContext } from '../context/SidenavContext/SidenavContext'
import { useThemeContext } from '../context/ThemeContext/ThemeContext'
import { useUpdateChecker } from '../hooks/useUpdateChecker'
import { persister } from '../queryClient'
import { formatFileSize } from '../utils/formatFileSize'
import './Settings.css'

const commonSubtitleLanguages = [
    { code: 'eng|en', name: 'English' },
    { code: 'spa|es', name: 'Spanish' },
    { code: 'fra|fre|fr', name: 'French' },
    { code: 'deu|ger|de', name: 'German' },
    { code: 'ita|it', name: 'Italian' },
    { code: 'por|pt', name: 'Portuguese' },
    { code: 'nld|dut|nl', name: 'Dutch' },
    { code: 'nor|nob|nno|no', name: 'Norwegian' },
    { code: 'swe|sv', name: 'Swedish' },
    { code: 'dan|da', name: 'Danish' },
    { code: 'fin|fi', name: 'Finnish' },
    { code: 'pol|pl', name: 'Polish' },
    { code: 'ces|cze|cs', name: 'Czech' },
    { code: 'ron|rum|ro', name: 'Romanian' },
    { code: 'hun|hu', name: 'Hungarian' },
    { code: 'ell|gre|el', name: 'Greek' },
    { code: 'tur|tr', name: 'Turkish' },
    { code: 'rus|ru', name: 'Russian' },
    { code: 'ukr|uk', name: 'Ukrainian' },
    { code: 'ara|ar', name: 'Arabic' },
    { code: 'heb|he', name: 'Hebrew' },
    { code: 'hin|hi', name: 'Hindi' },
    { code: 'zho|chi|zh', name: 'Chinese' },
    { code: 'jpn|ja', name: 'Japanese' },
    { code: 'kor|ko', name: 'Korean' },
    { code: 'tha|th', name: 'Thai' },
    { code: 'vie|vi', name: 'Vietnamese' },
    { code: 'ind|id', name: 'Indonesian' },
]

export const Settings = ({ onLogout }: { onLogout: () => void }) => {
    const navigate = useNavigate()
    const api = useJellyfinContext()
    const [subtitleLanguages, setSubtitleLanguages] = useState(commonSubtitleLanguages)
    const [scrollbarPreferenceError, setScrollbarPreferenceError] = useState<string | null>(null)
    const supportsFluentScrollbars = isTauri() && /Windows/i.test(navigator.userAgent)
    const audioStorage = useAudioStorageContext()
    const {
        autoplayNextEpisode,
        setAutoplayNextEpisode,
        autoplayNextTitle,
        setAutoplayNextTitle,
        skipIntro,
        setSkipIntro,
        skipOutro,
        setSkipOutro,
        checkForUpdates,
        setCheckForUpdates,
        subtitleFontSize,
        setSubtitleFontSize,
        subtitleFontWeight,
        setSubtitleFontWeight,
        subtitleFontColor,
        setSubtitleFontColor,
        subtitlePosition,
        setSubtitlePosition,
        seekBackIncrement,
        setSeekBackIncrement,
        seekForwardIncrement,
        setSeekForwardIncrement,
        rememberSubtitleTrack,
        setRememberSubtitleTrack,
        rememberAudioTrack,
        setRememberAudioTrack,
        rememberFilters,
        setRememberFilters,
        combineHomeSections,
        setCombineHomeSections,
        alwaysEnableSubtitles,
        setAlwaysEnableSubtitles,
        preferredSubtitleLanguage,
        setPreferredSubtitleLanguage,
        enableFluentScrollbars,
        setEnableFluentScrollbars,
        reloadMpv,
        showMpvConfig,
        setShowMpvConfig,
    } = usePlaybackContext()

    const {
        enablePlaylists,
        setEnablePlaylists,
        enableLibraries,
        setEnableLibraries,
        enableProfiles,
        setEnableProfiles,
    } = useSidenavContext()

    const { theme, toggleTheme } = useThemeContext()

    useEffect(() => {
        let isCurrent = true

        api.fetchCultures()
            .then((cultures: CultureDto[]) => {
                const availableCodes = new Set(
                    cultures
                        .flatMap(culture => [
                            culture.ThreeLetterISOLanguageName,
                            ...(culture.ThreeLetterISOLanguageNames || []),
                            culture.TwoLetterISOLanguageName,
                        ])
                        .filter((code): code is string => Boolean(code))
                        .map(code => code.toLowerCase())
                )
                const languages = commonSubtitleLanguages.filter(language =>
                    language.code.split('|').some(code => availableCodes.has(code))
                )

                if (isCurrent && languages.length > 0) {
                    setSubtitleLanguages(languages)
                }
            })
            .catch(error => {
                console.error('Failed to fetch Jellyfin languages; using the curated subtitle language list:', error)
            })

        return () => {
            isCurrent = false
        }
    }, [api])

    const [lastLogin, setLastLogin] = useState<string | null>(null)
    const [clientIp, setClientIp] = useState<string | null>(null)
    const [latency, setLatency] = useState<number | null>(null)
    const [serverVersion, setServerVersion] = useState<string | null>(null)
    const { sessionPlayCount, resetSessionCount } = usePlaybackContext()
    const queryClient = useQueryClient()
    const { storageStats, refreshStorageStats, queueCount, clearQueue } = useDownloadContext()

    const [clearing, setClearing] = useState(false)
    const { latestRelease, updateStatus, isCheckingUpdate } = useUpdateChecker(checkForUpdates)
    const [forceChecking, setForceChecking] = useState(false)

    const [mpvConf, setMpvConf] = useState('')
    const [inputConf, setInputConf] = useState('')
    const [mpvConfSaved, setMpvConfSaved] = useState(false)
    const [inputConfSaved, setInputConfSaved] = useState(false)

    useEffect(() => {
        const loadMpvConfigs = async () => {
            try {
                const [mpv, input] = await Promise.all([
                    invoke<string>('mpv_config_read', { filename: 'mpv.conf' }),
                    invoke<string>('mpv_config_read', { filename: 'input.conf' }),
                ])
                setMpvConf(mpv)
                setInputConf(input)
            } catch (e) {
                console.error('Failed to load MPV configs:', e)
            }
        }
        loadMpvConfigs()
    }, [])

    const saveMpvConf = useCallback(async () => {
        try {
            setMpvConfSaved(true)
            await invoke('mpv_config_write', { filename: 'mpv.conf', content: mpvConf })
            await reloadMpv()
            setMpvConfSaved(false)
        } catch (e) {
            console.error('Failed to save mpv.conf:', e)
            setMpvConfSaved(false)
        }
    }, [mpvConf, reloadMpv])

    const saveInputConf = useCallback(async () => {
        try {
            setInputConfSaved(true)
            await invoke('mpv_config_write', { filename: 'input.conf', content: inputConf })
            await reloadMpv()
            setInputConfSaved(false)
        } catch (e) {
            console.error('Failed to save input.conf:', e)
            setInputConfSaved(false)
        }
    }, [inputConf, reloadMpv])

    const handleOpenMpvConfigFolder = useCallback(async () => {
        try {
            const configPath = await invoke<string>('mpv_config_path')
            await open(configPath)
        } catch (e) {
            console.error('Failed to open MPV config folder:', e)
        }
    }, [])

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [user, clientIp, latencyMs, serverInfo] = await Promise.all([
                    api.fetchUserInfo(),
                    api.fetchClientIp(),
                    api.measureLatency(),
                    api.fetchServerInfo(),
                ])

                if (user.LastLoginDate) {
                    const date = new Date(user.LastLoginDate)
                    const formatted = date
                        .toLocaleString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            year: 'numeric',
                            hour12: true,
                        })
                        .replace(/,/, '')
                    setLastLogin(formatted)
                } else {
                    setLastLogin(null)
                }

                setClientIp(clientIp)
                setLatency(latencyMs)
                setServerVersion(serverInfo.Version || null)
            } catch (error) {
                console.error('Error fetching data:', error)
            }
        }

        fetchData()
    }, [api])

    const handleLogout = () => {
        resetSessionCount()
        onLogout()
        navigate('/login')
    }

    const handleClearAll = useCallback(async () => {
        const confirmed = await ask('Are you sure you want to clear all downloads? This cannot be undone.', {
            title: 'Clear All Downloads',
            kind: 'warning',
        })

        if (!confirmed) {
            return
        }

        try {
            setClearing(true)
            await audioStorage.clearAllDownloads()
            await queryClient.resetQueries()
            await persister.removeClient()
            clearQueue()
            await refreshStorageStats()
        } catch (error) {
            console.error('Failed to clear downloads:', error)
        } finally {
            setClearing(false)
        }
    }, [audioStorage, clearQueue, queryClient, refreshStorageStats])

    const handleOpenDownloadsFolder = useCallback(async () => {
        try {
            const storagePath = await invoke<string>('get_storage_path')
            await open(storagePath)
        } catch (error) {
            console.error('Failed to open downloads folder:', error)
        }
    }, [])

    const handleCheck = () => {
        setForceChecking(true)
        queryClient.invalidateQueries({ queryKey: ['appUpdate'] }).finally(() => {
            setTimeout(() => setForceChecking(false), 1500)
        })
    }

    const reloadApp = async () => {
        queryClient.clear()
        await persister.removeClient()

        if (navigator.onLine) {
            await Promise.all(((await navigator.serviceWorker?.getRegistrations()) || []).map(r => r.unregister()))
            await Promise.all(((await window.caches?.keys()) || []).map(c => window.caches.delete(c)))
        }

        window.location.reload()
    }

    return (
        <div className="settings-page">
            <div className="section appearance">
                <div className="title">Appearance</div>
                <div className="container">
                    <div className="options noSelect">
                        <div
                            className={`option light ${theme === 'light' ? 'active' : ''}`}
                            onClick={() => toggleTheme('light')}
                        >
                            <div className="visual" />
                            <div className="desc">Light</div>
                        </div>
                        <div
                            className={`option dark ${theme === 'dark' ? 'active' : ''}`}
                            onClick={() => toggleTheme('dark')}
                        >
                            <div className="visual" />
                            <div className="desc">Dark</div>
                        </div>
                        <div
                            className={`option system ${theme === 'system' ? 'active' : ''}`}
                            onClick={() => toggleTheme('system')}
                        >
                            <div className="visual" />
                            <div className="desc">System</div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="section misc ui">
                <div className="title">Interface</div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Merged layout</div>
                            <div className="subdesc">Combine continue watching and next up sections</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={combineHomeSections}
                                    onChange={e => setCombineHomeSections(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Filters</div>
                            <div className="subdesc">Remember selected filters for a consistent experience</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={rememberFilters}
                                    onChange={e => setRememberFilters(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Libraries</div>
                            <div className="subdesc">Enable split library view to browse individual libraries</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={enableLibraries}
                                    onChange={e => setEnableLibraries(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Playlists</div>
                            <div className="subdesc">
                                {enableLibraries
                                    ? 'Playlists in your library? Enable for seamless functionality'
                                    : 'Enable playlist view and functionality'}
                            </div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={enablePlaylists}
                                    onChange={e => setEnablePlaylists(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                {supportsFluentScrollbars && (
                    <div className="inner row">
                        <div className="container">
                            <div className="desc">
                                <div className="subtitle">Scrollbars</div>
                                <div className="subdesc">
                                    Enable fluent overlay scrollbars, requires an app restart to take effect
                                </div>
                                {scrollbarPreferenceError && (
                                    <div className="subdesc" role="alert">
                                        {scrollbarPreferenceError}
                                    </div>
                                )}
                            </div>
                            <div className="option">
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={enableFluentScrollbars}
                                        onChange={event => {
                                            setScrollbarPreferenceError(null)
                                            setEnableFluentScrollbars(event.target.checked).catch(error => {
                                                console.error('Failed to save Fluent scrollbar preference:', error)
                                                setScrollbarPreferenceError('Could not save this preference')
                                            })
                                        }}
                                    ></input>
                                    <span className="slider"></span>
                                </label>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <div className="section player ui">
                <div className="title">Player</div>
                {/*
                <div className="inner row">
                    <div className="container">
                    
                        <div className="desc">
                            <div className="subtitle">Trickplay</div>
                            <div className="subdesc">Display preview images while scrubbing</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    //checked={playback.isPreloadActive}
                                    //onChange={e => playback.setIsPreloadActive(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                */}
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Next title</div>
                            <div className="subdesc">Automatically play next title in a playlist or collection</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={autoplayNextTitle}
                                    onChange={e => setAutoplayNextTitle(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Next episode</div>
                            <div className="subdesc">Automatically play next episode when the current one ends</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={autoplayNextEpisode}
                                    onChange={e => setAutoplayNextEpisode(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Skip outro</div>
                            <div className="subdesc">Show next up overlay during end credits when available</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={skipOutro}
                                    onChange={e => setSkipOutro(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Skip intro</div>
                            <div className="subdesc">
                                Show skip button for opening/intro/recap segments when available
                            </div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={skipIntro}
                                    onChange={e => setSkipIntro(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Remember audio track</div>
                            <div className="subdesc">
                                Set audio track based on the previous title, choosing closest match
                            </div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={rememberAudioTrack}
                                    onChange={e => setRememberAudioTrack(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Remember subtitle track</div>
                            <div className="subdesc">
                                Set subtitle track based on the previous title, choosing closest match
                            </div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={rememberSubtitleTrack}
                                    onChange={e => setRememberSubtitleTrack(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Seek back increment</div>
                            <div className="subdesc">Seconds to skip back (left arrow key)</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select
                                    onChange={e => setSeekBackIncrement(Number(e.target.value))}
                                    value={seekBackIncrement}
                                >
                                    <option value="5">5 seconds</option>
                                    <option value="10">10 seconds</option>
                                    <option value="15">15 seconds</option>
                                    <option value="30">30 seconds</option>
                                    <option value="60">60 seconds</option>
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Seek forward increment</div>
                            <div className="subdesc">Seconds to skip forward (right arrow key)</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select
                                    onChange={e => setSeekForwardIncrement(Number(e.target.value))}
                                    value={seekForwardIncrement}
                                >
                                    <option value="5">5 seconds</option>
                                    <option value="10">10 seconds</option>
                                    <option value="15">15 seconds</option>
                                    <option value="30">30 seconds</option>
                                    <option value="60">60 seconds</option>
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/*
            <div className="section audio ui">
                <div className="title">Audio</div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Remember audio track</div>
                            <div className="subdesc">
                                Set audio track based on previous item. Try to set the audio track to the closest match
                                to the last video
                            </div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={rememberAudioTrack}
                                    onChange={e => setRememberAudioTrack(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Language</div>
                            <div className="subdesc">Preferred audio language</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select>
                                    <option value="eng">English</option>
                                    <option value="nob">Norwegian</option>
                                    <option value="dut">Dutch</option>
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Default audio source</div>
                            <div className="subdesc">Play default audio track regardless of language</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    //checked={playback.isPreloadActive}
                                    //onChange={e => playback.setIsPreloadActive(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                
            </div>
            */}

            <div className="section subs ui">
                <div className="title">Subtitles</div>

                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Always enabled</div>
                            <div className="subdesc">
                                Show subtitles in your preferred language, with fallback to default track
                            </div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={alwaysEnableSubtitles}
                                    onChange={e => setAlwaysEnableSubtitles(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>

                <div className="inner row special">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Language</div>
                            <div className="subdesc">Preferred subtitle language</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select
                                    value={preferredSubtitleLanguage}
                                    onChange={e => setPreferredSubtitleLanguage(e.target.value)}
                                >
                                    <option value="">Default track</option>
                                    {subtitleLanguages.map(language => (
                                        <option key={language.code} value={language.code}>
                                            {language.name}
                                        </option>
                                    ))}
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Font size</div>
                            <div className="subdesc">Subtitle text size</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select onChange={e => setSubtitleFontSize(e.target.value)} value={subtitleFontSize}>
                                    <option value="smallest">Smallest</option>
                                    <option value="smaller">Smaller</option>
                                    <option value="small">Small</option>
                                    <option value="normal">Normal</option>
                                    <option value="large">Large</option>
                                    <option value="larger">Larger</option>
                                    <option value="largest">Largest</option>
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Font weight</div>
                            <div className="subdesc">Subtitle text thickness</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select
                                    onChange={e => setSubtitleFontWeight(e.target.value)}
                                    value={subtitleFontWeight}
                                >
                                    <option value="normal">Normal</option>
                                    <option value="bold">Bold</option>
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Font color</div>
                            <div className="subdesc">Subtitle text color</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select onChange={e => setSubtitleFontColor(e.target.value)} value={subtitleFontColor}>
                                    <option value="white">White</option>
                                    <option value="yellow">Yellow</option>
                                    <option value="green">Green</option>
                                    <option value="blue">Blue</option>
                                    <option value="red">Red</option>
                                    <option value="magenta">Magenta</option>
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Font position</div>
                            <div className="subdesc">Subtitle vertical position</div>
                        </div>
                        <div className="sorting">
                            <div className="filter">
                                <select
                                    onChange={e => setSubtitlePosition(Number(e.target.value))}
                                    value={subtitlePosition}
                                >
                                    <option value="90">90%</option>
                                    <option value="95">95%</option>
                                    <option value="100">100%</option>
                                    <option value="105">105%</option>
                                    <option value="110">110%</option>
                                    <option value="115">115%</option>
                                    <option value="120">120%</option>
                                </select>
                                <div className="icon">
                                    <ChevronDownIcon size={12} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="desc">
                    <div className="note">
                        Subtitle formats are rendered differently; position and styling may vary. Values above 100% may
                        fit image-based subtitles (PGS, DVD) while pushing text subtitles (SRT, ASS) outside the
                        viewport
                    </div>
                </div>
            </div>

            <div className="section mpv-config ui">
                <div className="title">MPV Configuration - Experimental</div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Override config</div>
                            <div className="subdesc">Edit mpv.conf to customize player behavior</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={showMpvConfig}
                                    onChange={e => {
                                        setShowMpvConfig(e.target.checked)
                                        reloadMpv()
                                    }}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                {showMpvConfig && (
                    <>
                        <div className="config-editor">
                            <div className="config-block">
                                <div className="config-header">
                                    <div className="title">mpv.conf</div>
                                    <div className="divider"></div>
                                    <div className="description">
                                        Custom mpv options, one per line as <code>key=value</code>
                                    </div>
                                </div>
                                <textarea
                                    className="config-textarea"
                                    value={mpvConf}
                                    onChange={e => setMpvConf(e.target.value)}
                                    placeholder={`# Example options:\n# hwdec=auto\n# deband=yes\n# video-sync=display-resample\n# sub-font=monospace\n \n# HDR in Windows\n# vo=gpu-next\n# gpu-api=d3d11\n# target-colorspace-hint=yes`}
                                    spellCheck={false}
                                />
                                <div className="config-actions noSelect">
                                    <button className="btn save" onClick={saveMpvConf} disabled={mpvConfSaved}>
                                        {mpvConfSaved ? 'Saving...' : 'Save'}
                                    </button>
                                </div>
                            </div>

                            {/* input.conf disabled for now
                            <div className="config-block">
                                <div className="config-header">
                                    <div className="title">input.conf</div>
                                    <div className="divider"></div>
                                    <div className="description">
                                        Custom key bindings, format: <code>KEY command</code>
                                    </div>
                                </div>
                                <textarea
                                    className="config-textarea"
                                    value={inputConf}
                                    onChange={e => setInputConf(e.target.value)}
                                    placeholder={`# Example bindings:\n# WHEEL_UP add volume 2\n# WHEEL_DOWN add volume -2\n# MBTN_MID cycle pause\n# + dd video-zoom .5`}
                                    spellCheck={false}
                                />
                                <div className="config-actions noSelect">
                                    <button className="btn save" onClick={saveInputConf} disabled={inputConfSaved}>
                                        {inputConfSaved ? 'Saving...' : 'Save'}
                                    </button>
                                </div>
                            </div>
                            */}
                        </div>
                        <div className="desc">
                            <div className="note">
                                Custom options are merged with the app defaults,{' '}
                                <a
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="textlink"
                                    href="https://github.com/mpv-player/mpv/blob/master/etc/mpv.conf"
                                >
                                    config example
                                </a>
                                . Keep in mind not all the available options have been tested, some might not work. The{' '}
                                <code>keep-open</code> and <code>force-window</code> options are always enforced. You
                                can also edit the configuration file directly in the{' '}
                                <Link to="" onClick={handleOpenMpvConfigFolder} className="textlink">
                                    config folder
                                </Link>
                            </div>
                        </div>
                    </>
                )}
            </div>

            <div className="section downloads">
                <div className="primary">
                    <div className="container">
                        <div className="title">Downloads</div>
                        <div className="desc">
                            <span className="number">{storageStats.trackCount}</span> Video
                            {storageStats.trackCount === 1 ? '' : 's'}
                            {queueCount > 0 && (
                                <>
                                    {' '}
                                    (<span className="number">{queueCount}</span> in queue)
                                </>
                            )}{' '}
                            /{' '}
                            <span className="number">
                                {formatFileSize(storageStats.trackCount === 0 ? 0 : storageStats?.usage || 0)}
                            </span>
                        </div>
                    </div>
                    <div className="actions noSelect">
                        {(storageStats.trackCount > 0 || queueCount > 0 || !audioStorage.isInitialized()) && (
                            <button className="btn clear" onClick={handleClearAll} disabled={clearing}>
                                {clearing ? 'Clearing...' : 'Clear All'}
                            </button>
                        )}
                    </div>
                </div>
                <div className="desc">
                    <div className="info">
                        Download your video library for seamless offline playback. Supports movies, tv shows, episodes
                        and specials.{' '}
                        <Link to="/downloads" className="textlink">
                            View downloads
                        </Link>{' '}
                        - Storage folder location can be found{' '}
                        <Link to="" onClick={handleOpenDownloadsFolder} className="textlink">
                            here
                        </Link>
                    </div>
                    <div className="note">
                        Note: Refreshing the app window while downloads are in progress will reset the progress
                    </div>
                </div>
            </div>

            {/*
            <div className="section profiles ui">
                <div className="title">Profiles</div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Quick switch</div>
                            <div className="subdesc">Link to profiles from the username</div>
                        </div>
                        <div className="option">
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={enableProfiles}
                                    onChange={e => setEnableProfiles(e.target.checked)}
                                ></input>
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div className="desc">
                    <Link to="/profiles" className="textlink">
                        Manage profiles
                    </Link>
                </div>
            </div>
            */}

            <div className="section updates">
                <div className="title">Updates</div>
                <div className="inner row">
                    <div className="container">
                        <div className="desc">
                            <div className="subtitle">Check for updates</div>
                            <div className="subdesc">Automatically check for new versions (once daily)</div>
                        </div>
                        <label className="switch">
                            <input
                                type="checkbox"
                                checked={checkForUpdates}
                                onChange={e => setCheckForUpdates(e.target.checked)}
                            ></input>
                            <span className="slider"></span>
                        </label>
                    </div>
                </div>
                {checkForUpdates && updateStatus && (
                    <div className="inner row update-status">
                        {isCheckingUpdate || forceChecking ? (
                            <div className="container">
                                <div className="subdesc">
                                    <div className="icon checking">
                                        <SyncIcon size={14} />
                                    </div>
                                    <span className="text">Checking for updates...</span>
                                </div>
                            </div>
                        ) : updateStatus === 'current' ? (
                            <div className="container">
                                <div className="subdesc">
                                    <div className="icon success">
                                        <CheckIcon size={14} />
                                    </div>
                                    <span className="text">You're up to date (v{__VERSION__}) - </span>
                                    <Link
                                        to=""
                                        onClick={e => {
                                            e.preventDefault()
                                            handleCheck()
                                        }}
                                        className="textlink"
                                    >
                                        Check now!
                                    </Link>
                                </div>
                            </div>
                        ) : updateStatus === 'available' && latestRelease ? (
                            <div className="container">
                                <div className="subdesc">
                                    <div className="icon available">
                                        <BellFillIcon size={14} />
                                    </div>
                                    <span className="text">
                                        Update available: {latestRelease.tag_name} <span className="divider">-</span>{' '}
                                        <a
                                            href={latestRelease.html_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="textlink"
                                        >
                                            Download
                                        </a>
                                    </span>
                                </div>
                            </div>
                        ) : updateStatus === 'error' ? (
                            <div className="container">
                                <div className="subdesc">
                                    <div className="icon error">
                                        <CloudOfflineIcon size={14} />
                                    </div>
                                    <span className="text">Unable to check for updates</span>
                                </div>
                            </div>
                        ) : null}
                    </div>
                )}
            </div>

            <div className="section shortcuts">
                <div className="title">Shortcuts</div>
                <div className="desc">
                    <div className="subtitle">Available shortcuts for the interface</div>
                    <div className="keys">
                        <div className="container">
                            <div className="key">Ctrl</div> <div className="key">K</div> to quick search
                        </div>
                        <div className="container">
                            <div className="key">ESC</div> to clear search input
                        </div>
                        <div className="container">
                            <div className="key">F11</div> to toggle borderless fullscreen
                        </div>
                        <div className="container">
                            <div className="key">ESC</div> to exit borderless fullscreen
                        </div>
                    </div>
                </div>
                <div className="desc last">
                    <div className="subtitle">Available shortcuts in the video player</div>
                    <div className="keys">
                        <div className="container">
                            <div className="key">
                                <ArrowLeftIcon size={14} />
                            </div>{' '}
                            <div className="key">
                                <ArrowRightIcon size={14} />
                            </div>{' '}
                            to skip back or forward by{' '}
                            {seekBackIncrement === seekForwardIncrement
                                ? seekBackIncrement
                                : `${seekBackIncrement} / ${seekForwardIncrement}`}{' '}
                            seconds
                        </div>
                        <div className="container">
                            <div className="key">J</div> <div className="key">L</div> to skip back or forward by{' '}
                            {seekBackIncrement === seekForwardIncrement
                                ? seekBackIncrement * 2
                                : `${seekBackIncrement * 2} / ${seekForwardIncrement * 2}`}{' '}
                            seconds
                        </div>
                        <div className="container">
                            <div className="key">
                                <ArrowUpIcon size={14} />
                            </div>{' '}
                            <div className="key">
                                <ArrowDownIcon size={14} />
                            </div>{' '}
                            to adjust volume by 5%
                        </div>
                        <div className="container">
                            <div className="key">Space</div> <div className="key">K</div> to pause or unpause
                        </div>
                        <div className="container">
                            <div className="key">M</div> to mute or unmute
                        </div>
                        <div className="container">
                            <div className="key">F</div> to toggle fullscreen
                        </div>
                        <div className="container">
                            <div className="key">ESC</div> to exit fullscreen
                        </div>
                    </div>
                </div>
            </div>

            <div className="section about">
                <div className="title">About</div>
                <div className="desc">
                    <p className="subtitle">Jelly Video App - Version {__VERSION__}</p>
                    <p>An open source video player for Jellyfin</p>
                    <p>
                        Carefully crafted with great attention to detail, aiming to reduce noise and distractions with a
                        minimalistic & lightweight interface:
                        <span className="mantra"> "the quieter you become, the more you are able to hear"</span>
                    </p>
                    <p className="subfooter">
                        <span>Source code is freely available on </span>
                        <a
                            target="_blank"
                            rel="noopener noreferrer"
                            className="textlink"
                            href="https://github.com/Stannnnn/jelly-video-app"
                        >
                            GitHub
                        </a>
                        <span> and is licensed under the MIT license</span>
                    </p>
                </div>
            </div>

            <div className="section session">
                <div className="title">Session</div>
                <div className="desc">
                    <p>
                        Currently connected to{' '}
                        <a target="_blank" rel="noopener noreferrer" className="textlink" href={api.auth.serverUrl}>
                            {api.auth.serverUrl}
                        </a>{' '}
                        {latency !== null && (
                            <span>
                                <span>with {latency}ms latency</span>
                                {serverVersion && <> (Jellyfin v{serverVersion})</>}
                            </span>
                        )}
                    </p>
                    <p>
                        Last login: {lastLogin} {clientIp ? ` from ${clientIp}` : ''}
                    </p>
                    <p>
                        Watched{' '}
                        {sessionPlayCount !== null && (
                            <span>
                                {sessionPlayCount} {sessionPlayCount === 1 ? 'title' : 'titles'}
                            </span>
                        )}{' '}
                        since login
                    </p>
                </div>
                <div className="actions noSelect">
                    <button onClick={handleLogout} className="btn logout">
                        Logout
                    </button>

                    <button
                        onClick={reloadApp}
                        className="btn reload"
                        title="Reloading can help with issues like outdated cache or version conflicts."
                    >
                        Reload App
                    </button>
                </div>
            </div>
        </div>
    )
}
