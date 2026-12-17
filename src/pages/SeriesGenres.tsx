import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { GenreSections } from '../components/GenreSections'
import { GenrePage } from './GenrePage'

export const SeriesGenres = () => <GenreSections itemKind={BaseItemKind.Series} mediaType="series" />

export const SeriesGenrePage = () => <GenrePage itemKind={BaseItemKind.Series} mediaType="series" />
