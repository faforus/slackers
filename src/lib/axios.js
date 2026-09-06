import axios, { isAxiosError, isCancel } from 'axios'
import camelizeKeys from 'camelcase-keys-deep'
import decamelizeKeys from 'decamelize-keys-deep'

import { baseUrl, apiPath } from 'configs/api'
import { getLanguage } from 'lib/i18n'

const safeParseResponseData = (data, defaultValue = data) => {
  try {
    if (!data) {
      return defaultValue
    }

    return camelizeKeys(typeof data === 'string' ? JSON.parse(data) : data)
  } catch {
    return defaultValue
  }
}

/** @param {(axiosInstance: import('axios').AxiosInstance) => void} [cb] */
const setupAxiosInstance = cb => {
  const axiosInstance = axios.create({
    baseURL: `${baseUrl}${apiPath}`,
    timeout: 20000,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json; charset=utf-8',
    },
    responseType: 'json',
    transformRequest: [
      (data, headers) => {
        const preserveRequestCase =
          headers?.['X-Preserve-Request-Case'] === 'true'

        if (data instanceof FormData || preserveRequestCase) {
          return data
        }

        return decamelizeKeys(data)
      },
    ],
  })

  axiosInstance.interceptors.request.use(config => {
    const isFormDataPayload = config.data instanceof FormData

    return {
      ...config,
      headers: {
        ...config.headers,
        'Accept-Language': getLanguage(),
      },
      params: config.params ? decamelizeKeys(config.params) : config.params,
      data:
        config.data && !isFormDataPayload
          ? JSON.stringify(decamelizeKeys(config.data))
          : config.data,
    }
  })

  axiosInstance.interceptors.response.use(
    response => ({
      ...response,
      data: safeParseResponseData(response.data),
    }),
    error => {
      if (isCancel(error)) {
        return Promise.reject(error)
      }

      if (isAxiosError(error) && error.response?.data) {
        error.response.data = safeParseResponseData(error.response.data, null)
      }

      return Promise.reject(error)
    },
  )

  axiosInstance.isAxiosError = isAxiosError
  axiosInstance.isCancel = err =>
    isCancel(err) || err?.name === 'AbortError'

  cb?.(axiosInstance)
  return axiosInstance
}

export const api = setupAxiosInstance()

export default setupAxiosInstance
