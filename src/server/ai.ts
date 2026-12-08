import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  CLOTHING_CATEGORIES,
  PATTERN_OPTIONS,
  SEASON_OPTIONS,
  STYLE_OPTIONS,
  type ChatMessage,
  type ColorPaletteSuggestion,
  type PackingDayPlan,
  type StylePreferences,
  type WardrobeItem,
} from '../types/stylesense.ts';

export class AiConfigError extends Error {
  code: string;
  status: number;
  constructor(message: string, code = 'AI_NOT_CONFIGURED', status = 503) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function isAiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI {
  if (!isAiConfigured()) {
    throw new AiConfigError(
      'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI styling features.'
    );
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleAiError(error: unknown): never {
  if (error instanceof AiConfigError) throw error;
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    throw new AiConfigError(
      'Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
      'AI_KEY_INVALID',
      400
    );
  }
  if (message.includes('RESOURCE_EXHAUSTED')) {
    throw new AiConfigError(
      'AI request quota exceeded. Please try again shortly or verify your API key quota.',
      'AI_QUOTA_EXCEEDED',
      429
    );
  }
  throw new Error(`AI request failed: ${message}`);
}

export async function analyzeClothingImage(imageBase64: string, mimeType: string) {
  const ai = getAiClient();
  try {
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
          {
            text: `Analyze this garment or fashion item photo for a personal digital wardrobe catalog.
Choose the closest category from: ${CLOTHING_CATEGORIES.join(', ')}.
Choose pattern from: ${PATTERN_OPTIONS.join(', ')}.
Choose season from: ${SEASON_OPTIONS.join(', ')}.
Choose style from: ${STYLE_OPTIONS.join(', ')}.
Provide a concise garment name, specific itemType (e.g. "Linen button-down shirt"), dominant color name and accurate hex code, recommended occasion (Casual, College, Office, Party, Wedding, Travel, Formal, Festive), and a brief styling note.`,
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            category: { type: Type.STRING },
            itemType: { type: Type.STRING },
            color: { type: Type.STRING },
            colorHex: { type: Type.STRING },
            pattern: { type: Type.STRING },
            season: { type: Type.STRING },
            occasion: { type: Type.STRING },
            style: { type: Type.STRING },
            notes: { type: Type.STRING },
          },
          required: ['name', 'category', 'itemType', 'color', 'colorHex', 'pattern', 'season', 'occasion', 'style'],
        },
      },
    });

    return JSON.parse((response.text ?? '{}').trim());
  } catch (err) {
    handleAiError(err);
  }
}

function summarizeWardrobeForPrompt(wardrobe: WardrobeItem[]) {
  return wardrobe.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    itemType: item.itemType,
    color: item.color,
    pattern: item.pattern,
    season: item.season,
    occasion: item.occasion,
    style: item.style,
    wearCount: item.wearCount,
  }));
}

export async function generateOutfitRecommendation(params: {
  wardrobe: WardrobeItem[];
  preferences: StylePreferences;
  occasion: string;
  weather: string;
  style: string;
  preferredColors?: string;
  excludeOutfitTitles?: string[];
}) {
  const ai = getAiClient();
  const { wardrobe, preferences, occasion, weather, style, preferredColors, excludeOutfitTitles } = params;

  if (wardrobe.length < 2) {
    throw new AiConfigError(
      'Add at least 2 clothing items to your wardrobe so StyleSense AI can compose a real outfit.',
      'INSUFFICIENT_WARDROBE',
      400
    );
  }

  try {
    const prompt = `You are StyleSense, an expert personal wardrobe stylist.
Create ONE cohesive outfit recommendation strictly using ONLY items from the user's real wardrobe below.
CRITICAL RULES:
1. NEVER invent or hallucinate items. Every selected wardrobeItemId MUST be an exact string ID present in the provided wardrobe JSON array.
2. Do not combine incompatible garments (e.g., do not put two bottoms together, or a formal dress with incompatible athletic items). If selecting a Dress or Ethnic Wear one-piece, omit bottom/top unless layering a jacket/sweater.
3. Prioritize items the user already owns that fit:
   - Occasion: ${occasion}
   - Weather: ${weather}
   - Preferred Style: ${style}
   - Preferred Colors: ${preferredColors || 'Open to user palette'}
4. Consider the user's style profile:
   - Favorite styles: ${preferences.preferredStyles.join(', ')}
   - Favorite colors: ${preferences.favoriteColors.join(', ')}
   - Disliked colors (avoid if possible): ${preferences.dislikedColors.join(', ') || 'None'}
   - Aesthetic: ${preferences.aesthetic}
   - Goals: ${preferences.styleGoals}
${excludeOutfitTitles?.length ? `5. Avoid repeating these recently generated outfit concepts: ${excludeOutfitTitles.join('; ')}` : ''}

USER WARDROBE (JSON):
${JSON.stringify(summarizeWardrobeForPrompt(wardrobe))}

Return slots from: "top", "bottom", "outerwear", "dress", "footwear", "accessories", "bag".`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            whyItWorks: { type: Type.STRING },
            occasionSuitability: { type: Type.STRING },
            colorCoordination: { type: Type.STRING },
            selectedItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  wardrobeItemId: { type: Type.STRING },
                  slot: { type: Type.STRING },
                },
                required: ['wardrobeItemId', 'slot'],
              },
            },
          },
          required: [
            'title',
            'description',
            'whyItWorks',
            'occasionSuitability',
            'colorCoordination',
            'selectedItems',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      title: string;
      description: string;
      whyItWorks: string;
      occasionSuitability: string;
      colorCoordination: string;
      selectedItems: { wardrobeItemId: string; slot: string }[];
    };

    const validIds = new Set(wardrobe.map((w) => w.id));
    const seenIds = new Set<string>();
    const verifiedItems = (parsed.selectedItems ?? []).filter((entry) => {
      if (!validIds.has(entry.wardrobeItemId) || seenIds.has(entry.wardrobeItemId)) return false;
      seenIds.add(entry.wardrobeItemId);
      return true;
    });

    if (verifiedItems.length === 0) {
      throw new Error('Could not match a compatible combination from your current wardrobe items.');
    }

    return {
      ...parsed,
      selectedItems: verifiedItems,
    };
  } catch (err) {
    handleAiError(err);
  }
}

