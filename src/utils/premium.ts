import AsyncStorage from '@react-native-async-storage/async-storage';

// Premium user management
export const PREMIUM_KEY = 'premium_user';
export const PREMIUM_EXPIRY_KEY = 'premium_expiry';
export const PRODUCTS_COUNT_KEY = 'products_count';

/*
🚀 TESTING PREMIUM FEATURES:

METHOD 1: CONSOLE COMMANDS (React Native Debugger/Expo Dev Tools)
- enablePremium()  - Enable premium for testing
- enableFree()     - Switch back to free mode
- resetApp()       - Reset all premium/app data

METHOD 2: VISUAL BUTTONS (Profile Screen)
- Navigate to Profile screen to see test mode buttons
- Click "Enable Premium Test Mode" to activate premium
- Click "Enable Free Test Mode" to return to free
- Use "Reset App Data" to clear all preferences

METHOD 3: MANUAL AsyncStorage
- Use AsyncStorage.setItem('premium_user', 'true') for premium
- Use AsyncStorage.removeItem('premium_user') for free
- Restart app after manual changes

🔧 TEST SCENARIOS:
1. Create >19 products (free limit)
2. Try accessing charts, calculator, export features
3. Test upgrade flow from limit prompts
4. Verify quota displays update correctly

🔄 DEFAULT STATE: App starts in FREE mode by default
*/

export interface PricingTier {
  id: string;
  name: string;
  price: number;
  period: 'monthly' | 'yearly';
  originalPrice?: number;
  features: string[];
  popular?: boolean;
}

export const pricingTiers: PricingTier[] = [
  {
    id: 'monthly',
    name: 'Monthly',
    price: 199,
    period: 'monthly',
    features: [
      'Unlimited products',
      'Visual dashboard with charts',
      'Profit margin calculator',
      'Export to PDF & Excel',
      'Priority customer support',
      'Advanced search & filtering',
      'Industry templates'
    ]
  },
  {
    id: 'yearly',
    name: 'Yearly',
    price: 1990,
    period: 'yearly',
    originalPrice: 2388,
    features: [
      'All Monthly features',
      '2 months FREE',
      'Bulk export options',
      'Advanced reporting',
      'API access (coming soon)',
      'Mobile app priority updates'
    ],
    popular: true
  }
];

export async function isPremiumUser(): Promise<boolean> {
  try {
    const premium = await AsyncStorage.getItem(PREMIUM_KEY);
    const expiry = await AsyncStorage.getItem(PREMIUM_EXPIRY_KEY);

    if (premium === 'true') {
      // Check if premium has expired
      if (expiry) {
        const expiryDate = new Date(expiry);
        if (expiryDate > new Date()) {
          return true;
        } else {
          // Premium expired, reset to free
          await AsyncStorage.setItem(PREMIUM_KEY, 'false');
          return false;
        }
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error checking premium status:', error);
    return false;
  }
}

export async function upgradeToPremium(tier: PricingTier): Promise<boolean> {
  try {
    await AsyncStorage.setItem(PREMIUM_KEY, 'true');

    // Set expiry date (for now, set to 1 year from now as placeholder)
    const expiryDate = new Date();
    if (tier.period === 'yearly') {
      expiryDate.setFullYear(expiryDate.getFullYear() + 1);
    } else {
      expiryDate.setMonth(expiryDate.getMonth() + 1);
    }

    await AsyncStorage.setItem(PREMIUM_EXPIRY_KEY, expiryDate.toISOString());
    return true;
  } catch (error) {
    console.error('Error upgrading to premium:', error);
    return false;
  }
}

// DEVELOPMENT/TESTING FUNCTIONS - Remove in production!
export async function enablePremiumTestMode(): Promise<void> {
  try {
    await AsyncStorage.setItem(PREMIUM_KEY, 'true');
    await AsyncStorage.setItem(PRODUCTS_COUNT_KEY, '0'); // Reset counter
    // No expiry date set - this will make it permanent for testing
    console.log('🔧 PREMIUM TEST MODE ENABLED - Use enableFreeTestMode() to switch back');
  } catch (error) {
    console.error('Error enabling premium test mode:', error);
  }
}

export async function enableFreeTestMode(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREMIUM_KEY);
    await AsyncStorage.removeItem(PREMIUM_EXPIRY_KEY);
    await AsyncStorage.setItem(PRODUCTS_COUNT_KEY, '0'); // Reset counter
    console.log('🔧 FREE TEST MODE ENABLED');
  } catch (error) {
    console.error('Error enabling free test mode:', error);
  }
}

