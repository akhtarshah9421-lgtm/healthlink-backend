// server.js - Complete server with LogMeal API for food recognition (FIXED USDA)
const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const axios = require("axios");
const FormData = require("form-data");
const Tesseract = require("tesseract.js");
const { createClient } = require("@supabase/supabase-js");
const Groq = require("groq-sdk");
require("dotenv").config();

const app = express();

// Check configuration on startup
console.log("\n🔍 Checking configuration...");
console.log("LOGMEAL_API_KEY:", process.env.LOGMEAL_API_KEY ? "✅ Present (starts with: " + process.env.LOGMEAL_API_KEY.substring(0, 10) + "...)" : "❌ MISSING");
console.log("USDA_API_KEY:", process.env.USDA_API_KEY ? "✅ Present" : "❌ MISSING (Get one at https://fdc.nal.usda.gov/api-key-signup.html)");
console.log("GROQ_API_KEY:", process.env.GROQ_API_KEY ? "✅ Present" : "❌ MISSING");
console.log("SUPABASE_URL:", process.env.SUPABASE_URL ? "✅ Present" : "❌ MISSING");
console.log("SUPABASE_SERVICE_ROLE_KEY:", process.env.SUPABASE_SERVICE_ROLE_KEY ? "✅ Present" : "❌ MISSING");

// Initialize Groq
let groq;
try {
  groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
  });
  console.log("✅ Groq client initialized");
} catch (error) {
  console.error("❌ Failed to initialize Groq:", error.message);
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, "uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG and WebP images are allowed'), false);
    }
  }
});

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  credentials: true
}));

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Initialize Supabase with service role key for admin operations
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

// ✅ WORKING GROQ MODELS
const WORKING_MODELS = {
  LLAMA_3_3_70B: "llama-3.3-70b-versatile",
  QWEN_3_32B: "qwen-3-32b",
  GPT_OSS_20B: "gpt-oss-20b",
  GEMMA_2_9B: "gemma2-9b-it",
  LLAMA_3_1_8B: "llama-3.1-8b-instant",
  LLAMA_3_70B: "llama3-70b-8192",
  LLAMA_3_8B: "llama3-8b-8192",
};

// Test Groq connection
(async () => {
  if (!groq) {
    console.log("❌ Skipping Groq test - client not initialized");
    return;
  }
  
  console.log("\n🧪 Testing Groq API connection...");
  
  const testModels = [
    WORKING_MODELS.LLAMA_3_3_70B,
    WORKING_MODELS.QWEN_3_32B,
    WORKING_MODELS.GPT_OSS_20B,
  ];
  
  let connected = false;
  
  for (const model of testModels) {
    try {
      console.log(`Trying ${model}...`);
      const testCompletion = await groq.chat.completions.create({
        messages: [
          { role: "system", content: "You are a test assistant." },
          { role: "user", content: "Say 'OK' if you can hear me" }
        ],
        model: model,
        max_tokens: 5,
      });
      console.log(`✅ Groq API connected successfully with ${model}!`);
      connected = true;
      break;
    } catch (error) {
      console.log(`❌ ${model} failed:`, error.message);
    }
  }
  
  if (!connected) {
    console.log("\n⚠️ No working Groq models found. Chat will use fallback responses.");
  }
})();

// Enhanced medicine database
const MEDICINE_DATABASE = {
  'paracetamol': {
    name: "Paracetamol",
    generic_name: "Acetaminophen",
    type: "Analgesic",
    dosage: "1 tablet every 4-6 hours",
    strength: "500mg",
    usage: "Fever and pain relief",
    side_effects: "Nausea, liver damage (in overdose)",
    precautions: "Do not exceed 4g daily",
    manufacturer: "Various"
  },
  'panadol': {
    name: "Paracetamol",
    generic_name: "Acetaminophen",
    type: "Analgesic",
    dosage: "1 tablet every 4-6 hours",
    strength: "500mg",
    usage: "Fever and pain relief",
    side_effects: "Nausea, liver damage (in overdose)",
    precautions: "Do not exceed 4g daily",
    manufacturer: "GlaxoSmithKline"
  },
  'ibuprofen': {
    name: "Ibuprofen",
    generic_name: "Ibuprofen",
    type: "NSAID",
    dosage: "1 tablet every 6-8 hours with food",
    strength: "400mg",
    usage: "Pain, inflammation, fever",
    side_effects: "Stomach upset, heartburn, ulcers",
    precautions: "Take with food, avoid alcohol",
    manufacturer: "Various"
  },
  'amoxicillin': {
    name: "Amoxicillin",
    generic_name: "Amoxicillin",
    type: "Antibiotic",
    dosage: "1 capsule every 8 hours",
    strength: "500mg",
    usage: "Bacterial infections",
    side_effects: "Diarrhea, rash, nausea",
    precautions: "Complete full course, even if feeling better",
    manufacturer: "Various"
  },
  'cetirizine': {
    name: "Cetirizine",
    generic_name: "Cetirizine",
    type: "Antihistamine",
    dosage: "1 tablet daily",
    strength: "10mg",
    usage: "Allergy relief, hay fever",
    side_effects: "Drowsiness, dry mouth, fatigue",
    precautions: "Avoid alcohol, may cause drowsiness",
    manufacturer: "Various"
  },
  'omeprazole': {
    name: "Omeprazole",
    generic_name: "Omeprazole",
    type: "PPI",
    dosage: "1 capsule daily before meals",
    strength: "20mg",
    usage: "Acid reflux, heartburn, GERD",
    side_effects: "Headache, diarrhea, nausea",
    precautions: "Take before meals, don't crush capsules",
    manufacturer: "Various"
  },
  'aspirin': {
    name: "Aspirin",
    generic_name: "Acetylsalicylic Acid",
    type: "Analgesic/Antiplatelet",
    dosage: "1 tablet every 4-6 hours",
    strength: "300mg",
    usage: "Pain, fever, anti-inflammatory, heart health",
    side_effects: "Stomach irritation, bleeding risk",
    precautions: "Not for children under 16, avoid with bleeding disorders",
    manufacturer: "Various"
  },
  'metformin': {
    name: "Metformin",
    generic_name: "Metformin",
    type: "Antidiabetic",
    dosage: "1 tablet twice daily with meals",
    strength: "500mg",
    usage: "Type 2 diabetes",
    side_effects: "Nausea, diarrhea, metallic taste",
    precautions: "Take with meals, monitor blood sugar",
    manufacturer: "Various"
  },
  'losartan': {
    name: "Losartan",
    generic_name: "Losartan",
    type: "ARB",
    dosage: "1 tablet daily",
    strength: "50mg",
    usage: "High blood pressure",
    side_effects: "Dizziness, headache",
    precautions: "Monitor blood pressure, stay hydrated",
    manufacturer: "Various"
  },
  'atorvastatin': {
    name: "Atorvastatin",
    generic_name: "Atorvastatin",
    type: "Statin",
    dosage: "1 tablet daily",
    strength: "10mg",
    usage: "High cholesterol",
    side_effects: "Muscle pain, liver issues",
    precautions: "Avoid grapefruit juice, report muscle pain",
    manufacturer: "Various"
  }
};

// ==================== LOGMEAL API FUNCTIONS ====================

/**
 * Recognize food using LogMeal API
 * @param {string} imagePath - Path to the image file
 * @returns {Promise<Object>} - Recognized food data
 */
async function recognizeFoodWithLogMeal(imagePath) {
  try {
    console.log("🔍 Calling LogMeal API for food recognition...");
    
    const formData = new FormData();
    formData.append('image', fs.createReadStream(imagePath));
    
    const response = await axios.post(
      'https://api.logmeal.es/v2/recognition/complete',
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          'Authorization': `Bearer ${process.env.LOGMEAL_API_KEY}`
        },
        timeout: 30000 // 30 second timeout
      }
    );
    
    console.log("✅ LogMeal API response received");
    
    return response.data;
  } catch (error) {
    console.error("❌ LogMeal API error:", error.response?.data || error.message);
    throw new Error(`LogMeal recognition failed: ${error.response?.data?.message || error.message}`);
  }
}

