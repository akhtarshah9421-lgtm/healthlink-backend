// seed-food-data.js - Populate sample food data
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const sampleFoods = [
  // Fruits
  {
    food_name: "Apple",
    category: "Fruit",
    calories: 52,
    protein: 0.3,
    carbs: 14,
    fat: 0.2,
    fiber: 2.4,
    sugar: 10.4,
    serving_size: "1 medium (182g)"
  },
  {
    food_name: "Banana",
    category: "Fruit",
    calories: 105,
    protein: 1.3,
    carbs: 27,
    fat: 0.4,
    fiber: 3.1,
    sugar: 14.4,
    serving_size: "1 medium (118g)"
  },
  {
    food_name: "Orange",
    category: "Fruit",
    calories: 62,
    protein: 1.2,
    carbs: 15,
    fat: 0.2,
    fiber: 3.1,
    sugar: 12,
    serving_size: "1 medium (131g)"
  },
  {
    food_name: "Strawberries",
    category: "Fruit",
    calories: 32,
    protein: 0.7,
    carbs: 7.7,
    fat: 0.3,
    fiber: 2,
    sugar: 4.9,
    serving_size: "100g"
  },
  
  // Vegetables
  {
    food_name: "Broccoli",
    category: "Vegetable",
    calories: 34,
    protein: 2.8,
    carbs: 7,
    fat: 0.4,
    fiber: 2.6,
    sugar: 1.7,
    serving_size: "100g"
  },
  {
    food_name: "Carrot",
    category: "Vegetable",
    calories: 41,
    protein: 0.9,
    carbs: 10,
    fat: 0.2,
    fiber: 2.8,
    sugar: 4.7,
    serving_size: "100g"
  },
  {
    food_name: "Spinach",
    category: "Vegetable",
    calories: 23,
    protein: 2.9,
    carbs: 3.6,
    fat: 0.4,
    fiber: 2.2,
    sugar: 0.4,
    serving_size: "100g"
  },
  
  // Protein
  {
    food_name: "Chicken Breast",
    category: "Protein",
    calories: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
    fiber: 0,
    sugar: 0,
    serving_size: "100g"
  },
  {
    food_name: "Salmon",
    category: "Fish",
    calories: 206,
    protein: 22,
    carbs: 0,
    fat: 13,
    fiber: 0,
    sugar: 0,
    serving_size: "100g"
  },
  {
    food_name: "Eggs",
    category: "Protein",
    calories: 155,
    protein: 13,
    carbs: 1.1,
    fat: 11,
    fiber: 0,
    sugar: 1.1,
    serving_size: "2 large eggs (100g)"
  },
  {
    food_name: "Greek Yogurt",
    category: "Dairy",
    calories: 59,
    protein: 10,
    carbs: 3.6,
    fat: 0.4,
    fiber: 0,
    sugar: 3.2,
    serving_size: "100g"
  },
  
  // Grains
  {
    food_name: "Brown Rice",
    category: "Grains",
    calories: 111,
    protein: 2.6,
    carbs: 23,
    fat: 0.9,
    fiber: 1.8,
    sugar: 0.4,
    serving_size: "100g cooked"
  },
  {
    food_name: "Whole Wheat Bread",
    category: "Grains",
    calories: 247,
    protein: 13,
    carbs: 41,
    fat: 3.4,
    fiber: 7,
    sugar: 6.4,
    serving_size: "100g"
  },
  {
    food_name: "Oatmeal",
    category: "Grains",
    calories: 71,
    protein: 2.5,
    carbs: 12,
    fat: 1.5,
    fiber: 1.7,
    sugar: 0.3,
    serving_size: "100g cooked"
  },
  
  // Snacks
  {
    food_name: "Potato Chips",
    category: "Snacks",
    calories: 536,
    protein: 7,
    carbs: 53,
    fat: 35,
    fiber: 4.8,
    sugar: 0.2,
    serving_size: "100g"
  },
  {
    food_name: "Chocolate Bar",
    category: "Snacks",
    calories: 546,
    protein: 7.6,
    carbs: 61,
    fat: 31,
    fiber: 7,
    sugar: 48,
    serving_size: "100g"
  },
  {
    food_name: "Soda",
    category: "Beverages",
    calories: 41,
    protein: 0,
    carbs: 10.6,
    fat: 0,
    fiber: 0,
    sugar: 10.6,
    serving_size: "100ml"
  }
];

