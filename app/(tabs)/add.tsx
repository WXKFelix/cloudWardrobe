import { createThemedStyles } from '@/constants/useTheme';
import { ZoomableImage } from '@/components/ZoomableImage';
import { useEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { ClothingCategory, categoryLabels } from '@/constants/mockData';
import { radius, spacing, typography } from '@/constants/theme';
import { useAppStore } from '@/store/useAppStore';

const categories: ClothingCategory[] = ['top', 'bottom', 'shoes', 'outerwear', 'accessory'];
const colorOptions = [
  { name: '黑', hex: '#2C2C2C' },
  { name: '白', hex: '#F5F5F5' },
  { name: '蓝', hex: '#4A7FBF' },
  { name: '灰', hex: '#9E9E9E' },
  { name: '米', hex: '#D4C4A8' },
  { name: '红', hex: '#BF454B' },
  { name: '绿', hex: '#52836A' },
  { name: '黄', hex: '#D4A737' },
  { name: '棕', hex: '#795548' },
  { name: '紫', hex: '#8566A0' },
  { name: '粉', hex: '#DD8CA7' },
  { name: '橙', hex: '#D87639' },
  { name: '多色', hex: '#77889D' },
];

const unknownColor = { name: '未填写', hex: '#A5ADA9' };
const apiUrl = process.env.EXPO_PUBLIC_TRY_ON_API_URL || 'http://localhost:8787';

function photoDiagnostic(stage: string, error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  const identifier = typeof code === 'string' && /^[A-Z][A-Z0-9_]{1,80}$/.test(code)
    ? code
    : 'UNKNOWN';
  return `${stage} / ${identifier}`;
}

export default function AddScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const addClothing = useAppStore((s) => s.addClothing);
  const cloudUsed = useAppStore((s) => s.clothing.length);
  const cloudQuota = useAppStore((s) => s.cloudQuota);
  const atCapacity = cloudUsed >= cloudQuota;
  const [mode, setMode] = useState<'photo' | 'manual'>('photo');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ClothingCategory>();
  const [color, setColor] = useState<(typeof colorOptions)[number]>();
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset>();
  const imageUri = photo?.uri;
  const [photoError, setPhotoError] = useState('');
  const [isPicking, setIsPicking] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [recognition, setRecognition] = useState<'idle' | 'loading' | 'ready' | 'partial' | 'failed'>('idle');
  const [recognitionError, setRecognitionError] = useState('');
  const recognitionRequest = useRef<AbortController | null>(null);
  const editedFields = useRef(new Set<'name' | 'category' | 'color'>());

  useEffect(() => () => recognitionRequest.current?.abort(), []);

  const recognize = async (asset: ImagePicker.ImagePickerAsset) => {
    recognitionRequest.current?.abort();
    const controller = new AbortController();
    recognitionRequest.current = controller;
    setRecognitionError('');
    setRecognition('loading');
    try {
      const image = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}/recognize-clothing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image }),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok || !result || typeof result !== 'object') {
        const message = response.status === 404
          ? '识别接口不存在，请更新并重启电脑上的后端。'
          : typeof result?.error === 'string'
            ? result.error
            : `识别服务响应异常（HTTP ${response.status}）。`;
        setRecognitionError(message);
        setRecognition('failed');
        return;
      }
      const recognizedCategory = categories.find((option) => option === result.category);
      const recognizedColor = colorOptions.find((option) => option.name === result.color);
      if (typeof result.name === 'string' && !editedFields.current.has('name')) setName(result.name);
      if (recognizedCategory && !editedFields.current.has('category')) setCategory(recognizedCategory);
      if (recognizedColor && !editedFields.current.has('color')) setColor(recognizedColor);
      setRecognition(recognizedCategory && recognizedColor ? 'ready' : 'partial');
    } catch {
      if (!controller.signal.aborted) {
        setRecognitionError('无法连接识别服务，请确认电脑上的后端已启动，且当前设备可以访问。');
        setRecognition('failed');
      }
    }
  };

  const pickPhoto = async (source: 'camera' | 'library') => {
    setPhotoError('');
    setIsPicking(true);
    let stage = source === 'camera' ? 'camera' : 'library';

    try {
      // Web capture must open directly from the user's click.
      if (source === 'camera' && Platform.OS !== 'web') {
        stage = 'camera-permission';
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setPhotoError('请在系统设置中允许使用相机，或从相册选择照片。（camera-permission / DENIED）');
          return;
        }
      }

      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, base64: Platform.OS !== 'web' };
      stage = source === 'camera' ? 'camera-native' : 'library-native';
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) {
        const asset = result.assets[0];
        if (!asset?.uri) {
          setPhotoError('系统选择器未返回照片。（picker-result / MISSING_URI）');
          return;
        }
        editedFields.current.clear();
        setName('');
        setCategory(undefined);
        setColor(undefined);
        setPhoto(asset);
        void recognize(asset);
      }
    } catch (error) {
      const diagnostic = photoDiagnostic(stage, error);
      console.warn('[clothing-photo]', diagnostic);
      const message = source === 'camera' ? '拍照失败，可从相册选择。' : '系统选图或读取照片失败，请重试。';
      setPhotoError(`${message}（${diagnostic}）`);
    } finally {
      setIsPicking(false);
    }
  };

  const handleSave = () => {
    const savedImageUri = mode === 'photo'
      ? photo?.base64 ? `data:image/jpeg;base64,${photo.base64}` : imageUri
      : undefined;
    if (atCapacity || !category || (mode === 'photo' && !savedImageUri)) return;
    const selectedColor = color ?? unknownColor;
    const clothingName = name.trim() || (savedImageUri ? categoryLabels[category] : '');
    if (!clothingName) return;
    const emojiMap: Record<ClothingCategory, string> = {
      top: '👔',
      bottom: '👖',
      shoes: '👟',
      outerwear: '🧥',
      accessory: '👜',
    };
    recognitionRequest.current?.abort();
    addClothing({
      name: clothingName,
      imageUri: savedImageUri,
      category,
      color: selectedColor.name,
      colorHex: selectedColor.hex,
      season: '四季',
      occasion: '日常',
      emoji: emojiMap[category],
    });
    setShowSuccess(true);
    setName('');
    setPhoto(undefined);
    setCategory(undefined);
    setColor(undefined);
    setRecognition('idle');
    editedFields.current.clear();
    setPhotoError('');
  };

  const resetAndGoWardrobe = () => {
    setShowSuccess(false);
    router.push('/(tabs)/wardrobe');
  };

  return (
    <ScreenContainer>
      <Text style={styles.title}>录入衣物</Text>
      <Text style={styles.subtitle}>
        云空间 {cloudUsed}/{cloudQuota} 件
      </Text>

      <View style={styles.modeSwitch}>
        <Pressable
          onPress={() => setMode('photo')}
          style={[styles.modeBtn, mode === 'photo' && styles.modeBtnActive]}
        >
          <Text style={[styles.modeText, mode === 'photo' && styles.modeTextActive]}>📸 照片录入</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            if (recognition === 'loading') {
              recognitionRequest.current?.abort();
              setRecognition('idle');
            }
            setMode('manual');
          }}
          style={[styles.modeBtn, mode === 'manual' && styles.modeBtnActive]}
        >
          <Text style={[styles.modeText, mode === 'manual' && styles.modeTextActive]}>✏️ 手动添加</Text>
        </Pressable>
      </View>

      {mode === 'photo' ? (
        <Card style={styles.photoCard}>
          {imageUri ? (
            <ZoomableImage uri={imageUri} style={styles.photo} resizeMode="contain" label="衣物照片" onError={() => setPhotoError('已收到照片，预览加载失败。（preview / IMAGE_LOAD_FAILED）')} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="拍摄衣物照片"
              disabled={isPicking}
              onPress={() => void pickPhoto('camera')}
              style={styles.photoArea}
            >
              <Text style={styles.cameraIcon}>📷</Text>
              <Text style={styles.photoHint}>点击拍照，拍下衣物完整正面</Text>
            </Pressable>
          )}
          <View style={styles.photoActions}>
            <Button
              title={imageUri ? '从相册更换' : '从相册选择'}
              onPress={() => void pickPhoto('library')}
              disabled={isPicking}
              variant="outline"
              style={styles.photoButton}
            />
            {imageUri ? (
              <Button
                title="重拍"
                onPress={() => void pickPhoto('camera')}
                disabled={isPicking}
                style={styles.photoButton}
              />
            ) : null}
          </View>
          <Text style={styles.photoHint}>
            {recognition === 'loading' ? '正在识别衣物，可以先手动填写。'
              : recognition === 'ready' ? '已识别，可直接保存或调整。'
              : recognition === 'partial' ? '部分信息未识别，可手动补充。'
              : recognition === 'failed' ? `${recognitionError} 可手动填写或重试。`
              : '选图后自动识别衣物信息。'}
          </Text>
          {photo && (recognition === 'failed' || recognition === 'partial' || recognition === 'idle') ? (
            <Button title="识别衣物" variant="ghost" disabled={isPicking} onPress={() => void recognize(photo)} />
          ) : null}
          {photoError ? <Text accessibilityLiveRegion="polite" style={styles.photoError}>{photoError}</Text> : null}
        </Card>
      ) : null}

      <Input label={mode === 'photo' ? '衣物名称（选填）' : '衣物名称'} value={name} onChangeText={(value) => { editedFields.current.add('name'); setName(value); }} placeholder="例如：蓝色条纹衬衫" />

      <Text style={styles.fieldLabel}>类别</Text>
      <View style={styles.chips}>
        {categories.map((cat) => (
          <Pressable
            key={cat}
            onPress={() => { editedFields.current.add('category'); setCategory(cat); }}
            style={[styles.chip, category === cat && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
              {categoryLabels[cat]}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>颜色（选填）</Text>
      <View style={styles.chips}>
        {colorOptions.map((c) => (
          <Pressable
            key={c.name}
            onPress={() => { editedFields.current.add('color'); setColor(c); }}
            style={[styles.colorChip, color?.name === c.name && styles.colorChipActive]}
          >
            <View style={[styles.colorDot, { backgroundColor: c.hex }]} />
            <Text style={styles.chipText}>{c.name}</Text>
          </Pressable>
        ))}
      </View>

      <Button
        title="保存到衣橱"
        onPress={handleSave}
        disabled={atCapacity || isPicking || !category || (mode === 'photo' ? !imageUri : !name.trim())}
        style={{ marginTop: spacing.lg }}
      />

      {atCapacity ? (
        <Button title="容量已满，查看扩容" variant="outline" onPress={() => router.push('/profile/cloud-storage')} />
      ) : null}

      <ModalSheet
        visible={showSuccess}
        title="✅ 录入成功"
        message="衣物已添加到当前设备的衣橱。"
        primaryAction={{ label: '查看衣橱', onPress: resetAndGoWardrobe }}
        secondaryAction={{
          label: '继续录入',
          onPress: () => setShowSuccess(false),
        }}
        onClose={() => setShowSuccess(false)}
      />
    </ScreenContainer>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  title: { ...typography.title, color: colors.text, marginTop: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.lg },
  modeSwitch: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  modeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  modeBtnActive: { borderColor: colors.tech, backgroundColor: colors.ecoMuted },
  modeText: { ...typography.label, color: colors.textSecondary },
  modeTextActive: { color: colors.primary },
  photoCard: { marginBottom: spacing.md },
  photoArea: {
    height: 180,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  cameraIcon: { fontSize: 40 },
  photo: { width: '100%', height: 240, backgroundColor: colors.surfaceMuted, borderRadius: radius.md },
  photoActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  photoButton: { flex: 1 },
  photoHint: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm },
  photoError: { ...typography.caption, color: colors.text, marginTop: spacing.sm },
  fieldLabel: { ...typography.label, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textSecondary },
  chipTextActive: { color: colors.onPrimary, fontWeight: '600' },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  colorChipActive: { borderColor: colors.primary, borderWidth: 2 },
  colorDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
}));
