import { QueryCache, QueryClient } from '@tanstack/react-query'

import { QUERY_CACHE_TIME } from 'configs/const'
import { showRequestErrorToast } from 'lib/toast'

const RETRY = 3

const shouldRetryAxiosError = (failureCount, error) => {
  if (!error?.isAxiosError) {
    return false
  }

  const status = error?.response?.status

  // Do not retry client-side request errors except timeout / rate limit.
  if (
    typeof status === 'number' &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 429
  ) {
    return false
  }

  return failureCount < RETRY
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: error => showRequestErrorToast(error, 'toast.loadFailed'),
  }),
  defaultOptions: {
    mutations: {
      networkMode: 'always',
      retry: shouldRetryAxiosError,
    },
    queries: {
      gcTime: QUERY_CACHE_TIME,
      refetchOnWindowFocus: false,
      networkMode: 'always',
      placeholderData: previousData => previousData,
      retry: shouldRetryAxiosError,
    },
  },
})
