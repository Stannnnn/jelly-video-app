import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useJellyfinContext } from '../../context/JellyfinContext/JellyfinContext'

export const useJellyfinServerReachability = () => {
    const api = useJellyfinContext()

    const { data, refetch } = useQuery({
        queryKey: ['serverReachability', api.auth.serverUrl],
        queryFn: () => api.checkServerReachability(2500, true),
        staleTime: 30_000,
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
        status: data === undefined ? 'checking' : data ? 'online' : 'offline',
    } as const
}