const sampleAlternatives = [
  // Apple alternatives
  {
    food_name: "Apple",
    alt_name: "Pear",
    alt_calories: 57,
    alt_protein: 0.4,
    alt_carbs: 15,
    alt_fat: 0.1,
    benefit: "Higher fiber content"
  },
  {
    food_name: "Apple",
    alt_name: "Berries",
    alt_calories: 32,
    alt_protein: 0.7,
    alt_carbs: 7.7,
    alt_fat: 0.3,
    benefit: "Lower sugar, more antioxidants"
  },
  
  // Potato Chips alternatives
  {
    food_name: "Potato Chips",
    alt_name: "Air-popped Popcorn",
    alt_calories: 387,
    alt_protein: 13,
    alt_carbs: 78,
    alt_fat: 4.5,
    benefit: "Lower fat, higher fiber"
  },
  {
    food_name: "Potato Chips",
    alt_name: "Kale Chips",
    alt_calories: 50,
    alt_protein: 4.3,
    alt_carbs: 9,
    alt_fat: 1.5,
    benefit: "Rich in vitamins and minerals"
  },
  
  // Soda alternatives
  {
    food_name: "Soda",
    alt_name: "Sparkling Water",
    alt_calories: 0,
    alt_protein: 0,
    alt_carbs: 0,
    alt_fat: 0,
    benefit: "Zero calories, no sugar"
  },
  {
    food_name: "Soda",
    alt_name: "Infused Water",
    alt_calories: 0,
    alt_protein: 0,
    alt_carbs: 0,
    alt_fat: 0,
    benefit: "Natural flavor, hydrating"
  },
  
  // Chocolate Bar alternatives
  {
    food_name: "Chocolate Bar",
    alt_name: "Dark Chocolate",
    alt_calories: 546,
    alt_protein: 4.9,
    alt_carbs: 61,
    alt_fat: 31,
    benefit: "Less sugar, more antioxidants"
  },
  {
    food_name: "Chocolate Bar",
    alt_name: "Fruit & Nut Mix",
    alt_calories: 462,
    alt_protein: 13,
    alt_carbs: 30,
    alt_fat: 34,
    benefit: "Natural sugars, healthy fats"
  }
];

async function seedDatabase() {
  console.log('🌱 Seeding database with sample food data...');
  
  try {
    // Insert sample foods
    for (const food of sampleFoods) {
      const { data, error } = await supabase
        .from('food_database')
        .upsert(food, { onConflict: 'food_name' })
        .select();
      
      if (error) {
        console.error(`Error inserting ${food.food_name}:`, error);
      } else {
        console.log(`✅ Added: ${food.food_name}`);
      }
    }
    
    // Insert alternatives
    for (const alt of sampleAlternatives) {
      // Get food ID
      const { data: foodData } = await supabase
        .from('food_database')
        .select('id')
        .eq('food_name', alt.food_name)
        .single();
      
      if (foodData) {
        const alternativeData = {
          food_id: foodData.id,
          alt_name: alt.alt_name,
          alt_calories: alt.alt_calories,
          alt_protein: alt.alt_protein,
          alt_carbs: alt.alt_carbs,
          alt_fat: alt.alt_fat,
          benefit: alt.benefit
        };
        
        const { error } = await supabase
          .from('food_alternatives')
          .upsert(alternativeData);
        
        if (error) {
          console.error(`Error inserting alternative for ${alt.food_name}:`, error);
        } else {
          console.log(`✅ Added alternative: ${alt.alt_name} for ${alt.food_name}`);
        }
      }
    }
    
    console.log('🎉 Database seeding completed!');
    console.log(`📊 Total foods: ${sampleFoods.length}`);
    console.log(`🔄 Total alternatives: ${sampleAlternatives.length}`);
    
  } catch (error) {
    console.error('❌ Seeding failed:', error);
  }
}

seedDatabase();