export async function resetAppData(): Promise<void> {
  try {
    // Clear AsyncStorage data
    await AsyncStorage.multiRemove([
      PREMIUM_KEY,
      PREMIUM_EXPIRY_KEY,
      PRODUCTS_COUNT_KEY
    ]);
    
    // Clear SQLite database
    const { openDatabase } = await import('../db');
    const db = await openDatabase();
    
    // Drop all tables to completely clear data
    const tables = [
      'material_usage_stats',
      'scrap_inventory',
      'overhead_expenses',
      'overhead_categories',
      'journal_production',
      'journal_consumption',
      'journals',
      'products',
      'materials',
      'users'
    ];
    
    for (const table of tables) {
      try {
        await db.execAsync(`DROP TABLE IF EXISTS ${table}`);
      } catch (e) {
        console.warn(`Error dropping table ${table}:`, e);
      }
    }
    
    // Recreate database schema by calling openDatabase (it calls ensureSchema internally)
    await openDatabase();
    
    console.log('🔄 COMPLETE APP DATA RESET - Database and settings cleared');
  } catch (error) {
    console.error('Error resetting app data:', error);
  }
}

// Quick test functions for console access (web only)
if (typeof globalThis !== 'undefined' && typeof (globalThis as any).window !== 'undefined') {
  const windowObj = (globalThis as any).window;
  windowObj.enablePremium = enablePremiumTestMode;
  windowObj.enableFree = enableFreeTestMode;
  windowObj.resetApp = resetAppData;

  console.log('🔧 PREMIUM TEST FUNCTIONS AVAILABLE:');
  console.log('💎 enablePremium() - Enable premium mode');
  console.log('🆓 enableFree() - Enable free mode');
  console.log('🔄 resetApp() - Reset all app data');
}

export async function downgradeToFree(): Promise<void> {
  try {
    await AsyncStorage.setItem(PREMIUM_KEY, 'false');
    // Keep expiry date for reference, but user is now free
  } catch (error) {
    console.error('Error downgrading to free:', error);
  }
}

export async function getProductsCount(): Promise<number> {
  try {
    const count = await AsyncStorage.getItem(PRODUCTS_COUNT_KEY);
    return count ? parseInt(count, 10) : 0;
  } catch (error) {
    console.error('Error getting products count:', error);
    return 0;
  }
}

export async function incrementProductsCount(): Promise<void> {
  try {
    const current = await getProductsCount();
    await AsyncStorage.setItem(PRODUCTS_COUNT_KEY, (current + 1).toString());
  } catch (error) {
    console.error('Error incrementing products count:', error);
  }
}

export async function canCreateProduct(): Promise<boolean> {
  const isPremium = await isPremiumUser();
  if (isPremium) return true;

  const count = await getProductsCount();
  return count < 20; // Free limit: 20 products
}

export async function getRemainingProductsQuota(): Promise<number> {
  const isPremium = await isPremiumUser();
  if (isPremium) return Infinity;

  const count = await getProductsCount();
  return Math.max(0, 20 - count);
}

// Premium feature checks
export async function canAccessDashboards(): Promise<boolean> {
  return isPremiumUser();
}

export async function canExport(): Promise<boolean> {
  return isPremiumUser();
}

export async function canUseAdvancedSearch(): Promise<boolean> {
  return isPremiumUser();
}

export async function canUseProfitCalculator(): Promise<boolean> {
  return isPremiumUser();
}

