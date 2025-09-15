import React, { useEffect, useState } from 'react';
import { View, Alert } from 'react-native';
import { Appbar, Button, TextInput, Switch, List, Snackbar } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { updateUserProfile, logoutUser } from '../db';
import { enablePremiumTestMode, enableFreeTestMode, resetAppData } from '../utils/premium';

export default function Profile() {
  const navigation = useNavigation();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dark, setDark] = useState(false);
  const [snackbar, setSnackbar] = useState({ visible: false, message: '' });

  useEffect(() => {
    (async () => {
      const currentUser = await AsyncStorage.getItem('current_user');
      if (currentUser) {
        const user = JSON.parse(currentUser);
        setName(user.name || '');
        setPhone(user.phone || '');
        setEmail(user.email || '');
      }
      const themePref = await AsyncStorage.getItem('theme_dark');
      setDark(themePref === '1');
    })();
  }, []);

  const save = async () => {
    const currentUser = await AsyncStorage.getItem('current_user');
    if (currentUser && name.trim()) {
      const user = JSON.parse(currentUser);
      await updateUserProfile(user.id, name.trim(), phone.trim());
      user.name = name.trim();
      user.phone = phone.trim();
      await AsyncStorage.setItem('current_user', JSON.stringify(user));
      await AsyncStorage.setItem('theme_dark', dark ? '1' : '0');
      setSnackbar({ visible: true, message: 'Profile updated' });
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
            // Clear user session data
            await AsyncStorage.removeItem('current_user');
            await AsyncStorage.removeItem('theme_dark');
            await logoutUser();
            // Navigate to login screen
            (navigation as any).reset({
              index: 0,
              routes: [{ name: 'Login' }],
            });
          }
        }
      ]
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Profile" />
      </Appbar.Header>
      <View style={{ padding: 16 }}>
        <TextInput
          label="Your name"
          value={name}
          onChangeText={setName}
          style={{ marginBottom: 12 }}
        />
        <TextInput
          label="Email"
          value={email}
          editable={false}
          style={{ marginBottom: 12 }}
        />
        <TextInput
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          style={{ marginBottom: 12 }}
        />
        <List.Item
          title="Dark mode"
          right={() => <Switch value={dark} onValueChange={setDark} />}
        />
        <Button
          mode="contained"
          onPress={save}
          disabled={!name.trim()}
        >
          Save
        </Button>
        <Button
          mode="contained-tonal"
          onPress={logout}
          buttonColor="#D32F2F"
          textColor="white"
          style={{ marginTop: 16 }}
        >
          Logout
        </Button>

        {/* DEVELOPMENT TEST MODE BUTTONS - Render only in dev builds */}
        {__DEV__ && (
          <View style={{ marginTop: 32, padding: 16, backgroundColor: '#fff3e0', borderRadius: 8 }}>
            <Button
              mode="outlined"
              onPress={async () => {
                await enablePremiumTestMode();
                Alert.alert('✅ Premium Mode Enabled', 'Restart the app to see changes');
              }}
              textColor="#FF9800"
              style={{ marginBottom: 8 }}
              testID="btn-enable-premium-test-mode"
            >
              🔧 Enable Premium Test Mode
            </Button>
            <Button
              mode="outlined"
              onPress={async () => {
                await enableFreeTestMode();
                Alert.alert('🆓 Free Mode Enabled', 'Restart the app to see changes');
              }}
              textColor="#1976d2"
              style={{ marginBottom: 8 }}
              testID="btn-enable-free-test-mode"
            >
              🔧 Enable Free Test Mode
            </Button>
            <Button
              mode="outlined"
              onPress={async () => {
                Alert.alert(
                  '⚠️ Reset All Data',
                  'This will permanently delete ALL your data including:\n\n• All manufacturing journals\n• All materials and products\n• All overhead expenses\n• All user preferences\n\nThis action cannot be undone. Are you sure?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Reset Everything',
                      style: 'destructive',
                      onPress: async () => {
                        await resetAppData();
                        Alert.alert('🔄 Complete Reset', 'All data has been cleared. Please restart the app to see changes.');
                      }
                    }
                  ]
                );
              }}
              textColor="#d32f2f"
              testID="btn-reset-app-data"
            >
              🔧 Reset All Data
            </Button>
          </View>
        )}
      </View>

      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
      >
        {snackbar.message}
      </Snackbar>
    </View>
  );
}
