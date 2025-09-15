// Debug function to check if material movements exist
// Note: This file should not import from index.ts to avoid require cycles
// Instead, we'll pass the database connection as a parameter

export async function debugMaterialMovements(db: any) {
  try {
    console.log('debugMaterialMovements called');
    
    // Check if material_movements table exists
    const tableInfo: any[] = await db.getAllAsync('PRAGMA table_info(material_movements)');
    console.log('Material movements table info:', tableInfo);
    
    // Get count of material movements
    const countResult: any = await db.getFirstAsync('SELECT COUNT(*) as count FROM material_movements');
    console.log('Material movements count:', countResult?.count || 0);
    
    // Get sample movements
    const sampleMovements: any[] = await db.getAllAsync('SELECT * FROM material_movements LIMIT 5');
    console.log('Sample material movements:', sampleMovements);
    
    // Get materials
    const materials: any[] = await db.getAllAsync('SELECT * FROM materials');
    console.log('Materials:', materials);
    
    return {
      tableExists: tableInfo.length > 0,
      movementCount: countResult?.count || 0,
      sampleMovements,
      materials
    };
  } catch (error) {
    console.error('Error debugging material movements:', error);
    return null;
  }
}

// Run the debug function if this file is executed directly (for testing)
// This would need to be called with a database connection