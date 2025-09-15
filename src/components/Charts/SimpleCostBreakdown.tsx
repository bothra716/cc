import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Card } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { modernColors, designTokens } from '../../theme';

interface CostBreakdownData {
  materials: { value: number; percentage: number; color: string };
  overhead: { value: number; percentage: number; color: string };
  labor: { value: number; percentage: number; color: string };
}

interface SimpleCostBreakdownProps {
  data: CostBreakdownData;
}

export default function SimpleCostBreakdown({ data }: SimpleCostBreakdownProps) {
  if (!data || !data.materials || !data.overhead || !data.labor) {
    return (
      <Card style={styles.container}>
        <Card.Content style={styles.content}>
          <View style={styles.header}>
            <MaterialCommunityIcons 
              name="chart-pie" 
              size={24} 
              color={modernColors.primary} 
            />
            <Text style={styles.title}>Cost Breakdown Analysis</Text>
          </View>
          <Text style={styles.emptyText}>No cost data available</Text>
        </Card.Content>
      </Card>
    );
  }

  const totalValue = data.materials.value + data.overhead.value + data.labor.value;

  const BreakdownItem = ({ title, value, percentage, color, icon }: any) => (
    <View style={styles.breakdownItem}>
      <View style={styles.itemHeader}>
        <View style={[styles.colorIndicator, { backgroundColor: color }]}>
          <MaterialCommunityIcons name={icon} size={16} color="#FFFFFF" />
        </View>
        <Text style={styles.itemTitle}>{title}</Text>
      </View>
      <View style={styles.itemData}>
        <Text style={styles.itemValue}>₹{value.toFixed(0)}</Text>
        <Text style={styles.itemPercentage}>{percentage.toFixed(1)}%</Text>
      </View>
      <View style={[styles.progressBar, { backgroundColor: `${color}20` }]}>
        <View 
          style={[
            styles.progressFill, 
            { 
              width: `${Math.min(percentage, 100)}%`, 
              backgroundColor: color 
            }
          ]} 
        />
      </View>
    </View>
  );

  return (
    <Card style={styles.container}>
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          <MaterialCommunityIcons 
            name="chart-pie" 
            size={24} 
            color={modernColors.primary} 
          />
          <Text style={styles.title}>Cost Breakdown Analysis</Text>
        </View>

        <View style={styles.totalSection}>
          <Text style={styles.totalLabel}>Total Cost</Text>
          <Text style={styles.totalValue}>₹{totalValue.toFixed(0)}</Text>
        </View>

        <View style={styles.breakdownContainer}>
          <BreakdownItem
            title="Raw Materials"
            value={data.materials.value}
            percentage={data.materials.percentage}
            color={modernColors.primary}
            icon="package-variant"
          />
          <BreakdownItem
            title="Overheads"
            value={data.overhead.value}
            percentage={data.overhead.percentage}
            color={modernColors.secondary}
            icon="office-building"
          />
          <BreakdownItem
            title="Labor"
            value={data.labor.value}
            percentage={data.labor.percentage}
            color={modernColors.accent}
            icon="account-group"
          />
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: modernColors.surface,
    borderRadius: designTokens.borderRadius.lg,
    marginVertical: designTokens.spacing.sm,
    elevation: 6,
  },
  content: {
    padding: designTokens.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: designTokens.spacing.lg,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: modernColors.onSurface,
    marginLeft: designTokens.spacing.sm,
  },
  emptyText: {
    textAlign: 'center',
    color: modernColors.onSurfaceVariant,
    fontSize: 16,
    padding: designTokens.spacing.xl,
  },
  totalSection: {
    alignItems: 'center',
    marginBottom: designTokens.spacing.lg,
    padding: designTokens.spacing.md,
    backgroundColor: modernColors.surfaceVariant,
    borderRadius: designTokens.borderRadius.md,
  },
  totalLabel: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
  },
  totalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: modernColors.onSurface,
  },
  breakdownContainer: {
    gap: designTokens.spacing.md,
  },
  breakdownItem: {
    padding: designTokens.spacing.md,
    backgroundColor: modernColors.surfaceVariant,
    borderRadius: designTokens.borderRadius.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: designTokens.spacing.sm,
  },
  colorIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: designTokens.spacing.sm,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: modernColors.onSurface,
    flex: 1,
  },
  itemData: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: designTokens.spacing.sm,
  },
  itemValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: modernColors.onSurface,
  },
  itemPercentage: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
});