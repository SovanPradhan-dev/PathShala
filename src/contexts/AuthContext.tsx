import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { clearSessionToken, getSessionToken, isSupabaseConfigured, supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

type AuthContextValue = {
  user: User | null
  profile: Profile | null
  loading: boolean
  sessionInvalid: boolean
  refreshProfile: () => Promise<Profile | null>
  signIn: (email: string, password: string) => Promise<Profile | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionInvalid, setSessionInvalid] = useState(false)

  const refreshProfile = useCallback(async () => {
    const { data: { session: current } } = await supabase.auth.getSession()
    setSession(current)
    if (!current) {
      setProfile(null)
      setSessionInvalid(false)
      return null
    }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', current.user.id).maybeSingle()
    if (error) throw error
    const currentProfile = data as Profile | null
    setProfile(currentProfile)
    setSessionInvalid(Boolean(currentProfile && currentProfile.current_session_id !== getSessionToken()))
    return currentProfile
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session) {
        void supabase.from('profiles').select('*').eq('id', data.session.user.id).maybeSingle()
          .then(({ data: row, error }) => {
            if (error) console.error('Unable to load student profile:', error.message)
            if (active) {
              setProfile(row as Profile | null)
              setSessionInvalid(Boolean(row && row.current_session_id !== getSessionToken()))
              setLoading(false)
            }
          })
      } else {
        setLoading(false)
      }
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (!next) {
        setProfile(null)
        setSessionInvalid(false)
        setLoading(false)
      } else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
        window.setTimeout(() => {
          void supabase.from('profiles').select('*').eq('id', next.user.id).maybeSingle()
            .then(({ data: row, error }) => {
              if (error) console.error('Unable to load student profile:', error.message)
              setProfile(row as Profile | null)
              setSessionInvalid(Boolean(row && row.current_session_id !== getSessionToken()))
              setLoading(false)
            })
        }, 0)
      }
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session) return
    const channel = supabase.channel(`profile:${session.user.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${session.user.id}` }, (payload) => {
        const row = payload.new as Profile
        setProfile(row)
        setSessionInvalid(row.current_session_id !== getSessionToken())
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [session])

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    const { error: claimError } = await supabase.rpc('claim_session', { session_token: getSessionToken() })
    if (claimError) {
      await supabase.auth.signOut()
      throw claimError
    }
    setSession(data.session)
    return refreshProfile()
  }, [refreshProfile])

  const signOut = useCallback(async () => {
    const token = localStorage.getItem('apex-reader-session')
    if (token) await supabase.rpc('release_session', { session_token: token })
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    clearSessionToken()
    setSession(null)
    setProfile(null)
    setSessionInvalid(false)
  }, [])

  const value = useMemo(() => ({
    user: session?.user ?? null,
    profile,
    loading,
    sessionInvalid,
    refreshProfile,
    signIn,
    signOut,
  }), [session, profile, loading, sessionInvalid, refreshProfile, signIn, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