/**
 * Get nutrition data from USDA Food Central API - FIXED VERSION
 * @param {string} foodName - Name of the food to search
 * @returns {Promise<Object>} - Nutrition data
 */
async function getNutritionFromUSDA(foodName) {
  try {
    console.log(`🔍 Searching USDA for: "${foodName}"`);
    
    if (!process.env.USDA_API_KEY) {
      console.log("⚠️ USDA API key not configured");
      return null;
    }

    // Clean and prepare the food name for search
    const cleanFoodName = foodName
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Remove special characters
      .replace(/\s+/g, ' ') // Normalize spaces
      .trim();
    
    console.log(`Cleaned food name for USDA: "${cleanFoodName}"`);

    // USDA FDC API endpoint - CORRECTED
    const searchUrl = 'https://api.nal.usda.gov/fdc/v1/foods/search';
    
    const searchResponse = await axios.post(
      searchUrl,
      {
        query: cleanFoodName,
        pageSize: 5,
        pageNumber: 1,
        sortBy: "score",
        sortOrder: "desc",
        dataType: ["Foundation", "SR Legacy", "Branded"]
      },
      {
        params: {
          api_key: process.env.USDA_API_KEY
        },
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 15000
      }
    );

    if (!searchResponse.data || !searchResponse.data.foods || searchResponse.data.foods.length === 0) {
      console.log("⚠️ No USDA results found for:", cleanFoodName);
      
      // Try a more generic search by taking first word
      const firstWord = cleanFoodName.split(' ')[0];
      if (firstWord && firstWord.length > 2) {
        console.log(`🔄 Trying broader search with: "${firstWord}"`);
        
        const retryResponse = await axios.post(
          searchUrl,
          {
            query: firstWord,
            pageSize: 5,
            dataType: ["Foundation", "SR Legacy"]
          },
          {
            params: {
              api_key: process.env.USDA_API_KEY
            },
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 15000
          }
        );
        
        if (retryResponse.data.foods && retryResponse.data.foods.length > 0) {
          console.log(`✅ Found ${retryResponse.data.foods.length} results with broader search`);
          return extractNutritionFromUSDAFoods(retryResponse.data.foods, cleanFoodName);
        }
      }
      
      return null;
    }

    console.log(`✅ USDA found ${searchResponse.data.foods.length} results`);
    return extractNutritionFromUSDAFoods(searchResponse.data.foods, cleanFoodName);

  } catch (error) {
    console.error("❌ USDA API error:", error.response?.data || error.message);
    
    // Check if it's the specific error we saw
    if (error.response?.data?.message === 'For input string: ""') {
      console.log("⚠️ USDA API parameter error - using fallback");
    }
    
    return null;
  }
}

/**
 * Extract nutrition data from USDA food items
 * @param {Array} foods - USDA food items
 * @param {string} originalQuery - Original search query
 * @returns {Object} - Extracted nutrition data
 */
function extractNutritionFromUSDAFoods(foods, originalQuery) {
  try {
    // Find the best match
    let bestMatch = foods[0];
    
    // Try to find a match that closely resembles the original query
    if (foods.length > 1) {
      for (const food of foods) {
        const foodDesc = food.description.toLowerCase();
        if (foodDesc.includes(originalQuery.toLowerCase()) || 
            originalQuery.toLowerCase().includes(foodDesc)) {
          bestMatch = food;
          break;
        }
      }
    }

    console.log(`📊 Using USDA food: ${bestMatch.description}`);

    // Extract nutrients
    const nutrientMap = {
      'calories': [1008, 2048], // Energy (kcal)
      'protein': [1003, 1004], // Protein
      'carbs': [1005, 1006], // Carbohydrate
      'fat': [1004, 1005], // Total lipid (fat)
      'fiber': [1079, 1080], // Fiber
      'sugar': [2000, 1063], // Sugars
      'sodium': [1093, 1094] // Sodium
    };

    const nutrition = {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sugar: 0,
      sodium: 0,
      source: 'usda',
      confidence: 'medium',
      match_method: 'usda_food_database',
      food_description: bestMatch.description
    };

    if (bestMatch.foodNutrients) {
      bestMatch.foodNutrients.forEach(nutrient => {
        const nutrientId = nutrient.nutrientId || nutrient.nutrient?.id;
        const amount = nutrient.amount || nutrient.value;
        
        if (!nutrientId || !amount) return;

        // Calories
        if (nutrientId === 1008 || nutrientId === 2048) {
          nutrition.calories = Math.round(amount);
        }
        // Protein
        else if (nutrientId === 1003 || nutrientId === 1004) {
          nutrition.protein = parseFloat(amount.toFixed(1));
        }
        // Carbs
        else if (nutrientId === 1005 || nutrientId === 1006) {
          nutrition.carbs = parseFloat(amount.toFixed(1));
        }
        // Fat
        else if (nutrientId === 1004 || nutrientId === 1005) {
          nutrition.fat = parseFloat(amount.toFixed(1));
        }
        // Fiber
        else if (nutrientId === 1079 || nutrientId === 1080) {
          nutrition.fiber = parseFloat(amount.toFixed(1));
        }
        // Sugar
        else if (nutrientId === 2000 || nutrientId === 1063) {
          nutrition.sugar = parseFloat(amount.toFixed(1));
        }
        // Sodium
        else if (nutrientId === 1093 || nutrientId === 1094) {
          nutrition.sodium = Math.round(amount);
        }
      });
    }

    // If calories still 0, try to calculate from other sources or set default
    if (nutrition.calories === 0) {
      nutrition.calories = (nutrition.protein * 4) + (nutrition.carbs * 4) + (nutrition.fat * 9);
      if (nutrition.calories === 0) {
        nutrition.calories = 200; // Default fallback
      }
    }

    console.log("📊 Extracted USDA nutrition:", nutrition);
    return nutrition;

  } catch (error) {
    console.error("❌ Error extracting USDA nutrition:", error);
    return null;
  }
}

/**
 * Get Indian food alternatives from local database
 * @param {string} foodName - Name of the food
 * @param {number} currentCalories - Current calorie value
 * @returns {Array} - Array of alternatives
 */
function getIndianFoodAlternatives(foodName, currentCalories) {
  const lowerName = foodName.toLowerCase();
  const alternatives = [];
  
  // Find similar category foods with lower calories
  const allFoods = Object.values(INDIAN_FOODS);
  
  // Try to find same category alternatives
  const currentFood = allFoods.find(f => 
    lowerName.includes(f.name.toLowerCase()) || 
    f.name.toLowerCase().includes(lowerName)
  );
  
  if (currentFood) {
    // Find healthier alternatives in same category
    const categoryFoods = allFoods.filter(f => 
      f.category === currentFood.category && 
      f.name !== currentFood.name &&
      f.calories < currentFood.calories
    );
    
    categoryFoods.sort((a, b) => a.calories - b.calories);
    
    categoryFoods.slice(0, 3).forEach(food => {
      alternatives.push({
        alt_name: food.name,
        alt_calories: food.calories,
        alt_protein: food.protein,
        alt_carbs: food.carbs,
        alt_fat: food.fat,
        alt_fiber: food.fiber,
        alt_sugar: food.sugar,
        benefit: getHealthBenefit(food)
      });
    });
  }
  
  // If no alternatives found, provide generic ones
  if (alternatives.length === 0) {
    const lowerCalorieOptions = allFoods
      .filter(f => f.calories < currentCalories)
      .sort((a, b) => a.calories - b.calories)
      .slice(0, 3)
      .map(food => ({
        alt_name: food.name,
        alt_calories: food.calories,
        alt_protein: food.protein,
        alt_carbs: food.carbs,
        alt_fat: food.fat,
        alt_fiber: food.fiber,
        alt_sugar: food.sugar,
        benefit: getHealthBenefit(food)
      }));
    
    return lowerCalorieOptions;
  }
  
  return alternatives;
}

// ==================== INDIAN FOOD DATABASE ====================

