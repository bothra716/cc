import React, { useEffect, useState } from 'react';
import { View, FlatList, Text as RNText, StyleSheet } from 'react-native';
import { Appbar, Button, Dialog, Portal, TextInput, List, Card } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { Material, listMaterials, upsertMaterial, deleteMaterial, listMaterialsWithStock } from '../db';

export default function MaterialsScreen() {
  const navigation = useNavigation();
  const [items, setItems] = useState<(Material & { stock_quantity?: number; stock_value?: number })[]>([]);
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<Material | null>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('Kg');
  const [rate, setRate] = useState('0');
  const [showStock, setShowStock] = useState(false);

  const load = async () => {
    console.log('MaterialsScreen: Loading materials, showStock:', showStock);
    try {
      if (showStock) {
        console.log('MaterialsScreen: Calling listMaterialsWithStock');
        const materialsWithStock = await listMaterialsWithStock();
        console.log('MaterialsScreen: Materials with stock:', materialsWithStock);
        setItems(materialsWithStock);
      } else {
        console.log('MaterialsScreen: Calling listMaterials');
        const materials = await listMaterials();
        console.log('MaterialsScreen: Materials without stock:', materials);
        setItems(materials);
      }
    } catch (error) {
      console.error('MaterialsScreen: Error loading materials:', error);
    }
  };

  useEffect(() => {
    console.log('MaterialsScreen: useEffect triggered, showStock:', showStock);
    void load();
  }, [showStock]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setUnit('Kg');
    setRate('0');
    setVisible(true);
  };

  const openEdit = (m: Material) => {
    setEditing(m);
    setName(m.name);
    setUnit(m.unit);
    setRate(String(m.rate));
    setVisible(true);
  };

  const onSave = async () => {
    try {
      console.log('MaterialsScreen: Saving material');
      const payload: Material = { id: editing?.id, name, unit, rate: Number(rate) };
      await upsertMaterial(payload);
      setVisible(false);
      await load();
    } catch (error) {
      console.error('MaterialsScreen: Error saving material:', error);
    }
  };

  const toggleStockView = () => {
    console.log('MaterialsScreen: Toggling stock view to:', !showStock);
    setShowStock(!showStock);
  };

  const renderDescription = (item: Material & { stock_quantity?: number; stock_value?: number }) => {
    console.log('MaterialsScreen: Rendering description for item:', item);
    if (showStock) {
      return (
        <>
          <RNText>Rate: ₹{item.rate}</RNText>
          {item.stock_quantity !== undefined && (
            <RNText style={{ color: item.stock_quantity < 0 ? 'red' : 'black', marginTop: 2 }}>
              Stock: {item.stock_quantity.toFixed(2)} {item.unit}
              {item.stock_quantity < 0 ? ' (Negative)' : ''}
            </RNText>
          )}
        </>
      );
    }
    return `Rate: ₹${item.rate}`;
  };

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Raw Materials" />
        <Appbar.Action 
          icon={showStock ? "format-list-bulleted" : "database"} 
          onPress={toggleStockView} 
        />
        <Appbar.Action icon="home" onPress={() => navigation.navigate('Journal' as never)} />
        <Appbar.Action icon="plus" onPress={openAdd} />
      </Appbar.Header>
      
      {/* Dedicated section for stock management */}
      <Card style={styles.stockCard}>
        <Card.Content>
          <RNText style={styles.stockCardTitle}>Stock Management</RNText>
          <RNText style={styles.stockCardDescription}>
            View detailed stock information and movements in a dedicated interface
          </RNText>
          <Button 
            mode="contained" 
            onPress={() => navigation.navigate('Stock' as never)}
            style={styles.stockButton}
          >
            View Stock Management
          </Button>
        </Card.Content>
      </Card>
      
      {/* Debug button - remove in production */}
      <Button 
        mode="outlined" 
        onPress={() => navigation.navigate('TestStock' as never)}
        style={{ margin: 8 }}
      >
        Test Stock Calculation
      </Button>
      
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <List.Item
            title={`${item.name} (${item.unit})`}
            description={renderDescription(item)}
            onPress={() => openEdit(item)}
            right={() => (
              <Button onPress={async () => { await deleteMaterial(item.id!); await load(); }}>Delete</Button>
            )}
          />
        )}
      />
      <Portal>
        <Dialog visible={visible} onDismiss={() => setVisible(false)}>
          <Dialog.Title>{editing ? 'Edit Material' : 'Add Material'}</Dialog.Title>
          <Dialog.Content>
            <TextInput label="Name" value={name} onChangeText={setName} style={{ marginBottom: 8 }} />
            <TextInput label="Unit" value={unit} onChangeText={setUnit} style={{ marginBottom: 8 }} />
            <TextInput label="Rate" value={rate} onChangeText={setRate} keyboardType="numeric" />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setVisible(false)}>Cancel</Button>
            <Button onPress={onSave}>Save</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  stockCard: {
    margin: 16,
    elevation: 4,
  },
  stockCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  stockCardDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  stockButton: {
    marginTop: 8,
  },
});