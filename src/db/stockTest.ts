import { openDatabase, upsertMaterial, upsertMaterialMovement } from './index';

async function testStockFunctionality() {
  console.log('Testing stock functionality...');
  
  try {
    // Create a test material
    const materialId = await upsertMaterial({
      name: 'Test Material',
      unit: 'Kg',
      rate: 100
    });
    
    console.log('Created test material with ID:', materialId);
    
    // Add some IN movements
    const db = await openDatabase();
    
    await upsertMaterialMovement({
      material_id: materialId,
      type: 'IN',
      quantity: 10,
      rate: 100,
      amount: 1000,
      reference: 'Test Purchase 1',
      date: new Date().toISOString()
    });
    
    console.log('Added IN movement');
    
    await upsertMaterialMovement({
      material_id: materialId,
      type: 'IN',
      quantity: 5,
      rate: 120,
      amount: 600,
      reference: 'Test Purchase 2',
      date: new Date().toISOString()
    });
    
    console.log('Added second IN movement');
    
    // Add an OUT movement
    await upsertMaterialMovement({
      material_id: materialId,
      type: 'OUT',
      quantity: 5,
      rate: 110, // This rate doesn't matter for OUT movements in our calculation
      amount: 550,
      reference: 'Test Usage',
      date: new Date().toISOString()
    });
    
    console.log('Added OUT movement');
    
    console.log('Test data created successfully!');
  } catch (error) {
    console.error('Error in stock test:', error);
  }
}

// Run the test
testStockFunctionality();