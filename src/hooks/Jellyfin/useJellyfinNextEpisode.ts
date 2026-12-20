import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { useQuery } from '@tanstack/react-query'
import { MediaItem } from '../../api/jellyfin'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'
import { useJellyfinServerConfiguration } from './useJellyfinServerConfiguration'

interface NextEpisodeInfo {
    episodeId: string
    isComplete?: boolean
    seasonId?: string
    seasonNumber?: number
    episodeNumber?: number
}

export const useJellyfinNextEpisode = (item: MediaItem | undefined) => {
    const api = useJellyfinContext()
    const {
        configuration: { maxResumePercentage },
    } = useJellyfinServerConfiguration()
    const isSeries = item?.Type === BaseItemKind.Series
    const isCollection = item?.Type === BaseItemKind.BoxSet
    const isPlaylist = item?.Type === BaseItemKind.Playlist

    const { data, isLoading } = useQuery({
        queryKey: ['nextEpisode', item?.Id],
        queryFn: async (): Promise<NextEpisodeInfo | null> => {
            if (!item) return null

            if (!isSeries && !isCollection && !isPlaylist) {
                return null
            }

            // Handle Collections/BoxSets and Playlists
            if (isCollection || isPlaylist) {
                // Get all items
                const collectionItems = isPlaylist
                    ? await api.getPlaylistItems(item.Id, 0, 36, 'Inherit')
                    : await api.getItemChildren(item.Id, undefined, undefined, undefined, undefined, true, [
                          BaseItemKind.Video,
                          BaseItemKind.Movie,
                          BaseItemKind.Episode,
                      ])

                if (collectionItems.length === 0) {
                    return null
                }

                // Find the first item that hasn't been fully watched
                for (const collectionItem of collectionItems) {
                    const playedPercentage = collectionItem.UserData?.PlayedPercentage || 0
                    const isPlayed = collectionItem.UserData?.Played || false

                    // If item is not fully watched (either in progress or unwatched)
                    // Check if playedPercentage is within resume range (maxResumePercentage)
                    if (!isPlayed && playedPercentage <= maxResumePercentage) {
                        return {
                            episodeId: collectionItem.Id,
                            seasonNumber: undefined,
                            episodeNumber: undefined,
                        }
                    }
                }

                // If all items are watched, return the first item
                return {
                    episodeId: collectionItems[0].Id,
                    isComplete: true,
                    seasonNumber: undefined,
                    episodeNumber: undefined,
                }
            }

            // Handle Series
            // Get all seasons
            const seasons = await api.getSeasons(item.Id)

            if (seasons.length === 0) {
                return null
            }

            // Find the first episode that hasn't been fully watched
            for (const season of seasons) {
                const episodes = await api.getEpisodes(season.Id)

                for (const episode of episodes) {
                    const playedPercentage = episode.UserData?.PlayedPercentage || 0
                    const isPlayed = episode.UserData?.Played || false

                    // If episode is not fully watched (either in progress or unwatched)
                    // Check if playedPercentage is within resume range (maxResumePercentage)
                    if (!isPlayed && playedPercentage <= maxResumePercentage) {
                        return {
                            episodeId: episode.Id,
                            seasonId: season.Id,
                            seasonNumber: episode.ParentIndexNumber ?? undefined,
                            episodeNumber: episode.IndexNumber ?? undefined,
                        }
                    }
                }
            }

            // If all episodes are watched, return the first episode of the first season
            const firstSeasonEpisodes = await api.getEpisodes(seasons[0].Id, 0, 1)
            if (firstSeasonEpisodes.length > 0) {
                const firstEpisode = firstSeasonEpisodes[0]
                return {
                    episodeId: firstEpisode.Id,
                    isComplete: true,
                    seasonId: seasons[0].Id,
                    seasonNumber: firstEpisode.ParentIndexNumber ?? undefined,
                    episodeNumber: firstEpisode.IndexNumber ?? undefined,
                }
            }

            return null
        },
        enabled: isSeries || isCollection || isPlaylist,
    })

    return {
        nextEpisode: data,
        isLoading,
    }
}
