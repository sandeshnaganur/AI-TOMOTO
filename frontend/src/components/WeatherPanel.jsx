import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudRain,
  CloudSun,
  Droplets,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Sun,
  Thermometer,
  Umbrella,
} from 'lucide-react';
import { getStoredLanguage, translateText, translateWeather } from '../i18n/translate';

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const STORAGE_KEY = 'tomato-ai-weather-location';
const DEFAULT_LOCATION = 'Bengaluru';

function dateLocale() {
  return getStoredLanguage() === 'kn' ? 'kn-IN' : undefined;
}

/** WMO weather codes used by Open-Meteo. */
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
  71: 'Slight snow fall',
  73: 'Moderate snow fall',
  75: 'Heavy snow fall',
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

function describeWeather(code) {
  return translateWeather(WEATHER_CODES[Number(code)] || 'Weather not available');
}

function WeatherIcon({ code, size = 34 }) {
  const value = Number(code);
  if (value === 0 || value === 1) return <Sun size={size} aria-hidden="true" />;
  if ([2, 3, 45, 48].includes(value)) return <CloudSun size={size} aria-hidden="true" />;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67].includes(value)) {
    return <CloudDrizzle size={size} aria-hidden="true" />;
  }
  if ([80, 81, 82, 95, 96, 99].includes(value)) {
    return <CloudRain size={size} aria-hidden="true" />;
  }
  return <Cloud size={size} aria-hidden="true" />;
}

