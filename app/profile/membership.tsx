import { createThemedStyles } from '@/constants/useTheme';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { membershipBenefits } from '@/constants/mockData';
import { radius, spacing, typography } from '@/constants/theme';
import { useAppStore } from '@/store/useAppStore';

const levelLabels = { free: '免费版', standard: '标准版', premium: '尊享版' };

export default function MembershipScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const { membershipLevel, points, pointHistory, redeemQuota } = useAppStore();
  const [showRedeem, setShowRedeem] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState('');

  const handleRedeem = () => {
    setRedeemMsg(redeemQuota() ? '已增加 10 件衣橱容量' : '积分不足，每日首次穿搭打卡可获得 10 积分。');
    setShowRedeem(true);
  };

  return (
    <ScreenContainer>
      <ScreenHeader title="会员中心" onBack={() => router.back()} />

      <Card style={styles.levelCard}>
        <Text style={styles.levelBadge}>{levelLabels[membershipLevel]}</Text>
        <Text style={styles.points}>{points} 积分</Text>
        <Text style={styles.pointsHint}>每日首次穿搭打卡可获得 10 积分</Text>
      </Card>

      <Text style={styles.sectionTitle}>会员权益</Text>
      {membershipBenefits.map((b) => (
        <View key={b.title} style={styles.benefitRow}>
          <Text style={styles.benefitIcon}>{b.icon}</Text>
          <View style={styles.benefitText}>
            <Text style={styles.benefitTitle}>{b.title}</Text>
            <Text style={styles.benefitDesc}>{b.desc}</Text>
          </View>
        </View>
      ))}

      <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>积分兑换</Text>
      <Card style={styles.redeemCard}>
        <Text style={styles.redeemTitle}>云空间 +10 件</Text>
        <Text style={styles.redeemCost}>200 积分</Text>
        <Button title="立即兑换" onPress={handleRedeem} variant="outline" />
      </Card>
      <Text style={styles.sectionTitle}>积分明细</Text>
      {pointHistory.length ? pointHistory.map((entry, index) => (
        <Card key={`${entry.date}-${index}`} style={styles.redeemCard}>
          <Text style={styles.redeemTitle}>{entry.reason}</Text>
          <Text style={styles.redeemCost}>{entry.date} · {entry.change > 0 ? '+' : ''}{entry.change}</Text>
        </Card>
      )) : <Text style={styles.pointsHint}>暂无积分记录</Text>}

      <ModalSheet
        visible={showRedeem}
        title={redeemMsg.startsWith('已增加') ? '✅ 兑换成功' : '提示'}
        message={redeemMsg}
        primaryAction={{ label: '知道了', onPress: () => setShowRedeem(false) }}
        onClose={() => setShowRedeem(false)}
      />
    </ScreenContainer>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  levelCard: { alignItems: 'center', marginBottom: spacing.lg },
  levelBadge: {
    ...typography.caption,
    color: colors.accent,
    backgroundColor: colors.accentLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginBottom: spacing.sm,
  },
  points: { ...typography.hero, color: colors.primary },
  pointsHint: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  sectionTitle: { ...typography.label, color: colors.text, marginBottom: spacing.sm },
  benefitRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  benefitIcon: { fontSize: 24 },
  benefitText: { flex: 1 },
  benefitTitle: { ...typography.label, color: colors.text },
  benefitDesc: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  redeemCard: { marginBottom: spacing.sm, gap: spacing.sm },
  redeemTitle: { ...typography.label, color: colors.text },
  redeemCost: { ...typography.caption, color: colors.primary },
}));
