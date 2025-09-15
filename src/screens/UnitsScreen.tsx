import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import { Appbar, Button, Dialog, Portal, TextInput, List, Card, Chip, Text, IconButton, FAB } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

// Types for Units
export type Unit = {
  id?: number;
  name: string;
  symbol: string;
  category: 'WEIGHT' | 'LENGTH' | 'VOLUME' | 'AREA' | 'COUNT' | 'TIME' | 'OTHER';
  base_unit?: string; // For conversions
  conversion_factor?: number; // Factor to convert to base unit
  description?: string;
  is_active: boolean;
};

const UNIT_CATEGORIES = [
  { key: 'WEIGHT', label: 'Weight', icon: 'scale' },
  { key: 'LENGTH', label: 'Length', icon: 'ruler' },
  { key: 'VOLUME', label: 'Volume', icon: 'cup-water' },
  { key: 'AREA', label: 'Area', icon: 'square' },
  { key: 'COUNT', label: 'Count', icon: 'counter' },
  { key: 'TIME', label: 'Time', icon: 'clock' },
  { key: 'OTHER', label: 'Other', icon: 'dots-horizontal' },
];

export default function UnitsScreen() {
  const navigation = useNavigation();
  const [units, setUnits] = useState<Unit[]>([]);
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  
  // Form state
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [category, setCategory] = useState<'WEIGHT' | 'LENGTH' | 'VOLUME' | 'AREA' | 'COUNT' | 'TIME' | 'OTHER'>('WEIGHT');
  const [baseUnit, setBaseUnit] = useState('');
  const [conversionFactor, setConversionFactor] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const loadData = async () => {
    // TODO: Load actual units from database
    // For now, using predefined common units
    const predefinedUnits: Unit[] = [
      // Weight
      { id: 1, name: 'Kilogram', symbol: 'kg', category: 'WEIGHT', is_active: true, description: 'Base unit for weight' },
      { id: 2, name: 'Gram', symbol: 'g', category: 'WEIGHT', base_unit: 'kg', conversion_factor: 0.001, is_active: true },
      { id: 3, name: 'Ton', symbol: 't', category: 'WEIGHT', base_unit: 'kg', conversion_factor: 1000, is_active: true },
      { id: 4, name: 'Pound', symbol: 'lbs', category: 'WEIGHT', base_unit: 'kg', conversion_factor: 0.453592, is_active: true },
      
      // Length
      { id: 5, name: 'Meter', symbol: 'm', category: 'LENGTH', is_active: true, description: 'Base unit for length' },
      { id: 6, name: 'Centimeter', symbol: 'cm', category: 'LENGTH', base_unit: 'm', conversion_factor: 0.01, is_active: true },
      { id: 7, name: 'Millimeter', symbol: 'mm', category: 'LENGTH', base_unit: 'm', conversion_factor: 0.001, is_active: true },
      { id: 8, name: 'Inch', symbol: 'in', category: 'LENGTH', base_unit: 'm', conversion_factor: 0.0254, is_active: true },
      { id: 9, name: 'Foot', symbol: 'ft', category: 'LENGTH', base_unit: 'm', conversion_factor: 0.3048, is_active: true },
      
      // Volume
      { id: 10, name: 'Liter', symbol: 'L', category: 'VOLUME', is_active: true, description: 'Base unit for volume' },
      { id: 11, name: 'Milliliter', symbol: 'ml', category: 'VOLUME', base_unit: 'L', conversion_factor: 0.001, is_active: true },
      { id: 12, name: 'Gallon', symbol: 'gal', category: 'VOLUME', base_unit: 'L', conversion_factor: 3.78541, is_active: true },
      
      // Area
      { id: 13, name: 'Square Meter', symbol: 'm²', category: 'AREA', is_active: true, description: 'Base unit for area' },
      { id: 14, name: 'Square Foot', symbol: 'ft²', category: 'AREA', base_unit: 'm²', conversion_factor: 0.092903, is_active: true },
      
      // Count
      { id: 15, name: 'Pieces', symbol: 'pcs', category: 'COUNT', is_active: true, description: 'Individual items' },
      { id: 16, name: 'Pairs', symbol: 'pairs', category: 'COUNT', base_unit: 'pcs', conversion_factor: 2, is_active: true },
      { id: 17, name: 'Dozen', symbol: 'doz', category: 'COUNT', base_unit: 'pcs', conversion_factor: 12, is_active: true },
      { id: 18, name: 'Gross', symbol: 'gross', category: 'COUNT', base_unit: 'pcs', conversion_factor: 144, is_active: true },
      
      // Time
      { id: 19, name: 'Hours', symbol: 'hrs', category: 'TIME', is_active: true, description: 'Base unit for time' },
      { id: 20, name: 'Minutes', symbol: 'min', category: 'TIME', base_unit: 'hrs', conversion_factor: 0.0167, is_active: true },
      { id: 21, name: 'Days', symbol: 'days', category: 'TIME', base_unit: 'hrs', conversion_factor: 24, is_active: true },
    ];
    setUnits(predefinedUnits);
  };

  useFocusEffect(
    React.useCallback(() => {
      loadData();
    }, [])
  );

  const openAdd = () => {
    setEditing(null);
    setName('');
    setSymbol('');
    setCategory('WEIGHT');
    setBaseUnit('');
    setConversionFactor('');
    setDescription('');
    setIsActive(true);
    setVisible(true);
  };

  const openEdit = (unit: Unit) => {
    setEditing(unit);
    setName(unit.name);
    setSymbol(unit.symbol);
    setCategory(unit.category);
    setBaseUnit(unit.base_unit || '');
    setConversionFactor(String(unit.conversion_factor || ''));
    setDescription(unit.description || '');
    setIsActive(unit.is_active);
    setVisible(true);
  };

  const onSave = async () => {
    if (!name || !symbol) {
      return;
    }

    const unit: Unit = {
      id: editing?.id,
      name: name.trim(),
      symbol: symbol.trim(),
      category,
      base_unit: baseUnit.trim() || undefined,
      conversion_factor: conversionFactor ? Number(conversionFactor) : undefined,
      description: description.trim() || undefined,
      is_active: isActive
    };

    // TODO: Save to database
    console.log('Saving unit:', unit);
    
    // Update the local units list
    setUnits(prevUnits => {
      if (editing) {
        // Update existing unit
        return prevUnits.map(u => u.id === editing.id ? { ...unit, id: editing.id } : u);
      } else {
        // Add new unit with a temporary ID
        const newId = Math.max(...prevUnits.map(u => u.id || 0)) + 1;
        return [...prevUnits, { ...unit, id: newId }];
      }
    });
    
    setVisible(false);
  };

  const toggleUnitStatus = async (unit: Unit) => {
    // Update unit status in the local list
    setUnits(prevUnits => 
      prevUnits.map(u => 
        u.id === unit.id ? { ...u, is_active: !u.is_active } : u
      )
    );
    
    // TODO: Update unit status in database
    console.log('Toggling unit status:', unit.id, !unit.is_active);
  };

  const filteredUnits = selectedCategory === 'ALL' 
    ? units 
    : units.filter(unit => unit.category === selectedCategory);

  const getUnitsByCategory = () => {
    return UNIT_CATEGORIES.map(cat => ({
      ...cat,
      count: units.filter(unit => unit.category === cat.key && unit.is_active).length
    }));
  };

  const getCategoryIcon = (category: string) => {
    return UNIT_CATEGORIES.find(cat => cat.key === category)?.icon || 'circle';
  };

  const renderUnit = ({ item }: { item: Unit }) => (
    <Card style={[styles.unitCard, !item.is_active && styles.inactiveCard]}>
      <Card.Content>
        <View style={styles.unitHeader}>
          <View style={styles.unitInfo}>
            <View style={styles.unitNameRow}>
              <Text style={[styles.unitName, !item.is_active && styles.inactiveText]}>
                {item.name}
              </Text>
              <Chip 
                mode="flat" 
                style={styles.symbolChip}
                textStyle={styles.symbolText}
              >
                {item.symbol}
              </Chip>
            </View>
            <Text style={[styles.unitCategory, !item.is_active && styles.inactiveText]}>
              {UNIT_CATEGORIES.find(cat => cat.key === item.category)?.label}
            </Text>
          </View>
          
          <View style={styles.unitActions}>
            {!item.is_active && (
              <Chip mode="flat" style={styles.inactiveChip} textStyle={styles.inactiveChipText}>
                INACTIVE
              </Chip>
            )}
            <IconButton
              icon={getCategoryIcon(item.category)}
              size={20}
              iconColor="#666"
            />
          </View>
        </View>
        
        {item.base_unit && item.conversion_factor && (
          <View style={styles.conversionInfo}>
            <Text style={styles.conversionText}>
              1 {item.symbol} = {item.conversion_factor} {item.base_unit}
            </Text>
          </View>
        )}
        
        {item.description && (
          <Text style={[styles.description, !item.is_active && styles.inactiveText]}>
            {item.description}
          </Text>
        )}
        
        <View style={styles.actionButtons}>
          <Button 
            mode="outlined" 
            onPress={() => openEdit(item)} 
            style={styles.editButton}
          >
            Edit
          </Button>
          <Button 
            mode={item.is_active ? "text" : "contained-tonal"}
            onPress={() => toggleUnitStatus(item)}
            style={styles.statusButton}
          >
            {item.is_active ? 'Deactivate' : 'Activate'}
          </Button>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={styles.container}>
      <Appbar.Header style={styles.header}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Units Management" titleStyle={styles.headerTitle} />
        <Appbar.Action icon="home" onPress={() => (navigation as any).navigate('Dashboard')} />
        <Appbar.Action icon="plus" onPress={openAdd} />
      </Appbar.Header>

      {/* Category Summary */}
      <View style={styles.categoryContainer}>
        <FlatList
          horizontal
          data={[{ key: 'ALL', label: 'All', icon: 'view-grid', count: units.filter(u => u.is_active).length }, ...getUnitsByCategory()]}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <Card 
              style={[
                styles.categoryCard, 
                selectedCategory === item.key && styles.selectedCategoryCard
              ]}
              onPress={() => setSelectedCategory(item.key)}
            >
              <Card.Content style={styles.categoryContent}>
                <IconButton 
                  icon={item.icon} 
                  size={24} 
                  iconColor={selectedCategory === item.key ? '#00A8A8' : '#666'}
                />
                <Text style={[
                  styles.categoryLabel,
                  selectedCategory === item.key && styles.selectedCategoryLabel
                ]}>
                  {item.label}
                </Text>
                <Text style={styles.categoryCount}>{item.count}</Text>
              </Card.Content>
            </Card>
          )}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
        />
      </View>

      {/* Units List */}
      <FlatList
        data={filteredUnits}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderUnit}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
      />

      {/* Floating Action Button */}
      <FAB
        icon="plus"
        style={styles.fab}
        onPress={openAdd}
        label="Add Unit"
      />

      {/* Add/Edit Dialog */}
      <Portal>
        <Dialog visible={visible} onDismiss={() => setVisible(false)} style={styles.dialog}>
          <Dialog.Title>{editing ? 'Edit' : 'Add'} Unit</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Unit Name *"
              value={name}
              onChangeText={setName}
              style={styles.input}
              placeholder="Kilogram"
            />
            
            <TextInput
              label="Symbol *"
              value={symbol}
              onChangeText={setSymbol}
              style={styles.input}
              placeholder="kg"
            />
            
            {/* Category Selection */}
            <View style={styles.categorySelector}>
              <Text style={styles.fieldLabel}>Category *</Text>
              <View style={styles.categoryChips}>
                {UNIT_CATEGORIES.map((cat) => (
                  <Chip
                    key={cat.key}
                    selected={category === cat.key}
                    onPress={() => setCategory(cat.key as any)}
                    style={styles.categoryChip}
                    icon={cat.icon}
                  >
                    {cat.label}
                  </Chip>
                ))}
              </View>
            </View>
            
            <TextInput
              label="Base Unit"
              value={baseUnit}
              onChangeText={setBaseUnit}
              style={styles.input}
              placeholder="Leave empty if this is a base unit"
            />
            
            <TextInput
              label="Conversion Factor"
              value={conversionFactor}
              onChangeText={setConversionFactor}
              keyboardType="numeric"
              style={styles.input}
              placeholder="1.0"
            />
            
            <TextInput
              label="Description"
              value={description}
              onChangeText={setDescription}
              style={styles.input}
              multiline
              numberOfLines={2}
            />
            
            {/* Active Status */}
            <View style={styles.statusToggle}>
              <Text style={styles.fieldLabel}>Status</Text>
              <View style={styles.statusButtons}>
                <Chip
                  selected={isActive}
                  onPress={() => setIsActive(true)}
                  style={[styles.statusChip, isActive && styles.activeStatusChip]}
                >
                  Active
                </Chip>
                <Chip
                  selected={!isActive}
                  onPress={() => setIsActive(false)}
                  style={[styles.statusChip, !isActive && styles.inactiveStatusChip]}
                >
                  Inactive
                </Chip>
              </View>
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setVisible(false)}>Cancel</Button>
            <Button onPress={onSave} mode="contained">Save</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#00A8A8',
    elevation: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  categoryContainer: {
    paddingVertical: 12,
    backgroundColor: 'white',
    elevation: 2,
  },
  categoryList: {
    paddingHorizontal: 12,
  },
  categoryCard: {
    marginRight: 8,
    minWidth: 80,
    elevation: 1,
  },
  selectedCategoryCard: {
    backgroundColor: '#e8f5f3',
    elevation: 3,
  },
  categoryContent: {
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  categoryLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  selectedCategoryLabel: {
    color: '#00A8A8',
    fontWeight: '600',
  },
  categoryCount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 2,
  },
  listContainer: {
    padding: 12,
    paddingBottom: 80,
  },
  unitCard: {
    marginBottom: 12,
    elevation: 2,
    backgroundColor: 'white',
  },
  inactiveCard: {
    backgroundColor: '#f5f5f5',
    opacity: 0.7,
  },
  unitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  unitInfo: {
    flex: 1,
  },
  unitNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  unitName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  inactiveText: {
    color: '#999',
  },
  symbolChip: {
    backgroundColor: '#e3f2fd',
    height: 28,
    marginLeft: 8,
  },
  symbolText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1976d2',
  },
  unitCategory: {
    fontSize: 14,
    color: '#666',
  },
  unitActions: {
    alignItems: 'flex-end',
    gap: 4,
  },
  inactiveChip: {
    backgroundColor: '#ffcccc',
    height: 20,
  },
  inactiveChipText: {
    fontSize: 10,
    color: '#d32f2f',
  },
  conversionInfo: {
    backgroundColor: '#f8f9fa',
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
  },
  conversionText: {
    fontSize: 13,
    color: '#666',
    fontFamily: 'monospace',
  },
  description: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  editButton: {
    backgroundColor: '#e3f2fd',
  },
  statusButton: {
    backgroundColor: '#fff3e0',
  },
  fab: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    backgroundColor: '#00A8A8',
  },
  dialog: {
    borderRadius: 12,
  },
  input: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  categorySelector: {
    marginBottom: 16,
  },
  categoryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  categoryChip: {
    marginBottom: 4,
  },
  statusToggle: {
    marginBottom: 16,
  },
  statusButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  statusChip: {
    flex: 1,
  },
  activeStatusChip: {
    backgroundColor: '#4caf50',
  },
  inactiveStatusChip: {
    backgroundColor: '#f44336',
  },
});