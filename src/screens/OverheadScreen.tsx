import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, ScrollView } from 'react-native';
import { Button, Text, TextInput, Divider, Card, Portal, Dialog, Chip, IconButton, FAB } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  OverheadCategory,
  OverheadExpense,
  listOverheadCategories,
  listOverheadExpenses,
  upsertOverheadCategory,
  upsertOverheadExpense,
  deleteOverheadExpense,
  getTotalOverheadExpenses
} from '../db';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { modernColors, designTokens, commonStyles } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Overhead'>;

export default function OverheadScreen({ navigation }: Props) {
  const [categories, setCategories] = useState<OverheadCategory[]>([]);
  const [expenses, setExpenses] = useState<(OverheadExpense & { category_name: string })[]>([]);
  const [totalExpenses, setTotalExpenses] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<OverheadCategory | null>(null);

  const [addDialogVisible, setAddDialogVisible] = useState(false);
  const [newExpenseDescription, setNewExpenseDescription] = useState('');
  const [newExpenseAmount, setNewExpenseAmount] = useState('');
  const [newExpenseDate, setNewExpenseDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const cats = await listOverheadCategories();
      if (cats.length === 0) {
        // Create default categories
        const utilitiesId = await upsertOverheadCategory({ name: 'Utilities' });
        const rentId = await upsertOverheadCategory({ name: 'Rent' });
        const transportationId = await upsertOverheadCategory({ name: 'Transportation' });
        const insuranceId = await upsertOverheadCategory({ name: 'Insurance' });
        const otherId = await upsertOverheadCategory({ name: 'Other' });
        const defaultCategories = [
          { id: utilitiesId, name: 'Utilities' },
          { id: rentId, name: 'Rent' },
          { id: transportationId, name: 'Transportation' },
          { id: insuranceId, name: 'Insurance' },
          { id: otherId, name: 'Other' },
        ];
        setCategories(defaultCategories);
        setSelectedCategory(defaultCategories[0]);
      } else {
        setCategories(cats);
        if (!selectedCategory && cats.length > 0) setSelectedCategory(cats[0]);
      }
      const exps = await listOverheadExpenses();
      setExpenses(exps);
      const total = await getTotalOverheadExpenses();
      setTotalExpenses(total);
    } catch (e) {
      Alert.alert('Error loading data', (e as Error).message);
      // Attempt to create categories if they don't exist
      try {
        const utilitiesId = await upsertOverheadCategory({ name: 'Utilities' });
        const rentId = await upsertOverheadCategory({ name: 'Rent' });
        const transportationId = await upsertOverheadCategory({ name: 'Transportation' });
        const insuranceId = await upsertOverheadCategory({ name: 'Insurance' });
        const otherId = await upsertOverheadCategory({ name: 'Other' });
        const defaultCategories = [
          { id: utilitiesId, name: 'Utilities' },
          { id: rentId, name: 'Rent' },
          { id: transportationId, name: 'Transportation' },
          { id: insuranceId, name: 'Insurance' },
          { id: otherId, name: 'Other' },
        ];
        setCategories(defaultCategories);
        setSelectedCategory(defaultCategories[0]);
        setExpenses([]);
        setTotalExpenses(0);
      } catch (e2) {
        Alert.alert('Error creating categories', (e2 as Error).message);
      }
    }
  };

  const handleAddExpense = async () => {
    if (!selectedCategory || !newExpenseDescription.trim() || !newExpenseAmount.trim()) {
      Alert.alert('Error', 'Please fill all fields.');
      return;
    }
    const amount = parseFloat(newExpenseAmount.replace(/,/g, '.'));
    if (isNaN(amount)) {
      Alert.alert('Error', 'Invalid amount.');
      return;
    }
    try {
      await upsertOverheadExpense({
        category_id: selectedCategory.id!,
        description: newExpenseDescription.trim(),
        amount,
        date: newExpenseDate
      });
      setNewExpenseDescription('');
      setNewExpenseAmount('');
      setAddDialogVisible(false);
      await loadData();
    } catch (e) {
      Alert.alert('Error adding expense', (e as Error).message || (e as Error).toString());
    }
  };

  const handleDeleteExpense = async (id: number) => {
    Alert.alert(
      'Delete Expense',
      'Are you sure you want to delete this expense?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteOverheadExpense(id);
            await loadData();
          }
        }
      ]
    );
  };

  const getCategoryIcon = (categoryName: string) => {
    switch (categoryName.toLowerCase()) {
      case 'utilities': return 'lightning-bolt';
      case 'rent': return 'home';
      case 'transportation': return 'truck';
      case 'insurance': return 'shield-check';
      default: return 'cash-multiple';
    }
  };

  const renderExpense = ({ item }: { item: OverheadExpense & { category_name: string } }) => (
    <Card style={styles.expenseCard}>
      <Card.Content style={styles.expenseContent}>
        <View style={styles.expenseHeader}>
          <View style={[styles.categoryIconContainer, { backgroundColor: `${modernColors.primary}20` }]}>
            <MaterialCommunityIcons 
              name={getCategoryIcon(item.category_name)} 
              size={24} 
              color={modernColors.primary} 
            />
          </View>
          <View style={styles.expenseDetails}>
            <Text style={styles.categoryName}>{item.category_name}</Text>
            <Text style={styles.expenseDescription}>{item.description}</Text>
            <Text style={styles.expenseDate}>{new Date(item.date).toLocaleDateString()}</Text>
          </View>
          <View style={styles.expenseActions}>
            <Text style={styles.expenseAmount}>₹{item.amount.toFixed(2)}</Text>
            <IconButton
              icon="delete"
              size={20}
              iconColor={modernColors.error}
              onPress={() => handleDeleteExpense(item.id!)}
            />
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={styles.container}>
      {/* Header with Gradient */}
      <LinearGradient
        colors={[modernColors.primary, modernColors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <IconButton
            icon="arrow-left"
            iconColor="#FFFFFF"
            size={24}
            onPress={() => navigation.goBack()}
          />
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Overhead Expenses</Text>
            <Text style={styles.headerSubtitle}>Track your operating costs</Text>
          </View>
          <IconButton
            icon="home"
            iconColor="#FFFFFF"
            size={24}
            onPress={() => navigation.navigate('Dashboard')}
          />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Total Summary Card */}
        <Card style={styles.totalCard}>
          <LinearGradient
            colors={[modernColors.secondary, modernColors.secondaryDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.totalGradient}
          >
            <Card.Content style={styles.totalContent}>
              <View style={styles.totalHeader}>
                <MaterialCommunityIcons name="cash-multiple" size={32} color="#FFFFFF" />
                <View>
                  <Text style={styles.totalLabel}>Total Monthly Overhead</Text>
                  <Text style={styles.totalAmount}>₹{totalExpenses.toFixed(2)}</Text>
                </View>
              </View>
            </Card.Content>
          </LinearGradient>
        </Card>

        {/* Category Selector */}
        <View style={styles.categorySection}>
          <Text style={styles.sectionTitle}>Select Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            {(categories || []).map((cat) => (
              <Chip
                key={cat.id}
                selected={selectedCategory?.id === cat.id}
                onPress={() => setSelectedCategory(cat)}
                style={[
                  styles.categoryChip,
                  selectedCategory?.id === cat.id && styles.selectedCategoryChip
                ]}
                textStyle={[
                  styles.categoryChipText,
                  selectedCategory?.id === cat.id && styles.selectedCategoryChipText
                ]}
                icon={getCategoryIcon(cat.name)}
              >
                {cat.name}
              </Chip>
            ))}
          </ScrollView>
        </View>

        {/* Expenses List */}
        <View style={styles.expensesSection}>
          <Text style={styles.sectionTitle}>Recent Expenses</Text>
          {(expenses || []).length > 0 ? (
            <FlatList
              data={expenses || []}
              renderItem={renderExpense}
              keyExtractor={(item) => item.id!.toString()}
              scrollEnabled={false}
              contentContainerStyle={styles.expensesList}
            />
          ) : (
            <Card style={styles.emptyCard}>
              <Card.Content style={styles.emptyContent}>
                <MaterialCommunityIcons 
                  name="receipt" 
                  size={64} 
                  color={modernColors.onSurfaceVariant} 
                />
                <Text style={styles.emptyTitle}>No expenses recorded yet</Text>
                <Text style={styles.emptySubtitle}>Tap the + button to add your first overhead expense</Text>
              </Card.Content>
            </Card>
          )}
        </View>

        {/* Bottom spacing */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Floating Action Button */}
      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => setAddDialogVisible(true)}
        color="#FFFFFF"
      />

      {/* Add Expense Dialog */}
      <Portal>
        <Dialog visible={addDialogVisible} onDismiss={() => setAddDialogVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>Add Overhead Expense</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <TextInput
              mode="outlined"
              label="Description"
              value={newExpenseDescription}
              onChangeText={setNewExpenseDescription}
              placeholder="e.g. Electricity bill, Office rent"
              style={styles.dialogInput}
              outlineColor={modernColors.outline}
              activeOutlineColor={modernColors.primary}
            />
            <TextInput
              mode="outlined"
              label="Amount (₹)"
              value={newExpenseAmount}
              onChangeText={setNewExpenseAmount}
              keyboardType="decimal-pad"
              placeholder="e.g. 1500"
              style={styles.dialogInput}
              outlineColor={modernColors.outline}
              activeOutlineColor={modernColors.primary}
            />
            <TextInput
              mode="outlined"
              label="Date"
              value={newExpenseDate}
              onChangeText={setNewExpenseDate}
              placeholder="YYYY-MM-DD"
              style={styles.dialogInput}
              outlineColor={modernColors.outline}
              activeOutlineColor={modernColors.primary}
            />
            {selectedCategory && (
              <View style={styles.selectedCategoryContainer}>
                <Text style={styles.selectedCategoryLabel}>Category:</Text>
                <Chip
                  icon={getCategoryIcon(selectedCategory.name)}
                  style={styles.selectedCategoryDisplay}
                >
                  {selectedCategory.name}
                </Chip>
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions style={styles.dialogActions}>
            <Button 
              onPress={() => setAddDialogVisible(false)}
              textColor={modernColors.onSurfaceVariant}
            >
              Cancel
            </Button>
            <Button 
              onPress={handleAddExpense} 
              mode="contained"
              buttonColor={modernColors.primary}
            >
              Add Expense
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: modernColors.background,
  },
  header: {
    paddingTop: 40,
    paddingBottom: designTokens.spacing.lg,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: designTokens.spacing.lg,
  },
  headerText: {
    flex: 1,
    marginHorizontal: designTokens.spacing.md,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  content: {
    flex: 1,
    paddingHorizontal: designTokens.spacing.lg,
  },
  totalCard: {
    marginTop: designTokens.spacing.lg,
    marginBottom: designTokens.spacing.lg,
    borderRadius: designTokens.borderRadius.lg,
    overflow: 'hidden',
    elevation: 6,
  },
  totalGradient: {
    borderRadius: designTokens.borderRadius.lg,
  },
  totalContent: {
    padding: designTokens.spacing.lg,
  },
  totalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 16,
    color: '#FFFFFF',
    marginLeft: designTokens.spacing.md,
  },
  totalAmount: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: designTokens.spacing.md,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: modernColors.onBackground,
    marginBottom: designTokens.spacing.md,
  },
  categorySection: {
    marginBottom: designTokens.spacing.lg,
  },
  categoryScroll: {
    flexDirection: 'row',
  },
  categoryChip: {
    marginRight: designTokens.spacing.sm,
    backgroundColor: modernColors.surfaceVariant,
  },
  selectedCategoryChip: {
    backgroundColor: modernColors.primary,
  },
  categoryChipText: {
    color: modernColors.onSurfaceVariant,
  },
  selectedCategoryChipText: {
    color: '#FFFFFF',
  },
  expensesSection: {
    marginBottom: designTokens.spacing.lg,
  },
  expensesList: {
    paddingBottom: designTokens.spacing.lg,
  },
  expenseCard: {
    marginBottom: designTokens.spacing.md,
    borderRadius: designTokens.borderRadius.md,
    backgroundColor: modernColors.surface,
    elevation: 2,
  },
  expenseContent: {
    padding: designTokens.spacing.md,
  },
  expenseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: designTokens.spacing.md,
  },
  expenseDetails: {
    flex: 1,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: modernColors.primary,
  },
  expenseDescription: {
    fontSize: 16,
    fontWeight: '500',
    color: modernColors.onSurface,
    marginTop: 2,
  },
  expenseDate: {
    fontSize: 12,
    color: modernColors.onSurfaceVariant,
    marginTop: 2,
  },
  expenseActions: {
    alignItems: 'flex-end',
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: modernColors.secondary,
    marginBottom: designTokens.spacing.xs,
  },
  emptyCard: {
    borderRadius: designTokens.borderRadius.lg,
    backgroundColor: modernColors.surface,
    elevation: 2,
  },
  emptyContent: {
    alignItems: 'center',
    padding: 36,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: modernColors.onSurface,
    marginTop: designTokens.spacing.md,
  },
  emptySubtitle: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: designTokens.spacing.sm,
  },
  fab: {
    position: 'absolute',
    margin: designTokens.spacing.lg,
    right: 0,
    bottom: 0,
    backgroundColor: modernColors.primary,
  },
  dialog: {
    borderRadius: designTokens.borderRadius.lg,
  },
  dialogTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: modernColors.onSurface,
  },
  dialogContent: {
    paddingHorizontal: 28,
  },
  dialogInput: {
    marginBottom: designTokens.spacing.md,
    backgroundColor: modernColors.surface,
  },
  selectedCategoryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: designTokens.spacing.md,
  },
  selectedCategoryLabel: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
    marginRight: designTokens.spacing.sm,
  },
  selectedCategoryDisplay: {
    backgroundColor: modernColors.primary,
  },
  dialogActions: {
    paddingHorizontal: 28,
    paddingBottom: 28,
  },
});
