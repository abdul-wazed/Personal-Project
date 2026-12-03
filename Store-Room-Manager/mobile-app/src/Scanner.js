import React, { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { C } from './ui';

const TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'itf14', 'qr', 'datamatrix'];

// Live camera scanner that sits in the corner of every screen while the app is open.
// onScan(code) must return true when the code was recognised, false otherwise.
export default function Scanner({ onScan, paused, bottom = 80 }) {
  const [perm, requestPerm] = useCameraPermissions();
  const [big, setBig] = useState(false);
  const [flash, setFlash] = useState(null);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const last = useRef({ code: '', t: 0 });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setActive(st === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (perm && !perm.granted && perm.canAskAgain) requestPerm();
  }, [perm, requestPerm]);

  if (!perm) return null;
  if (!perm.granted) {
    return (
      <Pressable style={[st.box, st.ask, { bottom }]}
        onPress={() => (perm.canAskAgain ? requestPerm() : Linking.openSettings())}>
        <Text style={st.askT}>Tap to allow the camera for scanning</Text>
      </Pressable>
    );
  }

  const handle = ({ data }) => {
    const now = Date.now();
    // The same barcode held in front of the camera counts once.
    // Move it away for a moment and scan again to add one more.
    if (data === last.current.code && now - last.current.t < 1500) { last.current.t = now; return; }
    last.current = { code: data, t: now };
    const ok = onScan(String(data));
    try {
      Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    } catch (e) { /* haptics not available */ }
    setFlash(ok ? 'ok' : 'bad');
    setTimeout(() => setFlash(null), 600);
  };

  return (
    <View style={[st.box, big && st.big, { bottom },
      flash && { borderColor: flash === 'ok' ? '#4cc274' : C.red, borderWidth: 4 }]}>
      {active && !paused ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: TYPES }}
          onBarcodeScanned={handle}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#222' }]} />
      )}
      <View pointerEvents="none" style={st.aim} />
      <Pressable onPress={() => setBig((b) => !b)} style={st.bar} accessibilityLabel="Make scanner bigger or smaller">
        <View style={st.led} />
        <Text style={st.barT}>{big ? 'Smaller' : 'Scanner'}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  box: {
    position: 'absolute', right: 10, width: 130, height: 150, borderRadius: 14, overflow: 'hidden',
    backgroundColor: '#000', borderWidth: 2, borderColor: C.dark, elevation: 8, zIndex: 50,
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
  },
  big: { width: 260, height: 300 },
  ask: { alignItems: 'center', justifyContent: 'center', padding: 10, backgroundColor: C.dark },
  askT: { color: '#fff', textAlign: 'center', fontWeight: '600' },
  aim: { position: 'absolute', left: '15%', right: '15%', top: '40%', height: 2, backgroundColor: C.red, opacity: 0.8 },
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: 30, backgroundColor: 'rgba(0,0,0,0.65)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  led: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4cc274' },
  barT: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
