import { createThemedStyles } from '@/constants/useTheme';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { cloudPlans } from '@/constants/mockData';
import { radius, spacing, typography } from '@/constants/theme';
import { getWardrobeOverview, useAppStore } from '@/store/useAppStore';

export default function CloudStorageScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const { cloudQuota, membershipLevel, clothing } = useAppStore();
  const cloudUsed = clothing.length;
  const quotaPercent = Math.min(100, Math.round((cloudUsed / cloudQuota) * 100));
  const stats = getWardrobeOverview(clothing);
  const currentPlan = cloudPlans.find((p) => p.id === membershipLevel) ?? cloudPlans[0];

  return (
    <ScreenContainer>
      <ScreenHeader title="云空间管理" onBack={() => router.back()} />

      <Card style={styles.usageCard}>
        <Text style={styles.usageTitle}>当前用量</Text>
        <Text style={styles.usageCount}>
          {cloudUsed} <Text style={styles.usageTotal}>/ {cloudQuota} 件</Text>
        </Text>
        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${quotaPercent}%` }]} />
        </View>
        <Text style={styles.hint}>
          {quotaPercent >= 80 ? '空间即将用完，建议扩容' : `当前方案：${currentPlan.name}`}
        </Text>
      </Card>

      <Text style={styles.sectionTitle}>分类占用</Text>
      <View style={styles.categoryGrid}>
        {stats.categories.map((cat) => (
          <View key={cat.key} style={styles.categoryItem}>
            <Text style={styles.catCount}>{cat.count}</Text>
            <Text style={styles.catLabel}>{cat.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>衣橱容量</Text>
      <Card style={styles.planCard}>
        <Text style={styles.planName}>积分扩容</Text>
        <Text style={styles.planDesc}>200 积分可增加 10 件衣物额度。</Text>
        <Button title="去会员中心兑换" onPress={() => router.push('/profile/membership')} />
      </Card>
    </ScreenContainer>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  usageCard: { marginBottom: spacing.lg },
  usageTitle: { ...typography.label, color: colors.textSecondary },
  usageCount: { ...typography.hero, color: colors.primary, marginVertical: spacing.sm },
  usageTotal: { ...typography.subtitle, color: colors.textMuted },
  progressBg: {
    height: 10,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.primary },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
  sectionTitle: { ...typography.label, color: colors.text, marginBottom: spacing.sm },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  categoryItem: {
    width: '22%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  catCount: { ...typography.subtitle, color: colors.primary },
  catLabel: { ...typography.caption, color: colors.textSecondary },
  planCard: { marginBottom: spacing.sm, gap: spacing.sm },
  planName: { ...typography.subtitle, color: colors.text },
  planDesc: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
}));
