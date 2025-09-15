import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Appbar, Button } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { listMaterialsWithStock, listMaterialMovements, getMaterialStock, debugMaterialMovements, openDatabase } from '../db';

export default function TestStockScreen() {
  const navigation = useNavigation();
  const [materials, setMaterials] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [debugInfo, setDebugInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      console.log('TestStockScreen: loadData called');
      setLoading(true);
      setError(null);
      
      // Get database connection
      const db = await openDatabase();
      
      // Get debug info
      console.log('TestStockScreen: Calling debugMaterialMovements');
      const debugResult = await debugMaterialMovements(db);
      console.log('TestStockScreen: Debug result:', debugResult);
      setDebugInfo(debugResult);
      
      // Get materials with stock
      console.log('TestStockScreen: Calling listMaterialsWithStock');
      const materialsWithStock = await listMaterialsWithStock();
      console.log('TestStockScreen: Materials with stock:', materialsWithStock);
      setMaterials(materialsWithStock);
      
      // Get all movements
      console.log('TestStockScreen: Calling listMaterialMovements');
      const allMovements = await listMaterialMovements();
      console.log('TestStockScreen: All movements:', allMovements);
      setMovements(allMovements);
    } catch (err) {
      console.error('TestStockScreen: Error loading data:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    console.log('TestStockScreen: useEffect triggered');
    loadData();
  }, []);

  const testIndividualStock = async (materialId: number) => {
    try {
      console.log(`TestStockScreen: Testing individual stock for material ${materialId}`);
      const stock = await getMaterialStock(materialId);
      console.log(`TestStockScreen: Stock for material ${materialId}:`, stock);
      alert(`Stock for material ${materialId}: Quantity=${stock.quantity}, Value=${stock.value}`);
    } catch (err) {
      console.error('TestStockScreen: Error getting individual stock:', err);
      alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Stock Test" />
      </Appbar.Header>
      
      <ScrollView style={{ flex: 1, padding: 16 }}>
        {loading && <Text>Loading...</Text>}
        {error && <Text style={{ color: 'red' }}>Error: {error}</Text>}
        
        <Button mode="contained" onPress={loadData} style={{ marginBottom: 16 }}>
          Refresh Data
        </Button>
        
        {debugInfo && (
          <View style={{ marginBottom: 16, padding: 12, backgroundColor: '#f0f0f0', borderRadius: 4 }}>
            <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8 }}>Debug Info:</Text>
            <Text>Table exists: {debugInfo.tableExists ? 'Yes' : 'No'}</Text>
            <Text>Movement count: {debugInfo.movementCount}</Text>
            <Text>Materials count: {debugInfo.materials?.length || 0}</Text>
          </View>
        )}
        
        <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 8 }}>
          Materials with Stock:
        </Text>
        {materials.map((material) => (
          <View 
            key={material.id} 
            style={{ 
              padding: 12, 
              backgroundColor: '#f0f0f0', 
              marginBottom: 8, 
              borderRadius: 4 
            }}
          >
            <Text>Name: {material.name}</Text>
            <Text>Unit: {material.unit}</Text>
            <Text>Rate: ₹{material.rate}</Text>
            <Text>Stock Quantity: {material.stock_quantity?.toFixed(2) ?? 'N/A'}</Text>
            <Text>Stock Value: ₹{material.stock_value?.toFixed(2) ?? 'N/A'}</Text>
            <Button 
              mode="outlined" 
              onPress={() => testIndividualStock(material.id!)}
              style={{ marginTop: 8 }}
            >
              Test Individual Stock
            </Button>
          </View>
        ))}
        
        <Text style={{ fontSize: 18, fontWeight: 'bold', marginTop: 16, marginBottom: 8 }}>
          Material Movements:
        </Text>
        {movements.map((movement) => (
          <View 
            key={movement.id} 
            style={{ 
              padding: 12, 
              backgroundColor: '#e0e0e0', 
              marginBottom: 8, 
              borderRadius: 4 
            }}
          >
            <Text>Material: {movement.material_name}</Text>
            <Text>Type: {movement.type}</Text>
            <Text>Quantity: {movement.quantity}</Text>
            <Text>Rate: ₹{movement.rate}</Text>
            <Text>Date: {movement.date}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}