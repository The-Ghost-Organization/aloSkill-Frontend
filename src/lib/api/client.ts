import { getSession } from "next-auth/react";
import { config } from "../../config/env";

const API_BASE_URL = config.NEXT_PUBLIC_BACKEND_API_URL || "http://localhost:5000/api/v1" || "https://alobackendskill.aloskill.com/api/v1";

interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: unknown[];
}

class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const session = await getSession();
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      ...(options.headers || {}),
    };

    try {
      const response = await fetch(`${this.baseURL}${endpoint}`, {
        ...options,
        headers,
      });

      const data = await response.json();
      return data;
    } catch (_error) {
      // console.error("API request error:", error);
      return {
        success: false,
        message: "Network error. Please check your connection.",
      };
    }
  }

  // GET request
  async get<T>(endpoint: string, customHeaders?: Record<string, string>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "GET",
      headers: customHeaders || {},
    });
  }

  // POST request
  async post<T>(
    endpoint: string,
    body?: unknown,
    customHeaders?: Record<string, string>
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
      headers: customHeaders || {},
    });
  }

  async postFormData<T>(endpoint: string, formData: FormData): Promise<ApiResponse<T>> {
    const session = await getSession();
    const headers: HeadersInit = {
      ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}),
    };
    try {
      const response = await fetch(`${this.baseURL}${endpoint}`, {
        method: "POST",
        body: formData,
        headers,
      });
      const data = await response.json();
      return data;
    } catch (_error) {
      // console.error("API request error:", error);
      return { success: false, message: "Network error." };
    }
  }

  // Authenticate once per source-file upload, rather than fetching a NextAuth
  // session for every chunk. XHR exposes real upload progress unlike fetch.
  async createFormUploader() {
    const headers = new Headers();
    if (typeof window !== 'undefined') {
      const { getSession } = await import('next-auth/react');
      const session = await getSession();
      if (session?.accessToken) headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    return <T>(endpoint: string, formData: FormData, onProgress: (fraction: number) => void): Promise<ApiResponse<T>> =>
      new Promise(resolve => {
        const request = new XMLHttpRequest();
        request.open('POST', `${this.baseURL}${endpoint}`);
        request.timeout = 300_000;
        headers.forEach((value, key) => request.setRequestHeader(key, value));
        request.upload.onprogress = event => {
          if (event.lengthComputable && event.total > 0) onProgress(Math.min(1, event.loaded / event.total));
        };
        request.onload = () => {
          try {
            const response = JSON.parse(request.responseText) as ApiResponse<T>;
            resolve(request.status >= 200 && request.status < 300 ? response : { ...response, success: false });
          } catch { resolve({ success: false, message: `Upload request failed (HTTP ${request.status}).` }); }
        };
        request.onerror = () => resolve({ success: false, message: 'Upload connection interrupted. Retrying this chunk…' });
        request.ontimeout = () => resolve({ success: false, message: 'Upload chunk timed out. Retrying…' });
        request.onabort = () => resolve({ success: false, message: 'Upload cancelled.' });
        request.send(formData);
      });
  }

  async put<T>(
    endpoint: string,
    body?: unknown,
    customHeaders?: Record<string, string>
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
      headers: customHeaders || {},
    });
  }

  // PATCH request
  async patch<T>(
    endpoint: string,
    body?: unknown,
    customHeaders?: Record<string, string>
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PATCH",
      body: JSON.stringify(body),
      headers: customHeaders || {},
    });
  }

  // DELETE request
  async delete<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "DELETE",
      body: JSON.stringify(body),
    });
  }
}

// Export singleton instance
export const apiClient = new ApiClient(API_BASE_URL);

// Export base URL
export { API_BASE_URL };
