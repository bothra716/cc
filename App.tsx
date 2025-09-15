import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import JournalScreen from './src/screens/JournalScreen';
import MaterialsScreen from './src/screens/MaterialsScreen';
import ProductsScreen from './src/screens/ProductsScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import Dashboard from './src/screens/Dashboard';
import Profile from './src/screens/Profile';
import ProductDetail from './src/screens/ProductDetail';
import EditProduct from './src/screens/EditProduct';
import OverheadScreen from './src/screens/OverheadScreen';
import LoginScreen from './src/screens/LoginScreen';
import UpgradeScreen from './src/screens/UpgradeScreen';
import MaterialInOutScreen from './src/screens/MaterialInOutScreen';
import JobWorkInOutScreen from './src/screens/JobWorkInOutScreen';
import UnitsScreen from './src/screens/UnitsScreen';
import TestStockScreen from './src/screens/TestStockScreen';
import StockScreen from './src/screens/StockScreen'; // Add this import
import { lightTheme, darkTheme, modernColors, modernDarkColors } from './src/theme';

export type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  Journal: undefined;
  Materials: undefined;
  Products: undefined;
  Reports: undefined;
  Profile: undefined;
  Overhead: undefined;
  Upgrade: undefined;
  MaterialInOut: undefined;
  JobWorkInOut: undefined;
  Units: undefined;
  TestStock: undefined;
  Stock: undefined; // Add this line
  ProductDetail: { productId: number; productName: string };
  EditProduct: { productId: number; productName: string };
  EditJournal: { isEditing?: boolean; existingData?: any };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  const [isDark, setIsDark] = React.useState(false);
  const [isLoggedIn, setIsLoggedIn] = React.useState<boolean | null>(null);
  const [initialRoute, setInitialRoute] = React.useState<'Login' | 'Dashboard'>('Login');

  React.useEffect(() => {
    (async () => {
      const pref = await AsyncStorage.getItem('theme_dark');
      setIsDark(pref === '1');
      const currentUser = await AsyncStorage.getItem('current_user');
      const loggedIn = !!currentUser;
      setIsLoggedIn(loggedIn);
      setInitialRoute(loggedIn ? 'Dashboard' : 'Login');
    })();
  }, []);

  // Don't render anything until we check login status
  if (initialRoute === null) return null;

  return (
    <SafeAreaProvider>
      <PaperProvider theme={isDark ? darkTheme as any : lightTheme as any}>
        <NavigationContainer>
          <Stack.Navigator 
            initialRouteName={initialRoute}
            screenOptions={{
              headerStyle: {
                backgroundColor: isDark ? modernDarkColors.surface : modernColors.surface,
              },
              headerTintColor: isDark ? modernDarkColors.onSurface : modernColors.onSurface,
              headerTitleStyle: {
                fontWeight: '600',
                fontSize: 18,
              },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen 
              name="Login" 
              component={LoginScreen} 
              options={{ headerShown: false }} 
            />
            <Stack.Screen 
              name="Dashboard" 
              component={Dashboard} 
              options={{ 
                headerShown: false,
                title: 'Dashboard'
              }} 
            />
            <Stack.Screen
              name="Journal"
              component={JournalScreen}
              options={({ navigation }) => ({
                title: 'Manufacturing Journal',
                headerRight: () => (
                  <View style={{ flexDirection: 'row', marginRight: -8 }}>
                    <IconButton
                      icon="package-variant"
                      size={24}
                      onPress={() => navigation.navigate('Materials')}
                    />
                    <IconButton
                      icon="factory"
                      size={24}
                      onPress={() => navigation.navigate('Products')}
                    />
                    <IconButton
                      icon="chart-line"
                      size={24}
                      onPress={() => navigation.navigate('Reports')}
                    />
                  </View>
                ),
              })}
            />
            <Stack.Screen
              name="Materials"
              component={MaterialsScreen}
              options={({ navigation }) => ({
                title: 'Raw Materials',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="Products"
              component={ProductsScreen}
              options={({ navigation }) => ({
                title: 'Finished Products',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
            <Stack.Screen 
              name="ProductDetail" 
              component={ProductDetail} 
              options={{ 
                title: 'Product Details',
              }} 
            />
            <Stack.Screen 
              name="EditProduct" 
              component={EditProduct} 
              options={{ 
                title: 'Edit Product',
              }} 
            />
            <Stack.Screen
              name="Reports"
              component={ReportsScreen}
              options={({ navigation }) => ({
                title: 'Reports & Analytics',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
            <Stack.Screen 
              name="Profile" 
              component={Profile} 
              options={{ 
                title: 'Profile Settings',
              }} 
            />
            <Stack.Screen 
              name="Overhead" 
              component={OverheadScreen} 
              options={{ 
                title: 'Overhead Expenses',
              }} 
            />
            <Stack.Screen 
              name="Upgrade" 
              component={UpgradeScreen} 
              options={{ 
                title: 'Upgrade to Premium',
              }} 
            />
            <Stack.Screen
              name="MaterialInOut"
              component={MaterialInOutScreen}
              options={({ navigation }) => ({
                title: 'Items In/Out',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="JobWorkInOut"
              component={JobWorkInOutScreen}
              options={({ navigation }) => ({
                title: 'Job Work In/Out',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="Units"
              component={UnitsScreen}
              options={({ navigation }) => ({
                title: 'Units Management',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="TestStock"
              component={TestStockScreen}
              options={({ navigation }) => ({
                title: 'Stock Test',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="Stock"
              component={StockScreen}
              options={({ navigation }) => ({
                title: 'Stock Management',
                headerRight: () => (
                  <IconButton
                    icon="home"
                    size={24}
                    onPress={() => navigation.navigate('Dashboard')}
                  />
                ),
              })}
            />
          </Stack.Navigator>
        </NavigationContainer>
        <StatusBar style={isDark ? "light" : "dark"} />
      </PaperProvider>
    </SafeAreaProvider>
  );
}