import { createThemedStyles } from '@/constants/useTheme';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { feedbackCategories } from '@/constants/mockData';
import { radius, spacing, typography } from '@/constants/theme';

const apiUrl = process.env.EXPO_PUBLIC_TRY_ON_API_URL || 'http://localhost:8787';

export default function FeedbackScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const [category, setCategory] = useState(feedbackCategories[0]);
  const [content, setContent] = useState('');
  const [contact, setContact] = useState('');
  const [image, setImage] = useState<string>();
  const [receipt, setReceipt] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const pickAttachment = async () => {
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], base64: Platform.OS !== 'web', quality: 0.8,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        setImage(asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri);
      }
    } catch {
      setError('无法读取截图，可以继续提交文字反馈。');
    }
  };

  const handleSubmit = async () => {
    if (content.trim().length < 10) {
      setError('反馈内容至少 10 个字');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, content, contact, image }),
      });
      const result = await response.json();
      if (!response.ok || typeof result.id !== 'string') {
        setError(response.status === 404 ? '请更新并重启后端后再提交。' : result.error || '反馈提交失败，请重试。');
        return;
      }
      setReceipt(result.id);
      setContent('');
      setContact('');
      setImage(undefined);
    } catch {
      setError('无法连接反馈服务，填写的内容已保留。');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <ScreenHeader title="意见反馈" onBack={() => router.back()} />

      <Text style={styles.label}>反馈类型</Text>
      <View style={styles.chips}>
        {feedbackCategories.map((cat) => (
          <Pressable
            key={cat}
            onPress={() => setCategory(cat)}
            style={[styles.chip, category === cat && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>{cat}</Text>
          </Pressable>
        ))}
      </View>

      <Input
        label="反馈内容"
        value={content}
        onChangeText={setContent}
        placeholder="请描述你的问题或建议（至少 10 字）"
        maxLength={2000}
        multiline
        numberOfLines={5}
        style={styles.textarea}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Input
        label="联系方式（选填）"
        value={contact}
        maxLength={128}
        onChangeText={setContact}
        placeholder="手机号或邮箱，方便我们回复"
        style={{ marginTop: spacing.md }}
      />

      <Pressable disabled={isSubmitting} onPress={() => void pickAttachment()} style={styles.attachBtn}>
        <Text style={styles.attachIcon}>📎</Text>
        <Text style={styles.attachText}>
          {image ? '更换截图' : '添加截图'}
        </Text>
      </Pressable>

      {image ? (
        <>
          <Image source={{ uri: image }} resizeMode="contain" style={{ width: '100%', height: 120 }} accessibilityLabel="反馈截图" />
          <Button title="移除截图" variant="ghost" disabled={isSubmitting} onPress={() => setImage(undefined)} />
        </>
      ) : null}
      <Button title={isSubmitting ? '提交中…' : '提交反馈'} disabled={isSubmitting} onPress={() => void handleSubmit()} style={{ marginTop: spacing.lg }} />

      <ModalSheet
        visible={Boolean(receipt)}
        title="反馈已接收"
        message={`记录编号：${receipt}`}
        primaryAction={{ label: '返回', onPress: () => { setReceipt(''); router.back(); } }}
        onClose={() => setReceipt('')}
      />
    </ScreenContainer>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  label: { ...typography.label, color: colors.text, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textSecondary },
  chipTextActive: { color: colors.onPrimary },
  textarea: { minHeight: 120, textAlignVertical: 'top' },
  error: { ...typography.caption, color: colors.error, marginTop: spacing.xs },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  attachIcon: { fontSize: 20 },
  attachText: { ...typography.body, color: colors.textSecondary },
}));
