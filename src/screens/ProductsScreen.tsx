import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, ScrollView, Animated, TouchableOpacity, Dimensions } from 'react-native';
import { Button, Dialog, Portal, Text, TextInput, Card, Title, Paragraph, FAB, IconButton, Surface, Searchbar, Snackbar, Chip } from 'react-native-paper';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Product, listProducts, upsertProduct, deleteProduct } from '../db';
import { useFocusEffect } from '@react-navigation/native';
import {
  isPremiumUser,
  canCreateProduct,
  getRemainingProductsQuota,
  incrementProductsCount,
  canUseAdvancedSearch
} from '../utils/premium';
import { modernColors, designTokens, commonStyles } from '../theme';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function ProductsScreen() {
  const [items, setItems] = useState<Product[]>([]);
  const [filteredItems, setFilteredItems] = useState<Product[]>([]);
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPremium, setIsPremium] = useState<boolean>(false);
  const [remainingQuota, setRemainingQuota] = useState<number | null>(null);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [fadeAnim] = useState(new Animated.Value(0));
  const [slideAnim] = useState(new Animated.Value(50));
  const [scaleAnim] = useState(new Animated.Value(0.95));
  const navigation = useNavigation();
  const isFocused = useIsFocused();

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
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const loadData = async () => {
    const [products, isUserPremium, quota] = await Promise.all([
      listProducts(),
      isPremiumUser(),
      getRemainingProductsQuota()
    ]);

    setItems(products);
    setFilteredItems(products);
    setIsPremium(isUserPremium);
    setRemainingQuota(quota);
  };

  const load = async () => {
    await loadData();
  };

  useFocusEffect(
    React.useCallback(() => {
      void loadData();
      return () => {
        if (searchTimeout) {
          clearTimeout(searchTimeout);
        }
      };
    }, [searchTimeout])
  );

  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);

    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    const timeout = setTimeout(() => {
      const trimmedQuery = query.trim();
      if (trimmedQuery && items.length > 0) {
        const filtered = items.filter(item =>
          item.name && typeof item.name === 'string' &&
          item.name.toLowerCase().includes(trimmedQuery.toLowerCase())
        );
        setFilteredItems(filtered);
      } else {
        setFilteredItems([...items]);
      }
    }, 200);

    setSearchTimeout(timeout);
  };

  const openAdd = () => {
    setEditing(null);
    setName('');
    setVisible(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setVisible(true);
  };

  const onSave = async () => {
    if (!name.trim()) return;

    try {
      if (!editing) {
        const canCreate = await canCreateProduct();
        if (!canCreate) {
          Alert.alert(
            'Free Limit Reached',
            'You\'ve reached the free limit of 20 products. Upgrade to Premium for unlimited products.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Upgrade Now',
                onPress: () => {
                  setVisible(false);
                  navigation.navigate('Upgrade' as never);
                }
              }
            ]
          );
          return;
        }
      }

      const payload: Product = { id: editing?.id, name };
      await upsertProduct(payload);

      if (!editing) {
        await incrementProductsCount();
        setSnackbarMessage('Product created successfully!');
        setSnackbarVisible(true);
      } else {
        setSnackbarMessage('Product updated successfully!');
        setSnackbarVisible(true);
      }

      setVisible(false);
      await loadData();
    } catch (error) {
      console.error('Error saving product:', error);
      Alert.alert('Error', 'Failed to save product. Please try again.');
    }
  };

  const onDelete = async (product: Product) => {
    if (product.id) {
      await deleteProduct(product.id);
      await load();
    }
  };

  const handleDelete = async (product: Product) => {
    Alert.alert(
      'Delete Product',
      `Are you sure you want to delete "${product.name}"? This action cannot be undone and will also delete all associated journal entries.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await onDelete(product);
              setSnackbarMessage('Product deleted successfully!');
              setSnackbarVisible(true);
            } catch (error) {
              console.error('Error deleting product:', error);
              Alert.alert('Error', 'Failed to delete product. Please try again.');
            }
          }
        }
      ]
    );
  };

  const renderPremiumProduct = ({ item, index }: { item: Product; index: number }) => {
    const animatedStyle = {
      opacity: fadeAnim,
      transform: [
        { translateY: slideAnim },
        { scale: scaleAnim },
      ],
    };

    return (
      <Animated.View style={[animatedStyle, { marginBottom: 24 }]}>
        <TouchableOpacity 
          onPress={() => (navigation as any).navigate('ProductDetail', { productId: item.id!, productName: item.name })}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)', 'rgba(248, 250, 252, 0.9)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.premiumProductCard}
          >
            <View style={{ borderRadius: 24, overflow: 'hidden' }}>
              {/* Glass Effect Overlay */}
              <View style={styles.cardGlassEffect} />
            
            {/* Premium Header with Gradient */}
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.premiumProductHeader}
            >
              <View style={styles.productHeaderContent}>
                <View style={styles.productIconGradient}>
                  <MaterialCommunityIcons 
                    name="cube-outline" 
                    size={24} 
                    color="#ffffff" 
                  />
                </View>
                
                <View style={styles.productMetadata}>
                  <Text style={styles.productTitlePremium}>{item.name}</Text>
                  <View style={styles.productBadges}>
                    <View style={styles.idChip}>
                      <Text style={styles.chipText}>#{item.id}</Text>
                    </View>
                    <View style={styles.statusChip}>
                      <MaterialCommunityIcons name="check-circle" size={12} color="#ffffff" />
                      <Text style={styles.chipText}>Active</Text>
                    </View>
                  </View>
                </View>

                <TouchableOpacity 
                  style={styles.menuButton}
                  onPress={() => openEdit(item)}
                >
                  <MaterialCommunityIcons name="dots-vertical" size={20} color="#ffffff" />
                </TouchableOpacity>
              </View>
            </LinearGradient>

            {/* Enhanced Quick Stats */}
            <View style={styles.quickStatsContainer}>
              <View style={styles.statItemPremium}>
                <View style={styles.statIcon}>
                  <MaterialCommunityIcons name="chart-line" size={16} color="#667eea" />
                </View>
                <Text style={styles.statValuePremium}>12</Text>
                <Text style={styles.statLabelPremium}>Journals</Text>
              </View>
              
              <View style={styles.statDivider} />
              
              <View style={styles.statItemPremium}>
                <View style={styles.statIcon}>
                  <MaterialCommunityIcons name="currency-inr" size={16} color="#10B981" />
                </View>
                <Text style={styles.statValuePremium}>₹2.4K</Text>
                <Text style={styles.statLabelPremium}>Avg Cost</Text>
              </View>
              
              <View style={styles.statDivider} />
              
              <View style={styles.statItemPremium}>
                <View style={styles.statIcon}>
                  <MaterialCommunityIcons name="trending-up" size={16} color="#F59E0B" />
                </View>
                <Text style={styles.statValuePremium}>+15%</Text>
                <Text style={styles.statLabelPremium}>Efficiency</Text>
              </View>
            </View>

            {/* Sophisticated Action Buttons */}
            <View style={styles.cardActionsPremium}>
              <TouchableOpacity 
                style={styles.primaryActionPremium}
                onPress={() => (navigation as any).navigate('ProductDetail', { productId: item.id!, productName: item.name })}
              >
                <LinearGradient
                  colors={['#667eea', '#764ba2']}
                  style={styles.actionGradient}
                >
                  <MaterialCommunityIcons name="eye" size={16} color="#ffffff" />
                  <Text style={styles.actionTextPremium}>View Details</Text>
                </LinearGradient>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.secondaryActionPremium}
                onPress={() => openEdit(item)}
              >
                <MaterialCommunityIcons name="pencil" size={16} color="#667eea" />
                <Text style={styles.secondaryActionTextPremium}>Edit</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.dangerActionPremium}
                onPress={() => handleDelete(item)}
              >
                <MaterialCommunityIcons name="delete" size={16} color="#EF4444" />
              </TouchableOpacity>
            </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const renderProduct = ({ item }: { item: Product }) => {
    return renderPremiumProduct({ item, index: 0 });
  };

  return (
    <View style={styles.containerPremium}>
      {/* Luxury Header with Advanced Gradient */}
      <LinearGradient
        colors={['#667eea', '#764ba2', '#9C27B0']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerPremium}
      >
        <View style={styles.headerOverlay} />
        <View style={styles.headerContentPremium}>
          <TouchableOpacity 
            style={styles.backButtonPremium}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color="#ffffff" />
          </TouchableOpacity>
          
          <View style={styles.headerTextPremium}>
            <Text style={styles.headerTitlePremium}>Product Portfolio</Text>
            <Text style={styles.headerSubtitlePremium}>Manage your premium catalog</Text>
          </View>
          
          <View style={styles.headerActionsPremium}>
            <TouchableOpacity 
              style={styles.headerButtonPremium}
              onPress={() => (navigation as any).navigate('Dashboard')}
            >
              <MaterialCommunityIcons name="home" size={20} color="#ffffff" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.headerButtonPremium}
              onPress={load}
            >
              <MaterialCommunityIcons name="refresh" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Premium Stats Dashboard */}
        <View style={styles.premiumStatsContainer}>
          <View style={styles.premiumStatCard}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)']}
              style={styles.statCardGradient}
            >
              <MaterialCommunityIcons name="package-variant" size={28} color="#ffffff" />
              <Text style={styles.premiumStatValue}>{items.length}</Text>
              <Text style={styles.premiumStatLabel}>Products</Text>
            </LinearGradient>
          </View>
          
          <View style={styles.premiumStatCard}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)']}
              style={styles.statCardGradient}
            >
              <MaterialCommunityIcons name={isPremium ? "crown" : "shield-check"} size={28} color="#FFD700" />
              <Text style={styles.premiumStatValue}>{isPremium ? '∞' : (remainingQuota || 0)}</Text>
              <Text style={styles.premiumStatLabel}>{isPremium ? 'Unlimited' : 'Remaining'}</Text>
            </LinearGradient>
          </View>
          
          <View style={styles.premiumStatCard}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)']}
              style={styles.statCardGradient}
            >
              <MaterialCommunityIcons name="chart-line" size={28} color="#ffffff" />
              <Text style={styles.premiumStatValue}>{filteredItems.length}</Text>
              <Text style={styles.premiumStatLabel}>Filtered</Text>
            </LinearGradient>
          </View>
        </View>
      </LinearGradient>

      {/* Premium Search Experience */}
      <View style={styles.premiumSearchContainer}>
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
          style={styles.searchCardPremium}
        >
          <View style={styles.searchHeaderPremium}>
            <MaterialCommunityIcons name="magnify" size={24} color="#667eea" />
            <Text style={styles.searchTitlePremium}>Discover Products</Text>
          </View>
          
          <View style={styles.searchInputContainer}>
            <MaterialCommunityIcons name="magnify" size={20} color="#9CA3AF" style={styles.searchIcon} />
            <TextInput
              placeholder="Search by product name..."
              value={searchQuery}
              onChangeText={handleSearch}
              style={styles.premiumSearchInput}
              placeholderTextColor="#9CA3AF"
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => handleSearch('')} style={styles.clearButton}>
                <MaterialCommunityIcons name="close-circle" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            ) : null}
          </View>
        </LinearGradient>
      </View>

      {/* Content Area */}
      <ScrollView style={styles.contentPremium} showsVerticalScrollIndicator={false}>
        {/* Products List */}
        {filteredItems.length > 0 ? (
          <View style={styles.productsContainerPremium}>
            {filteredItems.map((item, index) => (
              <View key={`product-${item.id || index}`}>
                {renderPremiumProduct({ item, index })}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyStatePremium}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.95)', 'rgba(248, 250, 252, 0.9)']}
              style={styles.emptyCardPremium}
            >
              <MaterialCommunityIcons 
                name={searchQuery ? "magnify-close" : "package-variant-plus"} 
                size={80} 
                color="#9CA3AF" 
              />
              <Text style={styles.emptyTitlePremium}>
                {searchQuery ? 'No products found' : 'No products yet'}
              </Text>
              <Text style={styles.emptySubtitlePremium}>
                {searchQuery 
                  ? 'Try adjusting your search criteria' 
                  : 'Create your first product to get started'}
              </Text>
              {!searchQuery && (
                <TouchableOpacity
                  style={styles.emptyButtonPremium}
                  onPress={openAdd}
                >
                  <LinearGradient
                    colors={['#667eea', '#764ba2']}
                    style={styles.emptyButtonGradient}
                  >
                    <MaterialCommunityIcons name="plus" size={20} color="#ffffff" />
                    <Text style={styles.emptyButtonText}>Create First Product</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </LinearGradient>
          </View>
        )}
      </ScrollView>

      {/* Premium Floating Action Button */}
      <TouchableOpacity
        style={styles.premiumFab}
        onPress={openAdd}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={['#667eea', '#764ba2']}
          style={styles.fabGradient}
        >
          <MaterialCommunityIcons name="plus" size={28} color="#ffffff" />
        </LinearGradient>
      </TouchableOpacity>

      {/* Premium Dialog */}
      <Portal>
        <Dialog visible={visible} onDismiss={() => setVisible(false)} style={styles.dialogPremium}>
          <LinearGradient
            colors={['#ffffff', '#f8fafc']}
            style={styles.dialogGradient}
          >
            <View style={styles.dialogHeaderPremium}>
              <MaterialCommunityIcons 
                name={editing ? "pencil" : "plus"} 
                size={24} 
                color="#667eea" 
              />
              <Text style={styles.dialogTitlePremium}>
                {editing ? 'Edit Product' : 'Add New Product'}
              </Text>
            </View>
            
            <View style={styles.dialogContentPremium}>
              <View style={styles.inputContainerPremium}>
                <Text style={styles.inputLabelPremium}>Product Name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  style={styles.dialogInputPremium}
                  placeholder="Enter product name"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
            </View>
            
            <View style={styles.dialogActionsPremium}>
              <TouchableOpacity 
                style={styles.cancelButtonPremium}
                onPress={() => setVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.saveButtonPremium, !name.trim() && styles.saveButtonDisabled]}
                onPress={onSave}
                disabled={!name.trim()}
              >
                <LinearGradient
                  colors={name.trim() ? ['#667eea', '#764ba2'] : ['#E5E7EB', '#E5E7EB']}
                  style={styles.saveButtonGradient}
                >
                  <Text style={[styles.saveButtonText, !name.trim() && styles.saveButtonTextDisabled]}>
                    {editing ? 'Update Product' : 'Add Product'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Dialog>
      </Portal>

      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
        style={styles.snackbarPremium}
      >
        <Text style={styles.snackbarText}>{snackbarMessage}</Text>
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  containerPremium: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  headerPremium: {
    paddingTop: 40,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerContentPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  backButtonPremium: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  headerTextPremium: {
    flex: 1,
  },
  headerTitlePremium: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  headerSubtitlePremium: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
    fontWeight: '400',
  },
  headerActionsPremium: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButtonPremium: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  premiumStatsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
  },
  premiumStatCard: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  statCardGradient: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 16,
  },
  premiumStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 4,
    marginBottom: 2,
  },
  premiumStatLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  premiumSearchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: -10,
    zIndex: 1,
  },
  searchCardPremium: {
    borderRadius: 16,
    padding: 16,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  searchHeaderPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  searchTitlePremium: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginLeft: 12,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchIcon: {
    marginRight: 12,
  },
  premiumSearchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1f2937',
    fontWeight: '400',
  },
  clearButton: {
    marginLeft: 8,
  },
  contentPremium: {
    flex: 1,
  },
  productsContainerPremium: {
    paddingHorizontal: 0,
    paddingTop: 10,
    paddingBottom: 100,
  },
  premiumProductCard: {
    borderRadius: 0,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    marginBottom: 0,
  },
  cardGlassEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 24,
  },
  premiumProductHeader: {
    padding: 32,
  },
  productHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  productIconGradient: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  productMetadata: {
    flex: 1,
  },
  productTitlePremium: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.3,
    marginBottom: 16,
  },
  productBadges: {
    flexDirection: 'row',
    gap: 8,
  },
  idChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusChip: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chipText: {
    fontSize: 11,
    color: '#ffffff',
    fontWeight: '600',
  },
  menuButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickStatsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 32,
    paddingHorizontal: 32,
    backgroundColor: 'rgba(248, 250, 252, 0.95)',
    minHeight: 100,
  },
  statItemPremium: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: 12,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValuePremium: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
  },
  statLabelPremium: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 8,
  },
  cardActionsPremium: {
    flexDirection: 'row',
    paddingHorizontal: 32,
    paddingBottom: 32,
    gap: 12,
  },
  primaryActionPremium: {
    flex: 2,
    borderRadius: 16,
    overflow: 'hidden',
    minHeight: 50,
  },
  actionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 8,
  },
  actionTextPremium: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  secondaryActionPremium: {
    flex: 1,
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(102, 126, 234, 0.2)',
  },
  secondaryActionTextPremium: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
  },
  dangerActionPremium: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  emptyStatePremium: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  emptyCardPremium: {
    borderRadius: 0,
    padding: 40,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  emptyTitlePremium: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginTop: 20,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitlePremium: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  emptyButtonPremium: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  emptyButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  premiumFab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    borderRadius: 32,
    elevation: 16,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
  },
  fabGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialogPremium: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  dialogGradient: {
    borderRadius: 24,
  },
  dialogHeaderPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  dialogTitlePremium: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
    marginLeft: 12,
  },
  dialogContentPremium: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  inputContainerPremium: {
    marginBottom: 16,
  },
  inputLabelPremium: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  dialogInputPremium: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1f2937',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  dialogActionsPremium: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingBottom: 24,
    gap: 12,
  },
  cancelButtonPremium: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  saveButtonPremium: {
    flex: 2,
    borderRadius: 12,
    overflow: 'hidden',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonGradient: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  saveButtonTextDisabled: {
    color: '#9ca3af',
  },
  snackbarPremium: {
    backgroundColor: '#1f2937',
    borderRadius: 12,
    margin: 16,
  },
  snackbarText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
});