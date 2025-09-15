import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import {
  Appbar,
  List,
  Text,
  Card,
  TextInput,
  Button,
  Surface
} from 'react-native-paper';
import { useNavigation, useRoute, RouteProp, useFocusEffect } from '@react-navigation/native';
import { getLatestJournalDetailForProduct } from '../db';
import { isPremiumUser } from '../utils/premium';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type RouteParams = { params: { productId: number; productName: string } };

export default function ProductDetail() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RouteParams, 'params'>>();
  const { productId, productName } = route.params!;

  const [state, setState] = useState<{
    total: number;
    rows: { name: string; qty: number; unit: string; rate: number; amount: number }[];
    costPerUnit: number;
    labourCost: number;
    overheadAllocation: number;
    wastagePercentage: number;
    scrapValue: number;
  } | null>(null);

  const [isPremium, setIsPremium] = useState(false);
  const [desiredMargin, setDesiredMargin] = useState('25');
  const [suggestedPrice, setSuggestedPrice] = useState('');

  useEffect(() => {
    loadProductData();
  }, [productId]);

  // Refresh data when screen comes into focus (after editing)
  useFocusEffect(
    React.useCallback(() => {
      console.log('🔄 ProductDetail: Screen focused, refreshing data...');
      loadProductData();
    }, [productId])
  );

  const loadProductData = async () => {
    try {
      console.log('🔄 ProductDetail: Loading data for product ID:', productId);
      const [detail, premium] = await Promise.all([
        getLatestJournalDetailForProduct(productId),
        isPremiumUser()
      ]);

      setIsPremium(premium);

      if (!detail) {
        console.log('⚠️ ProductDetail: No journal data found for product ID:', productId);
        setState(null);
        return;
      }

      console.log('✅ ProductDetail: Loaded journal data:', {
        journalId: detail.journal.id,
        consumptionLines: detail.consumption.length,
        costPerUnit: detail.journal.cost_per_unit
      });

      const total = detail.consumption.reduce((s: any, r: any) => s + (r.amount || 0), 0);
      const rows = (detail.consumption || []).map((r: any) => ({
        name: r.name,
        qty: r.qty,
        unit: r.unit,
        rate: r.rate,
        amount: r.amount
      }));
      const costPerUnit = detail.journal.cost_per_unit;
      const labourCost = detail.journal.labour_cost || 0;
      const overheadAllocation = detail.journal.overhead_allocation || 0;
      const wastagePercentage = detail.journal.wastage_percentage || 0;
      const scrapValue = detail.journal.scrap_value || 0;

      setState({ total, rows, costPerUnit, labourCost, overheadAllocation, wastagePercentage, scrapValue });
      calculateSuggestedPrice(costPerUnit, 25);
      
      console.log('✅ ProductDetail: State updated successfully with', rows.length, 'materials');
    } catch (error) {
      console.error('❌ ProductDetail: Error loading product data:', error);
    }
  };

  const calculateSuggestedPrice = (costPerUnit: number, margin: number) => {
    if (costPerUnit && margin > 0) {
      const suggestedPriceValue = costPerUnit / (1 - margin / 100);
      setSuggestedPrice(suggestedPriceValue.toFixed(2));
    } else {
      setSuggestedPrice('');
    }
  };

  const handleMarginChange = (marginStr: string) => {
    setDesiredMargin(marginStr);
    if (state && state.costPerUnit) {
      const margin = Number(marginStr) || 0;
      calculateSuggestedPrice(state.costPerUnit, margin);
    }
  };

  const handleUpgradePrompt = () => {
    Alert.alert(
      'Premium Feature',
      'Profit margin calculator is a premium feature. Upgrade to unlock detailed pricing analysis and export capabilities.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Upgrade Now',
          onPress: () => navigation.navigate('Upgrade' as never)
        }
      ]
    );
  };

  const handleEditProduct = () => {
    console.log('🔄 ProductDetail: Navigating to EditProduct for:', productName);
    (navigation as any).navigate('EditProduct', { productId, productName });
  };

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={`Product: ${productName}`} />
      </Appbar.Header>

      <ScrollView style={styles.scrollView}>
        {/* Cost Breakdown */}
        <Card style={styles.costCard}>
          <Card.Content>
            <Text style={styles.sectionTitle}>Cost Breakdown</Text>

            {!state ? (
              <Text style={styles.noDataText}>No manufacturing entries for this product yet.</Text>
            ) : (
              <View>
                {(state.rows || []).map((r, idx) => (
                  <View key={idx} style={styles.consumptionRow}>
                    <List.Item
                      title={r.name}
                      description={`${r.qty} ${r.unit} @ ₹${r.rate.toFixed(2)} = ₹${r.amount.toFixed(2)}`}
                      left={() => <MaterialCommunityIcons name="cube-outline" size={24} color="#666" />}
                    />
                  </View>
                ))}

                <Surface style={styles.summaryContainer}>
                  <Text style={styles.totalLabel}>Material Costs: ₹{state.total.toFixed(2)}</Text>
                  
                  {/* Additional Cost Breakdown */}
                  {(state.labourCost > 0 || state.overheadAllocation > 0 || state.wastagePercentage > 0 || state.scrapValue > 0) && (
                    <View style={styles.additionalCosts}>
                      <Text style={styles.additionalCostsTitle}>Additional Costs:</Text>
                      
                      {state.labourCost > 0 && (
                        <View style={styles.costRow}>
                          <Text style={styles.costLabel}>Labour Cost:</Text>
                          <Text style={styles.costValue}>₹{state.labourCost.toFixed(2)}</Text>
                        </View>
                      )}
                      
                      {state.overheadAllocation > 0 && (
                        <View style={styles.costRow}>
                          <Text style={styles.costLabel}>Overhead Allocation:</Text>
                          <Text style={styles.costValue}>₹{state.overheadAllocation.toFixed(2)}</Text>
                        </View>
                      )}
                      
                      {state.wastagePercentage > 0 && (
                        <View style={styles.costRow}>
                          <Text style={styles.costLabel}>Material Wastage ({state.wastagePercentage}%):</Text>
                          <Text style={styles.costValue}>₹{(state.total * state.wastagePercentage / 100).toFixed(2)}</Text>
                        </View>
                      )}
                      
                      {state.scrapValue > 0 && (
                        <View style={styles.costRow}>
                          <Text style={styles.costLabel}>Scrap Value (Deduction):</Text>
                          <Text style={styles.costValue}>-₹{state.scrapValue.toFixed(2)}</Text>
                        </View>
                      )}
                    </View>
                  )}
                  
                  <View style={styles.finalCostContainer}>
                    <Text style={styles.costPerUnit}>Final Cost per Unit: ₹{state.costPerUnit.toFixed(2)}</Text>
                  </View>
                </Surface>
              </View>
            )}
          </Card.Content>
        </Card>

        {/* Profit Margin Calculator */}
        {isPremium ? (
          <Card style={styles.calculatorCard}>
            <Card.Content>
              <View style={styles.calculatorHeader}>
                <MaterialCommunityIcons name="calculator" size={28} color="#4CAF50" />
                <Text style={styles.calculatorTitle}>Profit Margin Calculator</Text>
              </View>
              <Text style={styles.calculatorSubtitle}>
                Calculate your suggested selling price based on desired profit margin
              </Text>
              <TextInput
                label="Desired Profit Margin (%)"
                value={desiredMargin}
                onChangeText={handleMarginChange}
                keyboardType="decimal-pad"
                style={styles.marginInput}
                right={<TextInput.Affix text="%" />}
              />
              {suggestedPrice ? (
                <Surface style={styles.priceResult}>
                  <Text style={styles.priceLabel}>Suggested Selling Price</Text>
                  <Text style={styles.priceValue}>₹{suggestedPrice}</Text>
                  <Text style={styles.priceFormula}>Formula: Cost Price / (1 - Margin%)</Text>
                </Surface>
              ) : null}
              <Text style={styles.helpText}>
                💡 Tip: Material costs contribute to your manufacturing cost, which determines your profit margin.
              </Text>
            </Card.Content>
          </Card>
        ) : (
          <Card style={styles.premiumTeaserCard}>
            <Card.Content>
              <View style={styles.teaserHeader}>
                <MaterialCommunityIcons name="lock" size={32} color="#FFD700" />
                <Text style={styles.teaserTitle}>Profit Calculator - Premium Feature</Text>
              </View>
              <Text style={styles.teaserText}>
                Unlock advanced pricing analysis with our profit margin calculator. Calculate optimal selling prices based on your desired profit margins.
              </Text>
              <Button mode="contained" onPress={handleUpgradePrompt} buttonColor="#FFD700" textColor="#000">
                Upgrade to Premium
              </Button>
            </Card.Content>
          </Card>
        )}
      </ScrollView>

      {/* Edit Product Button at Bottom */}
      <Surface style={styles.bottomActions}>
        <Button
          mode="contained"
          onPress={handleEditProduct}
          icon="pencil"
          style={styles.editButton}
        >
          Edit Product
        </Button>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  scrollView: { flex: 1, padding: 0 },
  costCard: { marginBottom: 16, elevation: 3, borderRadius: 0 },
  sectionTitle: { fontSize: 22, fontWeight: 'bold', color: '#333', marginBottom: 16 },
  noDataText: { fontSize: 18, color: '#666', textAlign: 'center', paddingVertical: 24 },
  consumptionRow: { position: 'relative' },
  summaryContainer: { backgroundColor: '#f0f0f0', padding: 24, borderRadius: 0, marginTop: 16 },
  totalLabel: { fontSize: 18, fontWeight: '600', color: '#333', marginBottom: 12 },
  additionalCosts: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#ddd' },
  additionalCostsTitle: { fontSize: 14, fontWeight: 'bold', color: '#666', marginBottom: 8 },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  costLabel: { fontSize: 16, color: '#666' },
  costValue: { fontSize: 16, fontWeight: '600', color: '#333' },
  finalCostContainer: { marginTop: 12, paddingTop: 12, borderTopWidth: 2, borderTopColor: '#1976d2' },
  costPerUnit: { fontSize: 20, fontWeight: 'bold', color: '#1976d2' },
  calculatorCard: { marginBottom: 16, backgroundColor: '#E8F5E8', borderWidth: 2, borderColor: '#4CAF50', elevation: 3, borderRadius: 0 },
  calculatorHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  calculatorTitle: { fontSize: 22, fontWeight: 'bold', color: '#333', marginLeft: 12 },
  calculatorSubtitle: { fontSize: 16, color: '#666', marginBottom: 16, lineHeight: 22 },
  marginInput: { marginBottom: 16 },
  priceResult: { backgroundColor: 'white', padding: 20, borderRadius: 0, alignItems: 'center', marginBottom: 16, elevation: 2 },
  priceLabel: { fontSize: 18, color: '#666', marginBottom: 8 },
  priceValue: { fontSize: 32, fontWeight: 'bold', color: '#4CAF50', marginBottom: 8 },
  priceFormula: { fontSize: 12, color: '#999', fontStyle: 'italic' },
  helpText: { fontSize: 16, color: '#1976d2', fontStyle: 'italic' },
  premiumTeaserCard: { marginBottom: 16, backgroundColor: '#FFF3E0', borderWidth: 2, borderColor: '#FFD700', elevation: 3, borderRadius: 0 },
  teaserHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  teaserTitle: { fontSize: 22, fontWeight: 'bold', color: '#333', marginLeft: 12 },
  teaserText: { fontSize: 16, color: '#666', marginBottom: 16, lineHeight: 22 },
  bottomActions: { padding: 16, backgroundColor: 'white', elevation: 8 },
  editButton: { width: '100%' }
});
