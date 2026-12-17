import { PersonIcon, PlusIcon, ShieldCheckIcon, ShieldIcon, TrashIcon } from '@primer/octicons-react'
import { ask } from '@tauri-apps/plugin-dialog'
import { FormEvent, useCallback, useState } from 'react'
import { ApiError, initJellyfinApi, loginToJellyfin } from '../api/jellyfin'
import { SavedProfile, addProfile, deleteProfile, getProfiles, saveProfiles } from '../utils/profileStorage'
import './ProfileManager.css'

const getErrorStatus = (error: unknown) => {
    if (typeof error !== 'object' || error === null || !('response' in error)) return undefined
    const response = error.response
    if (typeof response !== 'object' || response === null || !('status' in response)) return undefined
    return typeof response.status === 'number' ? response.status : undefined
}

const moveProfileToTop = (
    profiles: SavedProfile[],
    activeProfile: Pick<SavedProfile, 'serverUrl' | 'userId'>
): SavedProfile[] => {
    const activeIndex = profiles.findIndex(
        profile => profile.userId === activeProfile.userId && profile.serverUrl === activeProfile.serverUrl
    )

    if (activeIndex <= 0) return profiles
    return [profiles[activeIndex], ...profiles.slice(0, activeIndex), ...profiles.slice(activeIndex + 1)]
}

