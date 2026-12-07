import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = ((import.meta as any).env?.VITE_GEMINI_API_KEY || '').trim();

const genAI = new GoogleGenerativeAI(API_KEY);

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const CHAT_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-latest',
  'gemini-3.5-flash-lite',
];

// Fallback intelligent agronomist response generator
function getAgronomicFallback(prompt: string): string {
  const farmerMatch = prompt.match(/Farmer says:\s*"([^"]+)"/i);
  const actualInput = (farmerMatch ? farmerMatch[1] : prompt).trim();
  const p = actualInput.toLowerCase();

  if (/^(hi|hello|hey|namaste|good morning|good afternoon|good evening)[!.\s]*$/i.test(p)) {
    return 'Hello! How can I help you with your crops today? You can ask a question or upload a leaf photo anytime.';
  }

  if (p.includes('monsoon') || p.includes('rain') || p.includes('kharif')) {
    return `🌧️ **Best Monsoon (Kharif) Crops & Tips:**\n\n1. **Rice / Paddy:** Ideal for water-rich regions. Transplant 20-25 day old seedlings.\n2. **Maize (Corn):** Requires well-drained loamy soil with 60x20 cm spacing.\n3. **Pulses (Pigeon Pea / Moong / Urad):** Excellent for nitrogen fixation and soil enrichment.\n4. **Cotton & Soybean:** Ensure raised beds to avoid waterlogging.\n\n💡 *Agronomy Tip:* Check field drainage channels before heavy rainfall to prevent root rot.`;
  }

  if (p.includes('blight') || p.includes('leaf spot') || p.includes('fungus')) {
    return `🍃 **Treatment for Leaf Blight & Fungal Diseases:**\n\n1. **Sanitation:** Immediately prune and burn/bury infected lower foliage.\n2. **Chemical Control:** Apply Mancozeb 75% WP @ 2.5 g/L or Chlorothalonil 75% WP @ 2 g/L every 7-10 days.\n3. **Organic / Biological:** Spray cold-pressed Neem oil (1500 ppm @ 3-5 ml/L) mixed with mild liquid soap.\n4. **Irrigation:** Switch to drip irrigation. Keep plant foliage dry and avoid overhead watering.`;
  }

  if (p.includes('fertiliz') || p.includes('nutrient') || p.includes('npk')) {
    return `🌱 **Crop Fertilization & Nutrition Guide:**\n\n1. **Basal Application:** Apply well-decomposed Farm Yard Manure (FYM 10-15 tonnes/ha) with full Phosphorous (P) and Potassium (K) dose at sowing.\n2. **Split Nitrogen (N):** Apply Nitrogen in 3 splits (sowing, vegetative growth, and flower initiation) to avoid leaching.\n3. **Micronutrients:** Foliar spray of Zinc Sulphate (0.5%) and Borax (0.2%) during peak vegetative phase prevents deficiency chlorosis.`;
  }

  if (p.includes('pest') || p.includes('insect') || p.includes('worm') || p.includes('aphid')) {
    return `🐛 **Integrated Pest Management (IPM):**\n\n1. **Physical:** Install Yellow & Blue sticky traps (15-20 per acre) for sucking pests (whiteflies, thrips, aphids).\n2. **Pheromone Traps:** Place 5-8 pheromone traps per acre for early detection of fruit borers & armyworms.\n3. **Biological:** Spray *Bacillus thuringiensis* (Bt @ 2 g/L) or *Beauveria bassiana* @ 5 g/L.\n4. **Organic:** Spray 5% Neem Seed Kernel Extract (NSKE) during evening hours.`;
  }

  return `I am ready to help! Tell me what crop issue you see or upload a leaf photo right here using the photo button below.`;
}

