import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Chip } from 'heroui-native/chip'

import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

/** Shows a "Seeker verified" chip when the connected wallet holds a Seeker Genesis Token. */
export function ArgusUiSeekerBadge() {
  const wallet = useMobileWallet()
  const account = wallet.account

  if (!account) {
    return null
  }

  return <ArgusUiSeekerBadgeInner address={account.address} />
}

function ArgusUiSeekerBadgeInner({ address }: { address: Address }) {
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(address)

  if (!isSeekerVerified) {
    return null
  }

  return (
    <Chip className="self-start" color="success" size="sm" variant="soft">
      Seeker verified
    </Chip>
  )
}
