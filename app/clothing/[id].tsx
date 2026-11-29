import { createThemedStyles } from '@/constants/useTheme';
import { ZoomableImage } from '@/components/ZoomableImage';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ClothingTryOn } from '@/components/ClothingTryOn';
import { ScreenContainer } from '@/components/ScreenContainer';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { Card } from '@/components/ui/Card';
import { categoryLabels } from '@/constants/mockData';
import { radius, spacing, typography } from '@/constants/theme';
import { daysSinceWorn, useAppStore } from '@/store/useAppStore';

export default function ClothingDetailScreen() {
  const { styles } = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const item = useAppStore((s) => s.clothing.find((c) => c.id === id));

  const updateClothing = useAppStore((s) => s.updateClothing);
  const removeClothing = useAppStore((s) => s.removeClothing);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!item) {
    return (
      <ScreenContainer>
        <Text>衣物不存在</Text>
        <Button title="返回" onPress={() => router.back()} />
      </ScreenContainer>
    );
  }

  const daysSinceLastWear = daysSinceWorn(item.lastWornAt);
  const rows = [
    { label: '类别', value: categoryLabels[item.category] },
    { label: '颜色', value: item.color },
    { label: '状态', value: { normal: '可穿', washing: '待清洗', in_storage: '在库' }[item.status] },
    { label: '季节', value: item.season },
    { label: '场合', value: item.occasion },
    { label: '穿着次数', value: `${item.wearCount} 次` },
    {
      label: '上次穿着',
      value:
        daysSinceLastWear < 0
          ? '尚未穿着'
          : daysSinceLastWear === 0
            ? '今天'
            : `${daysSinceLastWear} 天前`,
    },
  ];

  return (
    <ScreenContainer>
      <ScreenHeader title="衣物详情" onBack={() => router.back()} />

      <View style={[styles.hero, item.imageUri && styles.photoHero, { backgroundColor: item.colorHex + '33' }]}>
        {item.imageUri ? (
          <ZoomableImage
            uri={item.imageUri}
            style={styles.photo}
            resizeMode="contain"
            label={item.name}
          />
        ) : (
          <Text style={styles.emoji}>{item.emoji}</Text>
        )}
      </View>
      <Text style={styles.name}>{item.name}</Text>

      <Card style={styles.infoCard}>
        {rows.map((row) => (
          <View key={row.label} style={styles.row}>
            <Text style={styles.rowLabel}>{row.label}</Text>
            <Text style={styles.rowValue}>{row.value}</Text>
          </View>
        ))}
      </Card>

      {item.category === 'top' && item.imageUri ? (
        <ClothingTryOn key={item.id} garments={[{ category: 'top', image: item.tryOnImageUri ?? item.imageUri, name: item.name }]} />
      ) : null}

      <View style={styles.actions}>
        <Button title="编辑衣物名称" onPress={() => { setName(item.name); setEditing(true); }} variant="outline" />
        {item.status !== 'in_storage' ? (
          <Button
            title={item.status === 'washing' ? '标记已清洗' : '标记待清洗'}
            onPress={() => updateClothing(item.id, { status: item.status === 'washing' ? 'normal' : 'washing' })}
            variant="outline"
          />
        ) : null}
        <Button title="移出衣橱" onPress={() => setConfirmDelete(true)} variant="ghost" />
      </View>
      <ModalSheet
        visible={editing}
        title="编辑衣物名称"
        onClose={() => setEditing(false)}
        secondaryAction={{ label: '取消', onPress: () => setEditing(false) }}
      >
        <Input label="衣物名称" value={name} onChangeText={setName} maxLength={80} />
        <Button title="保存名称" disabled={!name.trim()} onPress={() => {
          updateClothing(item.id, { name: name.trim() });
          setEditing(false);
        }} />
      </ModalSheet>
      <ModalSheet
        visible={confirmDelete}
        title="移出衣橱？"
        message={`「${item.name}」将从此设备的衣橱和搭配候选中移除。`}
        onClose={() => setConfirmDelete(false)}
        secondaryAction={{ label: '取消', onPress: () => setConfirmDelete(false) }}
        primaryAction={{ label: '确认移除', onPress: () => {
          setConfirmDelete(false);
          removeClothing(item.id);
          router.replace('/(tabs)/wardrobe');
        } }}
      />
    </ScreenContainer>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  hero: {
    height: 200,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  photoHero: { height: 280 },
  photo: { width: '100%', height: '100%', borderRadius: radius.xl },
  emoji: { fontSize: 80 },
  name: { ...typography.subtitle, color: colors.text, marginBottom: spacing.md },
  infoCard: { gap: spacing.sm, marginBottom: spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.label, color: colors.text },
  actions: { gap: spacing.sm },
}));
