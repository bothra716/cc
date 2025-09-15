import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import {
  Appbar,
  List,
  Text,
  Card,
  TextInput,
  Button,
  Surface,
  Snackbar,
  IconButton,
  Portal,
  Dialog
} from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { getLatestJournalDetailForProduct, upsertProduct, updateJournalBatch, searchMaterialsWithStats, openDatabase, upsertMaterial, Material } from '../db';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type RouteParams = { params: { productId: number; productName: string } };

export default function EditProduct() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RouteParams, 'params'>>();
  const { productId, productName } = route.params!;

  const [state, setState] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Product editing state
  const [editingProductName, setEditingProductName] = useState(productName);
  const [productQuantity, setProductQuantity] = useState('1');
  const [productUnit, setProductUnit] = useState('Pcs');

  // Additional costs state
  const [additionalCosts, setAdditionalCosts] = useState({
    labourCost: '',
    overheadAllocation: '',
    wastagePercentage: '',
    scrapValue: ''
  });

  // Material dialog states
  const [addMaterialDialogVisible, setAddMaterialDialogVisible] = useState(false);
  const [editMaterialDialogVisible, setEditMaterialDialogVisible] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<{
    index?: number;
    id?: number;
    name: string;
    qty: string;
    unit: string;
    rate: string;
  }>({
    name: '',
    qty: '',
    unit: '',
    rate: ''
  });

  // Material suggestions state
  const [materialSuggestions, setMaterialSuggestions] = useState<{
    materials: (Material & { usage_count: number; total_used_qty: number; total_used_value: number })[];
    exactMatch: boolean;
  } | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    loadProductData();
  }, []);

  // Material suggestions search effect
  useEffect(() => {
    const searchMaterials = async () => {
      if (editingMaterial.name.trim() && editingMaterial.name.length > 1) {
        try {
          console.log('🔍 EditProduct: Searching for materials:', editingMaterial.name.trim());
          const results = await searchMaterialsWithStats(editingMaterial.name.trim());
          console.log('🔍 EditProduct: Search results:', results);
          setMaterialSuggestions(results);
          setShowSuggestions(true);
        } catch (error) {
          console.error('Error searching materials in EditProduct:', error);
          setMaterialSuggestions(null);
          setShowSuggestions(false);
        }
      } else {
        setMaterialSuggestions(null);
        setShowSuggestions(false);
      }
    };

    const debounceTimer = setTimeout(searchMaterials, 300);
    return () => clearTimeout(debounceTimer);
  }, [editingMaterial.name]);

  const loadProductData = async () => {
    try {
      const detail = await getLatestJournalDetailForProduct(productId);

      if (detail) {
        const total = detail.consumption.reduce((s: any, r: any) => s + (r.amount || 0), 0);
        const rows = (detail.consumption || []).map((r: any) => ({
          id: r.material_id,
          name: r.name,
          qty: r.qty,
          unit: r.unit,
          rate: r.rate,
          amount: r.amount
        }));

        setState({
          total,
          rows,
          costPerUnit: detail.journal.cost_per_unit,
          labourCost: detail.journal.labour_cost || 0,
          overheadAllocation: detail.journal.overhead_allocation || 0,
          wastagePercentage: detail.journal.wastage_percentage || 0,
          scrapValue: detail.journal.scrap_value || 0,
          journalId: detail.journal.id // Store journal ID for updates
        });

        // Set additional costs from journal data
        setAdditionalCosts({
          labourCost: String(detail.journal.labour_cost || 0),
          overheadAllocation: String(detail.journal.overhead_allocation || 0),
          wastagePercentage: String(detail.journal.wastage_percentage || 0),
          scrapValue: String(detail.journal.scrap_value || 0)
        });
        
        // Load production quantity from journal
        try {
          const db = await openDatabase();
          const production = await db.getFirstAsync<{ qty: number }>(
            'SELECT qty FROM journal_production WHERE journal_id = ? AND product_id = ?',
            detail.journal.id!,
            productId
          );
          if (production && production.qty) {
            setProductQuantity(String(production.qty));
            console.log('📝 EditProduct: Loaded production quantity:', production.qty);
          }
        } catch (error) {
          console.error('Error loading production quantity:', error);
        }
      } else {
        // New product case
        setState({
          total: 0,
          rows: [],
          costPerUnit: 0,
          labourCost: 0,
          overheadAllocation: 0,
          wastagePercentage: 0,
          scrapValue: 0,
          journalId: null
        });
      }
    } catch (error) {
      console.error('Error loading product data:', error);
      Alert.alert('Error', 'Failed to load product data');
    }
  };

  const resolveMaterialId = async (materialName: string, materialUnit: string = 'kg', materialRate: number = 0): Promise<number> => {
    try {
      // First try to find existing material
      const searchResult = await searchMaterialsWithStats(materialName.trim(), 1);
      if (searchResult.exactMatch && searchResult.materials.length > 0) {
        return searchResult.materials[0].id!;
      }
      
      // Material doesn't exist, create it
      console.log(`Creating new material: ${materialName} (${materialUnit}) @ ${materialRate}`);
      const newMaterialId = await upsertMaterial({
        name: materialName.trim(),
        unit: materialUnit,
        rate: materialRate
      });
      
      return newMaterialId;
    } catch (error) {
      console.error('Error resolving/creating material:', error);
      throw new Error(`Failed to resolve or create material "${materialName}": ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Material suggestion selection helper
  const selectMaterialFromSuggestion = (material: Material & { usage_count: number; total_used_qty: number; total_used_value: number }) => {
    setEditingMaterial(prev => ({
      ...prev,
      name: material.name,
      unit: material.unit,
      rate: String(material.rate)
    }));
    setShowSuggestions(false);
    setMaterialSuggestions(null);
  };

  // Show recent materials when input is focused
  const handleMaterialInputFocus = async () => {
    if (!editingMaterial.name.trim()) {
      try {
        console.log('🔍 EditProduct: Loading recent materials on focus...');
        const results = await searchMaterialsWithStats('', 5); // Get top 5 recent materials
        console.log('🔍 EditProduct: Recent materials:', results);
        if (results.materials.length > 0) {
          setMaterialSuggestions(results);
          setShowSuggestions(true);
        }
      } catch (error) {
        console.error('Error loading recent materials in EditProduct:', error);
      }
    }
  };

  // Helper function to update journal consumption entries
  const updateJournalConsumption = async (journalId: number, materials: any[]) => {
    try {
      const db = await openDatabase();
      
      // Start transaction
      await db.runAsync('BEGIN');
      
      try {
        // Delete existing consumption entries
        await db.runAsync('DELETE FROM journal_consumption WHERE journal_id = ?', journalId);
        
        // Insert new consumption entries
        for (const material of materials) {
          let materialId = material.id;
          
          // If no material ID, resolve by name or create new material
          if (!materialId) {
            materialId = await resolveMaterialId(
              material.name, 
              material.unit || 'kg', 
              material.rate || 0
            );
          }
          
          await db.runAsync(
            'INSERT INTO journal_consumption (journal_id, material_id, qty, rate, amount) VALUES (?, ?, ?, ?, ?)',
            journalId,
            materialId,
            material.qty,
            material.rate,
            material.amount
          );
        }
        
        // Update total consumption in journal header
        const totalConsumption = materials.reduce((sum, m) => sum + (m.amount || 0), 0);
        await db.runAsync('UPDATE journals SET total_consumption = ? WHERE id = ?', totalConsumption, journalId);
        
        await db.runAsync('COMMIT');
      } catch (innerError) {
        await db.runAsync('ROLLBACK');
        throw innerError;
      }
    } catch (error) {
      console.error('Error updating journal consumption:', error);
      throw error;
    }
  };

  const handleSave = async () => {
    if (!editingProductName.trim()) {
      Alert.alert('Error', 'Product name cannot be empty');
      return;
    }

    if (!state) {
      Alert.alert('Error', 'No product data loaded');
      return;
    }

    setIsSaving(true);
    try {
      // Save product name
      await upsertProduct({ id: productId, name: editingProductName.trim() });
      console.log('💾 EditProduct: Product name saved');

      // If we have materials but no journal, create a new journal entry
      if (!state.journalId && state.rows && state.rows.length > 0) {
        console.log('🆕 EditProduct: Creating new journal for materials:', state.rows.length);
        
        // Import createJournal function
        const { createJournal } = await import('../db');
        
        // Prepare consumption lines with proper material IDs
        const consumptionLines = [];
        for (const row of state.rows) {
          let materialId = row.id;
          
          // If no material ID, resolve by name or create new material
          if (!materialId) {
            materialId = await resolveMaterialId(
              row.name, 
              row.unit || 'kg', 
              row.rate || 0
            );
          }
          
          consumptionLines.push({
            material_id: materialId,
            qty: row.qty,
            rate: row.rate,
            amount: row.amount
          });
        }
        
        // Prepare production lines
        const productionLines = [{ product_id: productId, qty: parseFloat(productQuantity) || 1 }];
        
        // Prepare additional costs
        const additionalCostsData = {
          labourCost: parseFloat(additionalCosts.labourCost) || 0,
          overheadAllocation: parseFloat(additionalCosts.overheadAllocation) || 0,
          wastagePercentage: parseFloat(additionalCosts.wastagePercentage) || 0,
          scrapValue: parseFloat(additionalCosts.scrapValue) || 0
        };
        
        console.log('🆕 EditProduct: Creating journal with:', {
          consumptionLines: consumptionLines.length,
          productionLines: productionLines.length,
          additionalCosts: additionalCostsData
        });
        
        // Create the journal entry
        const newJournalId = await createJournal(consumptionLines, productionLines, additionalCostsData, []);
        
        console.log('✅ EditProduct: Created new journal ID:', newJournalId);
        
        // Update state with new journal ID
        setState((prev: any) => ({ ...prev, journalId: newJournalId }));
        
      } else if (state.journalId) {
        // If we have a journal to update
        console.log('🔄 EditProduct: Updating existing journal ID:', state.journalId);
        
        // Initialize database connection
        const db = await openDatabase();
        
        // Update additional costs in journal header
        const updatedCosts = {
          labour_cost: parseFloat(additionalCosts.labourCost) || 0,
          overhead_allocation: parseFloat(additionalCosts.overheadAllocation) || 0,
          wastage_percentage: parseFloat(additionalCosts.wastagePercentage) || 0,
          scrap_value: parseFloat(additionalCosts.scrapValue) || 0,
          product_name_snapshot: editingProductName.trim()
        };
        
        await updateJournalBatch(state.journalId, updatedCosts);
        
        // Update material consumption entries
        if (state.rows && state.rows.length > 0) {
          await updateJournalConsumption(state.journalId, state.rows);
        }
        
        // Update production quantity if changed
        const currentProductionQty = parseFloat(productQuantity) || 1;
        await db.runAsync(
          'UPDATE journal_production SET qty = ? WHERE journal_id = ? AND product_id = ?',
          currentProductionQty,
          state.journalId,
          productId
        );
        
        console.log('🔄 EditProduct: Updated production quantity to:', currentProductionQty);
        
        // Recalculate and update cost per unit
        const materialTotal = state.rows.reduce((sum: number, r: any) => sum + (r.amount || 0), 0);
        const labourCost = parseFloat(additionalCosts.labourCost) || 0;
        const overheadAllocation = parseFloat(additionalCosts.overheadAllocation) || 0;
        const wastagePercentage = parseFloat(additionalCosts.wastagePercentage) || 0;
        const scrapValue = parseFloat(additionalCosts.scrapValue) || 0;
        
        const wastageCost = materialTotal * (wastagePercentage / 100);
        const totalCost = materialTotal + labourCost + overheadAllocation + wastageCost - scrapValue;
        
        // Use the updated production quantity for cost calculation
        const producedQty = currentProductionQty;
        const costPerUnit = totalCost / producedQty;
        
        // Update cost per unit in journal
        await db.runAsync(
          'UPDATE journals SET cost_per_unit = ? WHERE id = ?',
          costPerUnit,
          state.journalId
        );
        
        console.log('✅ EditProduct: Updated existing journal:', {
          journalId: state.journalId,
          materialTotal,
          totalCost,
          costPerUnit,
          producedQty
        });
      }

      setSnackbarMessage('Product updated successfully!');
      setSnackbarVisible(true);

      // Add a small delay to ensure the snackbar is visible, then navigate back
      setTimeout(() => {
        console.log('🔄 EditProduct: Navigating back to ProductDetail with refresh');
        navigation.goBack();
      }, 1500);
    } catch (error) {
      console.error('❌ EditProduct: Error saving product:', error);
      Alert.alert('Error', `Failed to save product: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Navigate to Journal with pre-filled data
  const handleEditInJournal = () => {
    if (!state || state.rows.length === 0) {
      Alert.alert(
        'No Materials Found',
        'This product doesn\'t have any materials yet. Would you like to create a new journal entry?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Create New',
            onPress: () => {
              (navigation as any).navigate('Journal', {
                prefilledProduct: { id: productId, name: editingProductName },
                mode: 'create'
              });
            }
          }
        ]
      );
      return;
    }

    // Navigate to Journal with pre-filled data for editing
    (navigation as any).navigate('Journal', {
      prefilledProduct: { id: productId, name: editingProductName },
      prefilledMaterials: state.rows.map((row: any) => ({
        material_id: row.id,
        name: row.name,
        qty: row.qty,
        unit: row.unit,
        rate: row.rate,
        amount: row.amount
      })),
      prefilledCosts: {
        labourCost: additionalCosts.labourCost,
        overheadAllocation: additionalCosts.overheadAllocation,
        wastagePercentage: additionalCosts.wastagePercentage,
        scrapValue: additionalCosts.scrapValue
      },
      journalId: state.journalId,
      mode: 'edit'
    });
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Edit',
      'Are you sure you want to cancel? All changes will be lost.',
      [
        { text: 'Keep Editing', style: 'cancel' },
        { text: 'Cancel', style: 'destructive', onPress: () => navigation.goBack() }
      ]
    );
  };

  const handleAddMaterial = () => {
    setEditingMaterial({ name: '', qty: '', unit: 'kg', rate: '' });
    setShowSuggestions(false);
    setMaterialSuggestions(null);
    setAddMaterialDialogVisible(true);
  };

  const handleEditMaterial = (index: number) => {
    const material = state.rows[index];
    setEditingMaterial({
      index,
      id: material.id,
      name: material.name,
      qty: String(material.qty),
      unit: material.unit,
      rate: String(material.rate)
    });
    setEditMaterialDialogVisible(true);
  };

  const handleDeleteMaterial = (index: number) => {
    const material = state.rows[index];
    Alert.alert(
      'Delete Material',
      `Are you sure you want to delete "${material.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDeleteMaterial(index)
        }
      ]
    );
  };

  const confirmDeleteMaterial = (index: number) => {
    console.log('📝 EditProduct: Deleting material at index:', index);
    
    const deletedMaterial = state.rows[index];
    const newRows = state.rows.filter((_: any, i: number) => i !== index);
    const newTotal = newRows.reduce((sum: number, r: any) => sum + r.amount, 0);
    
    console.log('📝 EditProduct: After deletion - remaining rows:', newRows.length, 'new total:', newTotal);

    // Force state update with single call
    setState((prev: any) => ({
      ...prev,
      rows: newRows,
      total: newTotal
    }));

    setSnackbarMessage('Material deleted successfully!');
    setSnackbarVisible(true);
  };

  const handleSaveNewMaterial = () => {
    if (!editingMaterial.name.trim() || !editingMaterial.qty.trim() || !editingMaterial.rate.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    const qty = parseFloat(editingMaterial.qty.replace(/,/g, '.'));
    const rate = parseFloat(editingMaterial.rate.replace(/,/g, '.'));

    if (isNaN(qty) || qty <= 0) {
      Alert.alert('Error', 'Invalid quantity');
      return;
    }
    if (isNaN(rate) || rate <= 0) {
      Alert.alert('Error', 'Invalid rate');
      return;
    }

    const amount = qty * rate;
    const newMaterial = {
      name: editingMaterial.name.trim(),
      qty,
      unit: editingMaterial.unit.trim() || 'kg',
      rate,
      amount
    };

    console.log('📝 EditProduct: Adding new material:', newMaterial);
    
    // Force state update with new material
    setState((prev: any) => {
      const newState = {
        ...prev,
        rows: [...(prev.rows || []), newMaterial],
        total: (prev.total || 0) + amount
      };
      console.log('📝 EditProduct: Updated state with new rows:', newState.rows.length);
      return newState;
    });

    setAddMaterialDialogVisible(false);
    setShowSuggestions(false);
    setMaterialSuggestions(null);
    setEditingMaterial({ name: '', qty: '', unit: 'kg', rate: '' }); // Reset form
    setSnackbarMessage('Material added successfully!');
    setSnackbarVisible(true);
  };

  const handleSaveEditedMaterial = () => {
    if (!editingMaterial.name.trim() || !editingMaterial.qty.trim() || !editingMaterial.rate.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    const qty = parseFloat(editingMaterial.qty.replace(/,/g, '.'));
    const rate = parseFloat(editingMaterial.rate.replace(/,/g, '.'));

    if (isNaN(qty) || qty <= 0) {
      Alert.alert('Error', 'Invalid quantity');
      return;
    }
    if (isNaN(rate) || rate <= 0) {
      Alert.alert('Error', 'Invalid rate');
      return;
    }

    const index = editingMaterial.index!;
    const amount = qty * rate;
    const oldAmount = state.rows[index].amount;
    const updatedMaterial = {
      ...state.rows[index],
      name: editingMaterial.name.trim(),
      qty,
      unit: editingMaterial.unit.trim() || 'kg',
      rate,
      amount
    };

    console.log('📝 EditProduct: Updating material at index', index, ':', updatedMaterial);
    
    const newRows = [...state.rows];
    newRows[index] = updatedMaterial;

    // Force state update with recalculated total
    setState((prev: any) => {
      const newState = {
        ...prev,
        rows: newRows,
        total: (prev.total || 0) - oldAmount + amount
      };
      console.log('📝 EditProduct: Updated state after material edit, total:', newState.total);
      return newState;
    });

    setEditMaterialDialogVisible(false);
    setEditingMaterial({ name: '', qty: '', unit: 'kg', rate: '' }); // Reset form
    setSnackbarMessage('Material updated successfully!');
    setSnackbarVisible(true);
  };

  const updateCostCalculation = () => {
    if (!state) return;

    const materialTotal = state.rows.reduce((sum: number, r: any) => sum + r.amount, 0);
    const wastageCost = parseFloat(additionalCosts.wastagePercentage) * materialTotal / 100 || 0;
    const directCosts = parseFloat(additionalCosts.labourCost) + parseFloat(additionalCosts.overheadAllocation) || 0;
    const totalManufacturingCost = materialTotal + directCosts + wastageCost;

    return {
      materialTotal,
      wastageCost,
      directCosts,
      totalManufacturingCost
    };
  };

  const costCalculation = updateCostCalculation();

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={handleCancel} />
        <Appbar.Content title={`Edit: ${productName}`} />
      </Appbar.Header>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidContainer}
      >
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={{ paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={true}
          nestedScrollEnabled={true}
        >
          {/* Product Name Editing */}
          <Card style={styles.productCard}>
            <Card.Content>
              <Text style={styles.sectionTitle}>📦 Product Details</Text>
              <TextInput
                mode="outlined"
                label="Product Name"
                value={editingProductName}
                onChangeText={setEditingProductName}
                style={styles.productNameInput}
                error={!editingProductName.trim()}
              />
              
              {/* Product Quantity and Unit Row */}
              <View style={styles.quantityUnitRow}>
                <TextInput
                  mode="outlined"
                  label="Production Quantity"
                  value={productQuantity}
                  onChangeText={setProductQuantity}
                  keyboardType="decimal-pad"
                  style={styles.quantityInput}
                  error={productQuantity !== '' && (isNaN(parseFloat(productQuantity)) || parseFloat(productQuantity) <= 0)}
                />
                <TextInput
                  mode="outlined"
                  label="Unit"
                  value={productUnit}
                  onChangeText={setProductUnit}
                  style={styles.unitInput}
                />
              </View>
            </Card.Content>
          </Card>

          {/* Materials Section */}
          <Card style={styles.materialsCard}>
            <Card.Content>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>⚙️ Raw Materials</Text>
                <Button
                  mode="outlined"
                  onPress={handleAddMaterial}
                  icon="plus"
                  compact
                >
                  Add Material
                </Button>
              </View>

              {state && (state.rows || []).map((material: any, index: number) => (
                <View key={`material-${index}`} style={styles.materialItem}>
                  <List.Item
                    title={material.name}
                    description={`${material.qty} ${material.unit} @ ₹${material.rate.toFixed(2)}`}
                    left={() => <MaterialCommunityIcons name="cube-outline" size={24} color="#666" />}
                    right={() => (
                      <View style={styles.materialAmount}>
                        <Text style={styles.amountText}>₹{material.amount.toFixed(2)}</Text>
                      </View>
                    )}
                  />
                  <View style={styles.materialActions}>
                    <IconButton
                      icon="pencil"
                      size={20}
                      onPress={() => handleEditMaterial(index)}
                      iconColor="#1976d2"
                    />
                    <IconButton
                      icon="delete"
                      size={20}
                      onPress={() => handleDeleteMaterial(index)}
                      iconColor="#d32f2f"
                    />
                  </View>
                </View>
              ))}

              {state && state.rows.length === 0 && (
                <Text style={styles.emptyText}>No materials added yet</Text>
              )}
            </Card.Content>
          </Card>

          {/* Additional Costs Section */}
          <Card style={styles.costsCard}>
            <Card.Content>
              <Text style={styles.sectionTitle}>💰 Additional Costs</Text>

          <TextInput
            label="Labour Cost (₹)"
            value={additionalCosts.labourCost}
            onChangeText={(val: string) => setAdditionalCosts((prev: any) => ({ ...prev, labourCost: val }))}
            keyboardType="decimal-pad"
            mode="outlined"
            style={styles.costInput}
            error={additionalCosts.labourCost !== '' && isNaN(parseFloat(additionalCosts.labourCost))}
          />

          <TextInput
            label="Overhead Allocation (₹)"
            value={additionalCosts.overheadAllocation}
            onChangeText={(val: string) => setAdditionalCosts((prev: any) => ({ ...prev, overheadAllocation: val }))}
            keyboardType="decimal-pad"
            mode="outlined"
            style={styles.costInput}
            error={additionalCosts.overheadAllocation !== '' && isNaN(parseFloat(additionalCosts.overheadAllocation))}
          />

          <TextInput
            label="Material Wastage (%)"
            value={additionalCosts.wastagePercentage}
            onChangeText={(val: string) => setAdditionalCosts((prev: any) => ({ ...prev, wastagePercentage: val }))}
            keyboardType="decimal-pad"
            mode="outlined"
            style={styles.costInput}
            error={additionalCosts.wastagePercentage !== '' && isNaN(parseFloat(additionalCosts.wastagePercentage))}
          />

          <TextInput
            label="Scrap Value (₹)"
            value={additionalCosts.scrapValue}
            onChangeText={(val: string) => setAdditionalCosts((prev: any) => ({ ...prev, scrapValue: val }))}
            keyboardType="decimal-pad"
            mode="outlined"
            style={styles.costInput}
            error={additionalCosts.scrapValue !== '' && isNaN(parseFloat(additionalCosts.scrapValue))}
          />
            </Card.Content>
          </Card>

          {/* Cost Summary */}
          {costCalculation && (
            <Card style={styles.summaryCard}>
              <Card.Content>
                <Text style={styles.sectionTitle}>📊 Cost Summary</Text>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Materials:</Text>
                  <Text style={styles.summaryValue}>₹{costCalculation.materialTotal.toFixed(2)}</Text>
                </View>
                {parseFloat(additionalCosts.labourCost) > 0 && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Labour:</Text>
                    <Text style={styles.summaryValue}>₹{parseFloat(additionalCosts.labourCost).toFixed(2)}</Text>
                  </View>
                )}
                {parseFloat(additionalCosts.overheadAllocation) > 0 && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Overhead:</Text>
                    <Text style={styles.summaryValue}>₹{parseFloat(additionalCosts.overheadAllocation).toFixed(2)}</Text>
                  </View>
                )}
                {parseFloat(additionalCosts.wastagePercentage) > 0 && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Wastage:</Text>
                    <Text style={styles.summaryValue}>₹{costCalculation.wastageCost.toFixed(2)}</Text>
                  </View>
                )}
                <Surface style={styles.totalSummary}>
                  <Text style={styles.totalLabel}>Total Cost:</Text>
                  <Text style={styles.totalValue}>₹{costCalculation.totalManufacturingCost.toFixed(2)}</Text>
                </Surface>
              </Card.Content>
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Bottom Action Buttons */}
      <Surface style={styles.bottomActions}>
        <Button
          mode="outlined"
          onPress={handleCancel}
          style={[styles.actionButton, styles.cancelButton]}
          disabled={isSaving}
        >
          Cancel
        </Button>
        
        <Button
          mode="contained"
          onPress={handleEditInJournal}
          style={[styles.actionButton, styles.journalButton]}
          icon="file-document-edit"
          disabled={isSaving}
        >
          Edit in Journal
        </Button>
        
        <Button
          mode="contained"
          onPress={handleSave}
          style={[styles.actionButton, styles.saveButton]}
          loading={isSaving}
          disabled={isSaving}
        >
          Save Changes
        </Button>
      </Surface>

      {/* Add Material Dialog */}
      <Portal>
        <Dialog 
          visible={addMaterialDialogVisible} 
          onDismiss={() => setAddMaterialDialogVisible(false)}
          style={{ maxHeight: '80%' }}
        >
          <Dialog.Title>Add New Material</Dialog.Title>
          <Dialog.ScrollArea style={{ paddingHorizontal: 0 }}>
            <ScrollView 
              contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20 }}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              <TextInput
                label="Material Name"
                value={editingMaterial.name}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, name: val }))}
                onFocus={handleMaterialInputFocus}
                style={styles.dialogInput}
                error={!editingMaterial.name.trim()}
              />
              
              {/* Material Suggestions Dropdown */}
              {showSuggestions && materialSuggestions && materialSuggestions.materials.length > 0 && (
                <View style={styles.suggestionsContainer}>
                  <View style={styles.suggestionsCard}>
                    <Text style={styles.suggestionsTitle}>
                      {editingMaterial.name.trim() ? 'Previously Used Materials' : 'Recent Materials'}
                    </Text>
                    
                    <ScrollView style={styles.suggestionsScroll} nestedScrollEnabled>
                      {materialSuggestions.materials.map((material, index) => (
                        <TouchableOpacity
                          key={`suggestion-${material.id}-${index}`}
                          style={styles.suggestionItem}
                          onPress={() => selectMaterialFromSuggestion(material)}
                        >
                          <View style={styles.suggestionItemContent}>
                            <Text style={styles.suggestionName}>{material.name}</Text>
                            <Text style={styles.suggestionStats}>
                              Used {material.usage_count} times • ₹{material.rate}/{material.unit}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                </View>
              )}
              
              <TextInput
                label="Quantity"
                value={editingMaterial.qty}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, qty: val }))}
                keyboardType="decimal-pad"
                style={styles.dialogInput}
                error={editingMaterial.qty !== '' && isNaN(parseFloat(editingMaterial.qty))}
              />
              <TextInput
                label="Unit"
                value={editingMaterial.unit}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, unit: val }))}
                style={styles.dialogInput}
              />
              <TextInput
                label="Rate per Unit (₹)"
                value={editingMaterial.rate}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, rate: val }))}
                keyboardType="decimal-pad"
                style={styles.dialogInput}
                error={editingMaterial.rate !== '' && isNaN(parseFloat(editingMaterial.rate))}
              />
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setAddMaterialDialogVisible(false)}>Cancel</Button>
            <Button onPress={handleSaveNewMaterial}>Add Material</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Edit Material Dialog */}
      <Portal>
        <Dialog 
          visible={editMaterialDialogVisible} 
          onDismiss={() => setEditMaterialDialogVisible(false)}
          style={{ maxHeight: '80%' }}
        >
          <Dialog.Title>Edit Material</Dialog.Title>
          <Dialog.ScrollArea style={{ paddingHorizontal: 0 }}>
            <ScrollView 
              contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20 }}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              <TextInput
                label="Material Name"
                value={editingMaterial.name}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, name: val }))}
                style={styles.dialogInput}
                error={!editingMaterial.name.trim()}
              />
              <TextInput
                label="Quantity"
                value={editingMaterial.qty}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, qty: val }))}
                keyboardType="decimal-pad"
                style={styles.dialogInput}
                error={editingMaterial.qty !== '' && isNaN(parseFloat(editingMaterial.qty))}
              />
              <TextInput
                label="Unit"
                value={editingMaterial.unit}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, unit: val }))}
                style={styles.dialogInput}
              />
              <TextInput
                label="Rate per Unit (₹)"
                value={editingMaterial.rate}
                onChangeText={(val: string) => setEditingMaterial((prev: any) => ({ ...prev, rate: val }))}
                keyboardType="decimal-pad"
                style={styles.dialogInput}
                error={editingMaterial.rate !== '' && isNaN(parseFloat(editingMaterial.rate))}
              />
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setEditMaterialDialogVisible(false)}>Cancel</Button>
            <Button onPress={handleSaveEditedMaterial}>Save Changes</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={snackbarVisible} onDismiss={() => setSnackbarVisible(false)} duration={3000}>
        {snackbarMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  keyboardAvoidContainer: { flex: 1 },
  scrollView: { flex: 1, padding: 0 },
  productCard: { marginBottom: 20, elevation: 3, borderRadius: 0, minHeight: 120 },
  materialsCard: { marginBottom: 20, elevation: 3, borderRadius: 0, minHeight: 150 },
  costsCard: { marginBottom: 20, elevation: 3, borderRadius: 0, minHeight: 200 },
  summaryCard: { marginBottom: 100, elevation: 3, backgroundColor: '#e3f2fd', borderRadius: 0, minHeight: 180 },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: '#333', marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  productNameInput: { marginBottom: 8 },
  quantityUnitRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  quantityInput: { flex: 2 },
  unitInput: { flex: 1 },
  materialItem: { marginBottom: 20, backgroundColor: '#f9f9f9', borderRadius: 0, minHeight: 80, paddingVertical: 16 },
  materialActions: { flexDirection: 'row', justifyContent: 'flex-end', paddingRight: 20, paddingBottom: 20 },
  materialAmount: { justifyContent: 'center' },
  amountText: { fontSize: 16, fontWeight: 'bold', color: '#1976d2' },
  emptyText: { textAlign: 'center', color: '#666', paddingVertical: 32, fontSize: 16 },
  costInput: { marginBottom: 16 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  summaryLabel: { fontSize: 16, color: '#666' },
  summaryValue: { fontSize: 16, fontWeight: '600', color: '#333' },
  totalSummary: { backgroundColor: 'white', padding: 32, marginTop: 20, borderRadius: 0, elevation: 2, minHeight: 100 },
  totalLabel: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  totalValue: { fontSize: 20, fontWeight: 'bold', color: '#1976d2' },
  bottomActions: { flexDirection: 'row', padding: 24, backgroundColor: 'white', elevation: 8, minHeight: 80 },
  actionButton: { flex: 1, marginHorizontal: 6 },
  cancelButton: { borderColor: '#666' },
  journalButton: { backgroundColor: '#2196F3' },
  saveButton: { backgroundColor: '#4caf50' },
  dialogInput: { marginBottom: 12 },
  // Material Suggestions Styles
  suggestionsContainer: {
    marginTop: 8,
    marginBottom: 16,
  },
  suggestionsCard: {
    borderRadius: 8,
    padding: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    maxHeight: 200,
  },
  suggestionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1976d2',
    marginBottom: 8,
    textAlign: 'center',
  },
  suggestionsScroll: {
    maxHeight: 150,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 4,
    marginBottom: 4,
    backgroundColor: 'rgba(25, 118, 210, 0.05)',
  },
  suggestionItemContent: {
    flex: 1,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  suggestionStats: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
});
