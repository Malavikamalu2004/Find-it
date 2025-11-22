// app/home.tsx
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

export default function HomeScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [itemLocation, setItemLocation] = useState('');

  // Animation Refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/splash');
    } catch (error: any) {
      console.error('Logout error:', error.message);
    }
  };

  const getCurrentDate = () => {
    const date = new Date();
    const day = date.getDate();
    const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
    const month = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    return { day, weekday, month };
  };

  const { day, weekday, month } = getCurrentDate();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.dateContainer}>
              <Text style={styles.dateDay}>{day}</Text>
              <View>
                <Text style={styles.dateWeekday}>{weekday}</Text>
                <Text style={styles.dateMonth}>{month}</Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <TouchableOpacity style={styles.qrButton}>
                <Ionicons name="qr-code-outline" size={24} color="#000" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.avatar} onPress={handleLogout}>
                <Ionicons name="person" size={24} color="#666" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Add Section */}
          <View style={styles.card}>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Add - to never lose</Text>
              <Text style={styles.sectionSubtitle}>Simple one-tap item location</Text>

              <TextInput
                style={styles.input}
                placeholder="e.g, Living Room, Bedroom"
                value={itemLocation}
                onChangeText={setItemLocation}
                placeholderTextColor="#999"
                autoCapitalize="words"
              />

              <TouchableOpacity style={styles.button}>
                <Text style={styles.buttonText}>Add Item</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Log Section */}
          <View style={styles.card}>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Log</Text>
              <Text style={styles.sectionSubtitle}>Log items to update their current location</Text>

              <TouchableOpacity style={styles.button}>
                <Text style={styles.buttonText}>Track</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Track Section */}
          <View style={styles.card}>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Track</Text>
              <Text style={styles.sectionSubtitle}>
                Direct and conversational, reducing anxiety around losing items.
              </Text>

              <TouchableOpacity style={styles.button}>
                <Text style={styles.buttonText}>Track</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 40,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateDay: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#000',
  },
  dateWeekday: {
    fontSize: 16,
    color: '#666',
  },
  dateMonth: {
    fontSize: 16,
    color: '#666',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  qrButton: {
    padding: 4,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  section: {
    marginBottom: 0,
  },
  sectionTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 24,
    lineHeight: 22,
  },
  input: {
    backgroundColor: '#f8f8f8',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    color: '#000',
  },
  button: {
    backgroundColor: '#000',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignSelf: 'flex-start',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});