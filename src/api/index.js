import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  persistQueryClientRestore,
  persistQueryClientSubscribe,
} from '@tanstack/react-query-persist-client'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'

import { QUERY_CACHE_TIME } from 'configs/const'
import { queryClient } from './queryClient'

export { queryClient }
export { api } from 'lib/axios'

const storagePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  throttleTime: 5000,
})

export const rehydrate = () =>
  persistQueryClientRestore({
    queryClient,
    persister: storagePersister,
    maxAge: QUERY_CACHE_TIME,
  })

export const persistSubscribe = () =>
  persistQueryClientSubscribe({
    queryClient,
    persister: storagePersister,
    dehydrateOptions: {
      shouldDehydrateMutation: () => false,
      shouldDehydrateQuery: query =>
        !query.meta?.dontPersist && query.state.status === 'success',
    },
  })
