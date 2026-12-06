/**
 * Live weather access through Open-Meteo's public APIs (no API key required).
 *
 * No sample or hard-coded weather values are stored in this application. If a
 * request fails, the weather card says so instead of inventing conditions.
 */

import { translateWeather } from '../i18n/translate';

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

async function getJson(url, { timeout = 12000 } = {}) {
  const controller = typeof AbortController === 'undefined' ? null : new AbortController();
  const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
  try {
    const response = await fetch(url, {
      signal: controller?.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`Weather service returned ${response.status}`);
    return await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('The weather service took too long to respond. Please try again.');
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Resolve a typed place name to coordinates for the forecast API. */
export async function searchLocation(query) {
  const name = String(query || '').trim();
  if (!name) throw new Error('Enter a town, city or district name.');

  const params = new URLSearchParams({
    name,
    count: '1',
    language: 'en',
    format: 'json',
  });
  const data = await getJson(`${GEO_URL}?${params.toString()}`);
  const result = Array.isArray(data?.results) ? data.results[0] : null;
  if (!result) throw new Error(`No location found for "${name}". Try a nearby town or city.`);

  const region = [result.admin1, result.country].filter(Boolean).join(', ');
  return {
    name: result.name || name,
    region,
    label: region ? `${result.name || name}, ${region}` : result.name || name,
    latitude: Number(result.latitude),
    longitude: Number(result.longitude),
    timezone: result.timezone || 'auto',
  };
}

/** Fetch current conditions and a short forecast for a coordinate pair. */
export async function getWeather({ latitude, longitude, timezone = 'auto' }) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum',
    timezone,
    forecast_days: '5',
  });
  const data = await getJson(`${FORECAST_URL}?${params.toString()}`);

  const current = data?.current || {};
  const daily = data?.daily || {};
  const dates = Array.isArray(daily.time) ? daily.time : [];
  const forecast = dates.map((date, index) => ({
    date,
    code: daily.weather_code?.[index] ?? null,
    condition: describeWeatherCode(daily.weather_code?.[index]),
    max: daily.temperature_2m_max?.[index] ?? null,
    min: daily.temperature_2m_min?.[index] ?? null,
    rainfall: daily.precipitation_sum?.[index] ?? null,
  }));

  return {
    timezone: data?.timezone || 'auto',
    observedAt: current.time || null,
    temperature: numberOrNull(current.temperature_2m),
    humidity: numberOrNull(current.relative_humidity_2m),
    rainfall: numberOrNull(current.precipitation),
    code: current.weather_code ?? null,
    condition: describeWeatherCode(current.weather_code),
    forecast,
  };
}

function numberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** WMO weather interpretation codes used by Open-Meteo. */
const WEATHER_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snowfall',
  73: 'Moderate snowfall',
  75: 'Heavy snowfall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

export function describeWeatherCode(code) {
  if (code === null || code === undefined) return translateWeather('Not available');
  return translateWeather(WEATHER_CODES[Number(code)] || 'Weather code not available');
}
