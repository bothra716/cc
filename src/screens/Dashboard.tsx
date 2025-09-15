import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert, Dimensions } from 'react-native';
import { Appbar, Button, Card, Text, FAB, Chip, IconButton, Avatar } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { logoutUser, listJournals, getMonthlyOverheadExpenses } from '../db';
import SimpleCostBreakdown from '../components/Charts/SimpleCostBreakdown';
import { isPremiumUser, calculateCostBreakdown } from '../utils/premium';
import { modernColors, modernDarkColors, designTokens, commonStyles } from '../theme';

const { width: screenWidth } = Dimensions.get('window');

export default function Dashboard() {
  const navigation = useNavigation();
  const [userName, setUserName] = useState<string>('User');
  const [isPremium, setIsPremium] = useState<boolean>(false);
  const [dashboardData, setDashboardData] = useState<{
    totalJournals: number;
    totalProduction: number;
    totalOverheads: number;
    costBreakdown: any;
    margin: number;
  }>({
    totalJournals: 0,
    totalProduction: 0,
    totalOverheads: 0,
    costBreakdown: null,
    margin: 0
  });

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Refresh data when screen comes into focus (important for data reset)
  useFocusEffect(
    React.useCallback(() => {
      loadDashboardData();
    }, [])
  );

  const loadDashboardData = async () => {
    try {
      console.log('🔄 Dashboard: Starting data load...');
      const [storedUser, premium, journals, overheadData] = await Promise.all([
        AsyncStorage.getItem('user_name'),
        isPremiumUser(),
        listJournals(),
        getMonthlyOverheadExpenses()
      ]);
      
      console.log('📊 Dashboard: Data loaded', { 
        userExists: !!storedUser, 
        premium, 
        journalsCount: journals?.length, 
        overheadData: overheadData ? 'exists' : 'null'
      });

      setUserName(storedUser && storedUser.trim() ? storedUser : 'User');
      setIsPremium(premium);

      // Ensure journals is always an array
      const safeJournals = Array.isArray(journals) ? journals : [];
      const safeOverheadCategories = Array.isArray(overheadData?.byCategory) ? overheadData.byCategory : [];
      
      console.log('🔒 Dashboard: Safe data prepared', { 
        safeJournalsCount: safeJournals.length, 
        safeCategoriesCount: safeOverheadCategories.length 
      });

      const totalProduction = safeJournals.reduce((sum, j) => sum + (j.produced_qty || 0), 0);
      const totalConsumption = safeJournals.reduce((sum, j) => sum + (j.total_consumption || 0), 0);
      const avgCostPerUnit = totalProduction > 0 ? totalConsumption / totalProduction : 0;

      // Build breakdown from actual journal + overhead data
      const costBreakdown = calculateCostBreakdown(safeJournals, safeOverheadCategories, totalProduction);
      
      console.log('📈 Dashboard: Cost breakdown calculated', { costBreakdown });

      setDashboardData({
        totalJournals: safeJournals.length,
        totalProduction,
        totalOverheads: overheadData?.total || 0,
        costBreakdown,
        margin: avgCostPerUnit > 0 ? ((avgCostPerUnit * 1.25 - avgCostPerUnit) / avgCostPerUnit) * 100 : 0
      });
      
      console.log('✅ Dashboard: Data loading completed successfully');
    } catch (error) {
      console.error('❌ Dashboard: Error loading dashboard data:', error);
      // Set safe default values on error
      setDashboardData({
        totalJournals: 0,
        totalProduction: 0,
        totalOverheads: 0,
        costBreakdown: null,
        margin: 0
      });
    }
  };

  const logout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('current_user');
            await AsyncStorage.removeItem('user_name');
            await logoutUser();
            (navigation as any).reset({
              index: 0,
              routes: [{ name: 'Login' }],
            });
          }
        }
      ]
    );
  };

  const QuickActionCard = ({ title, subtitle, icon, onPress, color }: any) => (
    <Card style={styles.quickActionCard} onPress={onPress}>
      <Card.Content style={styles.quickActionContent}>
        <View style={styles.quickActionHeader}>
          <MaterialCommunityIcons name={icon} size={28} color={color} />
          <View style={styles.quickActionText}>
            <Text style={styles.quickActionTitle}>{title}</Text>
            <Text style={styles.quickActionSubtitle}>{subtitle}</Text>
          </View>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={24} color={modernColors.onSurfaceVariant} />
      </Card.Content>
    </Card>
  );

  const StatCard = ({ title, value, icon, color, trend }: any) => (
    <Card style={styles.statCard}>
      <Card.Content style={styles.statContent}>
        <View style={styles.statHeader}>
          <View style={[styles.statIcon, { backgroundColor: `${color}20` }]}>
            <MaterialCommunityIcons name={icon} size={24} color={color} />
          </View>
          {trend && (
            <Chip 
              mode="outlined" 
              style={[styles.trendChip, { borderColor: trend > 0 ? modernColors.success : modernColors.error }]}
              textStyle={{ fontSize: 10, color: trend > 0 ? modernColors.success : modernColors.error }}
            >
              {trend > 0 ? '+' : ''}{trend}%
            </Chip>
          )}
        </View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statTitle}>{title}</Text>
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
          <View style={styles.headerLeft}>
            <Avatar.Text 
              size={40} 
              label={userName.charAt(0).toUpperCase()} 
              style={styles.avatar}
              labelStyle={{ color: modernColors.primary }}
            />
            <View>
              <Text style={styles.greeting}>Hello,</Text>
              <Text style={styles.userName}>{userName}!</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            {!isPremium && (
              <IconButton
                icon="crown"
                iconColor="#FFD700"
                size={24}
                onPress={() => navigation.navigate('Upgrade' as never)}
              />
            )}
            <IconButton
              icon="account-circle"
              iconColor="#FFFFFF"
              size={24}
              onPress={() => navigation.navigate('Profile' as never)}
            />
            <IconButton
              icon="logout"
              iconColor="#FFFFFF"
              size={24}
              onPress={logout}
            />
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Premium Banner for Free Users */}
        {!isPremium && (
          <Card style={styles.premiumBanner}>
            <LinearGradient
              colors={['#FFD700', '#FFA500']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.premiumGradient}
            >
              <Card.Content style={styles.premiumContent}>
                <MaterialCommunityIcons name="crown" size={32} color="#FFFFFF" />
                <View style={styles.premiumText}>
                  <Text style={styles.premiumTitle}>Upgrade to Premium</Text>
                  <Text style={styles.premiumSubtitle}>Unlock all features & remove ads</Text>
                </View>
                <Button
                  mode="contained"
                  onPress={() => navigation.navigate('Upgrade' as never)}
                  buttonColor="#FFFFFF"
                  textColor="#FFA500"
                  style={styles.premiumButton}
                  labelStyle={styles.premiumButtonLabel}
                >
                  Upgrade
                </Button>
              </Card.Content>
            </LinearGradient>
          </Card>
        )}

        {/* Stats Overview */}
        {isPremium && (
          <View style={styles.statsContainer}>
            <Text style={styles.sectionTitle}>Overview</Text>
            <View style={styles.statsGrid}>
              <StatCard
                title="Total Journals"
                value={dashboardData.totalJournals}
                icon="file-document-multiple"
                color={modernColors.primary}
                trend={5}
              />
              <StatCard
                title="Production"
                value={`${dashboardData.totalProduction.toFixed(1)} pcs`}
                icon="factory"
                color={modernColors.secondary}
                trend={12}
              />
              <StatCard
                title="Monthly Overhead"
                value={`₹${dashboardData.totalOverheads.toFixed(0)}`}
                icon="cash-multiple"
                color={modernColors.accent}
                trend={-3}
              />
              <StatCard
                title="Profit Margin"
                value={dashboardData.margin > 0 ? `${dashboardData.margin.toFixed(1)}%` : 'N/A'}
                icon="trending-up"
                color={modernColors.success}
                trend={8}
              />
            </View>
          </View>
        )}

        {/* Cost Breakdown Chart */}
        {isPremium && dashboardData.costBreakdown && 
         dashboardData.costBreakdown.materials && 
         dashboardData.costBreakdown.overhead && 
         dashboardData.costBreakdown.labor && (
          <View style={styles.chartSection}>
            <Text style={styles.sectionTitle}>Cost Analysis</Text>
            <SimpleCostBreakdown data={dashboardData.costBreakdown} />
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.quickActionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsGrid}>
            <QuickActionCard
              title="Manufacturing Journal"
              subtitle="Enter consumption & production"
              icon="notebook"
              color={modernColors.primary}
              onPress={() => navigation.navigate('Journal' as never)}
            />
            <QuickActionCard
              title="Products"
              subtitle="Manage finished products"
              icon="package-variant"
              color={modernColors.secondary}
              onPress={() => navigation.navigate('Products' as never)}
            />
            <QuickActionCard
              title="Reports"
              subtitle="View calculations & exports"
              icon="chart-line"
              color={modernColors.accent}
              onPress={() => navigation.navigate('Reports' as never)}
            />
            <QuickActionCard
              title="Overhead Expenses"
              subtitle="Track operating costs"
              icon="credit-card"
              color={modernColors.error}
              onPress={() => navigation.navigate('Overhead' as never)}
            />
            <QuickActionCard
              title="Items In/Out"
              subtitle="Track materials & products"
              icon="truck-delivery"
              color="#9C27B0"
              onPress={() => navigation.navigate('MaterialInOut' as never)}
            />
            <QuickActionCard
              title="Job Work In/Out"
              subtitle="Manage outsourced work"
              icon="account-hard-hat"
              color="#FF5722"
              onPress={() => navigation.navigate('JobWorkInOut' as never)}
            />
            <QuickActionCard
              title="Units Management"
              subtitle="Configure measurement units"
              icon="ruler"
              color="#607D8B"
              onPress={() => navigation.navigate('Units' as never)}
            />
          </View>
        </View>

        {/* Bottom spacing */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Floating Action Button */}
      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => navigation.navigate('Journal' as never)}
        color="#FFFFFF"
      />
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerActions: {
    flexDirection: 'row',
  },
  avatar: {
    backgroundColor: '#FFFFFF',
    marginRight: designTokens.spacing.md,
  },
  greeting: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 0,
  },
  premiumBanner: {
    marginTop: designTokens.spacing.lg,
    marginBottom: designTokens.spacing.lg,
    borderRadius: 0,
    overflow: 'hidden',
    elevation: 6,
    marginHorizontal: 0,
  },
  premiumGradient: {
    borderRadius: designTokens.borderRadius.lg,
  },
  premiumContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 24,
  },
  premiumText: {
    flex: 1,
    marginLeft: designTokens.spacing.md,
  },
  premiumTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  premiumSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
  },
  premiumButton: {
    borderRadius: designTokens.borderRadius.md,
  },
  premiumButtonLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: modernColors.onBackground,
    marginBottom: designTokens.spacing.md,
    marginTop: designTokens.spacing.lg,
  },
  statsContainer: {
    marginBottom: designTokens.spacing.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: (screenWidth - designTokens.spacing.lg * 3) / 2,
    marginBottom: designTokens.spacing.md,
    borderRadius: 0,
    elevation: 4,
    backgroundColor: modernColors.surface,
  },
  statContent: {
    padding: 20,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: designTokens.spacing.sm,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trendChip: {
    height: 20,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: modernColors.onSurface,
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 12,
    color: modernColors.onSurfaceVariant,
  },
  chartSection: {
    marginBottom: designTokens.spacing.lg,
  },
  quickActionsSection: {
    marginBottom: designTokens.spacing.lg,
  },
  quickActionsGrid: {
    marginBottom: designTokens.spacing.lg,
  },
  quickActionCard: {
    marginBottom: designTokens.spacing.md,
    borderRadius: designTokens.borderRadius.md,
    elevation: 2,
    backgroundColor: modernColors.surface,
  },
  quickActionContent: {
    padding: designTokens.spacing.lg,
  },
  quickActionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  quickActionText: {
    marginLeft: designTokens.spacing.md,
    flex: 1,
  },
  quickActionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: modernColors.onSurface,
  },
  quickActionSubtitle: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
    marginTop: 2,
  },
  fab: {
    position: 'absolute',
    margin: designTokens.spacing.lg,
    right: 0,
    bottom: 0,
    backgroundColor: modernColors.primary,
  },
});
