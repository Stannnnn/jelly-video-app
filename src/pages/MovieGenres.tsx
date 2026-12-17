import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client'
import { GenreSections } from '../components/GenreSections'
import { GenrePage } from './GenrePage'

export const MovieGenres = () => <GenreSections itemKind={BaseItemKind.Movie} mediaType="movie" />

export const MovieGenrePage = () => <GenrePage itemKind={BaseItemKind.Movie} mediaType="movie" />
