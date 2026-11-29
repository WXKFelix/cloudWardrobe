export const weatherCities = [
  { name: '北京', lat: 39.90, lon: 116.41 },
  { name: '上海', lat: 31.23, lon: 121.47 },
  { name: '广州', lat: 23.13, lon: 113.26 },
  { name: '深圳', lat: 22.54, lon: 114.06 },
  { name: '杭州', lat: 30.27, lon: 120.16 },
  { name: '成都', lat: 30.57, lon: 104.07 },
  { name: '重庆', lat: 29.56, lon: 106.55 },
  { name: '武汉', lat: 30.59, lon: 114.31 },
  { name: '南京', lat: 32.06, lon: 118.80 },
  { name: '西安', lat: 34.34, lon: 108.94 },
  { name: '苏州', lat: 31.30, lon: 120.59 },
  { name: '长沙', lat: 28.23, lon: 112.94 },
  { name: '郑州', lat: 34.75, lon: 113.63 },
  { name: '济南', lat: 36.65, lon: 117.12 },
  { name: '青岛', lat: 36.07, lon: 120.38 },
  { name: '天津', lat: 39.08, lon: 117.20 },
  { name: '厦门', lat: 24.48, lon: 118.09 },
  { name: '福州', lat: 26.08, lon: 119.30 },
  { name: '昆明', lat: 25.04, lon: 102.71 },
  { name: '沈阳', lat: 41.81, lon: 123.43 },
  { name: '哈尔滨', lat: 45.80, lon: 126.53 },
  { name: '海口', lat: 20.04, lon: 110.20 },
  { name: '乌鲁木齐', lat: 43.83, lon: 87.62 },
] as const;

export type WeatherCity = typeof weatherCities[number];
export type WeatherCoordinates = { lat: number; lon: number };
export type Forecast = { low: number; high: number; rainChance: number | null; day: string; currentTemp: number | null; currentTime: string | null };

export async function fetchForecast(city: WeatherCoordinates, signal: AbortSignal): Promise<Forecast> {
  const query = new URLSearchParams({
    latitude: String(city.lat),
    longitude: String(city.lon),
    current: 'temperature_2m',
    daily: 'temperature_2m_min,temperature_2m_max,precipitation_probability_max',
    forecast_days: '1',
    timezone: 'Asia/Shanghai',
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { signal });
  if (!response.ok) throw new Error('Weather service unavailable');
  const { current, daily } = await response.json();
  const low = daily?.temperature_2m_min?.[0];
  const high = daily?.temperature_2m_max?.[0];
  const rain = daily?.precipitation_probability_max?.[0];
  const day = daily?.time?.[0];
  if (!Number.isFinite(low) || !Number.isFinite(high) || low > high || typeof day !== 'string') {
    throw new Error('Invalid forecast');
  }
  const timestamp = current?.time;
  const currentTime = typeof timestamp === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(timestamp)
    && timestamp.startsWith(day) ? timestamp.slice(11) : null;
  return {
    low, high, day, currentTime,
    currentTemp: currentTime && Number.isFinite(current?.temperature_2m) ? current.temperature_2m : null,
    rainChance: Number.isFinite(rain) ? rain : null,
  };
}

export function outfitWeather(forecast: Forecast) {
  const cold = forecast.high < 15;
  const hot = forecast.high >= 28 && forecast.low >= 20;
  const layer = cold || forecast.low < 16 || (forecast.high - forecast.low >= 9 && forecast.low < 21);
  const rain = forecast.rainChance !== null && forecast.rainChance >= 50;
  return { cold, hot, layer, rain };
}
