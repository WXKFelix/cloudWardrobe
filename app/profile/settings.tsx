import { createThemedStyles } from '@/constants/useTheme';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { Card } from '@/components/ui/Card';
import { radius, spacing, typography } from '@/constants/theme';
import { useAppStore } from '@/store/useAppStore';

export default function SettingsScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const [info, setInfo] = useState<'terms' | 'privacy'>();
  const { settings, updateSettings } = useAppStore();

  return (
    <ScreenContainer>
      <ScreenHeader title="设置" onBack={() => router.back()} />

      <Text style={styles.sectionTitle}>通知设置</Text>
      <Card style={styles.card}>
        <SettingRow
          label="穿搭提醒"
          desc="每日推荐与打卡提醒"
          value={settings.notifyOutfit}
          onChange={(v) => updateSettings({ notifyOutfit: v })}
        />
        <SettingRow
          label="活动推广"
          desc="优惠福利与会员活动"
          value={settings.notifyPromo}
          onChange={(v) => updateSettings({ notifyPromo: v })}
        />
        <SettingRow
          label="订单通知"
          desc="物流状态与取衣提醒"
          value={settings.notifyOrder}
          onChange={(v) => updateSettings({ notifyOrder: v })}
          last
        />
      </Card>

      <Text style={styles.sectionTitle}>隐私设置</Text>
      <Card style={styles.card}>
        <SettingRow
          label="穿搭分享"
          desc="允许好友查看我的穿搭"
          value={settings.privacyShare}
          onChange={(v) => updateSettings({ privacyShare: v })}
          last
        />
      </Card>

      <Text style={styles.sectionTitle}>外观</Text>
      <Card style={styles.card}>
        <SettingRow
          label="深色模式"
          desc="使用深色外观"
          value={settings.darkMode}
          onChange={(v) => updateSettings({ darkMode: v })}
          last
        />
      </Card>

      <Text style={styles.sectionTitle}>关于</Text>
      <Card style={styles.card}>
        <InfoRow label="当前版本" value="v1.0.0 原型" />
        <InfoRow label="使用说明" value="查看 ›" onPress={() => setInfo('terms')} />
        <InfoRow label="照片与数据" value="查看 ›" onPress={() => setInfo('privacy')} last />
      </Card>
      <ModalSheet
        visible={Boolean(info)}
        title={info === 'privacy' ? '照片与数据' : '使用说明'}
        message={info === 'privacy'
          ? '衣橱、头像和打卡保存在当前设备。照片识别和试穿时，相关照片会发送至阿里云百炼处理。'
          : '云衣柜当前用于本机体验。请使用本人或已获授权的照片。试穿预览由 AI 生成，仅供搭配参考。'}
        primaryAction={{ label: '关闭', onPress: () => setInfo(undefined) }}
        onClose={() => setInfo(undefined)}
      />
    </ScreenContainer>
  );
}

function SettingRow({
  label,
  desc,
  value,
  onChange,
  last,
}: {
  label: string;
  desc: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const { colors, styles } = useStyles();
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowDesc}>{desc}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.primaryLight }}
        thumbColor={value ? colors.primary : '#f4f3f4'}
      />
    </View>
  );
}

function InfoRow({
  label,
  value,
  onPress,
  last,
}: {
  label: string;
  value: string;
  onPress?: () => void;
  last?: boolean;
}) {
  const { styles } = useStyles();
  const content = (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );

  if (onPress) {
    return <Pressable onPress={onPress}>{content}</Pressable>;
  }
  return content;
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  sectionTitle: {
    ...typography.label,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  card: { padding: 0, overflow: 'hidden', marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { flex: 1, marginRight: spacing.md },
  rowLabel: { ...typography.label, color: colors.text },
  rowDesc: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  infoValue: { ...typography.body, color: colors.textMuted },
}));
