import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createThemedStyles } from '@/constants/useTheme';
import { radius, spacing, typography } from '@/constants/theme';
import { fetchForecast, weatherCities, type Forecast, type WeatherCity } from '@/store/weather';

export function useHomeForecast(cityName: WeatherCity['name'] | null) {
  const [day, setDay] = useState(shanghaiDay);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ city: string; day: string; forecast?: Forecast }>();

  useEffect(() => {
    const timer = setInterval(() => setDay(shanghaiDay()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const city = weatherCities.find(({ name }) => name === cityName);
    if (!city) return;

    const refresh = setTimeout(() => setAttempt((n) => n + 1), 15 * 60_000);
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetchForecast(city, controller.signal)
      .then((forecast) => {
        if (active) setResult({ city: city.name, day, forecast: forecast.day === day ? forecast : undefined });
      })
      .catch(() => {
        if (active) setResult({ city: city.name, day });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      clearTimeout(refresh);
      controller.abort();
    };
  }, [cityName, day, attempt]);

  const current = result?.city === cityName && result.day === day ? result : undefined;
  return { forecast: current?.forecast, failed: !!current && !current.forecast, retry: () => { setResult(undefined); setAttempt((n) => n + 1); } };
}

function shanghaiDay() {
  return new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
}

export function WeatherPicker({
  cityName, onSelect, forecast, failed, retry,
}: {
  cityName: WeatherCity['name'] | null;
  onSelect: (city: WeatherCity['name']) => void;
} & ReturnType<typeof useHomeForecast>) {
  const { colors, styles } = useStyles();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const cities = weatherCities.filter(({ name }) => name.includes(query.trim()));
  const summary = forecast
    ? `今日 ${Math.round(forecast.low)}～${Math.round(forecast.high)}°C${forecast.rainChance === null ? '' : ` · 全天最高降水概率 ${forecast.rainChance}%`}`
    : failed ? '天气暂不可用' : '正在获取天气…';

  return (
    <View style={styles.container}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => {
        setOpen(!open);
        setQuery('');
      }} style={styles.badge}>
        <View style={styles.icon}>
          <Ionicons name="partly-sunny-outline" size={22} color={colors.primary} />
        </View>
        <View style={styles.details}>
          <Text style={styles.title}>
            {cityName ?? '选择城市，查看天气穿搭'}
            {forecast?.currentTemp != null ? `  ·  当前 ${Math.round(forecast.currentTemp)}°C` : ''}
          </Text>
          {cityName && <Text style={styles.label}>{summary}</Text>}
          {forecast && (
            <Text style={styles.source}>
              Open-Meteo{forecast.currentTemp != null ? ` · ${forecast.currentTime} 气温估计` : ''}
            </Text>
          )}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
      </Pressable>
      {failed && (
        <Pressable accessibilityRole="button" onPress={retry} style={styles.action}>
          <Text style={styles.actionText}>重试天气</Text>
        </Pressable>
      )}
      {open && (
        <View style={styles.panel}>
          <TextInput accessibilityLabel="搜索城市" placeholder="搜索已支持的城市" placeholderTextColor={colors.textSecondary}
            value={query} onChangeText={setQuery} style={styles.input} />
          <View style={styles.cities}>
            {cities.map(({ name }) => (
              <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: name === cityName }}
                style={[styles.action, name === cityName && styles.selected]} onPress={() => {
                  if (name !== cityName) onSelect(name);
                  setOpen(false);
                }}>
                <Text style={styles.actionText}>{name}</Text>
              </Pressable>
            ))}
            {!cities.length && <Text style={styles.label}>暂未支持该城市，可以选择邻近城市。</Text>}
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  container: { marginBottom: spacing.md },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: radius.lg, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.borderLight,
  },
  icon: {
    width: 38, height: 38, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.ecoMuted, borderRadius: radius.md,
  },
  details: { flex: 1, gap: 2 },
  title: { ...typography.label, color: colors.text },
  label: { ...typography.caption, color: colors.textSecondary },
  selected: { backgroundColor: colors.ecoMuted, borderRadius: radius.md },
  panel: { alignSelf: 'stretch', padding: spacing.sm, marginTop: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.lg },
  input: { minHeight: 44, paddingHorizontal: spacing.sm, color: colors.text, borderColor: colors.borderLight, borderWidth: 1, borderRadius: radius.lg },
  cities: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  action: { minHeight: 44, paddingHorizontal: spacing.sm, justifyContent: 'center' },
  actionText: { ...typography.label, color: colors.primary },
  source: { ...typography.caption, color: colors.textSecondary, fontSize: 11 },
}));
