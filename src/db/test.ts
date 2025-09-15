import { openDatabase, listMaterials, listMaterialsWithStock } from './index';

async function testDatabase() {
  console.log('Testing database initialization...');
  
  // Test multiple calls to openDatabase
  console.log('Calling openDatabase 3 times in parallel...');
  const [db1, db2, db3] = await Promise.all([
    openDatabase(),
    openDatabase(),
    openDatabase()
  ]);
  
  console.log('All database connections obtained');
  console.log('db1 === db2:', db1 === db2);
  console.log('db2 === db3:', db2 === db3);
  
  // Test listing materials
  console.log('Testing listMaterials...');
  const materials = await listMaterials();
  console.log('Materials:', materials);
  
  // Test listing materials with stock
  console.log('Testing listMaterialsWithStock...');
  const materialsWithStock = await listMaterialsWithStock();
  console.log('Materials with stock:', materialsWithStock);
  
  console.log('Test completed successfully!');
}

testDatabase().catch(console.error);