export const ProfileManager = ({
    currentAuth,
    onSwitch,
}: {
    currentAuth: { serverUrl: string; token: string; userId: string; username: string }
    onSwitch: (auth: { serverUrl: string; token: string; userId: string; username: string }) => void
}) => {
    const [profiles, setProfiles] = useState<SavedProfile[]>(() => moveProfileToTop(getProfiles(), currentAuth))
    const [showAddForm, setShowAddForm] = useState(false)
    const [serverUrl, setServerUrl] = useState('')
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [validatingProfileId, setValidatingProfileId] = useState<string | null>(null)

    const refreshProfiles = useCallback(() => {
        const updatedProfiles = moveProfileToTop(getProfiles(), currentAuth)
        setProfiles(updatedProfiles)
        saveProfiles(updatedProfiles)
    }, [currentAuth])

    const handleSwitch = async (profile: SavedProfile) => {
        if (
            validatingProfileId ||
            (profile.userId === currentAuth.userId && profile.serverUrl === currentAuth.serverUrl)
        )
            return

        setValidatingProfileId(profile.id)
        setError('')

        try {
            const user = await initJellyfinApi(profile).fetchUserInfo()
            if (user.Id !== profile.userId) {
                setError('This profile is no longer available. Please add the profile again.')
                return
            }
        } catch (validationError) {
            const status = getErrorStatus(validationError)
            if (status === 401 || status === 403) {
                setError('Access denied. Please try again.')
            } else if (status === 404) {
                setError('The selected profile or jellyfin server could not be found.')
            } else {
                setError('Verification failed. Please check the server connection and try again.')
            }
            return
        } finally {
            setValidatingProfileId(null)
        }

        const reorderedProfiles = moveProfileToTop(profiles, profile)
        if (reorderedProfiles !== profiles) {
            setProfiles(reorderedProfiles)
            saveProfiles(reorderedProfiles)
        }

        onSwitch({
            serverUrl: profile.serverUrl,
            token: profile.token,
            userId: profile.userId,
            username: profile.username,
        })
    }

    const handleDelete = async (profile: SavedProfile) => {
        if (validatingProfileId) return

        const confirmed = await ask(
            `Delete profile "${profile.username}" on ${profile.serverUrl}? This cannot be undone.`,
            {
                title: 'Delete Profile',
                kind: 'warning',
            }
        )
        if (!confirmed) return
        deleteProfile(profile.id)
        refreshProfiles()
    }

    const handleAdd = async (e: FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError('')

        if (!serverUrl) {
            setError('Please enter a server URL.')
            setLoading(false)
            return
        }

        let trimmedServerUrl = serverUrl.toLowerCase().replace(/\/+$/, '')
        const urlPattern = /^https?:\/\/.+/
        if (!urlPattern.test(trimmedServerUrl)) {
            setError('Invalid URL format. Use http:// or https://')
            setLoading(false)
            return
        }

        try {
            let result
            try {
                result = await loginToJellyfin(trimmedServerUrl, username, password)
            } catch (firstErr) {
                const formattedServerUrl = trimmedServerUrl.split('/').slice(0, 3).join('/')
                if (trimmedServerUrl !== formattedServerUrl) {
                    trimmedServerUrl = formattedServerUrl
                    result = await loginToJellyfin(trimmedServerUrl, username, password)
                } else {
                    throw firstErr
                }
            }

            const { token, userId, username: fetchedUsername } = result!
            addProfile({ serverUrl: trimmedServerUrl, token, userId, username: fetchedUsername })
            refreshProfiles()
            setShowAddForm(false)
            setServerUrl('')
            setUsername('')
            setPassword('')
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.response?.status === 401) {
                    setError('Invalid credentials entered.')
                } else if (err.response?.status === 404) {
                    setError('Server not found. Please check the URL.')
                } else {
                    setError(`Login failed (status ${err.response?.status}).`)
                }
            } else {
                setError('Connection failed. Please check the URL and try again.')
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="profiles-page">
            <div className="listing">
                {profiles.length === 0 && !showAddForm && (
                    <div className="empty">
                        <div className="avatar">
                            <PersonIcon size={16} />
                        </div>
                        <div className="text">No saved profiles were found</div>
                    </div>
                )}
                {profiles.map(profile => {
                    const isCurrent =
                        profile.userId === currentAuth.userId && profile.serverUrl === currentAuth.serverUrl
                    const isValidating = validatingProfileId === profile.id
                    return (
                        <div
                            key={profile.id}
                            className={`item noSelect ${isCurrent ? 'current' : ''} ${isValidating ? 'validating' : ''}`}
                            onClick={() => handleSwitch(profile)}
                            title={
                                isCurrent
                                    ? 'Current profile'
                                    : isValidating
                                      ? 'Validating...'
                                      : `Switch to ${profile.username}`
                            }
                        >
                            <div className="info">
                                <div className="avatar">
                                    <PersonIcon size={16} />
                                </div>
                                <div className="details">
                                    <div className="name">{profile.username}</div>
                                    <div className="server">{profile.serverUrl}</div>
                                </div>
                            </div>
                            <div className="actions">
                                {isCurrent && (
                                    <div className="status connected" title="Connected">
                                        <ShieldCheckIcon size={16} />
                                    </div>
                                )}
                                {isValidating && (
                                    <div className="status validating" title="Validating...">
                                        <ShieldIcon size={16} />
                                    </div>
                                )}
                                {!isCurrent && !isValidating && (
                                    <div
                                        className="delete"
                                        onClick={e => {
                                            handleDelete(profile)
                                            e.stopPropagation()
                                        }}
                                        title="Delete"
                                    >
                                        <TrashIcon size={14} />
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                })}
                {error && !showAddForm && <div className="error">{error}</div>}
            </div>

            {showAddForm ? (
                <form className="add-profile" onSubmit={handleAdd}>
                    <input
                        type="text"
                        placeholder="Server URL (http://localhost:8096)"
                        value={serverUrl}
                        onChange={e => setServerUrl(e.target.value)}
                        disabled={loading}
                    />
                    <input
                        type="text"
                        placeholder="Username"
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                        disabled={loading}
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        disabled={loading}
                    />
                    <div className="actions">
                        <button type="submit" className="btn save" disabled={loading}>
                            {loading ? 'Validating...' : 'Add Profile'}
                        </button>
                        <button
                            type="button"
                            className="btn cancel"
                            onClick={() => {
                                setShowAddForm(false)
                                setError('')
                            }}
                            disabled={loading}
                        >
                            Cancel
                        </button>
                    </div>
                    {error && <div className="error">{error}</div>}
                </form>
            ) : (
                <button
                    className="btn profile"
                    onClick={() => {
                        setError('')
                        setShowAddForm(true)
                    }}
                >
                    <PlusIcon size={14} />
                    <span>Add Profile</span>
                </button>
            )}
        </div>
    )
}
