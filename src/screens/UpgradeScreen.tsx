import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Alert, Dimensions } from 'react-native';
import { Appbar, Card, Text, Button, Chip, IconButton, Switch } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { pricingTiers, PricingTier, upgradeToPremium, isPremiumUser } from '../utils/premium';
import { modernColors, designTokens, commonStyles, fontConfig } from '../theme';

const { width: screenWidth } = Dimensions.get('window');

export default function UpgradeScreen() {
  const navigation = useNavigation();
  const [selectedTier, setSelectedTier] = useState<PricingTier | null>(null);
  const [isYearly, setIsYearly] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [currentUserPremium, setCurrentUserPremium] = useState(false);

  useEffect(() => {
    checkPremiumStatus();
  }, []);

  const checkPremiumStatus = async () => {
    const premium = await isPremiumUser();
    setCurrentUserPremium(premium);
  };

  const getCurrentTier = (): PricingTier => {
    return pricingTiers.find(tier => tier.period === (isYearly ? 'yearly' : 'monthly')) || pricingTiers[1];
  };

  const handleUpgrade = async (tier: PricingTier) => {
    setIsLoading(true);
    try {
      const success = await upgradeToPremium(tier);
      if (success) {
        Alert.alert(
          'Upgrade Successful!',
          `Congratulations! You've successfully upgraded to ${tier.name}. All premium features are now unlocked.`,
          [
            {
              text: 'Continue',
              onPress: () => {
                setCurrentUserPremium(true);
                navigation.goBack();
              }
            }
          ]
        );
      } else {
        Alert.alert('Error', 'Failed to process upgrade. Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderFeatureItem = (feature: string) => (
    <View key={feature} style={styles.featureItem}>
      <MaterialCommunityIcons name="check-circle" size={20} color={modernColors.success} />
      <Text style={styles.featureText}>{feature}</Text>
    </View>
  );

  const renderTierCard = (tier: PricingTier) => {
    const isSelected = selectedTier?.id === tier.id;
    const showPrice = tier.period === (isYearly ? 'yearly' : 'monthly');

    return (
      <Card
        key={tier.id}
        style={[styles.tierCard, tier.popular && styles.popularCard, isSelected && styles.selectedCard]}
        onPress={() => setSelectedTier(tier)}
      >
        {tier.popular && (
          <View style={styles.popularBadge}>
            <Text style={styles.popularText}>Most Popular</Text>
          </View>
        )}

        <Card.Content style={styles.cardContent}>
          <View style={styles.tierHeader}>
            <Text style={[styles.tierName, isSelected && styles.selectedText]}>{tier.name}</Text>
            <Chip
              mode="outlined"
              style={[styles.chip, isSelected && styles.selectedChip]}
              textStyle={[styles.chipText, isSelected && styles.whiteText]}
            >
              {isSelected ? 'Selected' : 'Select'}
            </Chip>
          </View>

          <View style={styles.priceSection}>
            <View style={styles.priceContainer}>
              <Text style={[styles.price, isSelected && styles.selectedText]}>
                ₹{tier.price.toLocaleString()}
              </Text>
              <Text style={[styles.period, isSelected && styles.selectedText]}>
                per {tier.period}
              </Text>
            </View>
            {tier.originalPrice && (
              <Text style={styles.originalPrice}>₹{tier.originalPrice.toLocaleString()}</Text>
            )}
          </View>

          <View style={styles.featuresContainer}>
            {(tier.features || []).map(renderFeatureItem)}
          </View>

          {tier.period === 'yearly' && (
            <View style={styles.savingsBadge}>
              <Text style={styles.savingsText}>Save ₹{(tier.originalPrice! - tier.price).toLocaleString()}</Text>
            </View>
          )}
        </Card.Content>
      </Card>
    );
  };

  if (currentUserPremium) {
    return (
      <View style={styles.container}>
        <Appbar.Header>
          <Appbar.BackAction onPress={() => navigation.goBack()} />
          <Appbar.Content title="Premium Status" />
        </Appbar.Header>

        <LinearGradient
          colors={[modernColors.primary, modernColors.primaryDark]}
          style={styles.premiumContainer}
        >
          <MaterialCommunityIcons name="crown" size={64} color={modernColors.accent} />
          <Text style={styles.premiumTitle}>You're a Premium User!</Text>
          <Text style={styles.premiumMessage}>
            Enjoy all premium features including unlimited products, advanced analytics, and priority support.
          </Text>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Upgrade to Premium" />
      </Appbar.Header>

      <ScrollView style={styles.scrollContainer}>
        {/* Header */}
        <LinearGradient
          colors={[modernColors.primary, modernColors.primaryDark]}
          style={styles.header}
        >
          <MaterialCommunityIcons name="rocket-launch" size={48} color="#FFFFFF" />
          <Text style={styles.headerTitle}>Unlock Full Potential</Text>
          <Text style={styles.headerSubtitle}>
            Get unlimited access to advanced manufacturing tools and insights
          </Text>
        </LinearGradient>

        {/* Billing Toggle */}
        <View style={styles.toggleContainer}>
          <Text style={[styles.toggleLabel, !isYearly && styles.activeToggle]}>
            Monthly
          </Text>
          <Switch
            value={isYearly}
            onValueChange={setIsYearly}
            thumbColor={modernColors.primary}
            trackColor={{ true: modernColors.primaryLight, false: modernColors.outline }}
          />
          <Text style={[styles.toggleLabel, isYearly && styles.activeToggle]}>
            Yearly
          </Text>
          {isYearly && (
            <View style={styles.saveIndicator}>
              <Text style={styles.saveText}>Save 50%+</Text>
            </View>
          )}
        </View>

        {/* Pricing Cards */}
        <View style={styles.cardsContainer}>
          {pricingTiers
            .filter(tier => tier.period === (isYearly ? 'yearly' : 'monthly'))
            .map(renderTierCard)}
        </View>

        {/* Benefits Section */}
        <Card style={styles.benefitsCard}>
          <Card.Content>
            <Text style={styles.benefitsTitle}>What's Included</Text>
            <View style={styles.benefitsList}>
              <View style={styles.benefitItem}>
                <MaterialCommunityIcons name="infinity" size={24} color={modernColors.success} />
                <Text style={styles.benefitText}>Unlimited products (vs 20 free)</Text>
              </View>
              <View style={styles.benefitItem}>
                <MaterialCommunityIcons name="chart-bar" size={24} color={modernColors.info} />
                <Text style={styles.benefitText}>Visual dashboard with charts</Text>
              </View>
              <View style={styles.benefitItem}>
                <MaterialCommunityIcons name="calculator" size={24} color={modernColors.accent} />
                <Text style={styles.benefitText}>Profit margin calculator</Text>
              </View>
              <View style={styles.benefitItem}>
                <MaterialCommunityIcons name="download" size={24} color={modernColors.secondary} />
                <Text style={styles.benefitText}>Export reports to PDF & Excel</Text>
              </View>
              <View style={styles.benefitItem}>
                <MaterialCommunityIcons name="filter-variant" size={24} color={modernColors.primary} />
                <Text style={styles.benefitText}>Advanced search & filtering</Text>
              </View>
            </View>
          </Card.Content>
        </Card>
      </ScrollView>

      {/* Bottom CTA */}
      {selectedTier && (
        <View style={styles.bottomBar}>
          <View style={styles.bottomContent}>
            <View>
              <Text style={styles.selectedTierText}>
                {selectedTier.name} Plan
              </Text>
              <Text style={styles.selectedPriceText}>
                ₹{selectedTier.price.toLocaleString()} per {selectedTier.period}
              </Text>
            </View>
            <Button
              mode="contained"
              onPress={() => handleUpgrade(selectedTier)}
              loading={isLoading}
              disabled={isLoading}
              buttonColor={modernColors.success}
              textColor="#FFFFFF"
              style={styles.upgradeButton}
            >
              Upgrade Now
            </Button>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: modernColors.background,
  },
  scrollContainer: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    marginBottom: designTokens.spacing.xl,
    paddingVertical: designTokens.spacing.xl,
    paddingHorizontal: designTokens.spacing.lg,
    borderBottomLeftRadius: designTokens.borderRadius.xl,
    borderBottomRightRadius: designTokens.borderRadius.xl,
  },
  headerTitle: {
    fontSize: fontConfig.headlineMedium.fontSize,
    fontWeight: fontConfig.headlineMedium.fontWeight,
    color: '#FFFFFF',
    marginBottom: designTokens.spacing.sm,
    marginTop: designTokens.spacing.md,
  },
  headerSubtitle: {
    fontSize: fontConfig.bodyLarge.fontSize,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    lineHeight: 24,
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: designTokens.spacing.xl,
    marginHorizontal: designTokens.spacing.lg,
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.md,
    backgroundColor: modernColors.surface,
    borderRadius: designTokens.borderRadius.lg,
    elevation: designTokens.elevation.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  toggleLabel: {
    fontSize: fontConfig.bodyLarge.fontSize,
    color: modernColors.onSurfaceVariant,
    marginHorizontal: designTokens.spacing.md,
  },
  activeToggle: {
    color: modernColors.primary,
    fontWeight: '600',
  },
  saveIndicator: {
    backgroundColor: modernColors.success,
    paddingHorizontal: designTokens.spacing.sm,
    paddingVertical: 4,
    borderRadius: designTokens.borderRadius.md,
    marginLeft: designTokens.spacing.sm,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  cardsContainer: {
    marginBottom: designTokens.spacing.xl,
    paddingHorizontal: designTokens.spacing.lg,
  },
  tierCard: {
    marginBottom: designTokens.spacing.lg,
    borderRadius: designTokens.borderRadius.lg,
    backgroundColor: modernColors.surface,
    elevation: designTokens.elevation.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  popularCard: {
    borderWidth: 2,
    borderColor: modernColors.accent,
    elevation: designTokens.elevation.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  selectedCard: {
    backgroundColor: modernColors.primaryLight + '20',
    borderColor: modernColors.primary,
    borderWidth: 2,
    elevation: designTokens.elevation.lg,
    shadowColor: modernColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  cardContent: {
    alignItems: 'center',
    paddingVertical: designTokens.spacing.xl,
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: designTokens.spacing.lg,
  },
  tierName: {
    fontSize: fontConfig.titleLarge.fontSize,
    fontWeight: fontConfig.titleLarge.fontWeight,
    color: modernColors.onSurface,
  },
  selectedText: {
    color: modernColors.primary,
  },
  chip: {
    margin: 0,
  },
  selectedChip: {
    backgroundColor: modernColors.primary,
  },
  chipText: {
    color: modernColors.onSurfaceVariant,
  },
  whiteText: {
    color: '#FFFFFF',
  },
  priceSection: {
    alignItems: 'center',
    marginBottom: designTokens.spacing.lg,
  },
  priceContainer: {
    alignItems: 'center',
  },
  price: {
    fontSize: 36,
    fontWeight: '700',
    color: modernColors.onSurface,
  },
  period: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
  },
  originalPrice: {
    fontSize: 16,
    color: modernColors.onSurfaceVariant,
    textDecorationLine: 'line-through',
    marginTop: 4,
  },
  featuresContainer: {
    width: '100%',
    marginBottom: designTokens.spacing.lg,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: designTokens.spacing.sm,
  },
  featureText: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
    marginLeft: designTokens.spacing.md,
    flex: 1,
  },
  popularBadge: {
    position: 'absolute',
    top: -12,
    backgroundColor: modernColors.accent,
    paddingHorizontal: designTokens.spacing.md,
    paddingVertical: 4,
    borderRadius: designTokens.borderRadius.md,
    zIndex: 10,
  },
  popularText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  savingsBadge: {
    backgroundColor: modernColors.success,
    paddingHorizontal: designTokens.spacing.md,
    paddingVertical: 6,
    borderRadius: designTokens.borderRadius.lg,
    marginTop: designTokens.spacing.sm,
  },
  savingsText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  benefitsCard: {
    marginBottom: 100,
    marginHorizontal: designTokens.spacing.lg,
    backgroundColor: modernColors.surface,
    borderRadius: designTokens.borderRadius.lg,
    elevation: designTokens.elevation.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  benefitsTitle: {
    fontSize: fontConfig.titleLarge.fontSize,
    fontWeight: fontConfig.titleLarge.fontWeight,
    color: modernColors.onSurface,
    textAlign: 'center',
    marginBottom: designTokens.spacing.lg,
  },
  benefitsList: {
    width: '100%',
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: designTokens.spacing.md,
  },
  benefitText: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
    marginLeft: designTokens.spacing.md,
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: modernColors.surface,
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.md,
    borderTopWidth: 1,
    borderTopColor: modernColors.outline,
    elevation: designTokens.elevation.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  bottomContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedTierText: {
    fontSize: fontConfig.bodyLarge.fontSize,
    fontWeight: '600',
    color: modernColors.onSurface,
  },
  selectedPriceText: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
  },
  upgradeButton: {
    borderRadius: designTokens.borderRadius.md,
  },
  premiumContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: designTokens.spacing.xxl,
  },
  premiumIcon: {
    marginBottom: designTokens.spacing.xl,
  },
  premiumTitle: {
    fontSize: fontConfig.headlineMedium.fontSize,
    fontWeight: fontConfig.headlineMedium.fontWeight,
    color: '#FFFFFF',
    marginBottom: designTokens.spacing.lg,
    textAlign: 'center',
  },
  premiumMessage: {
    fontSize: fontConfig.bodyLarge.fontSize,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    lineHeight: 24,
  },
});
