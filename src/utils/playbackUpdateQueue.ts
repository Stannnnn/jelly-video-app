import { MediaItem } from '../api/jellyfin'

const STORAGE_KEY = 'pendingPlaybackUpdates'

export type PendingPlaybackUpdate = {
    track: MediaItem
    position: number
    forceComplete: boolean
    playParentId?: string
    mediaSourceId?: string
    duration?: number
}

const readQueue = (): PendingPlaybackUpdate[] => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY)
        return stored ? (JSON.parse(stored) as PendingPlaybackUpdate[]) : []
    } catch (error) {
        console.error('Failed to load pending playback updates:', error)
        return []
    }
}

export const savePendingPlaybackUpdates = (updates: PendingPlaybackUpdate[]) => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updates))
    } catch (error) {
        console.error('Failed to save pending playback updates:', error)
    }
}

export const getPendingPlaybackUpdates = () => readQueue()

export const queuePendingPlaybackUpdate = (update: PendingPlaybackUpdate) => {
    const key = `${update.track.Id}:${update.mediaSourceId || ''}`
    const queue = readQueue().filter(item => `${item.track.Id}:${item.mediaSourceId || ''}` !== key)
    queue.push(update)
    savePendingPlaybackUpdates(queue.slice(-50))
}
