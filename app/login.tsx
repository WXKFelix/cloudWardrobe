import { createThemedStyles } from '@/constants/useTheme';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAppStore } from '@/store/useAppStore';
import { spacing, typography } from '@/constants/theme';

export default function LoginScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const login = useAppStore((s) => s.login);
  const [username, setUsername] = useState('demo');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState('');

  const handleLogin = () => {
    if (!username.trim() || !password.trim()) {
      setError('请输入账号和密码');
      return;
    }
    login(username.trim());
    router.replace('/');
  };

  return (
    <ScreenContainer>
      <BackButton onPress={() => router.back()} style={styles.back} />

      <Text style={styles.title}>欢迎回来</Text>
      <Text style={styles.subtitle}>本机体验 · 衣橱数据保存在当前设备</Text>

      <Input
        label="账号名称"
        value={username}
        onChangeText={setUsername}
        placeholder="请输入账号"
        autoCapitalize="none"
      />
      <PasswordInput
        label="密码"
        value={password}
        onChangeText={setPassword}
        placeholder="请输入密码"
        style={{ marginTop: spacing.md }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button title="登录" onPress={handleLogin} style={{ marginTop: spacing.lg }} />

      <Pressable onPress={() => router.push('/register')} style={styles.linkWrap}>
        <Text style={styles.link}>还没有账号？立即注册</Text>
      </Pressable>

    </ScreenContainer>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  back: { marginBottom: spacing.lg },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.xs },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  error: { ...typography.caption, color: colors.error, marginTop: spacing.sm },
  linkWrap: { marginTop: spacing.lg, alignItems: 'center' },
  link: { ...typography.body, color: colors.primary },
}));
