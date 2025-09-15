import React, { useState, useEffect } from 'react';
import { View, FlatList, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Appbar, Button, Dialog, Portal, TextInput, Card, Chip, Text, IconButton, FAB } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Material, listMaterials, type JobWork, type JobWorkMaterial, upsertJobWork, listJobWorks, deleteJobWork, listUnits, type Unit, searchMaterialsWithStats, upsertMaterial, upsertUnit, type Vendor, listVendors, searchVendors, resolveOrCreateVendor } from '../db';

export default function JobWorkInOutScreen() {
  const navigation = useNavigation();
  const [jobWorks, setJobWorks] = useState<(JobWork & { materials: JobWorkMaterial[] })[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<(JobWork & { materials: JobWorkMaterial[] }) | null>(null);
  const [showMaterialDialog, setShowMaterialDialog] = useState(false);
  
  // Form state
  const [type, setType] = useState<'IN' | 'OUT'>('OUT');
  const [jobNumber, setJobNumber] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [materialName, setMaterialName] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [rate, setRate] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [status, setStatus] = useState<'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'>('PENDING');
  const [notes, setNotes] = useState('');
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [materialQuantity, setMaterialQuantity] = useState('');
  const [jobMaterials, setJobMaterials] = useState<Omit<JobWorkMaterial, 'job_work_id'>[]>([]);

  // Material suggestions state
  const [materialSuggestions, setMaterialSuggestions] = useState<{
    materials: (Material & { usage_count: number; total_used_qty: number; total_used_value: number })[];
    exactMatch: boolean;
  } | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Unit suggestions state
  const [unitSuggestions, setUnitSuggestions] = useState<Unit[]>([]);
  const [showUnitSuggestions, setShowUnitSuggestions] = useState(false);
  const [unitInput, setUnitInput] = useState('pcs');
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);

  // Vendor suggestions state
  const [vendorSuggestions, setVendorSuggestions] = useState<Vendor[]>([]);
  const [showVendorSuggestions, setShowVendorSuggestions] = useState(false);

  const generateJobNumber = () => {
    const prefix = type === 'OUT' ? 'JO' : 'JI';
    const timestamp = Date.now().toString().slice(-6);
    return `${prefix}${timestamp}`;
  };

  const openAdd = (jobType: 'IN' | 'OUT') => {
    setEditing(null);
    setType(jobType);
    setJobNumber('');
    setVendorName('');
    setSelectedVendor(null);
    setMaterialName('');
    setDescription('');
    setQuantity('');
    setUnit('pcs');
    setUnitInput('pcs');
    setSelectedUnit(null);
    setRate('');
    setDeliveryDate('');
    setStatus('PENDING');
    setNotes('');
    setSelectedMaterial(null);
    setJobMaterials([]);
    setMaterialSuggestions(null);
    setShowSuggestions(false);
    setUnitSuggestions([]);
    setShowUnitSuggestions(false);
    setVendorSuggestions([]);
    setShowVendorSuggestions(false);
    setVisible(true);
  };

  const handleSave = async () => {
    try {
      if (!vendorName.trim() || !materialName.trim() || !quantity.trim() || !rate.trim() || !deliveryDate.trim()) {
        alert('Please fill in all required fields');
        return;
      }

      // Resolve or create the vendor first
      let validatedVendor: Vendor;
      try {
        const vendorType = type === 'OUT' ? 'VENDOR' : 'CUSTOMER';
        validatedVendor = await resolveOrCreateVendor(vendorName.trim(), vendorType);
      } catch (error) {
        console.error('Vendor resolution failed:', error);
        alert('Failed to resolve or create vendor. Please try again.');
        return;
      }

      // Resolve or create the unit first and get the validated unit
      let validatedUnit: Unit;
      try {
        validatedUnit = await resolveOrCreateUnit(unitInput.trim() || unit);
      } catch (error) {
        console.error('Unit resolution failed:', error);
        alert('Failed to resolve or create unit. Please try again.');
        return;
      }

      // Resolve or create the material using the validated unit
      let materialId: number;
      try {
        materialId = await resolveOrCreateMaterial(materialName, validatedUnit.symbol, rate);
      } catch (error) {
        console.error('Material resolution failed:', error);
        alert('Failed to resolve or create material. Please try again.');
        return;
      }

      const jobData: Omit<JobWork, 'id'> = {
        job_number: jobNumber.trim() || generateJobNumber(),
        type,
        vendor_id: validatedVendor.id,
        vendor_name: validatedVendor.name, // Keep for backward compatibility
        description: materialName.trim(), // Use material name as description
        quantity: parseFloat(quantity),
        unit: validatedUnit.symbol, // Use the validated unit symbol
        rate: parseFloat(rate),
        amount: parseFloat(quantity) * parseFloat(rate),
        delivery_date: deliveryDate.trim(),
        status,
        date: new Date().toISOString().split('T')[0],
        notes: notes.trim(),
        created_at: new Date().toISOString()
      };

      console.log('💾 Saving job work with validated vendor and unit:', {
        vendor: validatedVendor.name,
        vendorId: validatedVendor.id,
        unit: validatedUnit.symbol,
        unitId: validatedUnit.id,
        materialId
      });

      await upsertJobWork(jobData, []);
      setVisible(false);
      loadData();
    } catch (error) {
      console.error('Error saving job work:', error);
      alert('Error saving job work. Please try again.');
    }
  };

  const loadData = async () => {
    try {
      const [materialList, unitList, vendorList, jobWorkList] = await Promise.all([
        listMaterials(),
        listUnits(),
        listVendors(),
        listJobWorks()
      ]);
      console.log('📊 JobWork: Loaded data:', {
        materials: materialList.length,
        units: unitList.length,
        vendors: vendorList.length,
        jobWorks: jobWorkList.length
      });
      setMaterials(materialList);
      setUnits(unitList);
      setVendors(vendorList);
      setJobWorks(jobWorkList);
    } catch (error) {
      console.error('Error loading data:', error);
      setJobWorks([]);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      loadData();
    }, [])
  );

  const calculateTotals = () => {
    const outTotal = jobWorks.filter(j => j.type === 'OUT').reduce((sum, j) => sum + j.amount, 0);
    const inTotal = jobWorks.filter(j => j.type === 'IN').reduce((sum, j) => sum + j.amount, 0);
    return { outTotal, inTotal, netTotal: outTotal - inTotal };
  };

  const { outTotal, inTotal, netTotal } = calculateTotals();

  // Material suggestions search effect
  useEffect(() => {
    const searchMaterials = async () => {
      if (materialName.trim() && materialName.length > 1) {
        try {
          console.log('🔍 JobWork: Searching for materials:', materialName.trim());
          const results = await searchMaterialsWithStats(materialName.trim());
          console.log('🔍 JobWork: Search results:', results);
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
    setSelectedMaterial(material);
    
    // Find the corresponding unit in the database
    const correspondingUnit = units.find(u => 
      u.is_active && u.symbol.toLowerCase() === material.unit.toLowerCase()
    );
    
    if (correspondingUnit) {
      setSelectedUnit(correspondingUnit);
      setUnit(correspondingUnit.symbol);
      setUnitInput(correspondingUnit.symbol);
      console.log('✅ Auto-selected unit from material:', correspondingUnit);
    } else {
      // If unit doesn't exist, just set the symbol but no selected unit
      setUnit(material.unit);
      setUnitInput(material.unit);
      setSelectedUnit(null);
      console.log('⚠️ Unit from material not found in database:', material.unit);
    }
    
    setRate(String(material.rate));
    setShowSuggestions(false);
    setMaterialSuggestions(null);
  };

  // Unit suggestions search effect
  useEffect(() => {
    const searchUnits = async () => {
      if (unitInput.trim() && unitInput.length > 0) {
        try {
          const filtered = units.filter(u => 
            u.is_active && 
            (u.symbol.toLowerCase().includes(unitInput.toLowerCase()) ||
             u.name.toLowerCase().includes(unitInput.toLowerCase()))
          );
          setUnitSuggestions(filtered);
          setShowUnitSuggestions(filtered.length > 0);
        } catch (error) {
          console.error('Error filtering units:', error);
          setUnitSuggestions([]);
          setShowUnitSuggestions(false);
        }
      } else {
        setUnitSuggestions([]);
        setShowUnitSuggestions(false);
      }
    };

    const debounceTimer = setTimeout(searchUnits, 200);
    return () => clearTimeout(debounceTimer);
  }, [unitInput, units]);

  // Vendor suggestions search effect
  useEffect(() => {
    const searchVendorsByName = async () => {
      if (vendorName.trim() && vendorName.length > 1) {
        try {
          const vendorType = type === 'OUT' ? 'VENDOR' : 'CUSTOMER';
          console.log('🔍 JobWork: Searching for vendors:', vendorName.trim(), 'Type:', vendorType);
          const results = await searchVendors(vendorName.trim(), vendorType);
          console.log('🔍 JobWork: Vendor search results:', results);
          setVendorSuggestions(results);
          setShowVendorSuggestions(results.length > 0);
        } catch (error) {
          console.error('Error searching vendors:', error);
          setVendorSuggestions([]);
          setShowVendorSuggestions(false);
        }
      } else {
        setVendorSuggestions([]);
        setShowVendorSuggestions(false);
      }
    };

    const debounceTimer = setTimeout(searchVendorsByName, 300);
    return () => clearTimeout(debounceTimer);
  }, [vendorName, type]);

  const selectUnitFromSuggestion = (unitItem: Unit) => {
    setSelectedUnit(unitItem);
    setUnit(unitItem.symbol);
    setUnitInput(unitItem.symbol);
    setShowUnitSuggestions(false);
    setUnitSuggestions([]);
    console.log('✅ Selected unit from database:', unitItem);
  };

  const selectVendorFromSuggestion = (vendor: Vendor) => {
    setVendorName(vendor.name);
    setSelectedVendor(vendor);
    setShowVendorSuggestions(false);
    setVendorSuggestions([]);
    console.log('✅ Selected vendor from database:', vendor);
  };

  // Show recent units when input is focused
  const handleUnitInputFocus = async () => {
    if (!unitInput.trim()) {
      try {
        const recentUnits = units.filter(u => u.is_active).slice(0, 8);
        if (recentUnits.length > 0) {
          setUnitSuggestions(recentUnits);
          setShowUnitSuggestions(true);
        }
      } catch (error) {
        console.error('Error loading recent units:', error);
      }
    }
  };

  const handleUnitInputChange = (text: string) => {
    setUnitInput(text);
    setUnit(text);
    
    // Clear selected unit if user types something different
    if (selectedUnit && selectedUnit.symbol !== text) {
      setSelectedUnit(null);
    }
    
    // Check if typed text matches an existing unit exactly
    const exactMatch = units.find(u => 
      u.is_active && u.symbol.toLowerCase() === text.toLowerCase()
    );
    if (exactMatch && !selectedUnit) {
      setSelectedUnit(exactMatch);
      console.log('✅ Auto-selected existing unit:', exactMatch);
    }
  };

  // Show recent vendors when input is focused
  const handleVendorInputFocus = async () => {
    if (!vendorName.trim()) {
      try {
        const vendorType = type === 'OUT' ? 'VENDOR' : 'CUSTOMER';
        const recentVendors = vendors.filter(v => 
          v.is_active && (v.type === vendorType || v.type === 'BOTH')
        ).slice(0, 8);
        if (recentVendors.length > 0) {
          setVendorSuggestions(recentVendors);
          setShowVendorSuggestions(true);
        }
      } catch (error) {
        console.error('Error loading recent vendors:', error);
      }
    }
  };

  const handleVendorInputChange = (text: string) => {
    setVendorName(text);
    
    // Clear selected vendor if user types something different
    if (selectedVendor && selectedVendor.name !== text) {
      setSelectedVendor(null);
    }
    
    // Check if typed text matches an existing vendor exactly
    const vendorType = type === 'OUT' ? 'VENDOR' : 'CUSTOMER';
    const exactMatch = vendors.find(v => 
      v.is_active && 
      v.name.toLowerCase() === text.toLowerCase() &&
      (v.type === vendorType || v.type === 'BOTH')
    );
    if (exactMatch && !selectedVendor) {
      setSelectedVendor(exactMatch);
      console.log('✅ Auto-selected existing vendor:', exactMatch);
    }
  };

  // Show recent materials when input is focused
  const handleMaterialInputFocus = async () => {
    if (!materialName.trim()) {
      try {
        console.log('🔍 JobWork: Loading recent materials on focus...');
        const results = await searchMaterialsWithStats('', 5); // Get top 5 recent materials
        console.log('🔍 JobWork: Recent materials:', results);
        if (results.materials.length > 0) {
          setMaterialSuggestions(results);
          setShowSuggestions(true);
        }
      } catch (error) {
        console.error('Error loading recent materials:', error);
      }
    }
  };

  const resolveOrCreateMaterial = async (materialName: string, materialUnit: string, materialRate: string): Promise<number> => {
    try {
      // First try to find existing material
      const results = await searchMaterialsWithStats(materialName.trim(), 1);
      
      if (results.exactMatch && results.materials.length > 0) {
        console.log('✅ Found existing material:', results.materials[0]);
        return results.materials[0].id!;
      }
      
      // Create new material
      console.log('🆕 Creating new material:', { materialName, materialUnit, materialRate });
      const newMaterialId = await upsertMaterial({
        name: materialName.trim(),
        unit: materialUnit,
        rate: parseFloat(materialRate) || 0
      });
      
      return newMaterialId;
    } catch (error) {
      console.error('Error resolving/creating material:', error);
      throw new Error(`Failed to resolve or create material "${materialName}": ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const resolveOrCreateUnit = async (unitSymbol: string): Promise<Unit> => {
    try {
      // First check if we already have this unit selected
      if (selectedUnit && selectedUnit.symbol.toLowerCase() === unitSymbol.toLowerCase()) {
        console.log('✅ Using already selected unit:', selectedUnit);
        return selectedUnit;
      }
      
      // Check if unit exists in database
      const existingUnit = units.find(u => 
        u.is_active && u.symbol.toLowerCase() === unitSymbol.toLowerCase()
      );
      
      if (existingUnit) {
        console.log('✅ Found existing unit in database:', existingUnit);
        setSelectedUnit(existingUnit);
        return existingUnit;
      }
      
      // Create new unit with basic defaults
      console.log('🆕 Creating new unit:', unitSymbol);
      const newUnitId = await upsertUnit({
        name: unitSymbol.charAt(0).toUpperCase() + unitSymbol.slice(1),
        symbol: unitSymbol.toLowerCase(),
        category: 'OTHER',
        is_active: true,
        description: `Custom unit: ${unitSymbol}`
      });
      
      // Reload units to include the new one
      const updatedUnits = await listUnits();
      setUnits(updatedUnits);
      
      // Find and return the newly created unit
      const newUnit = updatedUnits.find(u => u.id === newUnitId);
      if (newUnit) {
        console.log('✅ Created and selected new unit:', newUnit);
        setSelectedUnit(newUnit);
        return newUnit;
      } else {
        throw new Error('Failed to find newly created unit');
      }
      
    } catch (error) {
      console.error('Error resolving/creating unit:', error);
      throw new Error(`Failed to resolve or create unit "${unitSymbol}": ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  return (
    <View style={styles.container}>
      <Appbar.Header style={styles.header}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Job Work In/Out" titleStyle={styles.headerTitle} />
        <Appbar.Action icon="home" onPress={() => (navigation as any).navigate('Dashboard')} />
      </Appbar.Header>

      {/* Summary Cards */}
      <View style={styles.summaryContainer}>
        <Card style={[styles.summaryCard, styles.outCard]}>
          <Card.Content style={styles.summaryContent}>
            <Text style={styles.summaryLabel}>Job OUT</Text>
            <Text style={styles.summaryValue}>₹{outTotal.toFixed(2)}</Text>
            <Text style={styles.summarySubLabel}>Outsourced</Text>
          </Card.Content>
        </Card>
        
        <Card style={[styles.summaryCard, styles.inCard]}>
          <Card.Content style={styles.summaryContent}>
            <Text style={styles.summaryLabel}>Job IN</Text>
            <Text style={styles.summaryValue}>₹{inTotal.toFixed(2)}</Text>
            <Text style={styles.summarySubLabel}>Received</Text>
          </Card.Content>
        </Card>
        
        <Card style={[styles.summaryCard, styles.netCard]}>
          <Card.Content style={styles.summaryContent}>
            <Text style={styles.summaryLabel}>Net Cost</Text>
            <Text style={[styles.summaryValue, netTotal < 0 && styles.negativeValue]}>
              ₹{Math.abs(netTotal).toFixed(2)}
            </Text>
            <Text style={styles.summarySubLabel}>{netTotal >= 0 ? 'Expense' : 'Income'}</Text>
          </Card.Content>
        </Card>
      </View>

      {/* Job Works List */}
      <FlatList
        data={jobWorks}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Card style={styles.jobCard}>
            <Card.Content>
              <View style={styles.jobHeader}>
                <Text style={styles.jobNumber}>{item.job_number}</Text>
                <Chip mode="flat" style={item.type === 'OUT' ? styles.outChip : styles.inChip}>
                  {item.type}
                </Chip>
              </View>
              <Text style={styles.vendorName}>{(item as any).vendor_name_display || item.vendor_name}</Text>
              <Text style={styles.description}>{item.description}</Text>
              <Text style={styles.amount}>₹{item.amount.toFixed(2)}</Text>
            </Card.Content>
          </Card>
        )}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
      />

      {/* Floating Action Buttons */}
      <View style={styles.fabContainer}>
        <FAB
          icon="export"
          label="OUT"
          style={[styles.fab, styles.outFab]}
          onPress={() => openAdd('OUT')}
          size="small"
        />
        <FAB
          icon="import"
          label="IN"
          style={[styles.fab, styles.inFab]}
          onPress={() => openAdd('IN')}
          size="small"
        />
      </View>

      {/* Add/Edit Dialog */}
      <Portal>
        <Dialog 
          visible={visible} 
          onDismiss={() => setVisible(false)} 
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            {editing ? 'Edit' : 'Add'} Job Work {type}
          </Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScrollArea}>
            <ScrollView 
              style={styles.dialogScrollView}
              contentContainerStyle={styles.dialogScrollContent}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled={true}
            >
              <TextInput
                label="Job Number"
                value={jobNumber}
                onChangeText={setJobNumber}
                style={styles.input}
                placeholder="Auto-generated if empty"
              />
              
              <TextInput
                label={`${type === 'OUT' ? 'Vendor' : 'Customer'} Name *`}
                value={vendorName}
                onChangeText={handleVendorInputChange}
                onFocus={handleVendorInputFocus}
                style={styles.input}
                placeholder="Enter or select vendor/customer"
                right={
                  selectedVendor ? (
                    <TextInput.Icon
                      icon="check-circle"
                      color="#00A8A8"
                    />
                  ) : vendorName.length > 0 ? (
                    <TextInput.Icon
                      icon="plus-circle"
                      color="#ff9800"
                    />
                  ) : null
                }
              />
              
              {/* Vendor Suggestions Dropdown */}
              {showVendorSuggestions && vendorSuggestions.length > 0 && (
                <View style={styles.vendorSuggestionsContainer}>
                  <View style={styles.vendorSuggestionsCard}>
                    <Text style={styles.vendorSuggestionsTitle}>
                      {vendorName.trim() ? `Matching ${type === 'OUT' ? 'Vendors' : 'Customers'}` : `Recent ${type === 'OUT' ? 'Vendors' : 'Customers'}`}
                    </Text>
                    
                    <ScrollView style={styles.vendorSuggestionsScroll} nestedScrollEnabled>
                      {vendorSuggestions.map((vendor, index) => (
                        <TouchableOpacity
                          key={`vendor-suggestion-${vendor.id}-${index}`}
                          style={styles.vendorSuggestionItem}
                          onPress={() => selectVendorFromSuggestion(vendor)}
                        >
                          <View style={styles.vendorSuggestionItemContent}>
                            <Text style={styles.vendorSuggestionName}>{vendor.name}</Text>
                            <Text style={styles.vendorSuggestionType}>
                              {vendor.type === 'BOTH' ? 'Vendor & Customer' : vendor.type.toLowerCase()}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                </View>
              )}
              
              <TextInput
                label="Material Name *"
                value={materialName}
                onChangeText={setMaterialName}
                onFocus={handleMaterialInputFocus}
                style={styles.input}
                placeholder="Enter or select material"
              />
              
              {/* Material Suggestions Dropdown */}
              {showSuggestions && materialSuggestions && materialSuggestions.materials.length > 0 && (
                <View style={styles.suggestionsContainer}>
                  <View style={styles.suggestionsCard}>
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
              
              <View style={styles.rowInputs}>
                <TextInput
                  label="Quantity *"
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="numeric"
                  style={[styles.input, styles.halfInput]}
                />
                
                <View style={[styles.halfInput]}>
                  <TextInput
                    label="Unit *"
                    value={unitInput}
                    onChangeText={handleUnitInputChange}
                    onFocus={handleUnitInputFocus}
                    style={styles.input}
                    placeholder="Enter or select unit"
                    right={
                      selectedUnit ? (
                        <TextInput.Icon
                          icon="check-circle"
                          color="#00A8A8"
                        />
                      ) : unitInput.length > 0 ? (
                        <TextInput.Icon
                          icon="plus-circle"
                          color="#ff9800"
                        />
                      ) : null
                    }
                  />
                  
                  {/* Unit Suggestions Dropdown */}
                  {showUnitSuggestions && unitSuggestions.length > 0 && (
                    <View style={styles.unitSuggestionsContainer}>
                      <View style={styles.unitSuggestionsCard}>
                        <Text style={styles.unitSuggestionsTitle}>
                          {unitInput.trim() ? 'Matching Units' : 'Available Units'}
                        </Text>
                        
                        <ScrollView style={styles.unitSuggestionsScroll} nestedScrollEnabled>
                          {unitSuggestions.map((unitItem, index) => (
                            <TouchableOpacity
                              key={`unit-suggestion-${unitItem.id}-${index}`}
                              style={styles.unitSuggestionItem}
                              onPress={() => selectUnitFromSuggestion(unitItem)}
                            >
                              <View style={styles.unitSuggestionItemContent}>
                                <Text style={styles.unitSuggestionSymbol}>{unitItem.symbol}</Text>
                                <Text style={styles.unitSuggestionName}>{unitItem.name}</Text>
                              </View>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    </View>
                  )}
                </View>
              </View>
              
              <TextInput
                label="Rate *"
                value={rate}
                onChangeText={setRate}
                keyboardType="numeric"
                style={styles.input}
                left={<TextInput.Affix text="₹" />}
              />
              
              <TextInput
                label="Delivery Date *"
                value={deliveryDate}
                onChangeText={setDeliveryDate}
                style={styles.input}
                placeholder="YYYY-MM-DD"
              />
              
              <TextInput
                label="Notes"
                value={notes}
                onChangeText={setNotes}
                style={styles.input}
                multiline
                numberOfLines={3}
              />
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setVisible(false)}>Cancel</Button>
            <Button onPress={handleSave} mode="contained">Save</Button>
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
    fontSize: 19, // Increased font size as per user preference
    fontWeight: '600',
  },
  summaryContainer: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
  },
  summaryCard: {
    flex: 1,
    elevation: 2,
  },
  summaryContent: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  summaryLabel: {
    fontSize: 13, // Increased font size
    color: '#666',
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 15, // Increased font size
    fontWeight: 'bold',
    marginBottom: 2,
  },
  summarySubLabel: {
    fontSize: 11, // Increased font size
    color: '#999',
  },
  outCard: {
    backgroundColor: '#ffeaea',
  },
  inCard: {
    backgroundColor: '#e8f5e8',
  },
  netCard: {
    backgroundColor: '#e3f2fd',
  },
  negativeValue: {
    color: '#d32f2f',
  },
  listContainer: {
    padding: 12,
    paddingBottom: 100,
  },
  jobCard: {
    marginBottom: 12,
    elevation: 2,
    backgroundColor: 'white',
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  jobNumber: {
    fontSize: 17, // Increased font size
    fontWeight: '600',
    color: '#333',
  },
  vendorName: {
    fontSize: 15, // Increased font size
    color: '#666',
    marginBottom: 4,
  },
  description: {
    fontSize: 15, // Increased font size
    color: '#333',
    marginBottom: 8,
    lineHeight: 20,
  },
  amount: {
    fontSize: 16, // Increased font size
    fontWeight: 'bold',
    color: '#1976d2',
  },
  outChip: {
    backgroundColor: '#f44336',
  },
  inChip: {
    backgroundColor: '#4caf50',
  },
  fabContainer: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    flexDirection: 'row',
    gap: 12,
  },
  fab: {
    elevation: 6,
  },
  outFab: {
    backgroundColor: '#f44336',
  },
  inFab: {
    backgroundColor: '#4caf50',
  },
  // Dialog styles
  dialog: {
    marginHorizontal: 20,
    maxHeight: '90%',
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  dialogScrollArea: {
    paddingHorizontal: 0,
    maxHeight: 450, // Reduced to leave more space for keyboard
  },
  dialogContent: {
    paddingHorizontal: 0,
  },
  dialogScrollView: {
    paddingHorizontal: 20,
  },
  dialogScrollContent: {
    paddingBottom: 20,
  },
  input: {
    marginBottom: 12,
    backgroundColor: 'white',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  halfInput: {
    flex: 1,
  },
  // Updated unit selector styles
  unitSelectorContainer: {
    justifyContent: 'flex-start',
    paddingTop: 0,
  },
  unitLabel: {
    fontSize: 15, // Increased font size as per user preference
    color: '#666',
    marginBottom: 8,
    fontWeight: '500',
  },
  unitChipsContainer: {
    minHeight: 40,
  },
  unitScrollContent: {
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  unitChip: {
    marginHorizontal: 3,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  selectedUnitChip: {
    backgroundColor: '#00A8A8',
    borderColor: '#00A8A8',
  },
  unitChipText: {
    fontSize: 14, // Increased font size
    color: '#666',
  },
  selectedUnitChipText: {
    color: 'white',
    fontWeight: '600',
  },
  // Legacy unit selector styles (keeping for compatibility)
  unitSelector: {
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  unitChips: {
    flexDirection: 'row',
    gap: 8,
  },
  // Material suggestions styles
  suggestionsContainer: {
    marginBottom: 12,
    zIndex: 1000,
  },
  suggestionsCard: {
    backgroundColor: 'white',
    borderRadius: 8,
    elevation: 4,
    padding: 12,
    marginTop: 4,
  },
  suggestionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  suggestionsScroll: {
    maxHeight: 120,
  },
  suggestionItem: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  suggestionItemContent: {
    flexDirection: 'column',
  },
  suggestionName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
    marginBottom: 2,
  },
  suggestionStats: {
    fontSize: 12,
    color: '#666',
  },
  // Unit suggestions styles
  unitSuggestionsContainer: {
    marginBottom: 12,
    zIndex: 999,
  },
  unitSuggestionsCard: {
    backgroundColor: 'white',
    borderRadius: 8,
    elevation: 4,
    padding: 12,
    marginTop: 4,
  },
  unitSuggestionsTitle: {
    fontSize: 15, // Increased font size as per user preference
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  unitSuggestionsScroll: {
    maxHeight: 100,
  },
  unitSuggestionItem: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  unitSuggestionItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  unitSuggestionSymbol: {
    fontSize: 16, // Increased font size
    fontWeight: '600',
    color: '#00A8A8',
    marginRight: 8,
    minWidth: 40,
  },
  unitSuggestionName: {
    fontSize: 14, // Increased font size
    color: '#666',
    flex: 1,
  },
  // Vendor suggestions styles
  vendorSuggestionsContainer: {
    marginBottom: 12,
    zIndex: 998,
  },
  vendorSuggestionsCard: {
    backgroundColor: 'white',
    borderRadius: 8,
    elevation: 4,
    padding: 12,
    marginTop: 4,
  },
  vendorSuggestionsTitle: {
    fontSize: 15, // Increased font size as per user preference
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  vendorSuggestionsScroll: {
    maxHeight: 120,
  },
  vendorSuggestionItem: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  vendorSuggestionItemContent: {
    flexDirection: 'column',
  },
  vendorSuggestionName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
    marginBottom: 2,
  },
  vendorSuggestionType: {
    fontSize: 12,
    color: '#666',
    textTransform: 'capitalize',
  },
});