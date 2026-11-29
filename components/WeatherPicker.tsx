import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createThemedStyles } from '@/constants/useTheme';
import { radius, spacing, typography } from '@/constants/theme';
import { fetchForecast, weatherCities, type Forecast, type WeatherCity, type WeatherCoordinates } from '@/store/weather';
import { getWeatherLocation, getWeatherLocationName } from '@/store/weatherLocation';

export function useHomeForecast(cityName: WeatherCity['name'] | null) {
  const [location, setLocation] = useState<WeatherCoordinates>();
  const [locationName, setLocationName] = useState<string>();
  const [locationStatus, setLocationStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [locationRequest, setLocationRequest] = useState(0);
  const lastPrompt = useRef(0);

  useFocusEffect(useCallback(() => {
    if (cityName) {
      setLocation(undefined);
      setLocationName(undefined);
      setLocationStatus('idle');
      return;
    }

    let active = true;
    let locating = false;
    const locate = async (requestPermission: boolean) => {
      if (locating) return;
      locating = true;
      setLocationStatus('loading');
      try {
        const coords = await getWeatherLocation(requestPermission);
        if (!active) return;
        if (!coords) {
          setLocation(undefined);
          setLocationStatus(requestPermission ? 'failed' : 'idle');
          return;
        }
        // District-level weather needs no more than roughly 100 m of precision.
        const lat = Number(coords.lat.toFixed(3));
        const lon = Number(coords.lon.toFixed(3));
        setLocation((previous) => previous?.lat === lat && previous.lon === lon ? previous : { lat, lon });
        setLocationStatus('idle');
      } catch {
        if (active) {
          setLocation(undefined);
          setLocationStatus('failed');
        }
      } finally {
        locating = false;
      }
    };

    const requestPermission = lastPrompt.current !== locationRequest;
    lastPrompt.current = locationRequest;
    void locate(requestPermission);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void locate(false);
    });
    return () => { active = false; listener.remove(); };
  }, [cityName, locationRequest]));

  useEffect(() => {
    setLocationName(undefined);
    if (cityName || !location) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    getWeatherLocationName(location, controller.signal)
      .then((name) => {
        if (!controller.signal.aborted) setLocationName(name ?? undefined);
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [cityName, location]);

  const place = cityName ? weatherCities.find(({ name }) => name === cityName) : location;
  const placeKey = place ? `${place.lat},${place.lon}` : undefined;
  const [day, setDay] = useState(shanghaiDay);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ city: string; day: string; forecast?: Forecast }>();

  useEffect(() => {
    const timer = setInterval(() => setDay(shanghaiDay()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!place || !placeKey) return;

    const refresh = setTimeout(() => setAttempt((n) => n + 1), 15 * 60_000);
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetchForecast(place, controller.signal)
      .then((forecast) => {
        if (active) setResult({ city: placeKey, day, forecast: forecast.day === day ? forecast : undefined });
      })
      .catch(() => {
        if (active) setResult({ city: placeKey, day });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      clearTimeout(refresh);
      controller.abort();
    };
  }, [place, placeKey, day, attempt]);

  const current = result && result.city === placeKey && result.day === day ? result : undefined;
  return {
    forecast: current?.forecast,
    failed: !!current && !current.forecast,
    retry: () => { setResult(undefined); setAttempt((n) => n + 1); },
    locationLabel: location ? locationName ?? '当前位置' : undefined,
    locationStatus,
    requestLocation: () => setLocationRequest((n) => n + 1),
  };
}

function shanghaiDay() {
  return new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
}

export function WeatherPicker({
  cityName, onSelect, forecast, failed, retry, locationLabel, locationStatus, requestLocation,
}: {
  cityName: WeatherCity['name'] | null;
  onSelect: (city: WeatherCity['name'] | null) => void;
} & ReturnType<typeof useHomeForecast>) {
  const { colors, styles } = useStyles();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const cities = weatherCities.filter(({ name }) => name.includes(query.trim()));
  const displayName = cityName ?? locationLabel;
  const useLocation = () => {
    setOpen(false);
    onSelect(null);
    requestLocation();
  };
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
            {displayName ?? '设置天气位置'}
            {forecast?.currentTemp != null ? `  ·  当前 ${Math.round(forecast.currentTemp)}°C` : ''}
          </Text>
          {displayName && <Text style={styles.label}>{summary}</Text>}
          {!displayName && (
            <Text style={styles.label}>
              {locationStatus === 'loading' ? '正在定位…' : locationStatus === 'failed' ? '定位不可用，可手动选择城市' : '使用当前位置或手动选城市'}
            </Text>
          )}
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
          <Pressable accessibilityRole="button" onPress={useLocation} style={styles.action}>
            <Text style={styles.actionText}>使用当前位置</Text>
          </Pressable>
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
