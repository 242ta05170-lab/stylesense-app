import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  AiConfigError,
  analyzeClothingImage,
  generateColorMatches,
  generateDailyFashionTip,
  generateOutfitRecommendation,
  generatePackingPlan,
  isAiConfigured,
  runStylistChat,
} from './src/server/ai.ts';
import type { ChatMessage, StylePreferences, WardrobeItem, WeatherInfo } from './src/types/stylesense.ts';

const PORT = Number(process.env.PORT) || 3000;
const uploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

function mapWmoWeatherCode(code: number, tempC: number): {
  condition: string;
  weatherCategory: WeatherInfo['weatherCategory'];
} {
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) {
    return { condition: 'Rain & Showers', weatherCategory: 'Rainy' };
  }
  if (tempC >= 28) {
    return { condition: code <= 1 ? 'Warm & Sunny' : 'Warm & Humid', weatherCategory: 'Hot' };
  }
  if (tempC <= 15) {
    return { condition: code <= 2 ? 'Crisp & Cool' : 'Cold & Overcast', weatherCategory: 'Cold' };
  }
  if (code === 0) return { condition: 'Clear & Pleasant', weatherCategory: 'Pleasant' };
  if (code <= 3) return { condition: 'Partly Cloudy', weatherCategory: 'Pleasant' };
  return { condition: 'Mild Breeze', weatherCategory: 'Pleasant' };
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: isAiConfigured() });
  });

  app.get('/api/ai/status', (_req, res) => {
    res.json({ configured: isAiConfigured() });
  });

  app.post('/api/uploads', (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as { imageBase64?: string; mimeType?: string };
      if (!imageBase64 || !mimeType || !ALLOWED_MIME_EXT[mimeType]) {
        return res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP image.' });
      }
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image size must be under 5 MB.' });
      }
      const ext = ALLOWED_MIME_EXT[mimeType];
      const filename = `${crypto.randomUUID()}.${ext}`;
      const resolvedPath = path.resolve(uploadsDir, filename);
      if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload path.' });
      }
      fs.writeFileSync(resolvedPath, buffer);
      res.status(201).json({ imageUrl: `/api/uploads/${filename}` });
    } catch {
      res.status(500).json({ error: 'Failed to store uploaded image.' });
    }
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename)) {
      return res.status(404).json({ error: 'Image not found.' });
    }
    const resolvedPath = path.resolve(uploadsDir, filename);
    if (!resolvedPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'Image not found.' });
    }
    const ext = filename.split('.').pop() || 'jpg';
    res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolvedPath);
  });

  app.get('/api/weather', async (req, res) => {
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    if (!city || city.length > 100) {
      return res.status(400).json({ error: 'Please provide a valid city name.' });
    }
    try {
      const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
      geoUrl.searchParams.set('name', city);
      geoUrl.searchParams.set('count', '1');
      geoUrl.searchParams.set('language', 'en');
      geoUrl.searchParams.set('format', 'json');

      const geoRes = await fetch(geoUrl.toString(), { signal: AbortSignal.timeout(6000) });
      if (!geoRes.ok) throw new Error('Geocoding service unavailable');
      const geoData = (await geoRes.json()) as {
        results?: { name: string; country?: string; latitude: number; longitude: number }[];
      };
      const place = geoData.results?.[0];
      if (!place) {
        return res.status(404).json({ error: `Could not find weather location "${city}".` });
      }

      const wxUrl = new URL('https://api.open-meteo.com/v1/forecast');
      wxUrl.searchParams.set('latitude', String(place.latitude));
      wxUrl.searchParams.set('longitude', String(place.longitude));
      wxUrl.searchParams.set('current', 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m');

      const wxRes = await fetch(wxUrl.toString(), { signal: AbortSignal.timeout(6000) });
      if (!wxRes.ok) throw new Error('Weather forecast service unavailable');
      const wxData = (await wxRes.json()) as {
        current?: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
        };
      };

      const cur = wxData.current;
      if (!cur) throw new Error('Weather data unavailable');
      const mapped = mapWmoWeatherCode(cur.weather_code, cur.temperature_2m);
      const result: WeatherInfo = {
        location: place.country ? `${place.name}, ${place.country}` : place.name,
        temperatureC: Math.round(cur.temperature_2m),
        condition: mapped.condition,
        weatherCategory: mapped.weatherCategory,
        humidity: Math.round(cur.relative_humidity_2m),
        windKmh: Math.round(cur.wind_speed_10m),
        isLive: true,
      };
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Weather lookup failed';
      res.status(503).json({
        error: `${message}. You can select weather conditions manually.`,
      });
    }
  });

  app.post('/api/ai/analyze-clothing', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as { imageBase64?: string; mimeType?: string };
      if (!imageBase64 || !mimeType || !mimeType.startsWith('image/')) {
        return res.status(400).json({ error: 'A valid image file is required for analysis.' });
      }
      const result = await analyzeClothingImage(imageBase64, mimeType);
      res.json(result);
    } catch (err) {
      if (err instanceof AiConfigError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to analyze image.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/generate-outfit', async (req, res) => {
    try {
      const {
        wardrobe,
        preferences,
        occasion,
        weather,
        style,
        preferredColors,
        excludeOutfitTitles,
      } = req.body as {
        wardrobe: WardrobeItem[];
        preferences: StylePreferences;
        occasion: string;
        weather: string;
        style: string;
        preferredColors?: string;
        excludeOutfitTitles?: string[];
      };

      const result = await generateOutfitRecommendation({
        wardrobe: Array.isArray(wardrobe) ? wardrobe : [],
        preferences,
        occasion: occasion || 'Casual',
        weather: weather || 'Pleasant',
        style: style || 'Minimal',
        preferredColors,
        excludeOutfitTitles,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof AiConfigError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to generate outfit.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { message, history, wardrobe, preferences } = req.body as {
        message?: string;
        history?: ChatMessage[];
        wardrobe?: WardrobeItem[];
        preferences: StylePreferences;
      };
      if (!message || !message.trim()) {
        return res.status(400).json({ error: 'Please enter a message.' });
      }
      const result = await runStylistChat({
        message: message.trim(),
        history: Array.isArray(history) ? history : [],
        wardrobe: Array.isArray(wardrobe) ? wardrobe : [],
        preferences,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof AiConfigError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to process chat.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/color-match', async (req, res) => {
    try {
      const { targetItem, wardrobe } = req.body as {
        targetItem?: WardrobeItem;
        wardrobe?: WardrobeItem[];
      };
      if (!targetItem) {
        return res.status(400).json({ error: 'Please select a wardrobe item first.' });
      }
      const result = await generateColorMatches({
        targetItem,
        wardrobe: Array.isArray(wardrobe) ? wardrobe : [],
      });
      res.json(result);
    } catch (err) {
      if (err instanceof AiConfigError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to compute color matches.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/packing-plan', async (req, res) => {
    try {
      const { destination, startDate, endDate, expectedWeather, tripType, activities, wardrobe } =
        req.body as {
          destination: string;
          startDate: string;
          endDate: string;
          expectedWeather: string;
          tripType: string;
          activities: string;
          wardrobe: WardrobeItem[];
        };
      if (!destination || !startDate || !endDate) {
        return res.status(400).json({ error: 'Destination and travel dates are required.' });
      }
      const result = await generatePackingPlan({
        destination,
        startDate,
        endDate,
        expectedWeather: expectedWeather || 'Pleasant',
        tripType: tripType || 'Leisure',
        activities: activities || '',
        wardrobe: Array.isArray(wardrobe) ? wardrobe : [],
      });
      res.json(result);
    } catch (err) {
      if (err instanceof AiConfigError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to generate packing plan.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/daily-tip', async (req, res) => {
    try {
      const { wardrobe, preferences, weatherSummary } = req.body as {
        wardrobe: WardrobeItem[];
        preferences: StylePreferences;
        weatherSummary: string;
      };
      const result = await generateDailyFashionTip({
        wardrobe: Array.isArray(wardrobe) ? wardrobe : [],
        preferences,
        weatherSummary: weatherSummary || 'Pleasant',
      });
      res.json(result);
    } catch (err) {
      if (err instanceof AiConfigError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      const message = err instanceof Error ? err.message : 'Failed to generate daily tip.';
      res.status(500).json({ error: message });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StyleSense server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StyleSense server:', err);
  process.exit(1);
});
