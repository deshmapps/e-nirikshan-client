import { useQuery, useMutation, UseQueryOptions, UseMutationOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/axios'
import { AxiosRequestConfig, AxiosError } from 'axios'

export function useApiQuery<TData, TError = AxiosError>(
  key: string[],
  url: string,
  config?: AxiosRequestConfig,
  options?: Omit<UseQueryOptions<TData, TError, TData, string[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery<TData, TError, TData, string[]>({
    queryKey: key,
    queryFn: async () => {
      const response = await apiClient.get<TData>(url, config)
      return response.data
    },
    ...options,
  })
}

export function useApiMutation<TData, TVariables, TError = AxiosError>(
  url: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST',
  options?: UseMutationOptions<TData, TError, TVariables>
) {
  return useMutation<TData, TError, TVariables>({
    mutationFn: async (variables: TVariables) => {
      const response = await apiClient.request<TData>({
        url,
        method,
        data: variables,
      })
      return response.data
    },
    ...options,
  })
}
