import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UserProfile,
} from '@kanjihanzi/shared';

export function useMe() {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: () => apiClient.get<ApiSuccess<UserProfile>>('/users/me'),
    select: (data) => data.data,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: LoginRequest) =>
      apiClient.post<ApiSuccess<AuthResponse>>('/auth/login', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.all });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: RegisterRequest) =>
      apiClient.post<ApiSuccess<AuthResponse>>('/auth/register', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiClient.post<ApiSuccess<void>>('/auth/logout'),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}