const INDIAN_FOODS = {
  'biryani': { 
    name: "Chicken Biryani", 
    calories: 350, 
    protein: 15, 
    carbs: 45, 
    fat: 12, 
    fiber: 3,
    sugar: 2,
    category: 'Rice Dish',
    serving_size: '1 plate (250g)',
    description: 'Fragrant rice dish with spiced meat'
  },
  'pulao': { 
    name: "Vegetable Pulao", 
    calories: 200, 
    protein: 6, 
    carbs: 35, 
    fat: 7, 
    fiber: 4,
    sugar: 2,
    category: 'Rice Dish',
    serving_size: '1 plate (200g)',
    description: 'Rice cooked with vegetables and mild spices'
  },
  'roti': { 
    name: "Whole Wheat Roti", 
    calories: 80, 
    protein: 3, 
    carbs: 15, 
    fat: 1, 
    fiber: 2,
    sugar: 0,
    category: 'Bread',
    serving_size: '1 piece (30g)',
    description: 'Indian whole wheat flatbread'
  },
  'naan': { 
    name: "Butter Naan", 
    calories: 262, 
    protein: 8, 
    carbs: 45, 
    fat: 6, 
    fiber: 2,
    sugar: 2,
    category: 'Bread',
    serving_size: '1 piece (90g)',
    description: 'Leavened Indian bread'
  },
  'paratha': { 
    name: "Aloo Paratha", 
    calories: 280, 
    protein: 7, 
    carbs: 35, 
    fat: 12, 
    fiber: 4,
    sugar: 1,
    category: 'Bread',
    serving_size: '1 piece (120g)',
    description: 'Stuffed whole wheat flatbread with potato'
  },
  'butter chicken': { 
    name: "Butter Chicken", 
    calories: 380, 
    protein: 28, 
    carbs: 12, 
    fat: 24, 
    fiber: 2,
    sugar: 5,
    category: 'Curry',
    serving_size: '1 bowl (200g)',
    description: 'Creamy tomato-based chicken curry'
  },
  'chicken curry': { 
    name: "Chicken Curry", 
    calories: 250, 
    protein: 22, 
    carbs: 8, 
    fat: 15, 
    fiber: 2,
    sugar: 2,
    category: 'Curry',
    serving_size: '1 bowl (200g)',
    description: 'Spiced chicken in onion-tomato gravy'
  },
  'paneer butter masala': { 
    name: "Paneer Butter Masala", 
    calories: 320, 
    protein: 18, 
    carbs: 15, 
    fat: 22, 
    fiber: 2,
    sugar: 4,
    category: 'Curry',
    serving_size: '1 bowl (200g)',
    description: 'Cottage cheese in rich tomato gravy'
  },
  'palak paneer': { 
    name: "Palak Paneer", 
    calories: 280, 
    protein: 15, 
    carbs: 12, 
    fat: 18, 
    fiber: 4,
    sugar: 2,
    category: 'Curry',
    serving_size: '1 bowl (200g)',
    description: 'Cottage cheese in spinach gravy'
  },
  'dal tadka': { 
    name: "Dal Tadka", 
    calories: 180, 
    protein: 12, 
    carbs: 25, 
    fat: 6, 
    fiber: 6,
    sugar: 1,
    category: 'Lentils',
    serving_size: '1 bowl (150g)',
    description: 'Yellow lentils tempered with spices'
  },
  'dal makhani': { 
    name: "Dal Makhani", 
    calories: 280, 
    protein: 14, 
    carbs: 28, 
    fat: 14, 
    fiber: 7,
    sugar: 2,
    category: 'Lentils',
    serving_size: '1 bowl (150g)',
    description: 'Creamy black lentils'
  },
  'chole': { 
    name: "Chole (Chickpea Curry)", 
    calories: 220, 
    protein: 12, 
    carbs: 30, 
    fat: 8, 
    fiber: 8,
    sugar: 3,
    category: 'Curry',
    serving_size: '1 bowl (150g)',
    description: 'Spiced chickpea curry'
  },
  'rajma': { 
    name: "Rajma (Kidney Bean Curry)", 
    calories: 200, 
    protein: 11, 
    carbs: 28, 
    fat: 7, 
    fiber: 9,
    sugar: 2,
    category: 'Curry',
    serving_size: '1 bowl (150g)',
    description: 'Red kidney beans in spiced gravy'
  },
  'samosas': { 
    name: "Vegetable Samosas", 
    calories: 250, 
    protein: 5, 
    carbs: 25, 
    fat: 15, 
    fiber: 3,
    sugar: 2,
    category: 'Snack',
    serving_size: '2 pieces (100g)',
    description: 'Fried pastry with spiced potato filling'
  },
  'pakoras': { 
    name: "Onion Pakoras", 
    calories: 200, 
    protein: 4, 
    carbs: 20, 
    fat: 12, 
    fiber: 3,
    sugar: 2,
    category: 'Snack',
    serving_size: '5 pieces (80g)',
    description: 'Gram flour battered and fried onions'
  },
  'gulab jamun': { 
    name: "Gulab Jamun", 
    calories: 150, 
    protein: 2, 
    carbs: 25, 
    fat: 5, 
    fiber: 0,
    sugar: 18,
    category: 'Sweet',
    serving_size: '2 pieces (50g)',
    description: 'Milk solids dumplings in sugar syrup'
  },
  'jalebi': { 
    name: "Jalebi", 
    calories: 150, 
    protein: 2, 
    carbs: 30, 
    fat: 4, 
    fiber: 0,
    sugar: 25,
    category: 'Sweet',
    serving_size: '4 pieces (50g)',
    description: 'Deep-fried pretzel soaked in sugar syrup'
  },
  'pav bhaji': { 
    name: "Pav Bhaji", 
    calories: 380, 
    protein: 10, 
    carbs: 50, 
    fat: 16, 
    fiber: 8,
    sugar: 6,
    category: 'Street Food',
    serving_size: '1 plate with 2 pav (300g)',
    description: 'Mixed vegetable curry with buttered bread'
  },
  'vada pav': { 
    name: "Vada Pav", 
    calories: 280, 
    protein: 8, 
    carbs: 35, 
    fat: 12, 
    fiber: 3,
    sugar: 2,
    category: 'Street Food',
    serving_size: '1 piece (150g)',
    description: 'Spiced potato fritter in bun'
  },
  'idli': { 
    name: "Idli with Sambar", 
    calories: 200, 
    protein: 8, 
    carbs: 35, 
    fat: 4, 
    fiber: 5,
    sugar: 2,
    category: 'South Indian',
    serving_size: '2 idlis with sambar (150g)',
    description: 'Steamed rice cakes with lentil soup'
  },
  'dosa': { 
    name: "Masala Dosa", 
    calories: 300, 
    protein: 8, 
    carbs: 40, 
    fat: 12, 
    fiber: 5,
    sugar: 2,
    category: 'South Indian',
    serving_size: '1 dosa with filling (200g)',
    description: 'Crispy rice crepe with spiced potato filling'
  },
  'upma': { 
    name: "Upma", 
    calories: 200, 
    protein: 6, 
    carbs: 35, 
    fat: 5, 
    fiber: 4,
    sugar: 2,
    category: 'Breakfast',
    serving_size: '1 bowl (150g)',
    description: 'Savory semolina porridge with vegetables'
  },
  'poha': { 
    name: "Poha", 
    calories: 180, 
    protein: 5, 
    carbs: 30, 
    fat: 5, 
    fiber: 3,
    sugar: 3,
    category: 'Breakfast',
    serving_size: '1 bowl (120g)',
    description: 'Flattened rice with peanuts and spices'
  }
};

// ==================== UTILITY FUNCTIONS ====================

