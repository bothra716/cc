import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, ScrollView } from 'react-native';
import { Appbar, Button, Dialog, Portal, TextInput, List, Card, Chip, Text, IconButton, FAB } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Material, listMaterials, Product, listProducts, type MaterialMovement, upsertMaterialMovement, listMaterialMovements, deleteMaterialMovement, type Vendor, listVendors, searchVendors, resolveOrCreateVendor } from '../db';


export default function MaterialInOutScreen() {
  const navigation = useNavigation();
  const [movements, setMovements] = useState<(MaterialMovement & { material_name: string; material_unit: string })[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [itemType, setItemType] = useState<'MATERIAL' | 'PRODUCT'>('MATERIAL');
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<MaterialMovement | null>(null);
  
  // Form state
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [type, setType] = useState<'IN' | 'OUT'>('IN');
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [reference, setReference] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = async () => {
    const [materialList, productList, vendorList] = await Promise.all([
      listMaterials(),
      listProducts(),
      listVendors()
    ]);
    setMaterials(materialList);
    setProducts(productList);
    setVendors(vendorList);
    
    // Load actual movements from database
    const movementList = await listMaterialMovements();
    setMovements(movementList);
  };

  useFocusEffect(
    React.useCallback(() => {
      loadData();
    }, [])
  );

  const openAdd = (movementType: 'IN' | 'OUT') => {
    setEditing(null);
    setSelectedMaterial(null);
    setSelectedProduct(null);
    setSelectedVendor(null);
    setType(movementType);
    setQuantity('');
    setRate('');
    setReference('');
    setVendorName('');
    setNotes('');
    setVisible(true);
  };

  const openEdit = (movement: MaterialMovement & { material_name: string; material_unit: string }) => {
    setEditing(movement);
    const material = materials.find(m => m.id === movement.material_id);
    const product = products.find(p => p.id === movement.material_id);
    
    if (material) {
      setSelectedMaterial(material);
      setSelectedProduct(null);
      setItemType('MATERIAL');
    } else if (product) {
      setSelectedProduct(product);
      setSelectedMaterial(null);
      setItemType('PRODUCT');
    }
    
    setType(movement.type);
    setQuantity(String(movement.quantity));
    setRate(String(movement.rate));
    setReference(movement.reference);
    setVendorName(movement.vendor_name || '');
    setNotes(movement.notes || '');
    setVisible(true);
  };

  const generateVoucherNumber = (type: 'IN' | 'OUT') => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    
    // Count existing movements of this type for auto-numbering
    const existingCount = movements.filter(m => 
      m.type === type && 
      m.date.startsWith(`${year}-${month}`)
    ).length;
    
    const nextNumber = String(existingCount + 1).padStart(3, '0');
    return `${type}-${year}${month}-${nextNumber}`;
  };

  const onSave = async () => {
    const selectedItem = itemType === 'MATERIAL' ? selectedMaterial : selectedProduct;
    if (!selectedItem || !quantity || !rate) {
      return;
    }

    // Auto-generate reference number if empty
    const finalReference = reference.trim() || generateVoucherNumber(type);

    // Resolve or create vendor if IN transaction and vendor name provided
    let validatedVendor: Vendor | null = null;
    if (type === 'IN' && vendorName.trim()) {
      try {
        validatedVendor = await resolveOrCreateVendor(vendorName.trim(), 'VENDOR');
      } catch (error) {
        console.error('Vendor resolution failed:', error);
        alert('Failed to resolve or create vendor. Please try again.');
        return;
      }
    }

    const movement: MaterialMovement = {
      id: editing?.id,
      material_id: selectedItem.id!,
      type,
      quantity: Number(quantity),
      rate: Number(rate),
      amount: Number(quantity) * Number(rate),
      reference: finalReference,
      vendor_id: validatedVendor?.id,
      vendor_name: validatedVendor?.name || (type === 'IN' ? vendorName.trim() : undefined),
      date: new Date().toISOString(),
      notes: notes.trim() || undefined
    };

    try {
      await upsertMaterialMovement(movement);
      console.log('Movement saved successfully');
      setVisible(false);
      await loadData();
    } catch (error) {
      console.error('Error saving movement:', error);
    }
  };

  const onDelete = async (movement: MaterialMovement & { material_name: string; material_unit: string }) => {
    if (!movement.id) return;
    
    try {
      await deleteMaterialMovement(movement.id);
      console.log('Movement deleted successfully');
      await loadData();
    } catch (error) {
      console.error('Error deleting movement:', error);
    }
  };

  const calculateTotals = () => {
    const inTotal = movements.filter(m => m.type === 'IN').reduce((sum, m) => sum + m.amount, 0);
    const outTotal = movements.filter(m => m.type === 'OUT').reduce((sum, m) => sum + m.amount, 0);
    return { inTotal, outTotal, netTotal: inTotal - outTotal };
  };

  const { inTotal, outTotal, netTotal } = calculateTotals();

  const renderMovement = ({ item }: { item: MaterialMovement & { material_name: string; material_unit: string } }) => (
    <Card style={styles.movementCard}>
      <Card.Content>
        <View style={styles.movementHeader}>
          <View style={styles.movementInfo}>
            <Text style={styles.materialName}>{item.material_name}</Text>
            <Text style={styles.reference}>Ref: {item.reference}</Text>
            {item.vendor_name && (
              <Text style={styles.vendorName}>Vendor: {(item as any).vendor_name_display || item.vendor_name}</Text>
            )}
          </View>
          <Chip 
            mode="flat" 
            style={[styles.typeChip, item.type === 'IN' ? styles.inChip : styles.outChip]}
            textStyle={styles.chipText}
          >
            {item.type}
          </Chip>
        </View>
        
        <View style={styles.movementDetails}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Quantity</Text>
            <Text style={styles.detailValue}>{item.quantity} {item.material_unit}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Rate</Text>
            <Text style={styles.detailValue}>₹{item.rate.toFixed(2)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Amount</Text>
            <Text style={[styles.detailValue, styles.amountValue]}>₹{item.amount.toFixed(2)}</Text>
          </View>
        </View>
        
        {item.notes && (
          <Text style={styles.notes}>{item.notes}</Text>
        )}
        
        <View style={styles.actionButtons}>
          <Button mode="outlined" onPress={() => openEdit(item)} style={styles.editButton}>
            Edit
          </Button>
          <Button mode="outlined" onPress={() => onDelete(item)} style={styles.deleteButton}>
            Delete
          </Button>
          <Text style={styles.dateText}>
            {new Date(item.date).toLocaleDateString()}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={styles.container}>
      <Appbar.Header style={styles.header}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Items In/Out" titleStyle={styles.headerTitle} />
        <Appbar.Action icon="home" onPress={() => (navigation as any).navigate('Dashboard')} />
      </Appbar.Header>

      {/* Summary Cards */}
      <View style={styles.summaryContainer}>
        <Card style={[styles.summaryCard, styles.inCard]}>
          <Card.Content style={styles.summaryContent}>
            <Text style={styles.summaryLabel}>Items IN</Text>
            <Text style={styles.summaryValue}>₹{inTotal.toFixed(2)}</Text>
          </Card.Content>
        </Card>
        
        <Card style={[styles.summaryCard, styles.outCard]}>
          <Card.Content style={styles.summaryContent}>
            <Text style={styles.summaryLabel}>Items OUT</Text>
            <Text style={styles.summaryValue}>₹{outTotal.toFixed(2)}</Text>
          </Card.Content>
        </Card>
        
        <Card style={[styles.summaryCard, styles.netCard]}>
          <Card.Content style={styles.summaryContent}>
            <Text style={styles.summaryLabel}>Net Stock</Text>
            <Text style={[styles.summaryValue, netTotal < 0 && styles.negativeValue]}>
              ₹{netTotal.toFixed(2)}
            </Text>
          </Card.Content>
        </Card>
      </View>

      {/* Movements List */}
      <FlatList
        data={movements}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderMovement}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
      />

      {/* Floating Action Buttons */}
      <View style={styles.fabContainer}>
        <FAB
          icon="plus"
          label="IN"
          style={[styles.fab, styles.inFab]}
          onPress={() => openAdd('IN')}
          size="small"
        />
        <FAB
          icon="minus"
          label="OUT"
          style={[styles.fab, styles.outFab]}
          onPress={() => openAdd('OUT')}
          size="small"
        />
      </View>

      {/* Add/Edit Dialog */}
      <Portal>
        <Dialog visible={visible} onDismiss={() => setVisible(false)} style={styles.dialog}>
          <Dialog.Title>{editing ? 'Edit' : 'Add'} Item {type}</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollContent}>
              {/* Item Type Toggle */}
              <View style={styles.itemTypeSelector}>
                <Text style={styles.fieldLabel}>Item Type *</Text>
                <View style={styles.itemTypeButtons}>
                  <Button
                    mode={itemType === 'MATERIAL' ? 'contained' : 'outlined'}
                    onPress={() => {
                      setItemType('MATERIAL');
                      setSelectedProduct(null);
                      setSelectedMaterial(null);
                      setRate('');
                    }}
                    style={styles.itemTypeButton}
                  >
                    Raw Materials
                  </Button>
                  <Button
                    mode={itemType === 'PRODUCT' ? 'contained' : 'outlined'}
                    onPress={() => {
                      setItemType('PRODUCT');
                      setSelectedMaterial(null);
                      setSelectedProduct(null);
                      setRate('');
                    }}
                    style={styles.itemTypeButton}
                  >
                    Finished Products
                  </Button>
                </View>
              </View>

              {/* Material/Product Selection */}
              <View style={styles.materialSelector}>
                <Text style={styles.fieldLabel}>
                  {itemType === 'MATERIAL' ? 'Material' : 'Product'} *
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.materialChipsContainer}>
                    {itemType === 'MATERIAL' ? (
                      materials.map((material) => (
                        <Chip
                          key={material.id}
                          selected={selectedMaterial?.id === material.id}
                          onPress={() => {
                            setSelectedMaterial(material);
                            setSelectedProduct(null);
                            setRate(String(material.rate));
                          }}
                          style={styles.materialChip}
                        >
                          {material.name} ({material.unit})
                        </Chip>
                      ))
                    ) : (
                      products.map((product) => (
                        <Chip
                          key={product.id}
                          selected={selectedProduct?.id === product.id}
                          onPress={() => {
                            setSelectedProduct(product);
                            setSelectedMaterial(null);
                            setRate('0'); // Default rate for products
                          }}
                          style={styles.materialChip}
                        >
                          {product.name}
                        </Chip>
                      ))
                    )}
                  </View>
                </ScrollView>
              </View>

              <TextInput
                label="Quantity *"
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="numeric"
                style={styles.input}
                right={<TextInput.Affix text={
                  itemType === 'MATERIAL' 
                    ? (selectedMaterial?.unit || '') 
                    : (selectedProduct ? 'pcs' : '')
                } />}
              />
              
              <TextInput
                label="Rate *"
                value={rate}
                onChangeText={setRate}
                keyboardType="numeric"
                style={styles.input}
                left={<TextInput.Affix text="₹" />}
              />
              
              {type === 'IN' && (
                <TextInput
                  label="Vendor Name"
                  value={vendorName}
                  onChangeText={setVendorName}
                  style={styles.input}
                  placeholder="Supplier/Vendor name"
                />
              )}
              
              <TextInput
                label="Reference No. *"
                value={reference}
                onChangeText={setReference}
                style={styles.input}
                placeholder="Auto-generated if empty"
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
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  inCard: {
    backgroundColor: '#e8f5e8',
  },
  outCard: {
    backgroundColor: '#ffeaea',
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
  movementCard: {
    marginBottom: 12,
    elevation: 2,
    backgroundColor: 'white',
  },
  movementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  movementInfo: {
    flex: 1,
  },
  materialName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  reference: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  vendorName: {
    fontSize: 13,
    color: '#666',
    marginTop: 1,
    fontStyle: 'italic',
  },
  typeChip: {
    height: 28,
  },
  inChip: {
    backgroundColor: '#4caf50',
  },
  outChip: {
    backgroundColor: '#f44336',
  },
  chipText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  movementDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailItem: {
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  amountValue: {
    color: '#1976d2',
    fontSize: 15,
  },
  notes: {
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
  deleteButton: {
    backgroundColor: '#ffebee',
  },
  dateText: {
    fontSize: 12,
    color: '#999',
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
  inFab: {
    backgroundColor: '#4caf50',
  },
  outFab: {
    backgroundColor: '#f44336',
  },
  dialog: {
    borderRadius: 12,
  },
  materialSelector: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  materialChip: {
    margin: 2,
  },
  input: {
    marginBottom: 12,
  },
  dialogContent: {
    maxHeight: 400,
    paddingHorizontal: 0,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  materialChipsContainer: {
    flexDirection: 'row',
    paddingRight: 20,
  },
  // Item type selector styles
  itemTypeSelector: {
    marginBottom: 16,
  },
  itemTypeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  itemTypeButton: {
    flex: 1,
  },
});