import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image, type ImageProps, Modal, PanResponder, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ZoomableImageProps extends ImageProps {
  uri: string;
  label: string;
}

export function ZoomableImage({ uri, label, style, ...imageProps }: ZoomableImageProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable style={style} accessibilityRole="button" accessibilityLabel={`放大查看${label}`} onPress={() => setOpen(true)}>
        <Image {...imageProps} source={{ uri }} style={styles.thumbnail} accessible={false} />
        <View pointerEvents="none" style={styles.zoomIcon}>
          <Ionicons name="expand-outline" size={14} color="#fff" />
        </View>
      </Pressable>
      {open ? <ImageViewer key={uri} uri={uri} label={label} close={() => setOpen(false)} /> : null}
    </>
  );
}

const center = { x: 0, y: 0 };

function ImageViewer({ uri, label, close }: { uri: string; label: string; close: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState(center);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [image, setImage] = useState({ width: 1, height: 1 });
  const origin = useRef(center);
  const current = useRef(center);

  useEffect(() => {
    let active = true;
    Image.getSize(uri, (width, height) => {
      if (active && width && height) setImage({ width, height });
    }, () => {});
    return () => { active = false; };
  }, [uri]);

  const fit = Math.min(viewport.width / image.width, viewport.height / image.height);
  const width = image.width * fit * zoom;
  const height = image.height * fit * zoom;
  const maxX = Math.max(0, (width - viewport.width) / 2);
  const maxY = Math.max(0, (height - viewport.height) / 2);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      (maxX > 0 || maxY > 0) && Math.abs(gesture.dx) + Math.abs(gesture.dy) > 4,
    onPanResponderGrant: () => { origin.current = current.current; },
    onPanResponderMove: (_, gesture) => {
      const next = {
        x: Math.max(-maxX, Math.min(maxX, origin.current.x + gesture.dx)),
        y: Math.max(-maxY, Math.min(maxY, origin.current.y + gesture.dy)),
      };
      current.current = next;
      setPosition(next);
    },
  }), [maxX, maxY]);

  const resetPosition = () => {
    current.current = center;
    setPosition(center);
  };

  const changeZoom = (value: number) => {
    resetPosition();
    setZoom(value);
  };

  return (
    <Modal visible animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.viewer} accessibilityViewIsModal>
        <View style={styles.toolbar}>
          <Text style={styles.label} numberOfLines={1}>{label}</Text>
          <ViewerButton label="关闭" onPress={close} />
        </View>
        <View style={styles.viewport} {...pan.panHandlers} onLayout={({ nativeEvent }) => {
          const { width, height } = nativeEvent.layout;
          resetPosition();
          setViewport({ width, height });
        }}>
          <Image source={{ uri }} accessibilityLabel={label} resizeMode="contain" style={{
            width, height, flexShrink: 0, transform: [{ translateX: position.x }, { translateY: position.y }],
          }} />
        </View>
        <View style={styles.controls}>
          <ViewerButton label="缩小" onPress={() => changeZoom(zoom / 2)} disabled={zoom === 1} />
          <ViewerButton label={`${zoom}×`} accessibilityLabel="恢复原始比例" onPress={() => changeZoom(1)} />
          <ViewerButton label="放大" onPress={() => changeZoom(zoom * 2)} disabled={zoom === 4} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function ViewerButton({ label, accessibilityLabel, onPress, disabled = false }: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thumbnail: { width: '100%', height: '100%', borderRadius: 8 },
  zoomIcon: { position: 'absolute', right: 6, bottom: 6, padding: 4, borderRadius: 6, backgroundColor: '#171D1BBF' },
  viewer: { flex: 1, backgroundColor: '#171D1B' },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  label: { color: '#fff', fontSize: 16, fontWeight: '600', flex: 1, marginRight: 8 },
  viewport: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: 12, padding: 12 },
  button: { minHeight: 44, minWidth: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, backgroundColor: '#35433E', borderRadius: 10 },
  disabled: { opacity: 0.4 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