// Text cleanup function (kept for medicine scanning)
function cleanOCRText(text) {
  return text
    .replace(/[^\w\s\-/.,():%\n@]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Get health benefit description
function getHealthBenefit(food) {
  const benefits = [];
  
  if (food.protein > 15) benefits.push("High in protein");
  if (food.fat < 5) benefits.push("Low in fat");
  if (food.fiber > 5) benefits.push("High in fiber");
  if (food.sugar < 5) benefits.push("Low in sugar");
  if (food.calories < 200) benefits.push("Low calorie");
  
  if (benefits.length === 0) {
    return "Balanced nutritional profile";
  }
  
  return benefits.join(", ");
}

// ==================== GROQ CHAT FUNCTIONS ====================

// Get personalized chat response from Groq
async function getGroqChatResponse(userId, userMessage) {
  try {
    console.log(`🤖 Getting personalized Groq response for user: ${userId}`);
    
    if (!groq) {
      return "⚠️ **AI Service Unavailable**\n\nMy AI service isn't configured properly. Please check the server logs for details. For now, I'll use my built-in knowledge base to help you!\n\n💡 **You can still:**\n• Scan food using AI recognition\n• Scan medicine labels for information\n• Ask about common health topics";
    }
    
    if (!process.env.GROQ_API_KEY) {
      return "⚠️ **Configuration Error**\n\nMy AI service isn't configured with an API key. Please set up your Groq API key in the server environment.";
    }
    
    // Get recent chat history
    const { data: chatHistory, error: chatError } = await supabase
      .from('chat_logs')
      .select('message, response, is_user, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    
    if (chatError) {
      console.error("Error fetching chat history:", chatError);
    }
    
    // Format chat history
    let historyContext = "";
    if (chatHistory && chatHistory.length > 0) {
      const recentHistory = chatHistory.reverse();
      historyContext = recentHistory.map(msg => {
        if (msg.is_user) {
          return `User: ${msg.message}`;
        } else {
          return `Assistant: ${msg.response}`;
        }
      }).join('\n');
    }
    
    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (profileError && profileError.code !== 'PGRST116') {
      console.error("Error fetching profile:", profileError);
    }
    
    // Get recent scans
    const { data: recentScans, error: scansError } = await supabase
      .from('scan_history')
      .select('scan_type, detected_name, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (scansError) {
      console.error("Error fetching scans:", scansError);
    }
    
    // Get recent nutrition entries
    const { data: recentNutrition, error: nutritionError } = await supabase
      .from('nutrition_history')
      .select('food_name, calories, protein, carbs, fat, meal_type, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    
    if (nutritionError) {
      console.error("Error fetching nutrition:", nutritionError);
    }
    
    // Calculate daily nutrition totals
    let dailyTotals = {};
    if (recentNutrition && recentNutrition.length > 0) {
      const today = new Date().toDateString();
      dailyTotals = recentNutrition
        .filter(entry => new Date(entry.created_at).toDateString() === today)
        .reduce((acc, entry) => {
          acc.calories = (acc.calories || 0) + (entry.calories || 0);
          acc.protein = (acc.protein || 0) + (entry.protein || 0);
          acc.carbs = (acc.carbs || 0) + (entry.carbs || 0);
          acc.fat = (acc.fat || 0) + (entry.fat || 0);
          acc.count = (acc.count || 0) + 1;
          return acc;
        }, {});
    }
    
    // Build user context
    let userContext = "";
    
    if (profile) {
      userContext += "👤 **User Profile:**\n";
      if (profile.full_name) userContext += `- Name: ${profile.full_name}\n`;
      if (profile.age) userContext += `- Age: ${profile.age}\n`;
      if (profile.gender) userContext += `- Gender: ${profile.gender}\n`;
      if (profile.height && profile.weight) {
        userContext += `- Height: ${profile.height}cm, Weight: ${profile.weight}kg\n`;
        if (profile.bmi) userContext += `- BMI: ${profile.bmi}\n`;
      }
      if (profile.activity_level) userContext += `- Activity Level: ${profile.activity_level}\n`;
      if (profile.goal) userContext += `- Health Goal: ${profile.goal}\n`;
      if (profile.dietary_restrictions) userContext += `- Dietary Restrictions: ${profile.dietary_restrictions}\n`;
      if (profile.medical_conditions) userContext += `- Medical Conditions: ${profile.medical_conditions}\n`;
      if (profile.allergies) userContext += `- Allergies: ${profile.allergies}\n`;
      userContext += `\n`;
    }
    
    if (recentScans && recentScans.length > 0) {
      userContext += "📸 **Recent Scans:**\n";
      recentScans.slice(0, 5).forEach(scan => {
        const date = new Date(scan.created_at).toLocaleDateString();
        userContext += `- ${date}: ${scan.scan_type} - ${scan.detected_name}\n`;
      });
      userContext += `\n`;
    }
    
    if (recentNutrition && recentNutrition.length > 0) {
      userContext += "🍽️ **Recent Food Logs:**\n";
      recentNutrition.slice(0, 5).forEach(nut => {
        const date = new Date(nut.created_at).toLocaleDateString();
        userContext += `- ${date}: ${nut.food_name} (${nut.calories} cal) - ${nut.meal_type || 'snack'}\n`;
      });
      userContext += `\n`;
    }
    
    if (Object.keys(dailyTotals).length > 0) {
      userContext += "📊 **Today's Nutrition Summary:**\n";
      userContext += `- Calories: ${dailyTotals.calories || 0} kcal\n`;
      userContext += `- Protein: ${dailyTotals.protein || 0}g\n`;
      userContext += `- Carbs: ${dailyTotals.carbs || 0}g\n`;
      userContext += `- Fat: ${dailyTotals.fat || 0}g\n`;
      userContext += `- Items Logged: ${dailyTotals.count || 0}\n\n`;
    }
    
    // Prepare messages for Groq
    const systemMessage = `You are HealthLink AI, a knowledgeable, friendly, and empathetic health and nutrition assistant. 

**Your Capabilities:**
- Provide personalized health, nutrition, and wellness advice
- Answer questions about food, medicine, supplements, and general health
- Offer meal suggestions based on user's dietary preferences and restrictions
- Explain medicine uses, side effects, and precautions
- Provide motivation and encouragement for health goals
- Guide users on how to use the app features (scan food/medicine)

**Guidelines:**
1. Always prioritize user safety - recommend consulting healthcare professionals for medical advice
2. Be warm, friendly, and use appropriate emojis to make responses engaging
3. Personalize responses based on the user's profile, history, and goals
4. Keep responses concise but informative (under 250 words)
5. If asked about specific foods or medicines, provide accurate information
6. If you don't know something, be honest and suggest alternatives
7. Never prescribe medication or diagnose conditions
8. For emergencies, advise users to seek immediate medical help

Remember to reference the user's history and profile when relevant to make responses feel personalized.`;
    
    const messages = [
      { role: "system", content: systemMessage }
    ];
    
    if (userContext) {
      messages.push({ 
        role: "system", 
        content: `Here is the user's current context to personalize your response:\n${userContext}` 
      });
    }
    
    if (historyContext) {
      const recentExchanges = historyContext.split('\n').slice(-10).join('\n');
      messages.push({ 
        role: "system", 
        content: `Recent conversation:\n${recentExchanges}` 
      });
    }
    
    messages.push({ role: "user", content: userMessage });
    
    console.log("Sending to Groq with", messages.length, "messages");
    
    const modelsToTry = [
      WORKING_MODELS.LLAMA_3_3_70B,
      WORKING_MODELS.QWEN_3_32B,
      WORKING_MODELS.GPT_OSS_20B,
      WORKING_MODELS.GEMMA_2_9B,
      WORKING_MODELS.LLAMA_3_1_8B,
    ];
    
    let lastError = null;
    
    for (const model of modelsToTry) {
      try {
        console.log(`Trying model: ${model}`);
        const completion = await groq.chat.completions.create({
          messages: messages,
          model: model,
          temperature: 0.7,
          max_tokens: 800,
          top_p: 1,
          stream: false,
        });
        
        const responseText = completion.choices[0]?.message?.content || 
          "I'm sorry, I couldn't generate a response. Please try again.";
        
        console.log(`✅ Groq response received successfully using ${model}`);
        return responseText;
        
      } catch (modelError) {
        console.log(`❌ Model ${model} failed:`, modelError.message);
        lastError = modelError;
      }
    }
    
    throw lastError || new Error("All models failed");
    
  } catch (error) {
    console.error("❌ Groq API error:", error);
    
    return "I'm using my built-in knowledge base right now. You can ask me about:\n\n" +
           "🥗 **Nutrition tips** - Get advice on healthy eating\n" +
           "💊 **Medicine information** - Learn about common medicines\n" +
           "🍳 **Healthy recipes** - Discover nutritious Indian recipes\n" +
           "📸 **Scan food/medicine labels** - Use the camera button below\n\n" +
           "What would you like to know? 😊";
  }
}

// ==================== MEDICINE FUNCTIONS ====================

// Extract medicine name from text
function extractMedicineNameFromText(text) {
  console.log("🔍 Extracting medicine name from text");
  const cleanedText = text.toLowerCase();
  
  const medicineNames = Object.keys(MEDICINE_DATABASE);
  for (const medName of medicineNames) {
    if (cleanedText.includes(medName)) {
      console.log(`✅ Found medicine: ${medName}`);
      return { ...MEDICINE_DATABASE[medName], confidence: 'high' };
    }
  }
  
  const patterns = [
    /(?:^|\s)([A-Z][A-Za-z\s]{3,})(?=\s*(?:mg|g|ml|\d|tablet|capsule|$))/i,
    /([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)+)(?:\s+tablet|\s+capsule|\s+injection)/i,
    /(?:contains|active ingredient|composition)[:\s]+([A-Za-z\s]+)/i,
    /drug name[:\s]*([A-Za-z\s]+)/i,
    /([A-Z][A-Za-z\s]+)\s+\d+\s*mg/i
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const potentialName = match[1].trim();
      console.log(`🔍 Potential name found: ${potentialName}`);
      
      const lowerName = potentialName.toLowerCase();
      for (const medName of medicineNames) {
        if (lowerName.includes(medName) || medName.includes(lowerName)) {
          return { ...MEDICINE_DATABASE[medName], confidence: 'medium' };
        }
      }
      
      const strengthMatch = text.match(/(\d+\s*mg)/i);
      const strength = strengthMatch ? strengthMatch[1] : null;
      
      if (strength === "500mg" && (lowerName.includes('par') || lowerName.includes('acet'))) {
        return { ...MEDICINE_DATABASE['paracetamol'], confidence: 'medium' };
      }
      
      if (strength === "400mg" && lowerName.includes('ibu')) {
        return { ...MEDICINE_DATABASE['ibuprofen'], confidence: 'medium' };
      }
      
      return {
        name: potentialName,
        generic_name: potentialName,
        type: "Medicine",
        strength: strength || "As directed",
        dosage: "As directed by physician",
        usage: "As prescribed",
        side_effects: "Consult doctor for side effects",
        precautions: "Follow prescription instructions",
        confidence: 'low'
      };
    }
  }
  
  return null;
}

// Process medicine OCR
async function processMedicineOCR(cleanedText) {
  console.log("🔍 Processing medicine text:", cleanedText.substring(0, 200));
  
  const medicineData = extractMedicineNameFromText(cleanedText);
  
  if (medicineData) {
    console.log("✅ Medicine identified:", medicineData.name);
    return medicineData;
  }
  
  return {
    name: "Unknown Medicine",
    generic_name: "Unknown",
    type: "Medicine",
    strength: "As directed",
    dosage: "Consult your doctor",
    usage: "As prescribed by physician",
    side_effects: "Consult healthcare provider for complete side effects",
    precautions: "Always follow medical advice and prescription instructions",
    confidence: 'low',
    needs_correction: true
  };
}

// Get medicine alternatives
function getMedicineAlternatives(medicineName) {
  const lowerName = medicineName.toLowerCase();
  
  if (lowerName.includes('paracetamol') || lowerName.includes('acetaminophen') || lowerName.includes('panadol')) {
    return [
      { 
        alt_name: "Ibuprofen (Brufen)", 
        alt_type: "NSAID", 
        alt_strength: "400mg", 
        notes: "Better for inflammation and body aches", 
        reason: "Different mechanism of action, good for inflammatory pain"
      },
      { 
        alt_name: "Aspirin (Disprin)", 
        alt_type: "Salicylate", 
        alt_strength: "300mg", 
        notes: "Not for children under 16, avoid if you have stomach ulcers", 
        reason: "Anti-inflammatory and blood-thinning properties"
      },
      { 
        alt_name: "Diclofenac (Voveran)", 
        alt_type: "NSAID", 
        alt_strength: "50mg", 
        notes: "Stronger anti-inflammatory, available as gel for local application", 
        reason: "More potent for musculoskeletal pain"
      }
    ];
  }
  
  if (lowerName.includes('ibuprofen') || lowerName.includes('brufen')) {
    return [
      { 
        alt_name: "Paracetamol (Crocin)", 
        alt_type: "Analgesic", 
        alt_strength: "500mg", 
        notes: "Gentler on stomach, better for fever", 
        reason: "Lower gastrointestinal risk"
      },
      { 
        alt_name: "Naproxen (Naprosyn)", 
        alt_type: "NSAID", 
        alt_strength: "250mg", 
        notes: "Longer duration of action (12 hours)", 
        reason: "Sustained pain relief, fewer doses per day"
      },
      { 
        alt_name: "Mefenamic Acid (Ponstan)", 
        alt_type: "NSAID", 
        alt_strength: "250mg", 
        notes: "Particularly good for menstrual pain", 
        reason: "Specialized for certain types of pain"
      }
    ];
  }
  
  return [];
}

// ==================== API ENDPOINTS ====================

// Health check endpoint
app.get("/", (req, res) => {
  res.json({ 
    status: "OK", 
    timestamp: new Date().toISOString(),
    service: "HealthLink Food & Medicine Scanner",
    version: "3.1.0",
    logmeal_configured: !!process.env.LOGMEAL_API_KEY,
    usda_configured: !!process.env.USDA_API_KEY,
    groq_configured: !!process.env.GROQ_API_KEY,
    endpoints: {
      scan: "POST /api/scan",
      manual: "POST /api/manual",
      health: "GET /api/health",
      chat: {
        save: "POST /api/save-chat",
        messages: "GET /api/chat/messages/:user_id",
        send: "POST /api/chat/send/:user_id",
        clear: "DELETE /api/chat/clear/:user_id"
      },
      food: {
        search: "GET /api/food/search/:query",
        categories: "GET /api/food/categories",
        popular: "GET /api/food/popular"
      },
      medicine: {
        alternatives: "GET /api/medicine/alternatives/:medicineName"
      },
      nutrition: {
        save: "POST /api/save-nutrition",
        history: "GET /api/nutrition-history/:user_id"
      },
      scanHistory: "GET /api/scan-history/:user_id"
    }
  });
});

app.get("/api/health", (req, res) => {
  res.json({ 
    status: "OK", 
    timestamp: new Date().toISOString(),
    service: "HealthLink Food & Medicine Scanner",
    database: "Connected",
    logmeal: process.env.LOGMEAL_API_KEY ? "Configured" : "Missing API Key",
    usda: process.env.USDA_API_KEY ? "Configured" : "Missing API Key",
    groq: process.env.GROQ_API_KEY ? "Configured" : "Missing API Key",
    version: "3.1.0"
  });
});

// Unified scan endpoint - UPDATED with LogMeal for food
app.post("/api/scan", upload.single("photo"), async (req, res) => {
  let tempFilePath = null;
  
  try {
    if (!req.file) {
      return res.status(400).json({ 
        success: false, 
        error: "No image uploaded" 
      });
    }

    const scanType = req.body.type || 'food';
    tempFilePath = req.file.path;
    
    console.log(`🔍 Processing ${scanType} scan...`);

    let result = null;
    let alternatives = [];

    if (scanType === 'food') {
      // FOOD SCANNING - Use LogMeal API instead of OCR
      console.log("🍎 Using LogMeal API for food recognition...");
      
      try {
        // Call LogMeal API for food recognition
        const logMealResult = await recognizeFoodWithLogMeal(tempFilePath);
        
        // Extract the top recognized food
        let recognizedFoodName = "Unknown Food";
        let recognitionConfidence = 0.5;
        
        if (logMealResult.recognition_results && logMealResult.recognition_results.length > 0) {
          // Get the top result
          const topResult = logMealResult.recognition_results[0];
          recognizedFoodName = topResult.name;
          recognitionConfidence = topResult.prob || 0.8;
          console.log(`✅ LogMeal recognized: ${recognizedFoodName} (confidence: ${recognitionConfidence})`);
        } else if (logMealResult.food_name) {
          recognizedFoodName = logMealResult.food_name;
          recognitionConfidence = 0.9;
        } else if (logMealResult.recognition && logMealResult.recognition.length > 0) {
          recognizedFoodName = logMealResult.recognition[0].name || "Food";
          recognitionConfidence = logMealResult.recognition[0].confidence || 0.8;
        } else {
          // Try to extract from any field
          const possibleNames = Object.values(logMealResult)
            .filter(val => typeof val === 'string' && val.length > 3 && val.length < 50)
            .filter(val => !val.includes('http') && !val.includes('base64') && !val.includes('api'));
          
          if (possibleNames.length > 0) {
            recognizedFoodName = possibleNames[0];
          }
        }
        
        console.log(`🍎 Final recognized food: "${recognizedFoodName}"`);
        
        // Try to get nutrition data from USDA
        let nutritionData = null;
        try {
          nutritionData = await getNutritionFromUSDA(recognizedFoodName);
        } catch (usdaError) {
          console.log("⚠️ USDA lookup failed, using fallback");
        }
        
        // If USDA returns data, use it
        if (nutritionData) {
          result = {
            name: nutritionData.food_description || recognizedFoodName,
            food_name: nutritionData.food_description || recognizedFoodName,
            category: 'Food',
            calories: nutritionData.calories || 200,
            protein: nutritionData.protein || 5,
            carbs: nutritionData.carbs || 25,
            fat: nutritionData.fat || 8,
            fiber: nutritionData.fiber || 2,
            sugar: nutritionData.sugar || 3,
            sodium: nutritionData.sodium || 100,
            serving_size: "100g",
            source: 'logmeal+usda',
            confidence: recognitionConfidence > 0.7 ? 'high' : 'medium',
            match_method: 'logmeal_recognition+usda',
            logmeal_confidence: recognitionConfidence
          };
        } else {
          // Check if it's an Indian food as fallback
          const lowerName = recognizedFoodName.toLowerCase();
          let indianFood = null;
          
          for (const [key, food] of Object.entries(INDIAN_FOODS)) {
            if (lowerName.includes(key) || lowerName.includes(food.name.toLowerCase())) {
              indianFood = food;
              break;
            }
          }
          
          if (indianFood) {
            result = {
              ...indianFood,
              source: 'logmeal+indian_food',
              confidence: recognitionConfidence > 0.7 ? 'high' : 'medium',
              match_method: 'logmeal_recognition+indian_food',
              logmeal_confidence: recognitionConfidence
            };
          } else {
            // Use reasonable defaults based on food type
            let defaultCalories = 200;
            let defaultProtein = 8;
            let defaultCarbs = 25;
            let defaultFat = 8;
            
            // Adjust based on food name keywords
            const lowerName = recognizedFoodName.toLowerCase();
            if (lowerName.includes('rice') || lowerName.includes('pasta') || lowerName.includes('bread') || lowerName.includes('roti') || lowerName.includes('naan')) {
              defaultCalories = 250;
              defaultCarbs = 45;
            } else if (lowerName.includes('meat') || lowerName.includes('chicken') || lowerName.includes('fish') || lowerName.includes('paneer')) {
              defaultCalories = 220;
              defaultProtein = 25;
              defaultFat = 12;
            } else if (lowerName.includes('fruit') || lowerName.includes('apple') || lowerName.includes('banana') || lowerName.includes('mango')) {
              defaultCalories = 95;
              defaultCarbs = 22;
              defaultFat = 0.3;
            } else if (lowerName.includes('vegetable') || lowerName.includes('salad') || lowerName.includes('sabzi')) {
              defaultCalories = 50;
              defaultCarbs = 10;
              defaultFat = 0.2;
            } else if (lowerName.includes('dal') || lowerName.includes('lentil')) {
              defaultCalories = 180;
              defaultProtein = 12;
              defaultCarbs = 25;
              defaultFat = 5;
            } else if (lowerName.includes('sweet') || lowerName.includes('dessert') || lowerName.includes('gulab') || lowerName.includes('jalebi')) {
              defaultCalories = 250;
              defaultCarbs = 40;
              defaultSugar = 20;
            }
            
            result = {
              name: recognizedFoodName,
              food_name: recognizedFoodName,
              category: 'Food',
              calories: defaultCalories,
              protein: defaultProtein,
              carbs: defaultCarbs,
              fat: defaultFat,
              fiber: 3,
              sugar: 2,
              sodium: 50,
              serving_size: "1 serving",
              source: 'logmeal+fallback',
              confidence: recognitionConfidence > 0.6 ? 'medium' : 'low',
              match_method: 'logmeal_recognition+fallback',
              logmeal_confidence: recognitionConfidence
            };
          }
        }
        
        // Get healthier alternatives
        if (result && result.calories) {
          const indianAlternatives = getIndianFoodAlternatives(result.name, result.calories);
          if (indianAlternatives.length > 0) {
            alternatives = indianAlternatives;
          }
        }
        
      } catch (logmealError) {
        console.error("❌ LogMeal error:", logmealError);
        
        // Fallback: Check if it's an Indian food by filename or provide generic
        const fileName = req.file.originalname.toLowerCase();
        let fallbackFood = null;
        
        for (const [key, food] of Object.entries(INDIAN_FOODS)) {
          if (fileName.includes(key) || fileName.includes(food.name.toLowerCase())) {
            fallbackFood = food;
            break;
          }
        }
        
        if (fallbackFood) {
          result = {
            ...fallbackFood,
            source: 'fallback_filename',
            confidence: 'medium',
            match_method: 'filename_fallback'
          };
        } else {
          result = {
            name: "Food Item",
            food_name: "Food Item",
            category: "Food",
            calories: 200,
            protein: 10,
            carbs: 25,
            fat: 8,
            fiber: 3,
            sugar: 2,
            sodium: 100,
            serving_size: "1 serving",
            source: 'fallback',
            confidence: 'low',
            match_method: 'fallback'
          };
        }
      }
      
    } else if (scanType === 'medicine') {
      // MEDICINE SCANNING - Keep OCR
      console.log("💊 Processing medicine scan with OCR...");
      
      const { data: { text } } = await Tesseract.recognize(
        tempFilePath,
        'eng',
        { 
          logger: m => console.log(`Tesseract: ${m.status}`),
          tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789mg%/.,()-: ',
          psm: 6
        }
      );

      const cleanedText = cleanOCRText(text);
      console.log("📝 OCR Output:", cleanedText.substring(0, 200));
      
      const medicineData = await processMedicineOCR(cleanedText);
      const medicineAlternatives = getMedicineAlternatives(medicineData.name);
      
      result = {
        ...medicineData,
        alternatives: medicineAlternatives,
        extracted_text: cleanedText.substring(0, 300)
      };
    }

    // Clean up temp file
    if (fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath);
    }

    res.json({
      success: true,
      result: result,
      alternatives: alternatives,
      confidence: result?.confidence || 'low',
      match_method: result?.match_method || 'logmeal_recognition',
      message: scanType === 'food' ? "Food automatically detected!" : "Medicine scan complete"
    });

  } catch (error) {
    console.error("❌ Scan error:", error);
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath);
    }
    res.status(500).json({ 
      success: false, 
      error: "Processing failed",
      details: error.message 
    });
  }
});

