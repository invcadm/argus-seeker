import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'

import { useDiscovery } from '@/features/argus/data-access/use-discovery'
import { useTokenSnapshot } from '@/features/argus/data-access/use-token-snapshot'
import { addWatchedToken } from '@/features/argus/data-access/watch-store'
import { ArgusUiConfigAlert } from '@/features/argus/ui/argus-ui-config-alert'
import { ArgusUiScanner } from '@/features/argus/ui/argus-ui-scanner'
import { ArgusUiSignal } from '@/features/argus/ui/argus-ui-signal'
import { formatUsd, shortenAddress } from '@/features/argus/util/format'
import { parseSolanaAddress } from '@/features/argus/util/parse-solana-address'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiPageHeader } from '@/features/shell/ui/shell-ui-page-header'
import { WalletUiStatusAlert } from '@/features/wallet/ui/wallet-ui-status-alert'

export function ArgusFeatureAdd({ initialValue = '' }: { initialValue?: string }) {
  const { tintColor } = useTheme()
  const router = useRouter()
  const [value, setValue] = useState(initialValue)
  const [resolved, setResolved] = useState<string | null>(initialValue ? parseSolanaAddress(initialValue) : null)
  const [scanning, setScanning] = useState(false)

  const snapshot = useTokenSnapshot(resolved ?? '', resolved !== null)
  const discovery = useDiscovery(resolved === null)
  const discovered = [...(discovery.data?.newPools ?? []), ...(discovery.data?.trending ?? [])]

  function handleResolve() {
    const parsed = parseSolanaAddress(value)
    setResolved(parsed)
  }

  function handleWatch() {
    if (!resolved) {
      return
    }
    addWatchedToken({
      address: resolved,
      imageUrl: snapshot.data?.imageUrl,
      name: snapshot.data?.name,
      symbol: snapshot.data?.symbol,
    })
    router.replace('/argus')
  }

  return (
    <ShellUiPage>
      <ShellUiPageHeader
        description="Scan a QR or paste any mint, link or Solana Pay URL. Argus extracts the contract and proves which token it really is."
        icon={<Ionicons color={tintColor} name="scan-outline" size={28} />}
        title="Add a token"
      />

      <ArgusUiConfigAlert />

      <Card className="gap-3 p-4">
        <Input
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(text) => {
            setValue(text)
            setResolved(null)
          }}
          placeholder="Mint address, link or solana: URI"
          value={value}
        />
        <Button isDisabled={!value.trim()} onPress={handleResolve} variant="outline">
          <Ionicons color={tintColor} name="search-outline" size={18} />
          <Button.Label>Resolve contract</Button.Label>
        </Button>
        <Button onPress={() => setScanning(true)} variant="outline">
          <Ionicons color={tintColor} name="qr-code-outline" size={18} />
          <Button.Label>Scan QR code</Button.Label>
        </Button>
      </Card>

      {resolved === null && discovered.length > 0 ? (
        <Card className="p-4">
          <Card.Title className="mb-2 text-lg font-bold">Discover a token</Card.Title>
          <Card.Description className="mb-2 leading-relaxed">
            Fresh and trending Solana pools right now. Tap to inspect before you watch.
          </Card.Description>
          {discovered.map((token) => (
            <Pressable
              accessibilityRole="button"
              key={`${token.source}-${token.address}`}
              onPress={() => {
                setValue(token.address)
                setResolved(token.address)
              }}
            >
              <View className="flex-row items-center gap-3 py-2">
                <Ionicons color={tintColor} name={token.source === 'new' ? 'sparkles-outline' : 'flame-outline'} size={16} />
                <Text className="flex-1 text-sm text-neutral-900 dark:text-white" numberOfLines={1}>
                  {token.name}
                </Text>
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">{formatUsd(token.liquidityUsd)}</Text>
              </View>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {resolved === null && value.trim().length > 0 ? (
        <WalletUiStatusAlert
          description="No valid Solana address found in that input. Check the mint and try again."
          status="danger"
          title="Could not read an address"
        />
      ) : null}

      {resolved ? (
        <Card className="gap-3 p-4">
          <View className="gap-0.5">
            <Card.Title className="text-xl font-bold">
              {snapshot.data?.name ?? 'Token'} {snapshot.data?.symbol ? `(${snapshot.data.symbol})` : ''}
            </Card.Title>
            <Card.Description>{shortenAddress(resolved, 6)}</Card.Description>
          </View>

          {snapshot.isError ? (
            <WalletUiStatusAlert
              description="CoinGecko did not return data for this mint. It may be unindexed, or the request failed. You can still watch it."
              status="danger"
              title="No data returned"
            />
          ) : null}

          <View>
            <ArgusUiSignal
              label="GT Score"
              tone={(snapshot.data?.gtScore ?? 0) >= 70 ? 'good' : (snapshot.data?.gtScore ?? 0) >= 40 ? 'warn' : 'bad'}
              value={snapshot.data?.gtScore !== undefined ? `${snapshot.data.gtScore}` : '—'}
            />
            <ArgusUiSignal
              label="CoinGecko verified"
              tone={snapshot.data?.gtVerified ? 'good' : 'warn'}
              value={snapshot.data?.gtVerified ? 'verified' : 'not verified'}
            />
            <ArgusUiSignal
              hint="Live authority can mint or freeze at will"
              label="Mint authority"
              tone={snapshot.data?.mintAuthority ? 'bad' : 'good'}
              value={snapshot.data?.mintAuthority ? 'live' : 'revoked'}
            />
            <ArgusUiSignal
              label="Freeze authority"
              tone={snapshot.data?.freezeAuthority ? 'bad' : 'good'}
              value={snapshot.data?.freezeAuthority ? 'live' : 'revoked'}
            />
            <ArgusUiSignal label="Liquidity (top pool)" value={formatUsd(snapshot.data?.liquidityUsd)} />
            <ArgusUiSignal label="Price" value={formatUsd(snapshot.data?.priceUsd)} />
          </View>

          <Button onPress={handleWatch}>
            <Ionicons color="#FFFFFF" name="eye-outline" size={18} />
            <Button.Label>Watch this token</Button.Label>
          </Button>

          <Text className="text-xs text-neutral-400 dark:text-neutral-500">
            Argus reports provenance and distribution, not safety. No tool can promise a token is safe.
          </Text>
        </Card>
      ) : null}

      <Modal animationType="slide" onRequestClose={() => setScanning(false)} visible={scanning}>
        <ArgusUiScanner
          onClose={() => setScanning(false)}
          onScanned={(data) => {
            setScanning(false)
            setValue(data)
            setResolved(parseSolanaAddress(data))
          }}
        />
      </Modal>
    </ShellUiPage>
  )
}
