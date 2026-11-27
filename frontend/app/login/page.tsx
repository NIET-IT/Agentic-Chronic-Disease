'use client'

import React, { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { AuthPortal } from '@/components/auth-portal'

function LoginContent() {
  const searchParams = useSearchParams()
  const modeParam = searchParams.get('mode')
  const initialMode = modeParam === 'signup' ? 'signup' : 'signin'
  return <AuthPortal initialMode={initialMode} />
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthPortal initialMode="signin" />}>
      <LoginContent />
    </Suspense>
  )
}