function formatNumber(value, suffix = '') {
  if (value === null || value === undefined || value === '') return 'Not available';
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(1)}${suffix}` : 'Not available';
}

function shortDay(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? isoDate
    : date.toLocaleDateString(dateLocale(), { weekday: 'short' });
}

/**
 * Live weather from Open-Meteo (no API key). All displayed values come from
 * the API response; when a request fails the panel shows an error, never a
 * guessed temperature or condition.
 */
export default function WeatherPanel() {
  const [query, setQuery] = useState(
    () => localStorage.getItem(STORAGE_KEY) || DEFAULT_LOCATION,
  );
  const [now, setNow] = useState(() => new Date());
  const [locationLabel, setLocationLabel] = useState('');
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const requestRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchForecast = useCallback(async (latitude, longitude, label) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
        timezone: 'auto',
        forecast_days: '5',
      });
      const response = await fetch(`${FORECAST_URL}?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Weather service returned ${response.status}.`);
      const data = await response.json();
      if (!data?.current || !data?.daily) throw new Error('The weather service sent an incomplete response.');
      setWeather(data);
      setLocationLabel(label);
      localStorage.setItem(STORAGE_KEY, label);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setWeather(null);
      setError('Live weather could not be loaded. Check your connection or try another location.');
    } finally {
      if (requestRef.current === controller) setLoading(false);
    }
  }, []);

  const searchLocation = useCallback(
    async (name) => {
      const place = String(name || '').trim();
      if (!place) {
        setError('Enter a town or city name, or use your device location.');
        return;
      }
      requestRef.current?.abort();
      setError('');
      try {
        const params = new URLSearchParams({ name: place, count: '1', language: 'en', format: 'json' });
        const response = await fetch(`${GEOCODE_URL}?${params.toString()}`);
        if (!response.ok) throw new Error(`Location service returned ${response.status}.`);
        const data = await response.json();
        const match = data?.results?.[0];
        if (!match) {
          setWeather(null);
          setError(`No location found for “${place}”. Try a nearby town or city.`);
          return;
        }
        const label = [match.name, match.admin1, match.country].filter(Boolean).join(', ');
        setQuery(label);
        await fetchForecast(match.latitude, match.longitude, label);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setWeather(null);
        setError('Location lookup failed. Check your connection or use your device location.');
      }
    },
    [fetchForecast],
  );

  useEffect(() => {
    searchLocation(localStorage.getItem(STORAGE_KEY) || DEFAULT_LOCATION);
    return () => requestRef.current?.abort();
  }, [searchLocation]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('This browser does not support location access. Search for your town instead.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setQuery('Your location');
        fetchForecast(coords.latitude, coords.longitude, 'Your location');
      },
      () => {
        setLocating(false);
        setError('Location permission was denied. Enter your town or city instead.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const current = weather?.current;
  const daily = weather?.daily;
  const forecast = (daily?.time || []).slice(0, 5).map((date, index) => ({
    date,
    code: daily?.weather_code?.[index],
    max: daily?.temperature_2m_max?.[index],
    min: daily?.temperature_2m_min?.[index],
    rain: daily?.precipitation_probability_max?.[index],
  }));

  return (
    <section className="card weather-card" id="weather" aria-labelledby="weather-title">
      <div className="card-header weather-header">
        <div>
          <p className="eyebrow">Field conditions</p>
          <h2 className="card-title" id="weather-title">
            Today’s weather &amp; live time
          </h2>
        </div>
        <span className="weather-source">Live data · Open-Meteo</span>
      </div>

      <div className="card-body">
        <div className="weather-clock" aria-live="off">
          <div>
            <span className="weather-clock-label">Today</span>
            <strong>{now.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
          </div>
          <div className="weather-time">
            <span className="weather-clock-label">Current time</span>
            <strong>{now.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</strong>
          </div>
        </div>

        <form
          className="weather-search"
          onSubmit={(event) => {
            event.preventDefault();
            searchLocation(query);
          }}
        >
          <div className="weather-search-field">
            <MapPin size={17} aria-hidden="true" />
            <input
              className="input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Enter your town or city"
              aria-label="Location for weather forecast"
            />
          </div>
          <button className="btn btn-primary btn-sm" type="submit" disabled={loading}>
            <Search size={15} aria-hidden="true" />
            Search
          </button>
          <button
            className="btn btn-outline btn-sm"
            type="button"
            onClick={useMyLocation}
            disabled={locating || loading}
          >
            <LocateFixed size={15} aria-hidden="true" />
            {locating ? 'Locating…' : 'My location'}
          </button>
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={() => searchLocation(locationLabel || query)}
            disabled={loading}
            aria-label="Refresh weather"
          >
            <RefreshCw size={15} aria-hidden="true" />
          </button>
        </form>

        {error && (
          <div className="alert alert-error alert-compact weather-alert" role="alert">
            <span>{error}</span>
            <button className="btn btn-outline btn-sm" type="button" onClick={() => searchLocation(query)}>
              <RefreshCw size={14} aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {loading && !weather && <p className="muted weather-loading">Loading live weather…</p>}

        {current && !loading && (
          <>
            <div className="weather-current">
              <div className="weather-now-main">
                <span className="weather-icon" aria-hidden="true">
                  <WeatherIcon code={current.weather_code} />
                </span>
                <div>
                  <p className="weather-location">
                    <MapPin size={14} aria-hidden="true" />
                    {locationLabel || 'Selected location'}
                  </p>
                  <p className="weather-condition">{describeWeather(current.weather_code)}</p>
                  <p className="muted text-xs">
                    Observed {current.time} · {weather.timezone_abbreviation || 'local time'}
                  </p>
                </div>
              </div>
              <div className="weather-temperature">
                <Thermometer size={20} aria-hidden="true" />
                <strong>{formatNumber(current.temperature_2m, '°C')}</strong>
              </div>
            </div>

            <div className="weather-metrics">
              <div className="weather-metric">
                <Droplets size={17} aria-hidden="true" />
                <span>Humidity</span>
                <strong>{formatNumber(current.relative_humidity_2m, '%')}</strong>
              </div>
              <div className="weather-metric">
                <CloudRain size={17} aria-hidden="true" />
                <span>Rainfall now</span>
                <strong>{formatNumber(current.precipitation, ' mm')}</strong>
              </div>
              <div className="weather-metric">
                <Umbrella size={17} aria-hidden="true" />
                <span>Rain chance today</span>
                <strong>{formatNumber(daily?.precipitation_probability_max?.[0], '%')}</strong>
              </div>
            </div>

            <div className="weather-forecast">
              <h3>{forecast.length}-day forecast</h3>
              <ul className="forecast-list">
                {forecast.map((day) => (
                  <li key={day.date} className="forecast-day">
                    <span className="forecast-name">{shortDay(day.date)}</span>
                    <span className="forecast-icon" aria-hidden="true">
                      <WeatherIcon code={day.code} size={20} />
                    </span>
                    <span className="forecast-temps">
                      <strong>{formatNumber(day.max, '°')}</strong>
                      <span>{formatNumber(day.min, '°')}</span>
                    </span>
                    <span className="forecast-rain">
                      <Droplets size={12} aria-hidden="true" />
                      {formatNumber(day.rain, '%')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="muted text-xs weather-disclaimer">
              Weather is for general field planning only. Check local advisories before spraying or irrigation decisions.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