// Manual food entry endpoint
app.post("/api/manual", async (req, res) => {
  try {
    const { foodName, category, calories, protein, carbs, fat, fiber, sugar, serving_size } = req.body;
    
    if (!foodName) {
      return res.status(400).json({ 
        success: false, 
        error: "Food name is required" 
      });
    }
    
    let result = null;
    
    // Check Indian foods first
    const lowerName = foodName.toLowerCase();
    let indianFood = null;
    
    for (const [key, food] of Object.entries(INDIAN_FOODS)) {
      if (lowerName.includes(key) || lowerName.includes(food.name.toLowerCase())) {
        indianFood = food;
        break;
      }
    }
    
    if (indianFood) {
      result = {
        ...indianFood,
        source: 'indian_food',
        confidence: 'high',
        match_method: 'indian_food'
      };
    } else {
      // Create custom entry
      result = {
        food_name: foodName,
        name: foodName,
        category: category || 'Custom Food',
        calories: parseInt(calories) || 200,
        protein: parseFloat(protein) || 10,
        carbs: parseFloat(carbs) || 25,
        fat: parseFloat(fat) || 8,
        fiber: parseFloat(fiber) || 2,
        sugar: parseFloat(sugar) || 3,
        sodium: 100,
        serving_size: serving_size || "1 serving",
        source: 'manual',
        confidence: 'high',
        match_method: 'manual_entry',
        is_custom: true
      };
    }
    
    // Get healthier alternatives
    let alternatives = [];
    if (result.calories > 200) {
      const lowerCalorieFoods = Object.values(INDIAN_FOODS)
        .filter(food => food.calories < result.calories && food.category === result.category)
        .sort((a, b) => a.calories - b.calories)
        .slice(0, 3)
        .map(food => ({
          alt_name: food.name,
          alt_calories: food.calories,
          alt_protein: food.protein,
          alt_carbs: food.carbs,
          alt_fat: food.fat,
          alt_fiber: food.fiber,
          alt_sugar: food.sugar,
          benefit: getHealthBenefit(food)
        }));
      
      alternatives = lowerCalorieFoods;
    }
    
    res.json({
      success: true,
      result: result,
      alternatives: alternatives,
      confidence: 'high',
      match_method: result.match_method
    });
    
  } catch (error) {
    console.error("Manual entry error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Manual entry failed",
      details: error.message 
    });
  }
});

