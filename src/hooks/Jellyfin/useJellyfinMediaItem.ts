import { useQuery } from '@tanstack/react-query'
import { useAudioStorageContext } from '../../context/AudioStorageContext/AudioStorageContext'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'

export const useJellyfinMediaItem = (itemId: string | undefined) => {
    const api = useJellyfinContext()
    const audioStorage = useAudioStorageContext()

    const { data, isFetching, isPending, error } = useQuery({
        queryKey: ['mediaItem', itemId],
        queryFn: async () => {
            if (!itemId) throw new Error('Item ID is required')

            const getOfflineItem = async () => {
                const track = await audioStorage.getTrack(itemId)
                if (!track) throw new Error('No offline data available')
                const item = { ...track.mediaItem }
                if (track.type === 'video' && track.mediaSources) {
                    item.MediaSources = track.mediaSources
                }
                return item
            }

            if (!navigator.onLine) {
                return await getOfflineItem()
            }

            try {
                return await api.getItemById(itemId)
            } catch (apiError) {
                try {
                    return await getOfflineItem()
                } catch {
                    throw apiError
                }
            }
        },
        enabled: !!itemId,
        networkMode: 'always',
    })

    return {
        mediaItem: data,
        isLoading: isFetching || isPending,
        error: error ? error.message : null,
    }
}
