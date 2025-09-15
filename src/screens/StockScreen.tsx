import React, { useEffect, useState } from 'react';
import { View, FlatList, Text, StyleSheet, RefreshControl, Alert } from 'react-native';
import { Appbar, Button, Card, Title, Paragraph, Divider, IconButton, ActivityIndicator, Chip } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { listMaterialsWithStock, listMaterialMovements, MaterialMovement } from '../db';

interface MaterialWithStock {
  id?: number;
  name: string;
  unit: string;
  rate: number;
  stock_quantity: number;
  stock_value: number;
}

interface MovementWithDetails extends MaterialMovement {
  material_name: string;
  material_unit: string;
  vendor_name_display?: string;
}

export default function StockScreen() {
  const navigation = useNavigation();
  const [materials, setMaterials] = useState<MaterialWithStock[]>([]);
  const [movements, setMovements] = useState<MovementWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'stock' | 'movements'>('stock');
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load materials with stock
      const materialsWithStock = await listMaterialsWithStock();
      setMaterials(materialsWithStock);
      
      // Load movements
      const allMovements = await listMaterialMovements();
      setMovements(allMovements);
    } catch (error) {
      console.error('Error loading stock data:', error);
      setError('Failed to load stock data. Please try again.');
      Alert.alert('Error', 'Failed to load stock data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const renderStockItem = ({ item }: { item: MaterialWithStock }) => (
    <Card style={styles.card}>
      <Card.Content>
        <View style={styles.stockHeader}>
          <Title style={styles.materialName}>{item.name}</Title>
          <Chip 
            style={[
              styles.stockChip,
              { backgroundColor: item.stock_quantity < 0 ? '#ffebee' : '#e8f5e9' }
            ]}
            textStyle={[
              styles.stockChipText,
              { color: item.stock_quantity < 0 ? '#c62828' : '#2e7d32' }
            ]}
          >
            {item.stock_quantity.toFixed(2)} {item.unit}
          </Chip>
        </View>
        <Paragraph style={styles.rateText}>Rate: ₹{item.rate.toFixed(2)}</Paragraph>
        <Paragraph style={styles.valueText}>Value: ₹{item.stock_value.toFixed(2)}</Paragraph>
        {item.stock_quantity < 0 && (
          <Paragraph style={styles.negativeText}>⚠️ Negative stock level!</Paragraph>
        )}
      </Card.Content>
    </Card>
  );

  const renderMovementItem = ({ item }: { item: MovementWithDetails }) => (
    <Card style={styles.card}>
      <Card.Content>
        <View style={styles.movementHeader}>
          <Chip 
            style={[
              styles.typeChip,
              { backgroundColor: item.type === 'IN' ? '#e8f5e9' : '#ffebee' }
            ]}
            textStyle={[
              styles.typeChipText,
              { color: item.type === 'IN' ? '#2e7d32' : '#c62828' }
            ]}
          >
            {item.type}
          </Chip>
          <Text style={styles.movementDate}>{new Date(item.date).toLocaleDateString()}</Text>
        </View>
        <Title style={styles.materialName}>{item.material_name}</Title>
        <Paragraph style={styles.quantityText}>
          Quantity: {item.quantity.toFixed(2)} {item.material_unit}
        </Paragraph>
        <Paragraph style={styles.rateText}>Rate: ₹{item.rate.toFixed(2)}</Paragraph>
        <Paragraph style={styles.amountText}>Amount: ₹{item.amount.toFixed(2)}</Paragraph>
        {item.vendor_name_display && (
          <Paragraph style={styles.vendorText}>Vendor: {item.vendor_name_display}</Paragraph>
        )}
        <Paragraph style={styles.referenceText}>Ref: {item.reference}</Paragraph>
      </Card.Content>
    </Card>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading stock data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Stock Management" />
        <Appbar.Action 
          icon="refresh" 
          onPress={onRefresh} 
        />
        <Appbar.Action 
          icon="home" 
          onPress={() => navigation.navigate('Dashboard' as never)} 
        />
      </Appbar.Header>

      <View style={styles.tabContainer}>
        <Button
          mode={activeTab === 'stock' ? 'contained' : 'outlined'}
          onPress={() => setActiveTab('stock')}
          style={[styles.tabButton, { marginRight: 8 }]}
        >
          Current Stock
        </Button>
        <Button
          mode={activeTab === 'movements' ? 'contained' : 'outlined'}
          onPress={() => setActiveTab('movements')}
          style={styles.tabButton}
        >
          Movements
        </Button>
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Button mode="contained" onPress={loadData} style={styles.retryButton}>
            Retry
          </Button>
        </View>
      ) : activeTab === 'stock' ? (
        <FlatList
          data={materials}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderStockItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No materials found</Text>
              <Button 
                mode="contained" 
                onPress={() => navigation.navigate('Materials' as never)}
                style={styles.emptyButton}
              >
                Add Materials
              </Button>
            </View>
          }
        />
      ) : (
        <FlatList
          data={movements}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderMovementItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No movements found</Text>
              <Button 
                mode="contained" 
                onPress={() => navigation.navigate('MaterialInOut' as never)}
                style={styles.emptyButton}
              >
                Add Movement
              </Button>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#c62828',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    marginTop: 8,
  },
  tabContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
  },
  tabButton: {
    flex: 1,
  },
  listContainer: {
    padding: 16,
  },
  card: {
    marginBottom: 16,
    elevation: 2,
  },
  stockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  materialName: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  stockChip: {
    height: 28,
  },
  stockChipText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  rateText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  valueText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  negativeText: {
    fontSize: 14,
    color: '#c62828',
    fontWeight: 'bold',
  },
  movementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  typeChip: {
    height: 28,
  },
  typeChipText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  movementDate: {
    fontSize: 14,
    color: '#666',
  },
  quantityText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 4,
  },
  amountText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 4,
  },
  vendorText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  referenceText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 64,
  },
  emptyText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 16,
  },
  emptyButton: {
    marginTop: 8,
  },
});