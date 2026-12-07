const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

export type User = { id: string; name: string; email: string; phone?: string }
export type Appointment = {
  id: string
  title: string
  notes?: string
  date: string
  time: string
  status: 'Pending' | 'Confirmed' | 'Cancelled' | 'Completed'
  createdAt: string
  updatedAt: string
}

type ApiResponse<T> = T & { success: boolean; message?: string }

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('appointment_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  const body = await response.json().catch(() => ({ success: false, message: 'Unexpected server response' })) as ApiResponse<T>
  if (!response.ok) throw new Error(body.message || 'Something went wrong')
  return body
}

export const authApi = {
  signup: (data: { name: string; email: string; password: string; phone?: string }) =>
    request<{ data: User }>('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
  login: (data: { email: string; password: string }) =>
    request<{ token: string; data: User }>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  profile: () => request<{ data: User }>('/auth/profile'),
}

export const appointmentApi = {
  list: (status?: string) =>
    request<{ count: number; data: Appointment[] }>(`/appointments${status ? `?status=${status}` : ''}`),
  availableSlots: (date: string) =>
    request<{ data: { date: string; count: number; availableSlots: string[] } }>(`/appointments/available-slots?date=${date}`),
  create: (data: { title: string; notes?: string; date: string; time: string }) =>
    request<{ data: Appointment }>('/appointments', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: { title?: string; notes?: string; date?: string; time?: string }) =>
    request<{ data: Appointment }>(`/appointments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  cancel: (id: string) =>
    request<{ data: Appointment }>(`/appointments/${id}/cancel`, { method: 'PATCH' }),
}