export async function runStylistChat(params: {
  message: string;
  history: ChatMessage[];
  wardrobe: WardrobeItem[];
  preferences: StylePreferences;
}) {
  const ai = getAiClient();
  const { message, history, wardrobe, preferences } = params;

  try {
    const systemInstruction = `You are StyleSense AI, a warm, knowledgeable, practical personal fashion stylist.
You have access to the user's real digital wardrobe and style preferences.
Rules:
- Base your outfit suggestions strictly on the clothes the user actually owns in the wardrobe JSON below.
- Reference owned items by their exact names so the user recognizes them.
- If the user lacks a category needed for a specific request (for example, no rain boots or no formal blazer), honestly tell them what is missing and suggest the closest real pieces they own instead of pretending they own unavailable items.
- Explain why color pairings, proportions, and textures work.
- Keep responses concise, structured, and easy to act on.

User Style Profile:
- Aesthetic: ${preferences.aesthetic}
- Preferred Styles: ${preferences.preferredStyles.join(', ')}
- Favorite Colors: ${preferences.favoriteColors.join(', ')}
- Disliked Colors: ${preferences.dislikedColors.join(', ') || 'None'}
- Fit Preferences: ${preferences.fitPreferences}
- Style Goals: ${preferences.styleGoals}

User's Actual Wardrobe (${wardrobe.length} items):
${JSON.stringify(summarizeWardrobeForPrompt(wardrobe))}`;

    const recentContext = history
      .slice(-10)
      .map((m) => `${m.role === 'user' ? 'User' : 'StyleSense AI'}: ${m.content}`)
      .join('\n');

    const prompt = `${recentContext ? `Previous conversation:\n${recentContext}\n\n` : ''}User question: ${message}

Respond with helpful styling advice AND list the exact string IDs of owned wardrobe items you referenced in your response.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            referencedItemIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['reply', 'referencedItemIds'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      reply: string;
      referencedItemIds: string[];
    };
    const validIds = new Set(wardrobe.map((w) => w.id));
    const verifiedIds = (parsed.referencedItemIds ?? []).filter((id) => validIds.has(id));
    return {
      reply: parsed.reply || 'Here is my styling advice based on your wardrobe.',
      referencedItemIds: Array.from(new Set(verifiedIds)),
    };
  } catch (err) {
    handleAiError(err);
  }
}

export async function generateColorMatches(params: {
  targetItem: WardrobeItem;
  wardrobe: WardrobeItem[];
}): Promise<{
  summary: string;
  palettes: ColorPaletteSuggestion[];
}> {
  const ai = getAiClient();
  const { targetItem, wardrobe } = params;
  const otherItems = wardrobe.filter((i) => i.id !== targetItem.id);

  try {
    const prompt = `You are a color theory & fashion styling expert.
Analyze this focal garment from the user's wardrobe:
${JSON.stringify({
  id: targetItem.id,
  name: targetItem.name,
  category: targetItem.category,
  color: targetItem.color,
  colorHex: targetItem.colorHex,
  pattern: targetItem.pattern,
  style: targetItem.style,
})}

Available other wardrobe items the user owns:
${JSON.stringify(summarizeWardrobeForPrompt(otherItems))}

Provide 4 distinct color coordination palettes for this garment—exactly one each of:
1. "Neutral"
2. "Complementary"
3. "Analogous"
4. "Contrasting"

For each palette, specify a harmonious colorName, accurate CSS hex code, clear styling explanation of why it works with ${targetItem.color}, and matchingItemIds from the user's actual available wardrobe items (only valid string IDs from the list above, or empty array if none in that color family exist).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            palettes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  paletteType: { type: Type.STRING },
                  colorName: { type: Type.STRING },
                  hex: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  matchingItemIds: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['paletteType', 'colorName', 'hex', 'explanation', 'matchingItemIds'],
              },
            },
          },
          required: ['summary', 'palettes'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      summary: string;
      palettes: ColorPaletteSuggestion[];
    };
    const validIds = new Set(otherItems.map((i) => i.id));
    return {
      summary: parsed.summary || `Color harmony guide for ${targetItem.name}.`,
      palettes: (parsed.palettes ?? []).map((p) => ({
        ...p,
        matchingItemIds: (p.matchingItemIds ?? []).filter((id) => validIds.has(id)),
      })),
    };
  } catch (err) {
    handleAiError(err);
  }
}

