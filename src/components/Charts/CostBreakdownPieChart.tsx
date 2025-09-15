import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Card, IconButton } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { modernColors, designTokens } from '../../theme';

// Lazy import PieChart to catch import errors
let PieChart: any = null;
try {
  const chartKit = require('react-native-chart-kit');
  PieChart = chartKit.PieChart;
} catch (error) {
  console.warn('Chart library not available:', error);
}

const screenWidth = Dimensions.get('window').width;

interface CostBreakdownData {
  materials: { value: number; percentage: number; color: string };
  overhead: { value: number; percentage: number; color: string };
  labor: { value: number; percentage: number; color: string };
}

interface CostBreakdownPieChartProps {
  data: CostBreakdownData;
  centerLabel?: string;
}

export default function CostBreakdownPieChart({ data, centerLabel }: CostBreakdownPieChartProps) {
  // Add comprehensive safety check for data
  if (!data || 
      typeof data !== 'object' || 
      !data.materials || 
      !data.overhead || 
      !data.labor ||
      typeof data.materials !== 'object' ||
      typeof data.overhead !== 'object' ||
      typeof data.labor !== 'object') {
    return (
      <Card style={styles.container}>
        <Card.Content style={styles.content}>
          <View style={styles.header}>
            <View style={styles.titleContainer}>
              <MaterialCommunityIcons 
                name="chart-pie" 
                size={24} 
                color={modernColors.primary} 
              />
              <Text style={styles.title}>Cost Breakdown Analysis</Text>
            </View>
          </View>
          <View style={styles.emptyContent}>
            <MaterialCommunityIcons 
              name="chart-pie" 
              size={64} 
              color={modernColors.onSurfaceVariant} 
            />
            <Text style={styles.emptyTitle}>No data available</Text>
            <Text style={styles.emptySubtitle}>Cost breakdown will appear here once you have journal entries</Text>
          </View>
        </Card.Content>
      </Card>
    );
  }

  // Ensure all required properties exist with safe defaults
  const safeMaterials = {
    value: Number(data.materials?.value) || 0,
    percentage: Number(data.materials?.percentage) || 0,
    color: data.materials?.color || modernColors.primary
  };
  
  const safeOverhead = {
    value: Number(data.overhead?.value) || 0,
    percentage: Number(data.overhead?.percentage) || 0,
    color: data.overhead?.color || modernColors.secondary
  };
  
  const safeLabor = {
    value: Number(data.labor?.value) || 0,
    percentage: Number(data.labor?.percentage) || 0,
    color: data.labor?.color || modernColors.accent
  };

  const chartData = [
    {
      name: 'Raw Materials',
      value: Math.max(0, Math.round(safeMaterials.percentage)),
      color: modernColors.primary,
      legendFontColor: modernColors.onSurface,
      legendFontSize: 14,
    },
    {
      name: 'Overheads',
      value: Math.max(0, Math.round(safeOverhead.percentage)),
      color: modernColors.secondary,
      legendFontColor: modernColors.onSurface,
      legendFontSize: 14,
    },
    {
      name: 'Labor',
      value: Math.max(0, Math.round(safeLabor.percentage)),
      color: modernColors.accent,
      legendFontColor: modernColors.onSurface,
      legendFontSize: 14,
    },
  ].filter(item => item.value > 0); // Only show categories with values
  
  // If no valid data, show empty state
  if (chartData.length === 0) {
    return (
      <Card style={styles.container}>
        <Card.Content style={styles.content}>
          <View style={styles.header}>
            <View style={styles.titleContainer}>
              <MaterialCommunityIcons 
                name="chart-pie" 
                size={24} 
                color={modernColors.primary} 
              />
              <Text style={styles.title}>Cost Breakdown Analysis</Text>
            </View>
          </View>
          <View style={styles.emptyContent}>
            <MaterialCommunityIcons 
              name="chart-pie" 
              size={64} 
              color={modernColors.onSurfaceVariant} 
            />
            <Text style={styles.emptyTitle}>No cost data</Text>
            <Text style={styles.emptySubtitle}>Add some journal entries to see cost breakdown</Text>
          </View>
        </Card.Content>
      </Card>
    );
  }

  const chartConfig = {
    backgroundColor: modernColors.surface,
    backgroundGradientFrom: modernColors.surface,
    backgroundGradientTo: modernColors.surface,
    color: (opacity = 1) => `rgba(99, 102, 241, ${opacity})`,
    strokeWidth: 3,
    barPercentage: 0.7,
    useShadowColorFromDataset: true,
  };

  const totalValue = safeMaterials.value + safeOverhead.value + safeLabor.value;

  const LegendItem = ({ color, category, value, percentage, icon }: any) => (
    <View style={styles.legendItem}>
      <View style={styles.legendLeft}>
        <LinearGradient
          colors={[color, `${color}80`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.legendColor}
        >
          <MaterialCommunityIcons name={icon} size={16} color="#FFFFFF" />
        </LinearGradient>
        <View style={styles.legendText}>
          <Text style={styles.legendCategory}>{category}</Text>
          <Text style={styles.legendPercentage}>{(percentage || 0).toFixed(1)}%</Text>
        </View>
      </View>
      <Text style={styles.legendValue}>₹{(value || 0).toFixed(0)}</Text>
    </View>
  );

  return (
    <Card style={styles.container}>
      <Card.Content style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <MaterialCommunityIcons 
              name="chart-pie" 
              size={24} 
              color={modernColors.primary} 
            />
            <Text style={styles.title}>Cost Breakdown Analysis</Text>
          </View>
          <IconButton
            icon="information-outline"
            size={20}
            iconColor={modernColors.onSurfaceVariant}
            onPress={() => {}}
          />
        </View>

        {/* Chart Section */}
        <View style={styles.chartContainer}>
          {PieChart && chartData && chartData.length > 0 ? (
            <React.Fragment>
              {(() => {
                try {
                  // Validate chartData structure before passing to PieChart
                  const validatedData = chartData.map(item => ({
                    name: String(item.name || 'Unknown'),
                    value: Number(item.value) || 0,
                    color: String(item.color || '#ccc'),
                    legendFontColor: String(item.legendFontColor || '#000'),
                    legendFontSize: Number(item.legendFontSize) || 12
                  })).filter(item => item.value > 0);
                  
                  if (validatedData.length === 0) {
                    throw new Error('No valid data for chart');
                  }
                  
                  return (
                    <PieChart
                      data={validatedData}
                      width={screenWidth - 80}
                      height={200}
                      chartConfig={chartConfig}
                      accessor="value"
                      backgroundColor="transparent"
                      paddingLeft="0"
                      absolute={false}
                      hasLegend={false}
                      style={styles.chart}
                    />
                  );
                } catch (error) {
                  console.error('Chart rendering error:', error);
                  return (
                    <View style={styles.emptyChartContainer}>
                      <MaterialCommunityIcons 
                        name="alert-circle" 
                        size={48} 
                        color={modernColors.error} 
                      />
                      <Text style={styles.emptyChartText}>Chart unavailable</Text>
                    </View>
                  );
                }
              })()} 
            </React.Fragment>
          ) : (
            <View style={styles.emptyChartContainer}>
              <MaterialCommunityIcons 
                name="chart-pie" 
                size={48} 
                color={modernColors.onSurfaceVariant} 
              />
              <Text style={styles.emptyChartText}>
                {PieChart ? 'No chart data' : 'Chart library unavailable'}
              </Text>
            </View>
          )}
          
          {/* Center Label */}
          <View style={styles.centerLabel}>
            <Text style={styles.centerValue}>₹{totalValue.toFixed(0)}</Text>
            <Text style={styles.centerText}>Total Cost</Text>
          </View>
        </View>

        {/* Enhanced Legend */}
        <View style={styles.legendContainer}>
          <LegendItem
            color={modernColors.primary}
            category="Raw Materials"
            value={safeMaterials.value}
            percentage={safeMaterials.percentage}
            icon="package-variant"
          />
          <LegendItem
            color={modernColors.secondary}
            category="Overheads"
            value={safeOverhead.value}
            percentage={safeOverhead.percentage}
            icon="office-building"
          />
          <LegendItem
            color={modernColors.accent}
            category="Labor"
            value={safeLabor.value}
            percentage={safeLabor.percentage}
            icon="account-group"
          />
        </View>

        {/* Summary Stats */}
        <View style={styles.summaryContainer}>
          <LinearGradient
            colors={[modernColors.primaryLight, modernColors.primary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.summaryGradient}
          >
            <View style={styles.summaryContent}>
              <MaterialCommunityIcons 
                name="trending-up" 
                size={20} 
                color="#FFFFFF" 
              />
              <View style={styles.summaryText}>
                <Text style={styles.summaryLabel}>Optimization Tip</Text>
                <Text style={styles.summaryValue}>
                  {safeMaterials.percentage > 50 
                    ? 'Consider bulk purchasing to reduce material costs'
                    : safeOverhead.percentage > 30
                    ? 'Review overhead expenses for potential savings'
                    : 'Your cost distribution looks balanced'}
                </Text>
              </View>
            </View>
          </LinearGradient>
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  content: {
    padding: designTokens.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: designTokens.spacing.lg,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: modernColors.onSurface,
    marginLeft: designTokens.spacing.sm,
  },
  chartContainer: {
    alignItems: 'center',
    marginBottom: designTokens.spacing.lg,
    position: 'relative',
  },
  chart: {
    alignSelf: 'center',
  },
  centerLabel: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -30 }, { translateY: -20 }],
    alignItems: 'center',
  },
  centerValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: modernColors.onSurface,
  },
  centerText: {
    fontSize: 12,
    color: modernColors.onSurfaceVariant,
  },
  legendContainer: {
    marginBottom: designTokens.spacing.lg,
  },
  legendItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: designTokens.spacing.sm,
    paddingHorizontal: designTokens.spacing.sm,
    marginBottom: designTokens.spacing.xs,
    backgroundColor: modernColors.surfaceVariant,
    borderRadius: designTokens.borderRadius.sm,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  legendColor: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: designTokens.spacing.md,
  },
  legendText: {
    flex: 1,
  },
  legendCategory: {
    fontSize: 16,
    fontWeight: '600',
    color: modernColors.onSurface,
  },
  legendPercentage: {
    fontSize: 12,
    color: modernColors.onSurfaceVariant,
    marginTop: 2,
  },
  legendValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: modernColors.onSurface,
  },
  summaryContainer: {
    borderRadius: designTokens.borderRadius.md,
    overflow: 'hidden',
  },
  summaryGradient: {
    borderRadius: designTokens.borderRadius.md,
  },
  summaryContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: designTokens.spacing.md,
  },
  summaryText: {
    marginLeft: designTokens.spacing.sm,
    flex: 1,
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  summaryValue: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
    lineHeight: 16,
  },
  emptyContent: {
    alignItems: 'center',
    padding: designTokens.spacing.xxl,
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
  emptyChartContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 150,
  },
  emptyChartText: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
    marginTop: designTokens.spacing.sm,
  },
});
