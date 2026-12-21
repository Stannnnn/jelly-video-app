import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { MediaItem } from '../../api/jellyfin'
import { useAudioStorageContext } from '../../context/AudioStorageContext/AudioStorageContext'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'
import { getDownloadedEpisodes } from '../../utils/getDownloadedEpisodes'

/* Get sequential next episode order for autoplay functionality */
export const useJellyfinSequentialNextEpisode = (item: MediaItem) => {
    const api = useJellyfinContext()
    const audioStorage = useAudioStorageContext()
    const isEpisode = item.Type === BaseItemKind.Episode

    const { data, isLoading, refetch } = useQuery({
        queryKey: ['sequentialNextEpisode', item.Id],
        queryFn: async (): Promise<MediaItem | undefined> => {
            if (!isEpisode) {
                return
            }

            const seriesId = item.SeriesId
            const currentSeasonNumber = item.ParentIndexNumber
            const currentEpisodeNumber = item.IndexNumber

            if (
                !seriesId ||
                currentSeasonNumber === undefined ||
                currentSeasonNumber === null ||
                currentEpisodeNumber === undefined ||
                currentEpisodeNumber === null
            ) {
                return
            }

            const getOfflineNextEpisode = async () => {
                const episodes = await getDownloadedEpisodes(audioStorage.getPageFromIndexedDb)
                const seriesEpisodes = episodes.filter(ep => ep.SeriesId === seriesId)

                const nextInSeason = seriesEpisodes
                    .filter(
                        ep =>
                            ep.ParentIndexNumber === currentSeasonNumber &&
                            (ep.IndexNumber ?? 0) === currentEpisodeNumber + 1 &&
                            ep.Id !== item.Id
                    )
                    .sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0))[0]

                if (nextInSeason) return nextInSeason

                return seriesEpisodes
                    .filter(ep => (ep.ParentIndexNumber ?? 0) > currentSeasonNumber && ep.Id !== item.Id)
                    .sort(
                        (a, b) =>
                            (a.ParentIndexNumber ?? 0) - (b.ParentIndexNumber ?? 0) ||
                            (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0)
                    )[0]
            }

            if (!(await api.checkServerReachability())) {
                return await getOfflineNextEpisode()
            }

            try {
                // Get all seasons for the series
                const seasons = await api.getSeasons(seriesId)

                if (seasons.length === 0) {
                    return
                }

                // Find the current season
                const currentSeasonIndex = seasons.findIndex(s => s.IndexNumber === currentSeasonNumber)

                if (currentSeasonIndex === -1) {
                    return
                }

                const currentSeason = seasons[currentSeasonIndex]

                // Get all episodes in the current season
                const currentSeasonEpisodes = await api.getEpisodes(currentSeason.Id)

                // Find the next episode in the current season (skip if it's the same episode)
                const nextEpisodeInSeason = currentSeasonEpisodes.find(
                    ep => (ep.IndexNumber ?? 0) === currentEpisodeNumber + 1 && ep.Id !== item.Id
                )

                if (nextEpisodeInSeason) {
                    return nextEpisodeInSeason
                }

                // If no next episode in current season, check next season
                const nextSeasonIndex = currentSeasonIndex + 1
                if (nextSeasonIndex < seasons.length) {
                    const nextSeason = seasons[nextSeasonIndex]
                    const nextSeasonEpisodes = await api.getEpisodes(nextSeason.Id, 0, 1)

                    if (nextSeasonEpisodes.length > 0) {
                        const firstEpisode = nextSeasonEpisodes[0]
                        // Skip if it's the same episode (can happen with episodes in multiple seasons)
                        if (firstEpisode.Id !== item.Id) {
                            return firstEpisode
                        }
                    }
                }

                // No next episode found
                return
            } catch {
                return await getOfflineNextEpisode()
            }
        },
        enabled: isEpisode,
        retry: false,
    })

    useEffect(() => {
        const refetchForNetworkChange = () => {
            void refetch()
        }

        window.addEventListener('online', refetchForNetworkChange)
        window.addEventListener('offline', refetchForNetworkChange)
        return () => {
            window.removeEventListener('online', refetchForNetworkChange)
            window.removeEventListener('offline', refetchForNetworkChange)
        }
    }, [refetch])

    return {
        nextEpisode: data,
        isLoading,
    }
}
