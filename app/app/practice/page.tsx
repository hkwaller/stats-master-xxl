'use client'
import { useRouter } from 'next/navigation'
import { ClassicPractice } from '@/components/native/ClassicPractice'
import { SoloShell } from '@/components/ice/solo'
export default function PracticePage() {
  const router = useRouter()
  return (
    <SoloShell>
      <ClassicPractice onExit={() => router.push('/app')} />
    </SoloShell>
  )
}