export async function generatePackingPlan(params: {
  destination: string;
  startDate: string;
  endDate: string;
  expectedWeather: string;
  tripType: string;
  activities: string;
  wardrobe: WardrobeItem[];
}): Promise<{
  dailyPlan: PackingDayPlan[];
  checklist: {
    wardrobeItemId: string;
    itemName: string;
    category: string;
    notes: string;
  }[];
}> {
  const ai = getAiClient();
  const { destination, startDate, endDate, expectedWeather, tripType, activities, wardrobe } = params;

  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffDays = Math.max(
    1,
    Math.min(10, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1)
  );

  try {
    const prompt = `Create a capsule-style smart travel packing plan for:
- Destination: ${destination}
- Dates: ${startDate} to ${endDate} (${diffDays} days)
- Expected Weather: ${expectedWeather}
- Trip Type: ${tripType}
- Planned Activities: ${activities || 'General sightseeing and dining'}

User's Existing Wardrobe:
${JSON.stringify(summarizeWardrobeForPrompt(wardrobe))}

Instructions:
1. Reuse existing wardrobe items across multiple days to keep luggage light.
2. In "checklist", include every wardrobe piece needed (set wardrobeItemId to the exact string ID if from the user's wardrobe, or "" ONLY for basic travel essentials / missing pieces clearly noted as "Suggested addition / travel basic" in notes).
3. In "dailyPlan", generate one entry per day (up to ${diffDays} days) with day number, ISO date, activity, outfitTitle, itemNames, and a concise stylingNote.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            dailyPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.INTEGER },
                  date: { type: Type.STRING },
                  activity: { type: Type.STRING },
                  outfitTitle: { type: Type.STRING },
                  itemNames: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  stylingNote: { type: Type.STRING },
                },
                required: ['day', 'date', 'activity', 'outfitTitle', 'itemNames', 'stylingNote'],
              },
            },
            checklist: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  wardrobeItemId: { type: Type.STRING },
                  itemName: { type: Type.STRING },
                  category: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
                required: ['wardrobeItemId', 'itemName', 'category', 'notes'],
              },
            },
          },
          required: ['dailyPlan', 'checklist'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      dailyPlan: PackingDayPlan[];
      checklist: {
        wardrobeItemId?: string;
        itemName: string;
        category: string;
        notes: string;
      }[];
    };

    const validIds = new Set(wardrobe.map((w) => w.id));
    return {
      dailyPlan: parsed.dailyPlan ?? [],
      checklist: (parsed.checklist ?? []).map((c) => ({
        wardrobeItemId: c.wardrobeItemId && validIds.has(c.wardrobeItemId) ? c.wardrobeItemId : '',
        itemName: c.itemName,
        category: c.category || 'Apparel',
        notes: c.notes || '',
      })),
    };
  } catch (err) {
    handleAiError(err);
  }
}

export async function generateDailyFashionTip(params: {
  wardrobe: WardrobeItem[];
  preferences: StylePreferences;
  weatherSummary: string;
}) {
  const ai = getAiClient();
  const { wardrobe, preferences, weatherSummary } = params;
  if (wardrobe.length === 0) {
    return {
      headline: 'Start building your digital capsule',
      tip: 'Upload 3 to 5 go-to garments to unlock tailored daily outfit suggestions from pieces you already own.',
    };
  }
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Give a single crisp, practical daily styling tip (2 sentences max) using the user's real wardrobe below for ${weatherSummary} weather and their aesthetic (${preferences.aesthetic}).
Wardrobe: ${JSON.stringify(summarizeWardrobeForPrompt(wardrobe.slice(0, 20)))}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            tip: { type: Type.STRING },
          },
          required: ['headline', 'tip'],
        },
      },
    });
    return JSON.parse((response.text ?? '{}').trim()) as { headline: string; tip: string };
  } catch (err) {
    handleAiError(err);
  }
}
