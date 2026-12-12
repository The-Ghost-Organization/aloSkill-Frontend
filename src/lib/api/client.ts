import { API_BASE_URL } from "../../config/apiUrl";
import { clearClientAccessToken, getClientAccessToken } from "./clientSession";


export const API_ENDPOINTS = {
  FINANCE: { ADMIN: "/finance/admin", INSTRUCTOR: "/finance/instructor" },
  COURSE: {
    INSTRUCTOR_DASHBOARD: "/course/instructorDashboard",
    INSTRUCTOR_EARNINGS: "/course/instructor/earnings",
    PUBLIC_TESTIMONIALS: "/course/public/testimonials",
    REVIEWS: (courseId: string) => `/course/public/viewCourse/${courseId}/reviews`,
    REVIEW_STATUS: (courseId: string) => `/course/user/${courseId}/review-status`,
    SUBMIT_REVIEW: (courseId: string) => `/course/user/${courseId}/reviews`,
  },
  STUDENT: {
    DASHBOARD: "/user/student/me/dashboard",
    INSTRUCTORS: "/user/student/me/instructors",
  },
  CONTACT: {
    SUBMIT: "/contact",
  },
} as const;

const SERVER_FETCH_TIMEOUT_MS = 10_000;

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: unknown[];
}

function readNestedErrors(data: unknown): unknown[] | undefined {
  if (!data || typeof data !== "object") return undefined;
  const errors = (data as { errors?: unknown }).errors;
  return Array.isArray(errors) ? errors : undefined;
}

function uploadStatusMessage(status: number): string {
  if (status === 413) return "The file is too large for the server to accept.";
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You don't have permission to upload files.";
  if (status === 429) return "Too many uploads. Please wait a while and try again.";
  if (status >= 500) return `The server could not save the file (HTTP ${status}). Please try again.`;
  return `Upload failed (HTTP ${status}).`;
}

class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    try {
      const headers = new Headers(options.headers);

      if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
      }

      // Client components can obtain the token automatically.
      // Server components/actions should pass Authorization explicitly from getServerSession().
      if (!headers.has("Authorization") && typeof window !== "undefined") {
        const accessToken = await getClientAccessToken();
        if (accessToken) {
          headers.set("Authorization", `Bearer ${accessToken}`);
        }
      }

      const response = await fetch(`${this.baseURL}${endpoint}`, {
        ...options,
        headers,
        // On the server a hung API call would hold the whole page render, so
        // give up after a while and let the page show its fallback instead.
        signal:
          options.signal ??
          (typeof window === "undefined" ? AbortSignal.timeout(SERVER_FETCH_TIMEOUT_MS) : undefined),
      });

      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json")
        ? ((await response.json()) as ApiResponse<T>)
        : null;

      if (!response.ok) {
        // A rejected token may be stale; ask next-auth for a fresh one next time.
        if (response.status === 401) clearClientAccessToken();
        return {
          success: false,
          message: payload?.message || `Request failed with status ${response.status}.`,
          // The server nests validation issues under data.errors.
          errors: payload?.errors ?? readNestedErrors(payload?.data),
        };
      }

      return (
        payload || {
          success: false,
          message: "Backend returned an invalid response.",
        }
      );
    } catch (error) {
      console.error(`API request failed: ${endpoint}`, error);
      return {
        success: false,
        message: "Network error. Please check your connection.",
      };
    }
  }

  async get<T>(endpoint: string, customHeaders?: Record<string, string>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "GET",
      headers: customHeaders || {},
    });
  }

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
    try {
      const headers = new Headers();

      if (typeof window !== "undefined") {
        const accessToken = await getClientAccessToken();
        if (accessToken) {
          headers.set("Authorization", `Bearer ${accessToken}`);
        }
      }

      const response = await fetch(`${this.baseURL}${endpoint}`, {
        method: "POST",
        body: formData,
        headers,
      });
      const contentType = response.headers.get("content-type") || "";
      // A proxy in front of the API can answer with HTML (e.g. 413 or 502), so
      // only parse JSON when the server says it is JSON.
      const payload = contentType.includes("application/json")
        ? ((await response.json().catch(() => null)) as ApiResponse<T> | null)
        : null;

      if (!response.ok) {
        if (response.status === 401) clearClientAccessToken();
        return {
          success: false,
          message: payload?.message || uploadStatusMessage(response.status),
          errors: payload?.errors ?? readNestedErrors(payload?.data),
        };
      }

      return payload ?? { success: false, message: "The server returned an invalid response." };
    } catch (error) {
      console.error(`Form-data API request failed: ${endpoint}`, error);
      return {
        success: false,
        message: "The upload could not reach the server. Check your connection and try again.",
      };
    }
  }

  // Authenticate once per source-file upload, rather than fetching a NextAuth
  // session for every chunk. XHR exposes real upload progress unlike fetch.
  async createFormUploader() {
    const headers = new Headers();
    if (typeof window !== 'undefined') {
      const accessToken = await getClientAccessToken();
      if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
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

  async delete<T>(
    endpoint: string,
    body?: unknown,
    customHeaders?: Record<string, string>
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "DELETE",
      body: JSON.stringify(body),
      headers: customHeaders || {},
    });
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
export { API_BASE_URL };
