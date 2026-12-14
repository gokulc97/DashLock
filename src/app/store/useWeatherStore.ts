import {create} from 'zustand';

export interface WeatherData {
  city: string;
  temperatureC: number;
  condition: string;
  weatherCode: number;
  humidityPercent: number;
  windSpeedKmh: number;
  sunrise: string;
  sunset: string;
  dailyHighC: number;
  dailyLowC: number;
  updatedAt: number;
}

interface WeatherStore {
  data: WeatherData | null;
  isLoading: boolean;
  error: string | null;
  fetchWeatherByCity: (city: string) => Promise<void>;
}

function describeWmoCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Foggy';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Cloudy';
}

export const useWeatherStore = create<WeatherStore>(set => ({
  data: null,
  isLoading: false,
  error: null,

  fetchWeatherByCity: async (city: string) => {
    const trimmed = city.trim();
    if (!trimmed) return;
    set({isLoading: true, error: null});
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=1&language=en&format=json`,
      );
      if (!geoRes.ok) throw new Error('Geocoding failed');
      const geoJson = (await geoRes.json()) as {
        results?: Array<{name: string; latitude: number; longitude: number}>;
      };
      const place = geoJson.results?.[0];
      if (!place) {
        set({isLoading: false, error: `City "${trimmed}" not found`});
        return;
      }

      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto`,
      );
      if (!weatherRes.ok) throw new Error('Weather API failed');

      const w = (await weatherRes.json()) as {
        current?: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
        };
        daily?: {
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          sunrise?: string[];
          sunset?: string[];
        };
      };

      const code = w.current?.weather_code ?? 0;
      set({
        isLoading: false,
        error: null,
        data: {
          city: place.name,
          temperatureC: Math.round(w.current?.temperature_2m ?? 0),
          condition: describeWmoCode(code),
          weatherCode: code,
          humidityPercent: Math.round(w.current?.relative_humidity_2m ?? 0),
          windSpeedKmh: Math.round(w.current?.wind_speed_10m ?? 0),
          sunrise: (w.daily?.sunrise?.[0] ?? '').split('T')[1] ?? '--:--',
          sunset: (w.daily?.sunset?.[0] ?? '').split('T')[1] ?? '--:--',
          dailyHighC: Math.round(w.daily?.temperature_2m_max?.[0] ?? 0),
          dailyLowC: Math.round(w.daily?.temperature_2m_min?.[0] ?? 0),
          updatedAt: Date.now(),
        },
      });
    } catch {
      set({isLoading: false, error: 'Unable to load weather data'});
    }
  },
}));
