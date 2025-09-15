import React, { useEffect, useMemo, useState } from 'react';
import { View, FlatList, ScrollView, StyleSheet, Alert, KeyboardAvoidingView, Platform, Dimensions, TouchableOpacity, Animated } from 'react-native';
import { Appbar, Button, Text, TextInput, Portal, Dialog, Card, Title, Paragraph, IconButton, Surface, FAB, Divider, Chip, List, ProgressBar } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ConsumptionLine, ProductionLine, createJournal, listMaterials, listProducts, upsertMaterial, upsertProduct, Material, Product, searchMaterialsWithStats, generateBatchNumber } from '../db';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'Journal'>;

interface JournalParams {
  prefilledProduct?: { id: number; name: string };
  prefilledMaterials?: any[];
  prefilledCosts?: {
    labourCost: string;
    overheadAllocation: string;
    wastagePercentage: string;
    scrapValue: string;
  };
  journalId?: number;
  mode?: 'create' | 'edit';
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function JournalScreen({ navigation, route }: Props) {
  const params = route.params as JournalParams | undefined;
  const [materials, setMaterials] = useState<Material[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [consumptionLines, setConsumptionLines] = useState<ConsumptionLine[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productQty, setProductQty] = useState<string>('1');
  const [productUnit, setProductUnit] = useState<string>('pcs');
  const [prodDialogVisible, setProdDialogVisible] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [saving, setSaving] = useState(false);

  // Batch Number State
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [customBatchMode, setCustomBatchMode] = useState(false);

  // Material input state
  const [materialName, setMaterialName] = useState('');
  const [materialQty, setMaterialQty] = useState('');
  const [materialUnit, setMaterialUnit] = useState('kg');
  const [materialRate, setMaterialRate] = useState('');
  const [materialSuggestions, setMaterialSuggestions] = useState<{
    materials: (Material & { usage_count: number; total_used_qty: number; total_used_value: number })[];
    exactMatch: boolean;
  } | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Additional state for editing materials
  const [editingMaterial, setEditingMaterial] = useState<number | null>(null);
  const [editMaterialName, setEditMaterialName] = useState('');
  const [editMaterialQty, setEditMaterialQty] = useState('');
  const [editMaterialUnit, setEditMaterialUnit] = useState('');
  const [editMaterialRate, setEditMaterialRate] = useState('');
  const [materialEditDialogVisible, setMaterialEditDialogVisible] = useState(false);

  // Additional cost elements
  const [labourCost, setLabourCost] = useState<string>('');
  const [overheadAllocation, setOverheadAllocation] = useState<string>('');
  const [wastagePercentage, setWastagePercentage] = useState<string>('');
  const [scrapValue, setScrapValue] = useState<string>('');

  // Animations
  const [fadeAnim] = useState(new Animated.Value(0));
  const [slideAnim] = useState(new Animated.Value(50));

  // Animation on mount
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const loadData = async () => {
    console.log('📁 Loading materials and products...');
    const materialsData = await listMaterials();
    const prods = await listProducts();
    console.log('📁 Loaded materials:', materialsData.length, 'products:', prods.length);
    
    // Create some test materials if none exist
    if (materialsData.length === 0) {
      console.log('🌱 Creating test materials...');
      try {
        await upsertMaterial({ name: 'Steel Pipe', unit: 'meter', rate: 150 });
        await upsertMaterial({ name: 'Aluminum Sheet', unit: 'kg', rate: 200 });
        await upsertMaterial({ name: 'Copper Wire', unit: 'meter', rate: 50 });
        await upsertMaterial({ name: 'Plastic Tube', unit: 'meter', rate: 25 });
        await upsertMaterial({ name: 'Steel Rod', unit: 'kg', rate: 80 });
        const updatedMaterials = await listMaterials();
        setMaterials(updatedMaterials);
        console.log('🌱 Created test materials:', updatedMaterials.length);
      } catch (error) {
        console.error('❌ Error creating test materials:', error);
      }
    } else {
      setMaterials(materialsData);
    }
    
    setProducts(prods);
    if (prods.length > 0) setSelectedProduct(prods[0]);
    
    // Test material search
    const currentMaterials = materialsData.length > 0 ? materialsData : await listMaterials();
    if (currentMaterials.length > 0) {
      console.log('🔬 Testing material search with first material:', currentMaterials[0].name);
      try {
        const testSearch = await searchMaterialsWithStats(currentMaterials[0].name.substring(0, 2));
        console.log('🔬 Test search results:', testSearch);
      } catch (error) {
        console.error('❌ Test search failed:', error);
      }
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  // Pre-fill data from route params when coming from EditProduct
  useEffect(() => {
    if (params?.prefilledProduct) {
      console.log('📝 Pre-filling data from EditProduct:', params);
      
      // Set the selected product
      setSelectedProduct(params.prefilledProduct);
      
      // Pre-fill materials
      if (params.prefilledMaterials) {
        const consumptionData = params.prefilledMaterials.map(material => ({
          material_id: material.material_id || material.id,
          qty: material.qty,
          rate: material.rate,
          amount: material.amount
        }));
        setConsumptionLines(consumptionData);
      }
      
      // Pre-fill additional costs
      if (params.prefilledCosts) {
        setLabourCost(params.prefilledCosts.labourCost || '');
        setOverheadAllocation(params.prefilledCosts.overheadAllocation || '');
        setWastagePercentage(params.prefilledCosts.wastagePercentage || '');
        setScrapValue(params.prefilledCosts.scrapValue || '');
      }
      
      // Set default product quantity for editing
      if (params.mode === 'edit') {
        setProductQty('1'); // Default to 1 for editing
      }
    }
  }, [params]);

  // Pre-fill data from route params when coming from EditProduct
  useEffect(() => {
    if (params?.prefilledProduct) {
      console.log('📝 Pre-filling data from EditProduct:', params);
      
      // Set the selected product
      setSelectedProduct(params.prefilledProduct);
      
      // Pre-fill materials
      if (params.prefilledMaterials) {
        const consumptionData = params.prefilledMaterials.map(material => ({
          material_id: material.material_id || material.id,
          qty: material.qty,
          rate: material.rate,
          amount: material.amount
        }));
        setConsumptionLines(consumptionData);
      }
      
      // Pre-fill additional costs
      if (params.prefilledCosts) {
        setLabourCost(params.prefilledCosts.labourCost || '');
        setOverheadAllocation(params.prefilledCosts.overheadAllocation || '');
        setWastagePercentage(params.prefilledCosts.wastagePercentage || '');
        setScrapValue(params.prefilledCosts.scrapValue || '');
      }
      
      // Set default product quantity for editing
      if (params.mode === 'edit') {
        setProductQty('1'); // Default to 1 for editing
      }
    }
  }, [params]);

  // Generate batch number when product is selected
  useEffect(() => {
    const generateBatch = async () => {
      if (selectedProduct?.id && !customBatchMode) {
        try {
          const batch = await generateBatchNumber(selectedProduct.id);
          setBatchNumber(batch);
        } catch (error) {
          console.error('Error generating batch number:', error);
          setBatchNumber('BATCH001');
        }
      }
    };
    void generateBatch();
  }, [selectedProduct, customBatchMode]);

  // Search for materials based on input
  useEffect(() => {
    const searchMaterials = async () => {
      if (materialName.trim() && materialName.length > 1) {
        try {
          console.log('🔍 Searching for materials:', materialName.trim());
          const results = await searchMaterialsWithStats(materialName.trim());
          console.log('🔍 Search results:', results);
          setMaterialSuggestions(results);
          setShowSuggestions(true);
        } catch (error) {
          console.error('Error searching materials:', error);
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
  }, [materialName]);

  const selectMaterialFromSuggestion = (material: Material & { usage_count: number; total_used_qty: number; total_used_value: number }) => {
    setMaterialName(material.name);
    setMaterialUnit(material.unit);
    setMaterialRate(String(material.rate));
    setShowSuggestions(false);
    setMaterialSuggestions(null);
  };

  // Show recent materials when input is focused
  const handleMaterialInputFocus = async () => {
    if (!materialName.trim()) {
      try {
        console.log('🔍 Loading recent materials on focus...');
        const results = await searchMaterialsWithStats('', 5); // Get top 5 recent materials
        console.log('🔍 Recent materials:', results);
        if (results.materials.length > 0) {
          setMaterialSuggestions(results);
          setShowSuggestions(true);
        }
      } catch (error) {
        console.error('Error loading recent materials:', error);
      }
    }
  };

  const totalConsumption = useMemo(() => consumptionLines.reduce((s, l) => s + l.amount, 0), [consumptionLines]);
  const producedQtyNum = useMemo(() => Number(productQty.replace(/,/g, '.')) || 0, [productQty]);

  // Calculate additional costs
  const labourCostNum = useMemo(() => Number(labourCost.replace(/,/g, '.')) || 0, [labourCost]);
  const overheadAllocationNum = useMemo(() => Number(overheadAllocation.replace(/,/g, '.')) || 0, [overheadAllocation]);
  const wastagePercentageNum = useMemo(() => Number(wastagePercentage.replace(/,/g, '.')) || 0, [wastagePercentage]);
  const scrapValueNum = useMemo(() => Number(scrapValue.replace(/,/g, '.')) || 0, [scrapValue]);

  // Calculate cost components
  const wastageCost = totalConsumption * (wastagePercentageNum / 100);
  const directCosts = labourCostNum + overheadAllocationNum;
  const totalManufacturingCost = totalConsumption + directCosts + wastageCost;

  const costPerUnit = producedQtyNum > 0 ? totalManufacturingCost / producedQtyNum : 0;

  // Validation for saving
  const canSave = selectedProduct !== null && consumptionLines.length > 0 && producedQtyNum > 0;

  const removeConsumption = (index: number) => {
    setConsumptionLines(prev => prev.filter((_, i) => i !== index));
  };

  const updateConsumptionQty = (index: number, qtyStr: string) => {
    const qty = Number(qtyStr.replace(/,/g, '.'));
    if (isNaN(qty) || qty < 0) {
      return; // Don't update with invalid values
    }
    setConsumptionLines((prev) => {
      const copy = [...prev];
      const line = copy[index];
      const rate = line.rate;
      copy[index] = { ...line, qty, amount: qty * rate };
      return copy;
    });
  };

  const addMaterial = async () => {
    if (!materialName.trim() || !materialQty.trim()) {
      Alert.alert('Error', 'Please enter material name and quantity');
      return;
    }

    const qty = Number(materialQty.replace(/,/g, '.'));
    if (qty <= 0) {
      Alert.alert('Error', 'Quantity must be greater than 0');
      return;
    }

    // Find existing material
    const existing = materials.find(m => m.name.toLowerCase() === materialName.toLowerCase().trim());
    let materialId: number;
    let effectiveRate = Number(materialRate.replace(/,/g, '.')) || 0;

    if (existing) {
      materialId = existing.id!;
      if (effectiveRate <= 0) effectiveRate = existing.rate;
    } else {
      if (effectiveRate <= 0) {
        Alert.alert('Error', 'Please enter rate for new material');
        return;
      }
      materialId = await upsertMaterial({
        name: materialName.trim(),
        unit: materialUnit.trim() || 'kg',
        rate: effectiveRate
      });
      setMaterials(await listMaterials());
    }

    setConsumptionLines(prev => [
      ...prev,
      { material_id: materialId, qty, rate: effectiveRate, amount: qty * effectiveRate }
    ]);

    // Clear inputs and hide suggestions
    setMaterialName('');
    setMaterialQty('');
    setMaterialUnit('kg');
    setMaterialRate('');
    setShowSuggestions(false);
    setMaterialSuggestions(null);
  };

  const editMaterial = (index: number) => {
    const item = consumptionLines[index];
    const material = materials.find((m) => m.id === item.material_id);
    if (material) {
      setEditingMaterial(index);
      setEditMaterialName(material.name);
      setEditMaterialQty(String(item.qty));
      setEditMaterialUnit(material.unit);
      setEditMaterialRate(String(item.rate));
      setMaterialEditDialogVisible(true);
    }
  };

  const updateMaterial = async () => {
    if (editingMaterial === null) return;
    
    const qty = Number(editMaterialQty.replace(/,/g, '.'));
    const rate = Number(editMaterialRate.replace(/,/g, '.'));
    
    if (qty <= 0 || rate <= 0) {
      Alert.alert('Error', 'Please enter valid quantity and rate');
      return;
    }

    // Update the consumption line
    setConsumptionLines(prev => {
      const copy = [...prev];
      copy[editingMaterial] = {
        ...copy[editingMaterial],
        qty,
        rate,
        amount: qty * rate
      };
      return copy;
    });

    // Close dialog and reset
    setMaterialEditDialogVisible(false);
    setEditingMaterial(null);
    setEditMaterialName('');
    setEditMaterialQty('');
    setEditMaterialUnit('');
    setEditMaterialRate('');
  };

  const onSave = async () => {
    if (!selectedProduct) {
      Alert.alert('Error', 'Please select a product');
      return;
    }
    if (consumptionLines.length === 0) {
      Alert.alert('Error', 'Please add at least one material');
      return;
    }
    if (producedQtyNum <= 0) {
      Alert.alert('Error', 'Product quantity must be greater than 0');
      return;
    }

    setSaving(true);
    try {
      const productionLines: ProductionLine[] = [{ product_id: selectedProduct.id!, qty: producedQtyNum }];
      const additionalCosts = {
        labourCost: labourCostNum,
        overheadAllocation: overheadAllocationNum,
        wastagePercentage: wastagePercentageNum,
        scrapValue: scrapValueNum
      };
      await createJournal(consumptionLines, productionLines, additionalCosts, []);

      // Reset form
      setConsumptionLines([]);
      setProductQty('1');
      setMaterialName('');
      setMaterialQty('');
      setMaterialRate('');
      setLabourCost('');
      setOverheadAllocation('');
      setWastagePercentage('');
      setScrapValue('');
      setShowSuggestions(false);
      setMaterialSuggestions(null);

      Alert.alert('Success', 'Journal saved successfully!');
    } catch (error) {
      Alert.alert('Error', 'Failed to save journal');
    } finally {
      setSaving(false);
    }
  };


  return (
    <View style={styles.containerPremium}>
      {/* Premium Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2', '#9C27B0']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerPremium}
      >
        <View style={styles.headerContentPremium}>
          <TouchableOpacity 
            style={styles.backButtonPremium}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color="#ffffff" />
          </TouchableOpacity>
          
          <View style={styles.headerTextPremium}>
            <Text style={styles.headerTitlePremium}>Manufacturing Journal</Text>
            <Text style={styles.headerSubtitlePremium}>Create production record</Text>
          </View>
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidContainer}
      >
        <ScrollView
          style={styles.contentPremium}
          contentContainerStyle={styles.formContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={true}
          nestedScrollEnabled={true}
          removeClippedSubviews={false}
        >
          <Animated.View style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }]
          }}>
            
            {/* Product Selection Section */}
            <View style={styles.sectionPremium}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.95)', 'rgba(248, 250, 252, 0.9)']}
                style={styles.sectionCardPremium}
              >
                <View style={styles.sectionHeaderPremium}>
                  <MaterialCommunityIcons name="cube-outline" size={24} color="#667eea" />
                  <Text style={styles.sectionTitlePremium}>Product Details</Text>
                </View>
                
                {/* Product Selection */}
                <View style={styles.productSelectionPremium}>
                  <TouchableOpacity
                    style={styles.productSelectorPremium}
                    onPress={() => setShowProductDropdown(!showProductDropdown)}
                  >
                    <View style={styles.productSelectorContent}>
                      <MaterialCommunityIcons name="package-variant" size={20} color="#667eea" />
                      <Text style={[styles.productSelectorText, !selectedProduct && styles.placeholderText]}>
                        {selectedProduct?.name || 'Select a product'}
                      </Text>
                      <MaterialCommunityIcons 
                        name={showProductDropdown ? "chevron-up" : "chevron-down"} 
                        size={20} 
                        color="#9CA3AF" 
                      />
                    </View>
                  </TouchableOpacity>

                  {/* Product Dropdown */}
                  {showProductDropdown && (
                    <View style={styles.dropdownContainerFixed}>
                      <LinearGradient
                        colors={['rgba(255, 255, 255, 0.98)', 'rgba(248, 250, 252, 0.95)']}
                        style={styles.dropdownCard}
                      >
                        <Text style={styles.dropdownTitle}>Select Product</Text>
                        
                        <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
                          {products.map((product) => (
                            <TouchableOpacity
                              key={product.id}
                              style={[
                                styles.dropdownItem,
                                selectedProduct?.id === product.id && styles.dropdownItemSelected
                              ]}
                              onPress={() => {
                                setSelectedProduct(product);
                                setShowProductDropdown(false);
                              }}
                            >
                              <MaterialCommunityIcons name="package" size={16} color="#667eea" />
                              <Text style={styles.dropdownItemText}>{product.name}</Text>
                              {selectedProduct?.id === product.id && (
                                <MaterialCommunityIcons name="check" size={16} color="#10B981" />
                              )}
                            </TouchableOpacity>
                          ))}
                          
                          <TouchableOpacity
                            style={styles.addProductButton}
                            onPress={() => {
                              setShowProductDropdown(false);
                              setProdDialogVisible(true);
                            }}
                          >
                            <MaterialCommunityIcons name="plus" size={16} color="#ffffff" />
                            <Text style={styles.addProductButtonText}>Add New Product</Text>
                          </TouchableOpacity>
                        </ScrollView>
                      </LinearGradient>
                    </View>
                  )}
                </View>

                {/* Quantity and Unit */}
                <View style={styles.quantityRowPremium}>
                  <View style={styles.quantityInputContainerPremium}>
                    <Text style={styles.inputLabelPremium}>Quantity</Text>
                    <View style={styles.inputWrapperPremium}>
                      <MaterialCommunityIcons name="counter" size={20} color="#9CA3AF" />
                      <TextInput
                        value={productQty}
                        onChangeText={setProductQty}
                        style={styles.premiumTextInput}
                        keyboardType="decimal-pad"
                        placeholder="Enter quantity"
                        placeholderTextColor="#9CA3AF"
                      />
                    </View>
                  </View>
                  
                  <View style={styles.unitInputContainerPremium}>
                    <Text style={styles.inputLabelPremium}>Unit</Text>
                    <View style={styles.inputWrapperPremium}>
                      <MaterialCommunityIcons name="ruler" size={20} color="#9CA3AF" />
                      <TextInput
                        value={productUnit}
                        onChangeText={setProductUnit}
                        style={styles.premiumTextInput}
                        placeholder="pcs"
                        placeholderTextColor="#9CA3AF"
                      />
                    </View>
                  </View>
                </View>
              </LinearGradient>
            </View>

            {/* Raw Materials Section */}
            <View style={styles.sectionPremium}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.95)', 'rgba(248, 250, 252, 0.9)']}
                style={styles.sectionCardPremium}
              >
                <View style={styles.sectionHeaderPremium}>
                  <MaterialCommunityIcons name="cogs" size={24} color="#667eea" />
                  <Text style={styles.sectionTitlePremium}>Raw Materials</Text>
                </View>

                {/* Material Input */}
                <View style={styles.materialInputSection}>
                  <Text style={styles.inputLabelPremium}>Material Name</Text>
                  <View style={styles.inputWrapperPremium}>
                    <MaterialCommunityIcons name="cube" size={20} color="#9CA3AF" />
                    <TextInput
                      value={materialName}
                      onChangeText={setMaterialName}
                      onFocus={handleMaterialInputFocus}
                      style={styles.premiumTextInput}
                      placeholder="Enter material name"
                      placeholderTextColor="#9CA3AF"
                    />
                  </View>

                  {/* Material Suggestions Dropdown */}
                  {showSuggestions && materialSuggestions && materialSuggestions.materials.length > 0 && (
                    <View style={styles.suggestionsContainer}>
                      <LinearGradient
                        colors={['rgba(255, 255, 255, 0.98)', 'rgba(248, 250, 252, 0.95)']}
                        style={styles.suggestionsCard}
                      >
                        <Text style={styles.suggestionsTitle}>
                          {materialName.trim() ? 'Previously Used Materials' : 'Recent Materials'}
                        </Text>
                        
                        <ScrollView style={styles.suggestionsScroll} nestedScrollEnabled>
                          {materialSuggestions.materials.map((material, index) => (
                            <TouchableOpacity
                              key={`suggestion-${material.id}-${index}`}
                              style={styles.suggestionItem}
                              onPress={() => selectMaterialFromSuggestion(material)}
                            >
                              <View style={styles.suggestionItemContent}>
                                <MaterialCommunityIcons name="cube" size={16} color="#667eea" />
                                <View style={styles.suggestionDetails}>
                                  <Text style={styles.suggestionName}>{material.name}</Text>
                                  <Text style={styles.suggestionStats}>
                                    Used {material.usage_count} times • ₹{material.rate}/{material.unit}
                                  </Text>
                                </View>
                              </View>
                              <MaterialCommunityIcons name="chevron-right" size={16} color="#9CA3AF" />
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </LinearGradient>
                    </View>
                  )}

                  <View style={styles.quantityRowPremium}>
                    <View style={styles.quantityInputContainerPremium}>
                      <Text style={styles.inputLabelPremium}>Quantity</Text>
                      <View style={styles.inputWrapperPremium}>
                        <MaterialCommunityIcons name="counter" size={20} color="#9CA3AF" />
                        <TextInput
                          value={materialQty}
                          onChangeText={setMaterialQty}
                          style={styles.premiumTextInput}
                          keyboardType="decimal-pad"
                          placeholder="0"
                          placeholderTextColor="#9CA3AF"
                        />
                      </View>
                    </View>
                    
                    <View style={styles.unitInputContainerPremium}>
                      <Text style={styles.inputLabelPremium}>Unit</Text>
                      <View style={styles.inputWrapperPremium}>
                        <MaterialCommunityIcons name="ruler" size={20} color="#9CA3AF" />
                        <TextInput
                          value={materialUnit}
                          onChangeText={setMaterialUnit}
                          style={styles.premiumTextInput}
                          placeholder="kg"
                          placeholderTextColor="#9CA3AF"
                        />
                      </View>
                    </View>
                  </View>

                  <View style={styles.quantityRowPremium}>
                    <View style={styles.fullWidthInputContainer}>
                      <Text style={styles.inputLabelPremium}>Rate (₹)</Text>
                      <View style={styles.inputWrapperPremium}>
                        <MaterialCommunityIcons name="currency-inr" size={20} color="#9CA3AF" />
                        <TextInput
                          value={materialRate}
                          onChangeText={setMaterialRate}
                          style={styles.premiumTextInput}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          placeholderTextColor="#9CA3AF"
                        />
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.addMaterialButton, (!materialName.trim() || !materialQty.trim()) && styles.addMaterialButtonDisabled]}
                    onPress={addMaterial}
                    disabled={!materialName.trim() || !materialQty.trim()}
                  >
                    <Text style={styles.addMaterialButtonText}>Add Material</Text>
                  </TouchableOpacity>
                </View>

                {/* Materials List */}
                {consumptionLines.length > 0 && (
                  <View style={styles.materialsListContainer}>
                    <Text style={styles.materialsListTitle}>📋 Added Materials</Text>
                    {consumptionLines.map((item, index) => {
                      const material = materials.find((m) => m.id === item.material_id);
                      if (!material) return null;

                      return (
                        <TouchableOpacity 
                          key={`material-${index}`} 
                          style={styles.materialItem}
                          onPress={() => editMaterial(index)}
                        >
                          <View style={styles.materialInfo}>
                            <View style={styles.materialIcon}>
                              <MaterialCommunityIcons name="cube" size={16} color="#667eea" />
                            </View>
                            <View style={styles.materialDetails}>
                              <Text style={styles.materialName} numberOfLines={1} ellipsizeMode="tail">{material.name}</Text>
                              <Text style={styles.materialRate} numberOfLines={1}>₹{item.rate}/{material.unit}</Text>
                            </View>
                          </View>

                          <View style={styles.materialQuantity}>
                            <Text style={styles.materialQuantityText} numberOfLines={1}>{item.qty} {material.unit}</Text>
                          </View>

                          <View style={styles.materialAmount}>
                            <Text style={styles.materialAmountText} numberOfLines={1}>₹{item.amount.toFixed(2)}</Text>
                          </View>

                          <TouchableOpacity 
                            style={styles.materialDeleteButton}
                            onPress={() => removeConsumption(index)}
                          >
                            <MaterialCommunityIcons name="close-circle" size={20} color="#EF4444" />
                          </TouchableOpacity>
                        </TouchableOpacity>
                      );
                    })}

                    <View style={styles.totalSection}>
                      <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>💰 Total Material Cost</Text>
                        <Text style={styles.totalAmount}>₹{totalConsumption.toFixed(2)}</Text>
                      </View>
                    </View>
                  </View>
                )}
              </LinearGradient>
            </View>

            {/* Save Button */}
            <TouchableOpacity
              style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
              onPress={onSave}
              disabled={!canSave || saving}
            >
              <LinearGradient
                colors={canSave ? ['#667eea', '#764ba2'] : ['#E5E7EB', '#E5E7EB']}
                style={styles.saveButtonGradient}
              >
                <MaterialCommunityIcons 
                  name="content-save" 
                  size={20} 
                  color={canSave ? "#ffffff" : "#9CA3AF"} 
                />
                <Text style={[styles.saveButtonText, !canSave && styles.saveButtonTextDisabled]}>
                  {saving ? 'Saving...' : 'Save Journal'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Product Dialog */}
      <Portal>
        <Dialog 
          visible={prodDialogVisible} 
          onDismiss={() => setProdDialogVisible(false)}
          style={{ maxHeight: screenHeight * 0.6 }}
        >
          <Dialog.Title>New Product</Dialog.Title>
          <Dialog.ScrollArea style={{ paddingHorizontal: 0 }}>
            <ScrollView 
              contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20 }}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              <TextInput 
                label="Product name" 
                value={newProductName} 
                onChangeText={setNewProductName} 
                style={{ marginBottom: 16 }}
              />
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setProdDialogVisible(false)}>Cancel</Button>
            <Button onPress={async () => {
              const name = newProductName.trim();
              if (name.length > 0) {
                const id = await upsertProduct({ name });
                const updated = await listProducts();
                setProducts(updated);
                const created = updated.find(p => p.id === id) || { id, name } as Product;
                setSelectedProduct(created);
                setNewProductName('');
                setProdDialogVisible(false);
              }
            }}>Add</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Material Edit Dialog */}
      <Portal>
        <Dialog 
          visible={materialEditDialogVisible} 
          onDismiss={() => setMaterialEditDialogVisible(false)}
          style={{ maxHeight: screenHeight * 0.8 }}
        >
          <Dialog.Title>Edit Material</Dialog.Title>
          <Dialog.ScrollArea style={{ paddingHorizontal: 0 }}>
            <ScrollView 
              contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20 }}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.inputLabelPremium}>Material Name</Text>
                <TextInput 
                  value={editMaterialName} 
                  onChangeText={setEditMaterialName}
                  disabled
                  style={{ backgroundColor: '#f3f4f6' }}
                />
              </View>
              
