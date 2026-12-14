import type { ApiErrorCode } from '@kanjihanzi/shared';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiError {
  statusCode: number;
  code: string;
  message: string;
  details?: ApiErrorDetail[];
  timestamp?: string;
  path?: string;
}

export class ApiClientError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    public message: string,
    public details?: ApiErrorDetail[],
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorData: ApiError;
    try {
      errorData = await response.json();
    } catch {
      throw new ApiClientError(
        response.status,
        'INTERNAL_ERROR',
        'An unexpected error occurred',
      );
    }
    throw new ApiClientError(
      errorData.statusCode ?? response.status,
      errorData.code ?? 'INTERNAL_ERROR',
      errorData.message ?? 'An unexpected error occurred',
      errorData.details,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  try {
    return await response.json();
  } catch {
    return undefined as T;
  }
}

export const apiClient = {
  async get<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const { headers: optionHeaders, ...rest } = options ?? {};
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: 'GET',
      credentials: 'include',
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...optionHeaders,
      },
    });
    return handleResponse<T>(response);
  },

  async post<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    const { headers: optionHeaders, ...rest } = options ?? {};
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      credentials: 'include',
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...optionHeaders,
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  async put<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    const { headers: optionHeaders, ...rest } = options ?? {};
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: 'PUT',
      credentials: 'include',
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...optionHeaders,
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  async patch<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    const { headers: optionHeaders, ...rest } = options ?? {};
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: 'PATCH',
      credentials: 'include',
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...optionHeaders,
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  async delete<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const { headers: optionHeaders, ...rest } = options ?? {};
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: 'DELETE',
      credentials: 'include',
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...optionHeaders,
      },
    });
    return handleResponse<T>(response);
  },
};
