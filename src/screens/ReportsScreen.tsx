import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import { Appbar, Button, Title, Paragraph, IconButton, Surface, Chip, Portal, Dialog, Card, Text } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Journal, getJournalDetail, listJournals, deleteJournal, getMonthlyOverheadExpenses } from '../db';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { exportJournalAsXlsx } from '../utils/excel';
import { exportDatabase, importDatabase } from '../utils/backup';
import * as DocumentPicker from 'expo-document-picker';
import { isPremiumUser, canExport } from '../utils/premium';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ReportsScreen() {
  const navigation = useNavigation();
  const [journals, setJournals] = useState<Journal[]>([]);
  const [selectedJournal, setSelectedJournal] = useState<Journal | null>(null);
  const [selectedJournalDetail, setSelectedJournalDetail] = useState<Awaited<ReturnType<typeof getJournalDetail>> | null>(null);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expenseData, setExpenseData] = useState<{
    total: number;
    byCategory: { category_name: string; total_amount: number; count: number }[];
    monthlyBreakdown: { month: string; total: number }[];
  } | null>(null);
  const [activeTab, setActiveTab] = useState<'production' | 'expenses'>('production');

  const load = async () => {
    const journalList = await listJournals();
    setJournals(journalList.sort((a, b) => new Date(b.created_at!).getTime() - new Date(a.created_at!).getTime()));
  };

  const loadExpenseData = async () => {
    try {
      const data = await getMonthlyOverheadExpenses();
      setExpenseData(data);
    } catch (error) {
      console.error('Error loading expense data:', error);
      // Set null data to prevent crashes
      setExpenseData(null);
    }
  };

  const refreshAllData = async () => {
    await load();
    await loadExpenseData();
  };

  useEffect(() => {
    void refreshAllData();
  }, []);

  // Refresh data when screen comes into focus (important for data reset)
  useFocusEffect(
    React.useCallback(() => {
      void refreshAllData();
    }, [])
  );

  const exportPdf = async (id: number) => {
    const canUseExport = await canExport();
    if (!canUseExport) {
          Alert.alert(
            'Premium Feature',
            'PDF export is a premium feature. Upgrade to export your reports.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Upgrade Now',
                onPress: () => (navigation as any).navigate('Upgrade')
              }
            ]
          );
      return;
    }

    setLoading(true);
    try {
      const detail = await getJournalDetail(id);
      const html = buildHtml(detail);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Report as PDF'
        });
      } else {
        Alert.alert('Export Successful', 'PDF created successfully!');
      }
    } catch (error) {
      Alert.alert('Export Error', 'Failed to export PDF');
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = async (id: number) => {
    const canUseExport = await canExport();
    if (!canUseExport) {
          Alert.alert(
            'Premium Feature',
            'Excel export is a premium feature. Upgrade to export your reports.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Upgrade Now',
                onPress: () => (navigation as any).navigate('Upgrade')
              }
            ]
          );
      return;
    }

    setLoading(true);
    try {
      await exportJournalAsXlsx(id);
      Alert.alert('Export Successful', 'Excel file created and shared!');
    } catch (error) {
      console.error('Error exporting Excel:', error);
      Alert.alert('Export Error', 'Failed to export Excel');
    } finally {
      setLoading(false);
    }
  };

  const shareReport = async (id: number) => {
    const canUseExport = await canExport();
    if (!canUseExport) {
      Alert.alert(
        'Premium Feature',
        'Report sharing is a premium feature. Upgrade to share your reports.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Upgrade Now',
            onPress: () => (navigation as any).navigate('Upgrade')
          }
        ]
      );
      return;
    }

    try {
      // Create both PDF and Excel, let user choose
      Alert.alert(
        'Share Report',
        'Choose export format:',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Share as PDF',
            onPress: () => exportPdf(id)
          },
          {
            text: 'Share as Excel',
            onPress: () => exportExcel(id)
          }
        ]
      );
    } catch (error) {
      console.error('Error sharing report:', error);
      Alert.alert('Share Error', 'Failed to share report');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const showJournalDetails = async (journal: Journal) => {
    setLoading(true);
    try {
      const detail = await getJournalDetail(journal.id!);
      setSelectedJournal(journal);
      setSelectedJournalDetail(detail);
      setDialogVisible(true);
    } catch (error) {
      Alert.alert('Error', 'Failed to load journal details');
    } finally {
      setLoading(false);
    }
  };

  const onDeleteJournal = async (journal: Journal) => {
    if (!journal.id) return;

    Alert.alert(
      'Delete Journal',
      `Are you sure you want to delete Journal #${journal.id}? This action cannot be undone and will remove all associated consumption and production data.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteJournal(journal.id!);
              await load();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete journal. Please try again.');
            }
          }
        }
      ]
    );
  };

  const renderCategoryExpense = ({ item }: { item: { category_name: string; total_amount: number; count: number } }) => {
    try {
      return (
        <Surface style={styles.expenseCard} elevation={2}>
          <Card.Content style={styles.expenseCardContent}>
            <View style={styles.expenseHeader}>
              <IconButton
                icon="receipt"
                size={28}
                iconColor="#FF9800"
                style={styles.expenseIcon}
              />
              <View style={styles.expenseInfo}>
                <Text style={styles.expenseCategory}>{item.category_name}</Text>
                <Text style={styles.expenseCount}>{item.count} items</Text>
              </View>
            </View>
            <View style={styles.expenseAmount}>
              <Text style={styles.expenseValue}>₹{item.total_amount.toFixed(2)}</Text>
            </View>
          </Card.Content>
        </Surface>
      );
    } catch (error) {
      console.error('Error rendering expense item:', error);
      return null;
    }
  };

  const editJournal = async (journal: Journal) => {
    const detail = await getJournalDetail(journal.id!);

    // Navigate to journal screen with pre-populated data
    (navigation as any).navigate('Journal', {
      screen: 'Journal', // Specify the screen name
      editJournal: {
        id: journal.id,
        consumption: detail.consumption,
        production: detail.production,
        additionalCosts: {
          labourCost: journal.labour_cost,
          overheadAllocation: journal.overhead_allocation,
          wastagePercentage: journal.wastage_percentage,
          scrapValue: journal.scrap_value
        },
        productId: detail.production[0]?.product_id,
        productName: detail.production[0]?.name,
        quantity: journal.produced_qty,
        costPerUnit: journal.cost_per_unit
      }
    });
  };

  const renderJournal = ({ item }: { item: Journal }) => (
    <Card style={styles.journalCard}>
      <Card.Content>
        {/* Top section - Header with ID and date */}
        <View style={styles.journalHeader}>
          <View style={styles.journalTopInfo}>
            <View style={styles.journalTitleContainer}>
              <Title style={styles.journalTitle}>Journal #{item.id}</Title>
              {item.batch_number && (
                <Chip mode="outlined" icon="tag" style={styles.batchChip}>
                  {item.batch_number}
                </Chip>
              )}
            </View>
            <Text style={styles.journalDate}>
              {new Date(item.created_at!).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </Text>
          </View>
        </View>

        {/* Middle section - Key metrics in organized boxes */}
        <View style={styles.metricsSection}>
          <View style={styles.metricsContainer}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel} numberOfLines={1}>Total Cost</Text>
              <Text style={styles.metricValue} numberOfLines={1}>₹{item.total_consumption.toFixed(0)}</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={styles.metricLabel} numberOfLines={1}>Quantity</Text>
              <Text style={styles.metricValue} numberOfLines={1}>{item.produced_qty.toFixed(1)} units</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={styles.metricLabel} numberOfLines={1}>Cost/Unit</Text>
              <Text style={styles.metricValue} numberOfLines={1}>₹{item.cost_per_unit.toFixed(1)}</Text>
            </View>
          </View>
        </View>

        {/* Bottom section - Action buttons */}
        <View style={styles.actionsSection}>
          <Button
            mode="outlined"
            onPress={() => showJournalDetails(item)}
            style={styles.viewDetailsButton}
            labelStyle={styles.buttonLabel}
          >
            View
          </Button>
          <Button
            mode="contained-tonal"
            onPress={() => editJournal(item)}
            style={styles.editButton}
            labelStyle={styles.buttonLabel}
          >
            Edit
          </Button>
          <Button
            mode="contained"
            onPress={() => (navigation as any).navigate('Upgrade')}
            style={styles.shareButton}
            labelStyle={styles.buttonLabel}
          >
            Share
          </Button>
        </View>
      </Card.Content>
    </Card>
  );

  const emptyState = () => (
    <View style={styles.emptyContainer}>
      <IconButton icon="file-document" size={64} iconColor="#ccc" />
      <Title style={styles.emptyTitle}>No Reports Yet</Title>
      <Paragraph style={styles.emptyDescription}>
        Create manufacturing journals to see your production reports here.
      </Paragraph>
      <Button
        mode="contained"
        onPress={() => (navigation as any).navigate('Journal')}
        style={styles.emptyButton}
      >
        Create Journal
      </Button>
    </View>
  );

  return (
    <View style={styles.container}>
      <Appbar.Header style={styles.header}>
        <Appbar.Content title="Reports" titleStyle={styles.headerTitle} />
        <Appbar.Action icon="plus" onPress={() => (navigation as any).navigate('Journal')} />
        <Appbar.Action icon="cog" onPress={() => console.log('Settings - implement later')} />
        <Appbar.Action icon="help-circle" onPress={() => console.log('Help - implement later')} />
      </Appbar.Header>

      <View style={styles.content}>
        {/* Tab Selection */}
        <View style={styles.categorySelector}>
          <Chip
            selected={activeTab === 'production'}
            onPress={() => activeTab !== 'production' && setActiveTab('production')}
            style={styles.categoryChip}
            icon="factory"
          >
            Production ({journals.length})
          </Chip>
          <Chip
            selected={activeTab === 'expenses'}
            onPress={() => activeTab !== 'expenses' && setActiveTab('expenses')}
            style={styles.categoryChip}
            icon="cash-multiple"
          >
            Overhead
          </Chip>
        </View>

        {activeTab === 'production' ? (
          <>
            {/* Production Summary */}
            <Card style={styles.totalCard}>
              <Card.Content>
                <View style={styles.summaryRow}>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel} numberOfLines={1}>Total Journals</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>{journals.length}</Text>
                  </View>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel} numberOfLines={1}>Total Production</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                      {journals.reduce((sum, j) => sum + j.produced_qty, 0).toFixed(1)} units
                    </Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Journals List */}
            <FlatList
              data={journals}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderJournal}
              contentContainerStyle={journals.length === 0 ? styles.centerContainer : styles.listContainer}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={emptyState}
            />
          </>
        ) : (
          <>
            {/* Loading State */}
            {!expenseData && (
              <Card style={styles.totalCard}>
                <Card.Content>
                  <Text style={styles.overheadTotalLabel}>Loading Overhead Data...</Text>
                </Card.Content>
              </Card>
            )}

            {/* Overhead Summary - Only show if data exists */}
            {expenseData && (
              <>
                <Card style={styles.totalCard}>
                  <Card.Content>
                    <Text style={styles.overheadTotalLabel}>Overhead Expenses</Text>
                    <Text style={styles.overheadTotalValue}>₹{expenseData.total.toFixed(2)}</Text>
                    <Text style={styles.overheadSubLabel}>This Month</Text>
                  </Card.Content>
                </Card>

                {/* Monthly Trend */}
                {expenseData.monthlyBreakdown && expenseData.monthlyBreakdown.length > 0 && (
                  <Card style={styles.trendCard}>
                    <Card.Content>
                      <Text style={styles.trendTitle}>6-Month Trend</Text>
                      <View style={styles.trendContainer}>
                        {(expenseData.monthlyBreakdown || []).map((item, index) => (
                          <View key={index} style={styles.trendItem}>
                            <Text style={styles.trendMonth}>{item.month}</Text>
                            <Text style={[styles.trendAmount, item.total > 0 && styles.trendPositive]}>
                              ₹{item.total.toFixed(0)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </Card.Content>
                  </Card>
                )}

                {/* Categories List */}
                <FlatList
                  data={expenseData.byCategory || []}
                  keyExtractor={(item) => item.category_name}
                  renderItem={renderCategoryExpense}
                  contentContainerStyle={styles.listContainer}
                  showsVerticalScrollIndicator={false}
                  ListEmptyComponent={() => (
                    <View style={styles.expenseEmptyState}>
                      <IconButton icon="receipt" size={64} iconColor="#ccc" />
                      <Text style={styles.expenseEmptyTitle}>No Overhead Expenses</Text>
                      <Text style={styles.expenseEmptyDescription}>
                        Track your business expenses to see insights here.
                      </Text>
                    </View>
                  )}
                />
              </>
            )}
          </>
        )}

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          <Button
            mode="text"
            onPress={exportDatabase}
            style={styles.backupButton}
            icon="download"
          >
            Backup
          </Button>
          <Button
            mode="text"
            onPress={async () => {
              const res = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: false });
              if (res.assets && res.assets.length > 0) {
                await importDatabase(res.assets[0].uri);
                Alert.alert('Import Success', 'Database imported successfully! Restart the app to see changes.');
              }
            }}
            style={styles.importButton}
            icon="upload"
          >
            Import
          </Button>
        </View>
      </View>

      <Portal>
        <Dialog visible={dialogVisible} onDismiss={() => setDialogVisible(false)}>
          <Dialog.Title>Journal Details #{selectedJournal?.id}</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.detailItemBold}>
              📦 Products Manufactured:
            </Text>
            {(selectedJournalDetail?.production || []).map((p, index) => (
              <Text key={index} style={styles.detailItemSecondary}>
                • {p.name} - {p.qty} units
              </Text>
            )) || <Text style={styles.detailItemSecondary}>Loading...</Text>}

            <Text style={[styles.detailItem, { marginTop: 16 }]}>
              Date: {selectedJournal ? formatDate(selectedJournal.created_at!) : ''}
            </Text>
            <Text style={styles.detailItem}>Total Cost: ₹{selectedJournal?.total_consumption.toFixed(2)}</Text>
            <Text style={styles.detailItem}>Quantity: {selectedJournal?.produced_qty.toFixed(2)}</Text>
            <Text style={styles.detailItem}>Cost per Unit: ₹{selectedJournal?.cost_per_unit.toFixed(2)}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialogVisible(false)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

function buildHtml(detail: Awaited<ReturnType<typeof getJournalDetail>>): string {
  const rows = detail.consumption
    .map((l) => `<tr><td>${l.name}</td><td>${l.qty} ${l.unit}</td><td>₹${l.rate.toFixed(2)}</td><td>₹${l.amount.toFixed(2)}</td></tr>`)
    .join('');
  const prows = detail.production
    .map((l) => `<tr><td>${l.name}</td><td>${l.qty}</td></tr>`)
    .join('');
  return `<!doctype html>
  <html><head><meta charset="utf-8"><style>
  body{font-family:Arial,Helvetica,sans-serif;padding:16px}
  table{width:100%;border-collapse:collapse;margin-top:8px}
  th,td{border:1px solid #ddd;padding:8px;text-align:left}
  h1{font-size:18px}
  </style></head><body>
  <h1>Manufacturing Journal #${detail.journal.id}</h1>
  <div>Date: ${detail.journal.created_at}</div>
  <h2>Consumption</h2>
  <table><thead><tr><th>Material</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
  <h2>Production</h2>
  <table><thead><tr><th>Product</th><th>Qty</th></tr></thead><tbody>${prows}</tbody></table>
  <h2>Summary</h2>
  <div>Total Consumption: ₹${detail.journal.total_consumption.toFixed(2)}</div>
  <div>Produced Qty: ${detail.journal.produced_qty}</div>
  <div>Cost per Unit: ₹${detail.journal.cost_per_unit.toFixed(2)}</div>
  </body></html>`;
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
    fontSize: 20,
    fontWeight: '600',
  },

  journalCard: {
    marginHorizontal: 0,
    marginBottom: 12,
    borderRadius: 0,
    backgroundColor: 'white',
    elevation: 2,
  },
  journalHeader: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  journalTopInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  journalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  journalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  batchChip: {
    height: 28,
    marginLeft: 8,
  },
  journalDate: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  metricsSection: {
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  metricsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 2,
  },
  metricBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 2,
    paddingVertical: 4,
    borderRadius: 6,
    minWidth: 115,
    maxWidth: 130,
  },
  metricLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
    marginBottom: 1,
    textAlign: 'center',
  },
  metricValue: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1976d2',
    textAlign: 'center',
    flexShrink: 0,
  },
  actionsSection: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    gap: 4,
  },
  viewDetailsButton: {
    flex: 1,
    backgroundColor: '#e3f2fd',
  },
  shareButton: {
    flex: 1,
    backgroundColor: '#1976d2',
  },
  editButton: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  buttonLabel: {
    fontSize: 14,
    fontWeight: '500',
  },



  listContainer: {
    padding: 0,
    paddingBottom: 80,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyDescription: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: '#1976d2',
  },
  detailDialog: {
    borderRadius: 12,
  },
  dialogContent: {
    padding: 24,
  },
  dialogTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  detailMetrics: {
    marginBottom: 24,
  },
  detailMetric: {
    fontSize: 16,
    marginBottom: 8,
    lineHeight: 24,
  },
  closeButton: {
    backgroundColor: '#1976d2',
  },
  content: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  categorySelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    marginHorizontal: 0,
  },
  categoryChip: {
    margin: 4,
  },
  totalCard: {
    marginHorizontal: 0,
    marginBottom: 20,
    backgroundColor: '#E8F8F7',
    borderWidth: 1,
    borderColor: '#B2DFDB',
    elevation: 2,
    borderRadius: 0,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#00A8A8',
    fontWeight: '500',
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 26,
    color: '#00A8A8',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 50,
    backgroundColor: '#00A8A8',
    marginHorizontal: 20,
  },
  trendCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: 'white',
    elevation: 2,
  },
  trendTitle: {
    fontSize: 18,
    color: '#333',
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  expenseEmptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  expenseEmptyTitle: {
    fontSize: 24,
    color: '#666',
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  expenseEmptyDescription: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    lineHeight: 24,
  },
  detailItem: {
    fontSize: 16,
    color: '#333',
    marginBottom: 8,
  },
  detailItemBold: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  detailItemSecondary: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    paddingLeft: 20,
  },
  overheadTotalLabel: {
    fontSize: 20,
    color: '#00A8A8',
    fontWeight: '500',
    marginBottom: 16,
  },
  overheadTotalValue: {
    fontSize: 36,
    color: '#00A8A8',
    fontWeight: 'bold',
    marginBottom: 12,
  },
  overheadSubLabel: {
    fontSize: 16,
    color: '#666',
  },
  bottomActions: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    backgroundColor: 'white',
    elevation: 4,
  },
  backupButton: {
    flex: 1,
    marginRight: 8,
  },
  importButton: {
    flex: 1,
    marginLeft: 8,
  },
  journalCardReadable: {
    marginHorizontal: 0,
    marginBottom: 16,
    borderRadius: 0,
    backgroundColor: 'white',
    elevation: 3,
  },
  journalHeaderReadable: {
    padding: 40,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  journalTopSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  journalChipReadable: {
    backgroundColor: '#e3f2fd',
    height: 32,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
  },

  expenseCard: {
    marginHorizontal: 0,
    marginBottom: 16,
    borderRadius: 0,
    backgroundColor: 'white',
  },
  expenseCardContent: {
    padding: 20,
  },
  expenseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  expenseIcon: {
    backgroundColor: '#fff3e0',
    margin: 0,
  },
  expenseInfo: {
    flex: 1,
    marginLeft: 12,
  },
  expenseCategory: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  expenseCount: {
    fontSize: 14,
    color: '#666',
  },
  expenseAmount: {
    alignItems: 'flex-end',
  },
  expenseValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ff9800',
  },
  expenseStatsBar: {
    padding: 16,
    backgroundColor: '#ff9800',
  },
  expenseTotalCard: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: 'white',
    elevation: 2,
    alignItems: 'center',
  },
  expenseTotalTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#f57c00',
    marginBottom: 4,
  },
  expenseTotalLabel: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  monthlyBreakdown: {
    padding: 16,
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    elevation: 2,
  },
  monthlyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  trendContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  trendItem: {
    alignItems: 'center',
    minWidth: '30%',
    marginBottom: 12,
  },
  trendMonth: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
    marginBottom: 4,
  },
  trendAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  trendPositive: {
    color: '#4CAF50',
  },
  trendCurrency: {
    fontSize: 12,
    color: '#666',
    fontWeight: 'bold',
  },
});
