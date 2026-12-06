import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CloudRain,
  CloudSun,
  Droplets,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Thermometer,
} from 'lucide-react';
import { getWeather, searchLocation } from '../api/weather';
import { getStoredLanguage, translateText } from '../i18n/translate';

const DEFAULT_QUERY = 'Bengaluru';

function dateLocale() {
  return getStoredLanguage() === 'kn' ? 'kn-IN' : undefined;
}

function valueOrNA(value, suffix = '') {
  if (value === null || value === undefined || value === '') return 'Not available';
  return `${Number.isFinite(Number(value)) ? Number(value).toFixed(value % 1 === 0 ? 0 : 1) : value}${suffix}`;
}

function forecastDay(date) {
  if (!date) return '—';
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function WeatherCard() {
  const [now, setNow] = useState(() => new Date());
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [location, setLocation] = useState(null);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadWeather = useCallback(async (input) => {
    setLoading(true);
    setError('');
    try {
      const resolved =
        typeof input === 'string'
          ? await searchLocation(input)
          : {
              name: input.name || 'Current location',
              label: input.label || input.name || 'Current location',
              latitude: Number(input.latitude),
              longitude: Number(input.longitude),
              timezone: input.timezone || 'auto',
            };

      if (!Number.isFinite(resolved.latitude) || !Number.isFinite(resolved.longitude)) {
        throw new Error('That location could not be resolved to coordinates.');
      }

      const data = await getWeather(resolved);
      setLocation(resolved);
      setWeather(data);
      setQuery(resolved.label || resolved.name || '');
    } catch (err) {
      setError(err?.message || 'Live weather is unavailable right now. Please try again.');
    } finally {
      setLoading(false);
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    loadWeather(DEFAULT_QUERY);
  }, [loadWeather]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (query.trim()) loadWeather(query.trim());
  };

  const handleMyLocation = () => {
    if (!navigator.geolocation) {
      setError('This browser does not support location access. Search for your town instead.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        loadWeather({
          name: 'Current location',
          label: 'Current location',
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timezone: 'auto',
        });
      },
      (err) => {
        setLocating(false);
        const denied = err?.code === 1;
        setError(
          denied
            ? 'Location permission was denied. Allow access in your browser or search for your town instead.'
            : 'Could not determine your location. Search for your town instead.',
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const forecast = Array.isArray(weather?.forecast) ? weather.forecast : [];

  return (
    <section className="card weather-card" aria-labelledby="weather-title">
      <div className="card-header weather-card-header">
        <div>
          <p className="eyebrow">Live field conditions</p>
          <h2 className="card-title" id="weather-title">
            <CloudSun size={19} aria-hidden="true" />
            Weather at your farm
          </h2>
        </div>
        <span className="weather-clock" aria-label="Current local date and time">
          {now.toLocaleDateString(dateLocale(), {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
          <br />
          <strong>{now.toLocaleTimeString(dateLocale())}</strong>
        </span>
      </div>

      <div className="card-body">
        <form className="weather-search" onSubmit={handleSubmit}>
          <div className="filter-input-wrap weather-input-wrap">
            <MapPin size={16} aria-hidden="true" />
            <input
              className="input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Enter your town or district"
              aria-label="Weather location"
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={loading || locating}>
            <Search size={15} aria-hidden="true" />
            Search
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleMyLocation}
            disabled={loading || locating}
          >
            {locating ? <Loader2 size={15} className="spin" aria-hidden="true" /> : <Navigation size={15} aria-hidden="true" />}
            Use my location
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => loadWeather(location || DEFAULT_QUERY)}
            disabled={loading || locating}
            aria-label="Refresh weather"
          >
            <RefreshCw size={15} aria-hidden="true" />
          </button>
        </form>

        {error && (
          <div className="alert alert-error alert-compact weather-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {loading && !weather && (
          <div className="weather-loading" role="status">
            <Loader2 size={22} className="spin" aria-hidden="true" />
            Loading live weather…
          </div>
        )}

        {weather && (
          <>
            <div className="weather-current-head">
              <div>
                <p className="weather-place">
                  <MapPin size={15} aria-hidden="true" />
                  {location?.label || location?.name || 'Selected location'}
                </p>
                <p className="muted text-xs" data-i18n-skip>
                  {weather.observedAt
                    ? `${translateText('Observed ')}${weather.observedAt.replace('T', ' ')} (${weather.timezone})`
                    : `${translateText('Timezone: ')}${weather.timezone}`}
                </p>
              </div>
              <span className="weather-condition">{weather.condition}</span>
            </div>

            <div className="weather-metrics">
              <div className="weather-metric weather-metric-main">
                <span className="weather-metric-icon" aria-hidden="true">
                  <Thermometer size={20} />
                </span>
                <div>
                  <span>Temperature</span>
                  <strong>{valueOrNA(weather.temperature, '°C')}</strong>
                </div>
              </div>
              <div className="weather-metric">
                <span className="weather-metric-icon" aria-hidden="true">
                  <Droplets size={20} />
                </span>
                <div>
                  <span>Humidity</span>
                  <strong>{valueOrNA(weather.humidity, '%')}</strong>
                </div>
              </div>
              <div className="weather-metric">
                <span className="weather-metric-icon" aria-hidden="true">
                  <CloudRain size={20} />
                </span>
                <div>
                  <span>Rainfall now</span>
                  <strong>{valueOrNA(weather.rainfall, ' mm')}</strong>
                </div>
              </div>
            </div>

            <div className="weather-forecast">
              <h3>5-day forecast</h3>
              <div className="weather-forecast-grid">
                {forecast.map((day) => (
                  <div className="forecast-day" key={day.date}>
                    <span className="forecast-date">{forecastDay(day.date)}</span>
                    <CloudSun size={20} aria-hidden="true" />
                    <span className="forecast-condition">{day.condition}</span>
                    <span className="forecast-temps">
                      {valueOrNA(day.max, '°')} / {valueOrNA(day.min, '°')}
                    </span>
                    <span className="forecast-rain">
                      <CloudRain size={12} aria-hidden="true" />
                      {valueOrNA(day.rainfall, ' mm')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <p className="weather-credit muted text-xs">
          Live data from Open-Meteo. No sample weather values are used.
        </p>
      </div>
    </section>
  );
}
