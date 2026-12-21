import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { QueryClient } from '@tanstack/react-query'
import { persistQueryClientSave } from '@tanstack/react-query-persist-client'

const PERSISTENCE_KEY_PREFIX = 'JELLY_VIDEO_QUERY_CACHE'
const LEGACY_PERSISTENCE_KEY = 'REACT_QUERY_OFFLINE_CACHE'

// Removed old "shared" cache with user specific data
window.localStorage.removeItem(LEGACY_PERSISTENCE_KEY)

const createQueryClient = () =>
    new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 1000 * 60 * 5, // 5 minutes
                retry: false,
                networkMode: 'always',
            },
        },
    })

const createPersister = (key: string) =>
    createSyncStoragePersister({
        storage: window.localStorage,
        key,
    })

export type ProfileCacheIdentity = {
    serverUrl: string
    userId: string
}

export type ProfileQueryScope = {
    key: string
    client: QueryClient
    persister: ReturnType<typeof createPersister>
}

export let queryClient = createQueryClient()
export let persister = createPersister(`${PERSISTENCE_KEY_PREFIX}:anonymous`)

export const createProfileQueryScope = (identity: ProfileCacheIdentity | null): ProfileQueryScope => {
    const cacheIdentity = identity
        ? JSON.stringify([identity.serverUrl.trim().replace(/\/+$/, ''), identity.userId])
        : 'anonymous'
    const key = `${PERSISTENCE_KEY_PREFIX}:${encodeURIComponent(cacheIdentity)}`
    const client = createQueryClient()
    const profilePersister = createPersister(key)

    queryClient = client
    persister = profilePersister

    return { key, client, persister: profilePersister }
}

export const persistActiveQueryCache = () => persistQueryClientSave({ queryClient, persister })