              <View style={{ flexDirection: 'row', marginBottom: 16 }}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.inputLabelPremium}>Quantity</Text>
                  <TextInput 
                    value={editMaterialQty} 
                    onChangeText={setEditMaterialQty}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabelPremium}>Unit</Text>
                  <TextInput 
                    value={editMaterialUnit} 
                    onChangeText={setEditMaterialUnit}
                  />
                </View>
              </View>
              
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.inputLabelPremium}>Rate (₹)</Text>
                <TextInput 
                  value={editMaterialRate} 
                  onChangeText={setEditMaterialRate}
                  keyboardType="decimal-pad"
                />
              </View>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setMaterialEditDialogVisible(false)}>Cancel</Button>
            <Button onPress={updateMaterial}>Update</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

// Styles will be added in next edit
const styles = StyleSheet.create({
  containerPremium: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  headerPremium: {
    height: 120,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerContentPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  backButtonPremium: {
    marginRight: 16,
  },
  headerTextPremium: {
    flex: 1,
  },
  headerTitlePremium: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  headerSubtitlePremium: {
    fontSize: 14,
    color: '#ffffff',
    opacity: 0.8,
  },
  contentPremium: {
    flex: 1,
  },
  keyboardAvoidContainer: {
    flex: 1,
  },
  formContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 150, // Increased from 100 for better scrolling
    flexGrow: 1,
  },
  sectionPremium: {
    marginBottom: 24,
  },
  sectionCardPremium: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  sectionHeaderPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitlePremium: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginLeft: 8,
  },
  productSelectionPremium: {
    marginBottom: 16,
  },
  productSelectorPremium: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  productSelectorContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  productSelectorText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginLeft: 8,
    flex: 1,
  },
  placeholderText: {
    color: '#9CA3AF',
  },
  dropdownContainerFixed: {
    marginTop: 8,
    marginBottom: 16,
  },
  dropdownCard: {
    borderRadius: 16,
    padding: 20,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    maxHeight: 300,
  },
  dropdownTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 16,
    textAlign: 'center',
  },
  dropdownScroll: {
    maxHeight: 200,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  dropdownItemSelected: {
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
  },
  dropdownItemText: {
    flex: 1,
    fontSize: 14,
    color: '#1f2937',
    marginLeft: 8,
  },
  addProductButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    gap: 8,
  },
  addProductButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  quantityRowPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  quantityInputContainerPremium: {
    flex: 1,
    marginRight: 8,
  },
  unitInputContainerPremium: {
    flex: 1,
  },
  fullWidthInputContainer: {
    flex: 1,
  },
  inputLabelPremium: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
    marginBottom: 4,
  },
  inputWrapperPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  premiumTextInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginLeft: 8,
  },
  materialInputSection: {
    marginBottom: 16,
  },
  addMaterialButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  addMaterialButtonDisabled: {
    backgroundColor: '#E5E7EB',
  },
  addMaterialButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  materialsListContainer: {
    marginTop: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(102, 126, 234, 0.1)',
  },
  materialsListTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 20,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  materialItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(102, 126, 234, 0.05)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#667eea',
    elevation: 2,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    minHeight: 52,
  },
  materialInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 2.5,
    minWidth: 0,
  },
  materialIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(102, 126, 234, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  materialDetails: {
    flex: 1,
    minWidth: 0,
  },
  materialName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1f2937',
    lineHeight: 18,
  },
  materialRate: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
    marginTop: 2,
  },
  materialQuantity: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginHorizontal: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  materialQuantityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#10B981',
  },
  materialAmount: {
    minWidth: 70,
    alignItems: 'flex-end',
  },
  materialAmountText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#667eea',
  },
  materialDeleteButton: {
    marginLeft: 10,
    padding: 4,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(102, 126, 234, 0.2)',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#667eea',
  },
  saveButton: {
    backgroundColor: '#667eea',
    borderRadius: 12,
    marginHorizontal: 24,
    marginBottom: 24,
    marginTop: 28,
    elevation: 4,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  saveButtonDisabled: {
    backgroundColor: '#E5E7EB',
  },
  saveButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    padding: 20,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  saveButtonTextDisabled: {
    color: '#9CA3AF',
  },
  // Material Suggestions Styles
  suggestionsContainer: {
    marginTop: 8,
    marginBottom: 16,
  },
  suggestionsCard: {
    borderRadius: 16,
    padding: 20,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    maxHeight: 250,
  },
  suggestionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
    marginBottom: 16,
    textAlign: 'center',
  },
  suggestionsScroll: {
    maxHeight: 180,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: 'rgba(102, 126, 234, 0.05)',
  },
  suggestionItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  suggestionDetails: {
    flex: 1,
    marginLeft: 8,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  suggestionStats: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
});