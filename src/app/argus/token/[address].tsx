import { useLocalSearchParams } from 'expo-router'

import { ArgusFeatureToken } from '@/features/argus/argus-feature-token'

export default function ArgusToken() {
  const { address } = useLocalSearchParams<{ address: string | string[] }>()
  const value = Array.isArray(address) ? address[0] : address
  return <ArgusFeatureToken address={value ?? ''} />
}
