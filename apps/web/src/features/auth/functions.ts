import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'

import { auth } from '#/lib/auth'
import type { SessionUser } from './types'

export const getSessionFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<SessionUser | null> => {
    try {
      const session = await auth.api.getSession({
        headers: getRequestHeaders(),
      })
      if (!session) return null
      return {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
      }
    } catch (error) {
      // Tanpa sesi atau database belum siap, halaman login tetap bisa dirender.
      console.error('getSessionFn', error)
      return null
    }
  },
)