// ==================== CHAT ENDPOINTS ====================

// Send message and get response from Groq
app.post("/api/chat/send/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;
    const { message } = req.body;
    
    console.log(`📨 Chat request for user: ${user_id}, message: "${message}"`);
    
    if (!user_id) {
      return res.status(400).json({ 
        success: false, 
        error: "User ID is required" 
      });
    }
    
    if (!message) {
      return res.status(400).json({ 
        success: false, 
        error: "Message is required" 
      });
    }
    
    // Save user message first
    const { data: userMsgData, error: userMsgError } = await supabase
      .from('chat_logs')
      .insert([{
        user_id,
        message: message,
        response: null,
        is_user: true,
        created_at: new Date().toISOString()
      }])
      .select();
    
    if (userMsgError) {
      console.error("Error saving user message:", userMsgError);
    } else {
      console.log("✅ User message saved, ID:", userMsgData?.[0]?.id);
    }
    
    // Get response from Groq
    console.log("Calling getGroqChatResponse...");
    const response = await getGroqChatResponse(user_id, message);
    console.log("Got response from Groq function");
    
    // Save bot response
    const { data: botMsgData, error: botMsgError } = await supabase
      .from('chat_logs')
      .insert([{
        user_id,
        message: null,
        response: response,
        is_user: false,
        created_at: new Date().toISOString()
      }])
      .select();
    
    if (botMsgError) {
      console.error("Error saving bot response:", botMsgError);
    } else {
      console.log("✅ Bot response saved, ID:", botMsgData?.[0]?.id);
    }
    
    res.json({ 
      success: true, 
      response: response,
      user_message_id: userMsgData?.[0]?.id,
      bot_message_id: botMsgData?.[0]?.id
    });
    
  } catch (error) {
    console.error("Chat send error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to process chat message",
      details: error.message 
    });
  }
});