// Chart data calculation utilities
export function calculateCostBreakdown(consumption: any[], overhead: any[], totalProduction: number) {
  // Ensure inputs are arrays
  const safeConsumption = Array.isArray(consumption) ? consumption : [];
  const safeOverhead = Array.isArray(overhead) ? overhead : [];
  
  const materialsCost = safeConsumption.reduce((sum, item) => {
    const amount = Number(item?.amount) || 0;
    return sum + amount;
  }, 0);

  // Assume overhead is allocated per unit (simplified)
  const overheadCost = safeOverhead.reduce((sum, item) => {
    const amount = Number(item?.amount) || Number(item?.total_amount) || 0;
    return sum + amount;
  }, 0);
  
  const safeProduction = Number(totalProduction) || 1; // Avoid division by zero
  const overheadPerUnit = overheadCost / safeProduction;

  const totalCost = materialsCost + (overheadPerUnit * 0.1 * safeProduction); // Rough allocation
  const safeTotalCost = totalCost > 0 ? totalCost : 1; // Avoid division by zero

  return {
    materials: {
      value: materialsCost,
      percentage: (materialsCost / safeTotalCost) * 100,
      color: '#FF6B35'
    },
    overhead: {
      value: overheadPerUnit * safeProduction,
      percentage: ((overheadPerUnit * safeProduction) / safeTotalCost) * 100,
      color: '#F7931E'
    },
    labor: {
      value: totalCost * 0.2, // Assume 20% labor cost (placeholder)
      percentage: 20,
      color: '#0066CC'
    }
  };
}

// Industry templates
export interface IndustryTemplate {
  name: string;
  icon: string;
  description: string;
  materials: Array<{
    name: string;
    unit: string;
    category: string;
  }>;
  overhead_categories: string[];
}

export const industryTemplates: Record<string, IndustryTemplate> = {
  garments: {
    name: 'Garments',
    icon: 'tshirt-crew',
    description: 'Fashion and textile manufacturing',
    materials: [
      { name: 'Fabric', unit: 'm', category: 'Raw Materials' },
      { name: 'Threads', unit: 'roll', category: 'Raw Materials' },
      { name: 'Buttons', unit: 'pcs', category: 'Trims' },
      { name: 'Zippers', unit: 'pcs', category: 'Trims' },
      { name: 'Labels', unit: 'pcs', category: 'Trims' }
    ],
    overhead_categories: ['Stitching Labor', 'Finishing', 'Packaging', 'Quality Control']
  },
  furniture: {
    name: 'Furniture',
    icon: 'sofa',
    description: 'Wood and furniture manufacturing',
    materials: [
      { name: 'Wood Planks', unit: 'sqft', category: 'Raw Materials' },
      { name: 'Wood Finish', unit: 'liter', category: 'Finishing' },
      { name: 'Screws', unit: 'pcs', category: 'Hardware' },
      { name: 'Glue', unit: 'kg', category: 'Adhesives' },
      { name: 'Foam', unit: 'sqft', category: 'Padding' }
    ],
    overhead_categories: ['Carpentry Labor', 'Assembly', 'Painting', 'Storage']
  },
  metal_fabrication: {
    name: 'Metal Fabrication',
    icon: 'cog',
    description: 'Metal working and fabrication',
    materials: [
      { name: 'Steel Sheet', unit: 'kg', category: 'Raw Materials' },
      { name: 'Welding Rods', unit: 'kg', category: 'Welding' },
      { name: 'Paint', unit: 'liter', category: 'Finishing' },
      { name: 'Nuts & Bolts', unit: 'pcs', category: 'Fasteners' },
      { name: 'Cutting Tools', unit: 'pcs', category: 'Tools' }
    ],
    overhead_categories: ['Cutting Labor', 'Welding', 'Painting', 'Quality Control']
  },
  construction: {
    name: 'Construction',
    icon: 'office-building',
    description: 'Construction materials and supplies',
    materials: [
      { name: 'Cement', unit: 'bag', category: 'Raw Materials' },
      { name: 'Sand', unit: 'cubic_ft', category: 'Aggregates' },
      { name: 'Steel Rebars', unit: 'kg', category: 'Reinforcement' },
      { name: 'Bricks', unit: 'pcs', category: 'Masonry' },
      { name: 'Paint', unit: 'liter', category: 'Finishing' }
    ],
    overhead_categories: ['Labor', 'Equipment Rental', 'Transportation', 'Permits']
  },
  textile: {
    name: 'Textile',
    icon: 'texture',
    description: 'Fabric and textile processing',
    materials: [
      { name: 'Raw Yarn', unit: 'kg', category: 'Raw Materials' },
      { name: 'Dyes', unit: 'kg', category: 'Chemicals' },
      { name: 'Oil', unit: 'liter', category: 'Processing' },
      { name: 'Packaging', unit: 'pcs', category: 'Packing' },
      { name: 'Labels', unit: 'pcs', category: 'Trims' }
    ],
    overhead_categories: ['Spinning', 'Dyeing', 'Weaving', 'Quality Control']
  }
};
