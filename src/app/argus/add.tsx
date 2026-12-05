import { useLocalSearchParams } from 'expo-router'

import { ArgusFeatureAdd } from '@/features/argus/argus-feature-add'

export default function ArgusAdd() {
  const { address } = useLocalSearchParams<{ address?: string }>()
  return <ArgusFeatureAdd initialValue={typeof address === 'string' ? address : ''} />
}