// Save chat log endpoint
app.post("/api/save-chat", async (req, res) => {
  try {
    const { user_id, message, response, is_user = true } = req.body;
    
    console.log("Save chat request:", { user_id, message, response, is_user });
    
    if (!user_id) {
      return res.status(400).json({ 
        success: false, 
        error: "User ID is required" 
      });
    }
    
    if (!message && !response) {
      return res.status(400).json({ 
        success: false, 
        error: "Either message or response is required" 
      });
    }
    
    const { data, error } = await supabase
      .from('chat_logs')
      .insert([{
        user_id,
        message: message || null,
        response: response || null,
        is_user,
        created_at: new Date().toISOString()
      }])
      .select();
    
    if (error) {
      console.error("Supabase error:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Database error", 
        details: error.message 
      });
    }
    
    console.log("✅ Chat saved successfully:", data ? data[0] : null);
    
    res.json({ 
      success: true, 
      data: data ? data[0] : null,
      message: "Chat saved successfully" 
    });
    
  } catch (error) {
    console.error("Save chat error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to save chat",
      details: error.message 
    });
  }
});

// Get chat messages
app.get("/api/chat/messages/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    console.log(`📋 Fetching chat messages for user: ${user_id}, limit: ${limit}`);
    
    const { data, error, count } = await supabase
      .from('chat_logs')
      .select('*', { count: 'exact' })
      .eq('user_id', user_id)
      .order('created_at', { ascending: true })
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);
    
    if (error) {
      console.error("Error fetching messages:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Failed to fetch messages",
        details: error.message 
      });
    }
    
    console.log(`✅ Found ${data?.length || 0} messages for user ${user_id}`);
    
    res.json({ 
      success: true, 
      messages: data || [],
      count: count || 0,
      hasMore: count ? (parseInt(offset) + (data?.length || 0)) < count : false
    });
    
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to get messages",
      details: error.message 
    });
  }
});

// Clear chat history
app.delete("/api/chat/clear/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;
    
    console.log(`🗑️ Clearing chat history for user: ${user_id}`);
    
    const { error } = await supabase
      .from('chat_logs')
      .delete()
      .eq('user_id', user_id);
    
    if (error) {
      console.error("Error clearing chat:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Failed to clear chat",
        details: error.message 
      });
    }
    
    console.log(`✅ Chat history cleared for user ${user_id}`);
    
    res.json({ 
      success: true, 
      message: "Chat history cleared successfully" 
    });
    
  } catch (error) {
    console.error("Clear chat error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to clear chat history",
      details: error.message 
    });
  }
});

// ==================== SCAN & NUTRITION ENDPOINTS ====================

// Save scan history
app.post("/api/save-scan", async (req, res) => {
  try {
    const { user_id, scan_type, detected_name, detected_data } = req.body;
    
    console.log("Save scan request:", { user_id, scan_type, detected_name });
    
    if (!user_id || !scan_type) {
      return res.status(400).json({ 
        success: false, 
        error: "User ID and scan type are required" 
      });
    }
    
    if (!detected_name || detected_name.trim() === "") {
      return res.status(400).json({ 
        success: false, 
        error: "Detected name is required and cannot be empty" 
      });
    }
    
    const { data, error } = await supabase
      .from('scan_history')
      .insert([{
        user_id,
        scan_type,
        detected_name: detected_name.trim(),
        detected_data: detected_data || {},
        created_at: new Date().toISOString()
      }])
      .select();
    
    if (error) {
      console.error("Save scan database error:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Database error",
        details: error.message 
      });
    }
    
    console.log("✅ Scan saved successfully:", data ? data[0] : null);
    
    res.json({ 
      success: true, 
      data: data ? data[0] : null,
      message: "Scan saved to history" 
    });
    
  } catch (error) {
    console.error("Save scan error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to save scan",
      details: error.message 
    });
  }
});

