import '@fontsource-variable/inter'
import { QueryClientProvider } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, BrowserRouter as Router, Routes, useLocation } from 'react-router-dom'
import './App.css'
import { Downloads } from './components/Downloads'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Main } from './components/Main'
import './components/MediaList.css'
import { SearchResults } from './components/SearchResults'
import { Sidenav } from './components/Sidenav'
import { AudioStorageContextProvider } from './context/AudioStorageContext/AudioStorageContextProvider'
import { DownloadContextProvider } from './context/DownloadContext/DownloadContextProvider'
import { HistoryContextProvider } from './context/HistoryContext/HistoryContextProvider'
import { JellyfinContextProvider } from './context/JellyfinContext/JellyfinContextProvider'
import { PageTitleProvider } from './context/PageTitleContext/PageTitleProvider'
import { PlaybackContextProvider } from './context/PlaybackContext/PlaybackContextProvider'
import { ScrollContextProvider } from './context/ScrollContext/ScrollContextProvider'
import { useSidenavContext } from './context/SidenavContext/SidenavContext'
import { SidenavContextProvider } from './context/SidenavContext/SidenavContextProvider'
import { ThemeContextProvider } from './context/ThemeContext/ThemeContextProvider'
import { useJellyfinServerReachability } from './hooks/Jellyfin/useJellyfinServerReachability'
import { CollectionPage } from './pages/CollectionPage'
import { Collections } from './pages/Collections'
import { CombinedWatch } from './pages/CombinedWatch'
import { EpisodePage } from './pages/EpisodePage'
import { Favorites } from './pages/Favorites'
import { Home } from './pages/Home'
import { LibraryPage } from './pages/LibraryPage'
import { Login } from './pages/Login'
import { MovieGenrePage } from './pages/MovieGenres'
import { MoviePage } from './pages/MoviePage'
import { Movies } from './pages/Movies'
import { NextUp } from './pages/NextUp'
import { PersonMovies } from './pages/PersonMovies'
import { PersonPage } from './pages/PersonPage'
import { PlaylistPage } from './pages/PlaylistPage'
import { Playlists } from './pages/Playlists'
import { ProfileManager } from './pages/ProfileManager'
import { RecentlyAddedMovies } from './pages/RecentlyAddedMovies'
import { RecentlyAddedSeries } from './pages/RecentlyAddedSeries'
import { RecentlyPlayed } from './pages/RecentlyPlayed'
import { SearchCollections } from './pages/SearchCollections'
import { SearchEpisodes } from './pages/SearchEpisodes'
import { SearchMovies } from './pages/SearchMovies'
import { SearchPersons } from './pages/SearchPersons'
import { SearchSeries } from './pages/SearchSeries'
import { Series } from './pages/Series'
import { SeriesGenrePage } from './pages/SeriesGenres'
import { SeriesPage } from './pages/SeriesPage'
import { Settings } from './pages/Settings'
import { SpecialPage } from './pages/SpecialPage'
import { Suggestions } from './pages/Suggestions'
import { VideoPlayerPage } from './pages/VideoPlayerPage'
import { createProfileQueryScope, persistActiveQueryCache, queryClient } from './queryClient'
import { syncCurrentProfile } from './utils/profileStorage'

export const App = () => {
    useEffect(() => {
        if (isTauri()) {
            getCurrentWindow().show()
        }
    }, [])

    return (
        <ErrorBoundary>
            <RoutedApp />
        </ErrorBoundary>
    )
}

