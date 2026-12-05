import Ionicons from '@expo/vector-icons/Ionicons'
import { type Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { useWalletSignAndSendTransaction } from '@/features/wallet/data-access/use-wallet-sign-and-send-transaction'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { WalletUiStatusAlert } from '@/features/wallet/ui/wallet-ui-status-alert'
import { formatError } from '@/features/wallet/util/format-error'

/**
 * Optional: sign a memo transaction (`argus:watch:<address>`) so starting the
 * vigil leaves an onchain, timestamped receipt from the user's wallet. Real MWA
 * connect + sign + send — the meaningful-Solana bar for the track.
 */
export function ArgusAnchorWatch({ address }: { address: string }) {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  if (!account) {
    return (
      <Card className="gap-2 p-4">
        <Card.Title className="text-lg font-bold">Anchor this watch onchain</Card.Title>
        <Card.Description className="leading-relaxed">
          Connect a wallet to sign a memo receipt when you start watching a token.
        </Card.Description>
        <WalletUiConnectButton connect={connect} size="lg">
          Connect Wallet
        </WalletUiConnectButton>
      </Card>
    )
  }

  return <ArgusAnchorWatchInner account={account} address={address} wallet={wallet} />
}

function ArgusAnchorWatchInner({
  account,
  address,
  wallet,
}: {
  account: Account
  address: string
  wallet: ReturnType<typeof useMobileWallet>
}) {
  const { client } = useAppCluster()
  const { tintColor } = useTheme()
  const [signature, setSignature] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { isPending, mutateAsync } = useWalletSignAndSendTransaction({
    account,
    client,
    getTransactionSigner: wallet.getTransactionSigner,
  })

  async function handleAnchor() {
    try {
      setError(null)
      const sig = await mutateAsync(`argus:watch:${address}`)
      setSignature(sig)
    } catch (caught) {
      setError(formatError(caught))
    }
  }

  return (
    <Card className="gap-3 p-4">
      <View className="gap-0.5">
        <Card.Title className="text-lg font-bold">Anchor this watch onchain</Card.Title>
        <Card.Description className="leading-relaxed">
          Sign a memo transaction so starting this vigil leaves a timestamped receipt in your wallet history.
        </Card.Description>
      </View>

      {signature ? (
        <WalletUiStatusAlert
          description={`Signature: ${signature}`}
          status="success"
          title="Watch intent anchored"
        />
      ) : null}
      {error ? <WalletUiStatusAlert description={error} status="danger" title="Could not anchor" /> : null}

      <Button isDisabled={isPending || signature !== null} onPress={() => void handleAnchor()} variant="outline">
        <Ionicons color={tintColor} name="link-outline" size={18} />
        <Button.Label>{signature ? 'Anchored' : isPending ? 'Signing…' : 'Sign watch intent'}</Button.Label>
      </Button>
      <Text className="text-xs text-neutral-400 dark:text-neutral-500">
        A memo transaction on your selected cluster; no funds move.
      </Text>
    </Card>
  )
}