// Chat with AI about farming
export const chatWithAI = async (message: string, history: ChatMessage[] = []): Promise<string> => {
  const conversationContext = history
    .slice(-4)
    .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
    .join('\n');

  const prompt =
    message.includes('STRICT RULES:') || message.includes('Farmer says:')
      ? `${conversationContext ? conversationContext + '\n\n' : ''}${message}`
      : `You are AgriCloud's AI Agricultural Assistant helping Indian farmers. Reply naturally and concisely to what the user asked:\n\n${conversationContext ? conversationContext + '\n' : ''}User: ${message}`;

  // 1. Try direct client-side Gemini API call with automatic model rotation
  for (const modelName of CHAT_MODELS) {
    try {
      const m = genAI.getGenerativeModel({ model: modelName });
      const result = await m.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      if (text && text.trim().length > 0) {
        return text.trim();
      }
    } catch (clientErr: any) {
      console.warn(`Direct Gemini (${modelName}) error:`, clientErr?.message || clientErr);
    }
  }

  // 2. Try local Backend API /api/chat
  try {
    const formattedHistory = history.slice(-6).map(m => ({
      role: m.role,
      content: m.content
    }));

    const apiBase = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
    const response = await fetch(`${apiBase}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: formattedHistory })
    });

    if (response.ok) {
      const data = await response.json();
      if (data.success && data.reply) {
        return data.reply;
      }
    }
  } catch (backendErr) {
    console.warn('Backend /api/chat unavailable:', backendErr);
  }

  // 3. Fallback to specialized Agronomy response generator
  return getAgronomicFallback(message);
};

// Analyze crop disease image using Gemini Vision directly
export const analyzeCropImage = async (
  imageBase64: string,
  cropHint?: string
): Promise<{
  isPlant: boolean;
  crop: string;
  disease: string;
  confidence: number;
  treatment: string[];
  prevention: string[];
  aiInsights: string;
}> => {
  try {
    const hintInstruction =
      cropHint && cropHint !== 'Auto-detect'
        ? `\nIMPORTANT FARMER CROP SPECIFICATION: The farmer states this plant/fruit is "${cropHint}". Unless the image clearly is NOT a plant/crop at all, identify the specific disease/condition on "${cropHint}" and use "${cropHint}" as "crop".`
        : '';
    const prompt = `You are an expert plant pathologist, horticulturist, and agronomist AI.
Carefully examine this image. Your task:
STEP 1 (MANDATORY): Determine if this image actually shows a real plant, crop, leaf, stem, fruit, vegetable, corn cob, or agricultural produce.
- If the image shows a human face, person, indoor room, wall, furniture, desk, screen, animal, vehicle, or ANY non-plant object, you MUST set "isPlant": false, "crop": "Not a Plant", "disease": "No Leaf or Crop Detected", "confidence": 0.0, and explain clearly what is shown instead of guessing a plant!

STEP 2 (ONLY if isPlant is true — DO NOT MISCLASSIFY FRUITS):
1. Identify the EXACT fruit, vegetable, or crop species carefully (Fig vs Guava: check calyx crown at apex vs nodal attachment/bark scars; Dragon Fruit vs Tomato; Onion; Banana; Mango; Orange; Pomegranate; Papaya; Apple; Peach; Rice; Wheat; Chilli; Brinjal; Sugarcane; Turmeric; etc.).${hintInstruction}
2. Identify the specific disease, rot, mold, scab, blight, or pest issue affecting it (e.g., Anthracnose, Black Sigatoka, Citrus Canker, Green Mold, Bacterial Blight, Fruit Rot, Blossom End Rot, Powdery Mildew, Gray Mold, Early Blight, Late Blight, Common Rust, or "Healthy Fruit" / "Healthy Leaf" if healthy).
3. Provide realistic agricultural treatments and cultural prevention methods specific to THAT exact fruit/crop and disease.

You MUST reply ONLY with a valid JSON object matching this schema, with no markdown code blocks or preamble:
{
  "isPlant": true,
  "crop": "Exact Crop or Fruit Name (e.g. Banana, Mango, Orange, Pomegranate, Tomato, Corn (Maize), Apple, or Not a Plant)",
  "disease": "Specific Disease or Issue (e.g. Anthracnose, Citrus Canker, Blossom End Rot, Early Blight, Healthy Fruit, or No Leaf or Crop Detected)",
  "confidence": 0.95,
  "treatment": [
    "Specific treatment measure 1 (include recommended chemical/biological agent and dosage)",
    "Specific treatment measure 2",
    "Specific treatment measure 3"
  ],
  "prevention": [
    "Preventative farm practice 1",
    "Preventative farm practice 2",
    "Preventative farm practice 3"
  ],
  "insights": "Detailed 2-sentence diagnostic assessment explaining why this diagnosis was made and immediate next steps for the farmer."
}`;

    // Clean base64 data
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const mimeMatch = imageBase64.match(/data:([^;]+);/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

    const imageParts = [
      {
        inlineData: {
          data: cleanBase64,
          mimeType: mimeType,
        },
      },
    ];

    let text = '';
    for (const modelName of CHAT_MODELS) {
      try {
        console.log(`Sending image to Gemini Vision API (${modelName})...`);
        const visionModel = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
          },
        });
        const result = await visionModel.generateContent([prompt, ...imageParts]);
        const response = await result.response;
        text = response.text().trim();
        if (text) break;
      } catch (modelErr: any) {
        console.warn(`Gemini Vision (${modelName}) failed:`, modelErr?.message || modelErr);
      }
    }
    console.log('Gemini Vision Raw Output:', text);

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const crop = (parsed.crop || 'Crop').trim();
      const disease = (parsed.disease || 'Foliar Condition').trim();
      const isPlant =
        parsed.isPlant !== false &&
        !crop.toLowerCase().includes('not a plant') &&
        !crop.toLowerCase().includes('none') &&
        !disease.toLowerCase().includes('no leaf');

      if (!isPlant) {
        return {
          isPlant: false,
          crop: 'Not a Plant',
          disease: 'No Leaf or Crop Detected',
          confidence: 0,
          treatment: [
            'Place a real plant leaf or crop specimen clearly inside the scanner frame.',
            'Avoid capturing faces, indoor rooms, or unrelated objects.',
          ],
          prevention: [
            'Use good natural daylight and keep the leaf steady when capturing.',
          ],
          aiInsights:
            parsed.insights ||
            'No plant leaf or crop was detected in this image. Please capture or upload a clear photo of a plant.',
        };
      }

      let conf = typeof parsed.confidence === 'number' ? parsed.confidence : 0.92;
      if (conf > 1.0) conf = conf / 100.0;

      return {
        isPlant: true,
        crop,
        disease,
        confidence: conf,
        treatment: Array.isArray(parsed.treatment) && parsed.treatment.length > 0
          ? parsed.treatment
          : [`Apply suitable protection for ${crop} affected by ${disease}.`],
        prevention: Array.isArray(parsed.prevention) && parsed.prevention.length > 0
          ? parsed.prevention
          : ['Practice crop sanitation and certified seed planting.'],
        aiInsights: parsed.insights || `Diagnosis: ${crop} displaying symptoms characteristic of ${disease}.`,
      };
    }
  } catch (error) {
    console.error('Gemini Vision analysis error:', error);
  }

  // Fallback if network or quota completely fails
  const detectedDisease = 'Service Busy (Retry Scan)';
  const detectedCrop = cropHint && cropHint !== 'Auto-detect' ? cropHint : 'Plant';

  return {
    isPlant: true,
    crop: detectedCrop,
    disease: detectedDisease,
    confidence: 0.4,
    treatment: [
      'Apply cold-pressed Neem oil (3 ml/L) only as a mild preventive barrier if pests are present.',
      'Re-scan the photo with internet connection for exact pathogen diagnosis.',
    ],
    prevention: [
      'Maintain adequate plant spacing to facilitate canopy ventilation',
      'Use certified pathogen-free seeds and disease-resistant cultivars',
      'Avoid overhead watering; practice furrow or drip irrigation',
    ],
    aiInsights: `Could not reach cloud AI for ${detectedCrop}. Try capturing a sharper close-up or re-scanning.`,
  };
};

export const getFarmingRecommendations = async (
  crop: string,
  location: string,
  season: string
): Promise<string> => {
  return chatWithAI(`Provide farming best practices for ${crop} in ${location} during ${season} season.`);
};

export const getWeatherAdvice = async (
  weatherCondition: string,
  crop: string
): Promise<string> => {
  return chatWithAI(`How should a farmer protect ${crop} during ${weatherCondition} conditions?`);
};
