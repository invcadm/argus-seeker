import Ionicons from '@expo/vector-icons/Ionicons'
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import { Button } from 'heroui-native/button'
import { Text, View } from 'react-native'

/**
 * Full-screen QR scanner. Returns the raw scanned string; the caller parses a
 * Solana address out of it (QR payloads are often Solana Pay URIs or links).
 */
export function ArgusUiScanner({ onClose, onScanned }: { onClose: () => void; onScanned: (data: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions()

  function handleScan(result: BarcodeScanningResult) {
    if (result.data) {
      onScanned(result.data)
    }
  }

  return (
    <View className="flex-1 bg-black">
      {permission?.granted ? (
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          facing="back"
          onBarcodeScanned={handleScan}
          style={{ flex: 1 }}
        />
      ) : (
        <View className="flex-1 items-center justify-center gap-4 px-8">
          <Ionicons color="#FFFFFF" name="camera-outline" size={48} />
          <Text className="text-center text-base text-white">
            Argus needs the camera to scan token QR codes.
          </Text>
          <Button onPress={() => void requestPermission()}>Allow camera</Button>
        </View>
      )}

      <View className="absolute inset-x-0 bottom-0 items-center gap-3 p-6">
        <Text className="text-center text-sm text-white/80">Point at a token QR code</Text>
        <Button onPress={onClose} variant="outline">
          <Text className="text-white">Close</Text>
        </Button>
      </View>
    </View>
  )
}