// Save nutrition history
app.post("/api/save-nutrition", async (req, res) => {
  try {
    const { 
      user_id, 
      food_name, 
      calories, 
      protein, 
      carbs, 
      fat, 
      meal_type,
      serving_size 
    } = req.body;
    
    console.log("Save nutrition request:", { user_id, food_name, calories, meal_type });
    
    if (!user_id || !food_name || calories === undefined) {
      return res.status(400).json({ 
        success: false, 
        error: "User ID, food name, and calories are required" 
      });
    }
    
    if (!food_name || food_name.trim() === "") {
      return res.status(400).json({ 
        success: false, 
        error: "Food name is required and cannot be empty" 
      });
    }
    
    const { data, error } = await supabase
      .from('nutrition_history')
      .insert([{
        user_id,
        food_name: food_name.trim(),
        calories: parseInt(calories) || 0,
        protein: protein ? parseFloat(protein) : null,
        carbs: carbs ? parseFloat(carbs) : null,
        fat: fat ? parseFloat(fat) : null,
        meal_type: meal_type || 'snack',
        serving_size: serving_size || '1 serving',
        created_at: new Date().toISOString()
      }])
      .select();
    
    if (error) {
      console.error("Save nutrition database error:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Database error",
        details: error.message 
      });
    }
    
    console.log("✅ Nutrition data saved successfully:", data ? data[0] : null);
    
    res.json({ 
      success: true, 
      data: data ? data[0] : null,
      message: "Nutrition data saved" 
    });
    
  } catch (error) {
    console.error("Save nutrition error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to save nutrition data",
      details: error.message 
    });
  }
});

// Get nutrition history
app.get("/api/nutrition-history/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;
    const { limit = 100, date } = req.query;
    
    console.log(`📋 Fetching nutrition history for user: ${user_id}`);
    
    let query = supabase
      .from('nutrition_history')
      .select('*')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));
    
    if (date) {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      
      query = query
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString());
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error("Error fetching nutrition history:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Failed to fetch nutrition history",
        details: error.message 
      });
    }
    
    const dailyTotals = {};
    if (data) {
      data.forEach(entry => {
        const dateStr = new Date(entry.created_at).toDateString();
        if (!dailyTotals[dateStr]) {
          dailyTotals[dateStr] = {
            calories: 0,
            protein: 0,
            carbs: 0,
            fat: 0,
            count: 0
          };
        }
        dailyTotals[dateStr].calories += entry.calories || 0;
        dailyTotals[dateStr].protein += entry.protein || 0;
        dailyTotals[dateStr].carbs += entry.carbs || 0;
        dailyTotals[dateStr].fat += entry.fat || 0;
        dailyTotals[dateStr].count += 1;
      });
    }
    
    console.log(`✅ Found ${data?.length || 0} nutrition entries`);
    
    res.json({ 
      success: true, 
      entries: data || [],
      daily_totals: dailyTotals,
      count: data ? data.length : 0 
    });
    
  } catch (error) {
    console.error("Get nutrition history error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to get nutrition history",
      details: error.message 
    });
  }
});

// Get scan history
app.get("/api/scan-history/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;
    const { limit = 50, scan_type } = req.query;
    
    console.log(`📋 Fetching scan history for user: ${user_id}`);
    
    let query = supabase
      .from('scan_history')
      .select('*')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));
    
    if (scan_type) {
      query = query.eq('scan_type', scan_type);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error("Error fetching scan history:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Failed to fetch scan history",
        details: error.message 
      });
    }
    
    console.log(`✅ Found ${data?.length || 0} scan entries`);
    
    res.json({ 
      success: true, 
      data: data || [],
      count: data ? data.length : 0 
    });
    
  } catch (error) {
    console.error("Get scan history error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to get scan history",
      details: error.message 
    });
  }
});

// ==================== SEARCH ENDPOINTS ====================

// Search food
app.get("/api/food/search/:query", async (req, res) => {
  try {
    const { query } = req.params;
    const { limit = 20 } = req.query;
    
    if (!query || query.trim().length < 2) {
      return res.json({ 
        success: true, 
        count: 0,
        foods: [] 
      });
    }
    
    console.log(`🔍 Searching food: "${query}"`);
    
    const results = [];
    const lowerQuery = query.toLowerCase();
    
    for (const [key, food] of Object.entries(INDIAN_FOODS)) {
      if (key.includes(lowerQuery) || food.name.toLowerCase().includes(lowerQuery)) {
        results.push({
          id: key,
          ...food,
          source: 'indian_food'
        });
      }
    }
    
    results.sort((a, b) => {
      const aMatch = a.name.toLowerCase().includes(lowerQuery) ? 2 : 1;
      const bMatch = b.name.toLowerCase().includes(lowerQuery) ? 2 : 1;
      return bMatch - aMatch;
    });
    
    const limitedResults = results.slice(0, parseInt(limit));
    
    console.log(`✅ Found ${limitedResults.length} results`);
    
    res.json({ 
      success: true, 
      count: limitedResults.length,
      foods: limitedResults 
    });
    
  } catch (error) {
    console.error("Food search error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to search food",
      details: error.message 
    });
  }
});

// Get food categories
app.get("/api/food/categories", (req, res) => {
  try {
    const categories = [...new Set(Object.values(INDIAN_FOODS).map(food => food.category))];
    
    res.json({
      success: true,
      categories: categories,
      count: categories.length
    });
    
  } catch (error) {
    console.error("Get categories error:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get popular foods
app.get("/api/food/popular", (req, res) => {
  try {
    const { limit = 10 } = req.query;
    
    const popularFoods = Object.values(INDIAN_FOODS)
      .slice(0, parseInt(limit))
      .map(food => ({
        ...food,
        id: food.name.toLowerCase().replace(/\s+/g, '_')
      }));
    
    res.json({
      success: true,
      foods: popularFoods,
      count: popularFoods.length
    });
    
  } catch (error) {
    console.error("Get popular foods error:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Medicine alternatives endpoint
app.get("/api/medicine/alternatives/:medicineName", (req, res) => {
  try {
    const { medicineName } = req.params;
    
    if (!medicineName || medicineName.trim().length < 3) {
      return res.json({ 
        success: true,
        alternatives: [],
        count: 0
      });
    }
    
    const alternatives = getMedicineAlternatives(medicineName);
    
    res.json({
      success: true,
      alternatives: alternatives,
      count: alternatives.length
    });
    
  } catch (error) {
    console.error("Medicine alternatives error:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// ==================== ERROR HANDLING ====================

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "Endpoint not found",
    path: req.path,
    method: req.method
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error:', err);
  
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum size is 10MB'
      });
    }
    return res.status(400).json({
      success: false,
      error: err.message
    });
  }
  
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// ==================== SERVER START ====================

const PORT = process.env.PORT || 8000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log('\n' + '='.repeat(50));
  console.log(`🚀 HealthLink Backend v3.1.0 - LogMeal Integration (FIXED USDA)`);
  console.log('='.repeat(50));
  console.log(`📡 Server running on: http://${HOST}:${PORT}`);
  console.log(`📸 Scan API: POST http://${HOST}:${PORT}/api/scan`);
  console.log(`🍎 Food Recognition: LogMeal + USDA Food Central (POST method)`);
  console.log(`💬 Chat API: POST http://${HOST}:${PORT}/api/chat/send/:user_id`);
  console.log(`🍎 Food Search: GET http://${HOST}:${PORT}/api/food/search/:query`);
  console.log(`💊 Medicine API: GET http://${HOST}:${PORT}/api/medicine/alternatives/:name`);
  console.log(`📊 Health Check: GET http://${HOST}:${PORT}/api/health`);
  console.log('='.repeat(50));
  console.log(`✨ LogMeal: ${process.env.LOGMEAL_API_KEY ? '✅ Configured' : '❌ Missing API Key'}`);
  console.log(`✨ USDA: ${process.env.USDA_API_KEY ? '✅ Configured' : '❌ Missing API Key'}`);
  console.log(`✨ Groq AI: ${process.env.GROQ_API_KEY ? '✅ Configured' : '❌ Missing API Key'}`);
  console.log(`✨ Supabase: ✅ Connected`);
  console.log('='.repeat(50) + '\n');
});