const RoutedApp = () => {
    const [auth, setAuth] = useState<AuthData | null>(() => {
        const savedAuth = localStorage.getItem('auth')
        return savedAuth ? JSON.parse(savedAuth) : null
    })
    const [isLoggingOut, setIsLoggingOut] = useState(false)
    const [queryScope, setQueryScope] = useState(() => createProfileQueryScope(auth))

    const handleLogin = (authData: AuthData) => {
        setQueryScope(createProfileQueryScope(authData))
        setAuth(authData)
        localStorage.setItem('auth', JSON.stringify(authData))
        syncCurrentProfile(authData)
    }

    const handleSwitch = async (authData: AuthData) => {
        setIsLoggingOut(true)
        localStorage.removeItem('repeatMode')
        await queryClient.cancelQueries()
        await persistActiveQueryCache()
        setQueryScope(createProfileQueryScope(authData))
        setAuth(authData)
        localStorage.setItem('auth', JSON.stringify(authData))
        setIsLoggingOut(false)
    }

    const handleLogout = async () => {
        setIsLoggingOut(true)
        localStorage.removeItem('repeatMode')
        await queryClient.cancelQueries()
        await persistActiveQueryCache()
        setQueryScope(createProfileQueryScope(null))
        setAuth(null)
        localStorage.removeItem('auth')
        setIsLoggingOut(false)
    }

    useEffect(() => {
        if (!auth) {
            localStorage.removeItem('auth')
        }
    }, [auth])

    useEffect(() => {
        const isWindows = /Win/.test(navigator.userAgent)
        const isChromium = /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor)
        const isEdge = /Edg/.test(navigator.userAgent) && /Microsoft Corporation/.test(navigator.vendor)
        if (isWindows && (isChromium || isEdge)) {
            document.getElementsByTagName('html')[0].classList.add('winOS')
        }
    }, [])

    const actualApp = (
        <div className="video-app">
            <Routes>
                <Route path="/login" element={auth ? <Navigate to="/" /> : <Login onLogin={handleLogin} />} />
                <Route
                    path="/*"
                    element={
                        auth ? (
                            <JellyfinContextProvider auth={auth}>
                                <AudioStorageContextProvider>
                                    <SidenavContextProvider>
                                        <PlaybackContextProvider initialVolume={50} clearOnLogout={isLoggingOut}>
                                            <DownloadContextProvider>
                                                <MainLayout
                                                    auth={auth}
                                                    handleLogout={handleLogout}
                                                    handleSwitch={handleSwitch}
                                                />
                                            </DownloadContextProvider>
                                        </PlaybackContextProvider>
                                    </SidenavContextProvider>
                                </AudioStorageContextProvider>
                            </JellyfinContextProvider>
                        ) : (
                            <Navigate to="/login" />
                        )
                    }
                />
            </Routes>
        </div>
    )

    const appContent = (
        <Router basename={import.meta.env.BASE_URL}>
            <HistoryContextProvider>
                <ScrollContextProvider>
                    <ThemeContextProvider>{actualApp}</ThemeContextProvider>
                </ScrollContextProvider>
            </HistoryContextProvider>
        </Router>
    )

    return window.__NPM_LIFECYCLE_EVENT__ === 'dev:nocache' ||
        window.__NPM_LIFECYCLE_EVENT__ === 'tauri:dev:nocache' ? (
        <QueryClientProvider key={queryScope.key} client={queryScope.client}>
            {appContent}
        </QueryClientProvider>
    ) : (
        <PersistQueryClientProvider
            key={queryScope.key}
            client={queryScope.client}
            persistOptions={{ persister: queryScope.persister }}
        >
            {appContent}
        </PersistQueryClientProvider>
    )
}

interface AuthData {
    serverUrl: string
    token: string
    userId: string
    username: string
}

