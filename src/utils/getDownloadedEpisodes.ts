import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { MediaItem } from '../api/jellyfin'

type GetPage = (pageIndex: number, itemKind: BaseItemKind, itemsPerPage: number) => Promise<MediaItem[]>

export const getDownloadedEpisodes = async (getPage: GetPage): Promise<MediaItem[]> => {
    const episodes: MediaItem[] = []
    const itemsPerPage = 36

    for (let pageIndex = 0; ; pageIndex += 1) {
        const page = await getPage(pageIndex, BaseItemKind.Episode, itemsPerPage)
        episodes.push(...page)

        if (page.length < itemsPerPage) {
            return episodes
        }
    }
}
