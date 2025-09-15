import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Dimensions } from 'react-native';
import { Button, TextInput, Snackbar, Text, Card, IconButton, Divider } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { loginUser, registerUser, User } from '../db';
import { modernColors, designTokens, commonStyles } from '../theme';
import { LinearGradient } from 'expo-linear-gradient';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface Props {
  navigation: any;
}

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [snackbar, setSnackbar] = useState({ visible: false, message: '' });

  const showSnackbar = (message: string) => {
    setSnackbar({ visible: true, message });
  };

  const handleLogin = async () => {
    if (!email || !password) {
      showSnackbar('Email and password are required');
      return;
    }
    setLoading(true);
    try {
      const user = await loginUser(email, password);
      if (user) {
        await AsyncStorage.setItem('current_user', JSON.stringify(user));
        await AsyncStorage.setItem('user_name', user.name);
        navigation.reset({ index: 0, routes: [{ name: 'Dashboard' }] });
      } else {
        showSnackbar('Invalid credentials');
      }
    } catch (e) {
      console.error('Login error:', e);
      showSnackbar('Login failed');
    }
    setLoading(false);
  };

  const handleRegister = async () => {
    if (!email || !password || !name) {
      showSnackbar('Email, password, and name are required');
      return;
    }
    if (!isValidEmail(email)) {
      showSnackbar('Invalid email format');
      return;
    }
    setLoading(true);
    try {
      const user = await registerUser(email, phone, password, name);
      await AsyncStorage.setItem('current_user', JSON.stringify(user));
      await AsyncStorage.setItem('user_name', user.name);
      setLoading(false);
      navigation.reset({ index: 0, routes: [{ name: 'Dashboard' }] });
    } catch (e) {
      console.error('Register error:', e);
      showSnackbar((e as Error).message || 'Registration failed');
    }
    setLoading(false);
  };

  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const toggleMode = () => {
    setIsRegister(!isRegister);
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient
        colors={[modernColors.primary, modernColors.primaryDark, modernColors.secondary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.backgroundGradient}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section */}
          <View style={styles.headerSection}>
            <View style={styles.logoContainer}>
              <MaterialCommunityIcons 
                name="calculator-variant" 
                size={64} 
                color="#FFFFFF" 
              />
            </View>
            <Text style={styles.appTitle}>CostCalc</Text>
            <Text style={styles.appSubtitle}>
              Optimize your manufacturing costs with precision
            </Text>
          </View>

          {/* Form Section */}
          <Card style={styles.formCard}>
            <Card.Content style={styles.formContent}>
              {/* Mode Toggle */}
              <View style={styles.modeToggle}>
                <Button
                  mode={!isRegister ? 'contained' : 'outlined'}
                  onPress={() => setIsRegister(false)}
                  style={[styles.toggleButton, !isRegister && styles.activeToggle]}
                  labelStyle={styles.toggleLabel}
                >
                  Login
                </Button>
                <Button
                  mode={isRegister ? 'contained' : 'outlined'}
                  onPress={() => setIsRegister(true)}
                  style={[styles.toggleButton, isRegister && styles.activeToggle]}
                  labelStyle={styles.toggleLabel}
                >
                  Register
                </Button>
              </View>

              <Divider style={styles.divider} />

              {/* Form Fields */}
              <View style={styles.formFields}>
                {isRegister && (
                  <>
                    <TextInput
                      label="Full Name"
                      value={name}
                      onChangeText={setName}
                      mode="outlined"
                      style={styles.input}
                      left={<TextInput.Icon icon="account" />}
                      outlineColor={modernColors.outline}
                      activeOutlineColor={modernColors.primary}
                    />
                    <TextInput
                      label="Phone Number (Optional)"
                      value={phone}
                      onChangeText={setPhone}
                      mode="outlined"
                      keyboardType="phone-pad"
                      style={styles.input}
                      left={<TextInput.Icon icon="phone" />}
                      outlineColor={modernColors.outline}
                      activeOutlineColor={modernColors.primary}
                    />
                  </>
                )}
                
                <TextInput
                  label="Email Address"
                  value={email}
                  onChangeText={setEmail}
                  mode="outlined"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={styles.input}
                  left={<TextInput.Icon icon="email" />}
                  outlineColor={modernColors.outline}
                  activeOutlineColor={modernColors.primary}
                />
                
                <TextInput
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  mode="outlined"
                  secureTextEntry={!showPassword}
                  style={styles.input}
                  left={<TextInput.Icon icon="lock" />}
                  right={
                    <TextInput.Icon 
                      icon={showPassword ? "eye-off" : "eye"} 
                      onPress={() => setShowPassword(!showPassword)}
                    />
                  }
                  outlineColor={modernColors.outline}
                  activeOutlineColor={modernColors.primary}
                />
              </View>

              {/* Action Button */}
              <Button
                mode="contained"
                onPress={isRegister ? handleRegister : handleLogin}
                loading={loading}
                disabled={loading}
                style={styles.actionButton}
                labelStyle={styles.actionButtonLabel}
                buttonColor={modernColors.primary}
              >
                {isRegister ? 'Create Account' : 'Sign In'}
              </Button>

              {/* Alternative Action */}
              <View style={styles.alternativeAction}>
                <Text style={styles.alternativeText}>
                  {isRegister ? 'Already have an account?' : "Don't have an account?"}
                </Text>
                <Button
                  mode="text"
                  onPress={toggleMode}
                  labelStyle={styles.alternativeButtonLabel}
                >
                  {isRegister ? 'Sign In' : 'Sign Up'}
                </Button>
              </View>
            </Card.Content>
          </Card>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Secure • Reliable • Professional
            </Text>
          </View>
        </ScrollView>
      </LinearGradient>
      
      <Snackbar 
        visible={snackbar.visible} 
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
        style={styles.snackbar}
      >
        {snackbar.message}
      </Snackbar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundGradient: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 52,
    paddingTop: 36,
  },
  logoContainer: {
    width: 100,
    height: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  appTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: designTokens.spacing.sm,
    textAlign: 'center',
  },
  appSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: designTokens.spacing.lg,
  },
  formCard: {
    backgroundColor: modernColors.surface,
    borderRadius: designTokens.borderRadius.xl,
    elevation: designTokens.elevation.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    marginBottom: designTokens.spacing.xl,
  },
  formContent: {
    padding: 36,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: modernColors.surfaceVariant,
    borderRadius: designTokens.borderRadius.md,
    padding: 4,
    marginBottom: designTokens.spacing.lg,
  },
  toggleButton: {
    flex: 1,
    marginHorizontal: 2,
    borderRadius: designTokens.borderRadius.sm,
  },
  activeToggle: {
    backgroundColor: modernColors.primary,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  divider: {
    marginBottom: designTokens.spacing.lg,
    backgroundColor: modernColors.outline,
  },
  formFields: {
    marginBottom: designTokens.spacing.lg,
  },
  input: {
    marginBottom: designTokens.spacing.md,
    backgroundColor: modernColors.surface,
  },
  actionButton: {
    borderRadius: designTokens.borderRadius.md,
    paddingVertical: designTokens.spacing.sm,
    marginBottom: designTokens.spacing.lg,
    elevation: 4,
  },
  actionButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  alternativeAction: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alternativeText: {
    fontSize: 14,
    color: modernColors.onSurfaceVariant,
  },
  alternativeButtonLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: modernColors.primary,
  },
  footer: {
    alignItems: 'center',
    marginTop: designTokens.spacing.lg,
  },
  footerText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
  snackbar: {
    backgroundColor: modernColors.error,
  },
});
