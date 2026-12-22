import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import { useAuth } from '@/lib/auth'
import { AUTH_EXPIRED_EVENT, apiGet, endSession } from '@/lib/api'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  },
  routes: [
    { path: '/', name: 'home', component: HomeView },
    {
      path: '/calendar',
      name: 'calendar',
      component: () => import('@/views/CalendarView.vue'),
    },
    {
      path: '/stores',
      name: 'stores',
      component: () => import('@/views/StoresView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'] },
    },
    {
      path: '/stores/:id(\\d+)',
      name: 'store-detail',
      component: () => import('@/views/StoreDetailView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'] },
    },
    {
      path: '/materials',
      name: 'materials',
      component: () => import('@/views/MaterialsView.vue'),
    },
    {
      path: '/request',
      name: 'request',
      component: () => import('@/views/RequestView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'] },
    },
    {
      path: '/hr-request',
      name: 'hr-requests',
      component: () => import('@/views/HrRequestsView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'] },
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('@/views/ProfileView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'] },
    },
    {
      path: '/announcements',
      name: 'announcements',
      component: () => import('@/views/AnnouncementsView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'] },
    },
    {
      path: '/marketing-visit',
      name: 'marketing-visit',
      component: () => import('@/views/MarketingVisitView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'], marketingVisit: true },
    },
    {
      path: '/contest',
      name: 'contest',
      component: () => import('@/views/ContestView.vue'),
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('@/views/AdminView.vue'),
      meta: { roles: ['admin', 'super_admin', 'supervisor', 'user'] },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const roles = to.meta.roles as string[] | undefined
  if (!roles) return true
  const { user, sessionLive, consumeExpired } = useAuth()
  if (user.value && !sessionLive()) endSession('expired')
  if (!user.value)
    return {
      path: '/login',
      query: { redirect: to.fullPath, ...(consumeExpired() && { expired: '1' }) },
    }
  if (!roles.includes(user.value.role)) return { path: '/' }
  if (!to.meta.marketingVisit) return true
  if (['admin', 'super_admin'].includes(user.value.role)) return true

  try {
    const profile = await apiGet<{ position: string | null }>('/users/me')
    useAuth().updateProfile({ position: profile.position })
    return profile.position === 'Marketing' || { path: '/' }
  } catch {
    return { name: 'profile', query: { marketingAccess: 'unavailable' } }
  }
})

// A session that ends on its own takes the user off pages that need it.
window.addEventListener(AUTH_EXPIRED_EVENT, () => {
  const current = router.currentRoute.value
  if (current.meta.roles) {
    useAuth().consumeExpired()
    void router.replace({ path: '/login', query: { redirect: current.fullPath, expired: '1' } })
  }
})

export default router