const MainLayout = ({
    auth,
    handleLogout,
    handleSwitch,
}: {
    auth: AuthData
    handleLogout: () => void
    handleSwitch: (auth: AuthData) => void
}) => {
    const { showSidenav, toggleSidenav } = useSidenavContext()
    const location = useLocation()
    const { status: serverStatus } = useJellyfinServerReachability()

    useEffect(() => {
        document.documentElement.classList.toggle('offline', serverStatus === 'offline')

        return () => {
            document.documentElement.classList.remove('offline')
        }
    }, [serverStatus])

    useEffect(() => {
        const onKeyDown = async (e: KeyboardEvent) => {
            if (location.pathname.startsWith('/play/')) {
                return
            }

            if (e.key === 'F11') {
                e.preventDefault()
                try {
                    if (!document.fullscreenElement) {
                        await document.documentElement.requestFullscreen()
                    } else {
                        await document.exitFullscreen()
                    }
                } catch (error) {
                    console.error('Failed to toggle fullscreen:', error)
                }
            } else if (e.key === 'Escape' && document.fullscreenElement) {
                e.preventDefault()
                try {
                    await document.exitFullscreen()
                } catch (error) {
                    console.error('Failed to exit fullscreen:', error)
                }
            }
        }

        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [location.pathname])

    const memoSettings = useCallback(() => {
        return <Settings onLogout={handleLogout} />
    }, [handleLogout])

    const memoProfileManager = useCallback(() => {
        return <ProfileManager currentAuth={auth} onSwitch={handleSwitch} />
    }, [auth, handleSwitch])

    return (
        <Routes>
            <Route
                path="/play/:id/:mediaSourceId?/:parentId?"
                element={
                    <PageTitleProvider pageTitle="Playing">
                        <VideoPlayerPage />
                    </PageTitleProvider>
                }
            />
            <Route
                path="*"
                element={
                    <div className={'interface'}>
                        <div
                            className={showSidenav || false ? 'dimmer active noSelect' : 'dimmer noSelect'}
                            onClick={showSidenav ? toggleSidenav : undefined}
                        />

                        <Sidenav username={auth.username} serverStatus={serverStatus} />

                        <Routes>
                            <Route path="/" element={<Main pageTitle="Home" content={Home}></Main>} />
                            <Route path="/settings" element={<Main pageTitle="Settings" content={memoSettings} />} />
                            <Route
                                path="/profiles"
                                element={<Main pageTitle="Profiles" content={memoProfileManager} />}
                            />
                            <Route
                                path="/downloads"
                                element={<Main pageTitle="Downloads" content={Downloads} filterType={'downloads'} />}
                            />
                            <Route
                                path="/movies"
                                element={<Main pageTitle="Movies" content={Movies} filterType={'mediaLibrary'} />}
                            />
                            <Route
                                path="/movies/genre/:genreId"
                                element={<Main pageTitle="Genres" content={MovieGenrePage} />}
                            />
                            <Route path="/movie/:id" element={<Main pageTitle="Movie" content={MoviePage} />} />
                            <Route
                                path="/series"
                                element={<Main pageTitle="Series" content={Series} filterType={'mediaLibrary'} />}
                            />
                            <Route
                                path="/series/genre/:genreId"
                                element={<Main pageTitle="Genres" content={SeriesGenrePage} />}
                            />
                            <Route path="/series/:id" element={<Main pageTitle="Serie" content={SeriesPage} />} />
                            <Route path="/episode/:id" element={<Main pageTitle="Episode" content={EpisodePage} />} />
                            <Route path="/special/:id" element={<Main pageTitle="Special" content={SpecialPage} />} />
                            <Route path="/person/:id" element={<Main pageTitle="Person" content={PersonPage} />} />
                            <Route
                                path="/person/:id/movies"
                                element={<Main pageTitle="Person Movies" content={PersonMovies} />}
                            />
                            <Route
                                path="/collections"
                                element={
                                    <Main pageTitle="Collections" content={Collections} filterType={'collections'} />
                                }
                            />
                            <Route
                                path="/collection/:id"
                                element={<Main pageTitle="Collection" content={CollectionPage} />}
                            />
                            <Route
                                path="/playlists"
                                element={<Main pageTitle="Playlists" content={Playlists} filterType={'playlists'} />}
                            />
                            <Route
                                path="/playlist/:id"
                                element={<Main pageTitle="Playlist" content={PlaylistPage} filterType={'playlist'} />}
                            />
                            <Route
                                path="/library/:id"
                                element={<Main pageTitle="Library" content={LibraryPage} filterType={'mediaLibrary'} />}
                            />
                            <Route
                                path="/favorites"
                                element={<Main pageTitle="Favorites" content={Favorites} filterType={'favorites'} />}
                            />
                            <Route
                                path="/recently-played"
                                element={<Main pageTitle="Continue Watching" content={RecentlyPlayed} />}
                            />
                            <Route
                                path="/continue-watching"
                                element={<Main pageTitle="Continue Watching & Next Up" content={CombinedWatch} />}
                            />
                            <Route
                                path="/recently-added-movies"
                                element={<Main pageTitle="Latest Movies" content={RecentlyAddedMovies} />}
                            />
                            <Route
                                path="/recently-added-series"
                                element={<Main pageTitle="Latest Series" content={RecentlyAddedSeries} />}
                            />
                            <Route path="/next-up" element={<Main pageTitle="Next Up" content={NextUp} />} />
                            <Route
                                path="/suggestions"
                                element={<Main pageTitle="Suggestions" content={Suggestions} />}
                            />
                            <Route
                                path="/search/:query"
                                element={<Main pageTitle="Search" content={SearchResults} />}
                            />
                            <Route
                                path="/search/:query/movies"
                                element={<Main pageTitle="Search Movies" content={SearchMovies} />}
                            />
                            <Route
                                path="/search/:query/series"
                                element={<Main pageTitle="Search Series" content={SearchSeries} />}
                            />
                            <Route
                                path="/search/:query/episodes"
                                element={<Main pageTitle="Search Episodes" content={SearchEpisodes} />}
                            />
                            <Route
                                path="/search/:query/collections"
                                element={<Main pageTitle="Search Collections" content={SearchCollections} />}
                            />
                            <Route
                                path="/search/:query/persons"
                                element={<Main pageTitle="Search Persons" content={SearchPersons} />}
                            />
                            <Route path="*" element={<Navigate to="/" />} />
                        </Routes>
                    </div>
                }
            />
        </Routes>
    )
}
