import { http } from '@/shared/api/http.ts'
import type { NotificationList } from './types.ts'

export const getUnreadNotifications = () =>
  http.get<NotificationList>('/notifications/', { params: { unread_only: true, limit: 100 } })

export const markNotificationRead = (id: number) => http.post(`/notifications/${id}/read`)
