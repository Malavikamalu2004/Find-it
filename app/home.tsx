// app/home.tsx
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Dimensions, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';

type TabType = 'ai-chat' | 'items' | 'track';

interface Item {
  id: string;
  name: string;
  imageUri: string;
  priority: 'low' | 'medium' | 'high';
  reminderFrequency: string;
  timestamp: Date;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  } | null;
  userId: string;
}

interface NewItemData {
  imageUri: string;
  name: string;
  priority: 'low' | 'medium' | 'high';
  reminderFrequency: string;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  } | null;
}

const { width } = Dimensions.get('window');

// Google Maps API Key
const GOOGLE_MAPS_API_KEY = 'AIzaSyCwPeHey2Vk0aPlX7KE6zzqDYHpjX4spMM';

interface ChatMessage {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('ai-chat');
  const [items, setItems] = useState<Item[]>([]);
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [newItemData, setNewItemData] = useState<NewItemData | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [showChatInput, setShowChatInput] = useState(false);

  // AI Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [voiceTranscript, setVoiceTranscript] = useState('');

  // Animation Refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const voiceButtonAnim = useRef(new Animated.Value(1)).current;
  const plusButtonAnim = useRef(new Animated.Value(1)).current;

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

    // Request permissions
    requestPermissions();
  }, []);

  // Local storage only - no Firestore sync
  // Items are stored in React state and will reset on app restart
  // To enable Firestore sync, see FIRESTORE_QUICK_SETUP.md

  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  // Animate voice button visibility
  useEffect(() => {
    Animated.parallel([
      Animated.timing(voiceButtonAnim, {
        toValue: showChatInput ? 0 : 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(plusButtonAnim, {
        toValue: showChatInput ? 0 : 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [showChatInput]);

  const requestPermissions = async () => {
    // Request camera permission
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    if (cameraStatus !== 'granted') {
      Alert.alert('Permission Required', 'Camera permission is required to add items.');
    }

    // Request location permission
    const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();
    if (locationStatus !== 'granted') {
      Alert.alert('Permission Required', 'Location permission is required to track item locations.');
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/splash');
    } catch (error: any) {
      console.error('Logout error:', error.message);
    }
  };

  const handleProfilePress = () => {
    router.push('/profile');
  };

  const getCurrentDate = () => {
    const date = new Date();
    const day = date.getDate();
    const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
    const month = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    return { day, weekday, month };
  };

  const handleAddItemPress = async () => {
    try {
      // Launch camera
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        // Get current location
        let locationData = null;
        try {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });

          const address = await Location.reverseGeocodeAsync({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });

          const addressStr = address[0]
            ? [address[0].street, address[0].city, address[0].region, address[0].country]
              .filter(Boolean)
              .join(', ')
            : 'Address not available';

          locationData = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            address: addressStr,
          };

          console.log('Location data:', locationData);
        } catch (error) {
          console.log('Location error:', error);
          Alert.alert('Location Error', 'Could not get your current location. Item will be saved without location.');
        }

        setNewItemData({
          imageUri: result.assets[0].uri,
          name: '',
          priority: 'medium',
          reminderFrequency: 'daily',
          location: locationData,
        });
        setShowAddItemForm(true);
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Error', 'Failed to open camera. Please try again.');
    }
  };

  const handleSaveItem = () => {
    if (!newItemData || !user) return;

    if (!newItemData.name.trim()) {
      Alert.alert('Error', 'Please enter an item name');
      return;
    }

    // Save locally (no Firestore)
    const newItem: Item = {
      id: Date.now().toString(),
      name: newItemData.name.trim(),
      imageUri: newItemData.imageUri,
      priority: newItemData.priority,
      reminderFrequency: newItemData.reminderFrequency,
      timestamp: new Date(),
      location: newItemData.location,
      userId: user.uid,
    };

    // Add to local state
    setItems([newItem, ...items]);

    // Reset form
    setNewItemData(null);
    setShowAddItemForm(false);
    Alert.alert('Success', 'Item added successfully!');
  };

  const handleCancelAddItem = () => {
    setNewItemData(null);
    setShowAddItemForm(false);
  };

  const handleTrackItem = (itemId: string) => {
    Alert.alert('Track Item', 'Track functionality coming soon!');
  };

  const handleLogItem = (itemId: string) => {
    Alert.alert('Log Item', 'Log functionality coming soon!');
  };

  const toggleRecording = () => {
    setIsRecording(!isRecording);
  };

  const { day, weekday, month } = getCurrentDate();

  const renderItemsTab = () => {
    if (showAddItemForm && newItemData) {
      return (
        <ScrollView style={styles.formContainer}>
          {/* Item Image */}
          <View style={styles.imagePreviewContainer}>
            <Image source={{ uri: newItemData.imageUri }} style={styles.imagePreview} contentFit="cover" />
          </View>

          {/* Item Name */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Item Name</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Enter item name"
              placeholderTextColor="#999"
              value={newItemData.name}
              onChangeText={(text) => setNewItemData({ ...newItemData, name: text })}
            />
          </View>

          {/* Priority */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Priority</Text>
            <View style={styles.priorityContainer}>
              {(['low', 'medium', 'high'] as const).map((priority) => (
                <TouchableOpacity
                  key={priority}
                  style={[
                    styles.priorityButton,
                    newItemData.priority === priority && styles.priorityButtonActive,
                  ]}
                  onPress={() => setNewItemData({ ...newItemData, priority })}
                >
                  <Text
                    style={[
                      styles.priorityButtonText,
                      newItemData.priority === priority && styles.priorityButtonTextActive,
                    ]}
                  >
                    {priority.charAt(0).toUpperCase() + priority.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Reminder Frequency */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Reminder Frequency</Text>
            <View style={styles.reminderContainer}>
              {['hourly', 'daily', 'weekly'].map((frequency) => (
                <TouchableOpacity
                  key={frequency}
                  style={[
                    styles.reminderButton,
                    newItemData.reminderFrequency === frequency && styles.reminderButtonActive,
                  ]}
                  onPress={() => setNewItemData({ ...newItemData, reminderFrequency: frequency })}
                >
                  <Text
                    style={[
                      styles.reminderButtonText,
                      newItemData.reminderFrequency === frequency && styles.reminderButtonTextActive,
                    ]}
                  >
                    {frequency.charAt(0).toUpperCase() + frequency.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Timestamp */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Timestamp</Text>
            <Text style={styles.timestampText}>{new Date().toLocaleString()}</Text>
          </View>

          {/* Location */}
          {newItemData.location ? (
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Location</Text>
              <View style={styles.locationContainer}>
                <Image
                  source={{
                    uri: `https://maps.googleapis.com/maps/api/staticmap?center=${newItemData.location.latitude},${newItemData.location.longitude}&zoom=15&size=600x300&maptype=roadmap&markers=color:red%7C${newItemData.location.latitude},${newItemData.location.longitude}&key=${GOOGLE_MAPS_API_KEY}`,
                  }}
                  style={styles.mapPreview}
                  contentFit="cover"
                  cachePolicy="none"
                />
                {newItemData.location.address && (
                  <Text style={styles.addressText}>{newItemData.location.address}</Text>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Location</Text>
              <Text style={styles.addressText}>Location not available</Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.formActions}>
            <TouchableOpacity style={styles.cancelButton} onPress={handleCancelAddItem}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveButton} onPress={handleSaveItem}>
              <Text style={styles.saveButtonText}>Add Item</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      );
    }

    return (
      <View style={styles.itemsContainer}>
        {items.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <View style={styles.emptyCard}>
              <Ionicons name="cube-outline" size={48} color="#999" />
              <Text style={styles.emptyTitle}>No Items Yet</Text>
              <Text style={styles.emptySubtitle}>
                Add your first item to start tracking your belongings
              </Text>
              <TouchableOpacity style={styles.addItemButton} onPress={handleAddItemPress}>
                <Text style={styles.addItemButtonText}>Add Item</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <ScrollView style={styles.itemsList} contentContainerStyle={styles.itemsListContent}>
            <Text style={styles.itemsTitle}>Items</Text>
            <View style={styles.itemsGrid}>
              {items.map((item) => {
                const getPriorityStyle = () => {
                  switch (item.priority) {
                    case 'low':
                      return styles.priorityLow;
                    case 'medium':
                      return styles.priorityMedium;
                    case 'high':
                      return styles.priorityHigh;
                    default:
                      return styles.priorityMedium;
                  }
                };

                return (
                  <View key={item.id} style={styles.itemCard}>
                    <Image source={{ uri: item.imageUri }} style={styles.itemImage} contentFit="cover" />
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                      <View style={styles.itemMeta}>
                        <View style={[styles.priorityBadge, getPriorityStyle()]}>
                          <Text style={styles.priorityBadgeText}>{item.priority}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}

        {/* Floating Add Button (shown when items exist) */}
        {items.length > 0 && (
          <TouchableOpacity style={styles.floatingAddButton} onPress={handleAddItemPress}>
            <Ionicons name="add" size={32} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderAIChatTab = () => {
    const handleSendMessage = () => {
      if (!inputText.trim()) return;

      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        text: inputText.trim(),
        isUser: true,
        timestamp: new Date(),
      };

      setChatMessages([...chatMessages, userMessage]);
      setInputText('');
      Keyboard.dismiss();

      // Simulate AI response (replace with actual AI integration later)
      setTimeout(() => {
        const aiMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          text: "I'm here to help you find your items! Ask me anything about your tracked belongings.",
          isUser: false,
          timestamp: new Date(),
        };
        setChatMessages(prev => [...prev, aiMessage]);
      }, 1000);
    };

    const handleVoicePress = () => {
      if (!isRecording) {
        // Start recording
        setIsRecording(true);
        setVoiceTranscript('Listening...');

        // Simulate voice recognition (replace with actual voice recognition later)
        setTimeout(() => {
          setVoiceTranscript('Processing your voice...');
        }, 2000);

        setTimeout(() => {
          // This will be replaced with actual voice recognition
          setIsRecording(false);
          setVoiceTranscript('');
        }, 4000);
      } else {
        // Stop recording
        setIsRecording(false);
        setVoiceTranscript('');
      }
    };

    const handlePlusPress = () => {
      setShowChatInput(true);
    };

    const handleCloseInput = () => {
      setShowChatInput(false);
      setInputText('');
    };

    return (
      <KeyboardAvoidingView
        style={styles.aiChatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={100}
      >
        {/* Chat Messages */}
        <ScrollView
          style={styles.chatMessagesContainer}
          contentContainerStyle={styles.chatMessagesContent}
          keyboardShouldPersistTaps="handled"
        >
          {chatMessages.length === 0 && !voiceTranscript ? (
            <View style={styles.chatEmptyState}>
              <Text style={styles.chatEmptyTitle}>Voice Assistant</Text>
              <Text style={styles.chatEmptySubtitle}>
                Tap the microphone to ask about your items
              </Text>
            </View>
          ) : voiceTranscript ? (
            <View style={styles.chatEmptyState}>
              <Text style={styles.voiceTranscriptText}>{voiceTranscript}</Text>
            </View>
          ) : (
            chatMessages.map((message) => (
              <View
                key={message.id}
                style={[
                  styles.messageBubble,
                  message.isUser ? styles.userMessage : styles.aiMessage,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    message.isUser ? styles.userMessageText : styles.aiMessageText,
                  ]}
                >
                  {message.text}
                </Text>
              </View>
            ))
          )}
        </ScrollView>

        {/* Bottom Action Buttons */}
        <View style={styles.bottomActionButtons}>
          {/* Plus Button - Left side */}
          <Animated.View
            style={[
              styles.plusButtonWrapper,
              {
                opacity: plusButtonAnim,
                transform: [{ scale: plusButtonAnim }]
              }
            ]}
          >
            <TouchableOpacity
              style={styles.floatingPlusButton}
              onPress={handlePlusPress}
            >
              <Ionicons name="add" size={28} color="#fff" />
            </TouchableOpacity>
          </Animated.View>

          {/* Voice Button - Center */}
          <Animated.View
            style={[
              styles.voiceButtonWrapper,
              {
                opacity: voiceButtonAnim,
                transform: [
                  { scale: voiceButtonAnim },
                  { scale: isRecording ? pulseAnim : 1 }
                ]
              }
            ]}
          >
            <TouchableOpacity
              style={[styles.voiceButton, isRecording && styles.voiceButtonActive]}
              onPress={handleVoicePress}
            >
              <Ionicons
                name={isRecording ? "stop-circle" : "mic"}
                size={28}
                color="#000"
              />
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* Input Area - Only show when plus button is pressed */}
        {showChatInput && (
          <Animated.View
            style={[
              styles.chatInputContainer,
              {
                opacity: voiceButtonAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0]
                })
              }
            ]}
          >
            <View style={styles.chatInputWrapper}>
              <TouchableOpacity style={styles.chatIconButton} onPress={handleCloseInput}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>

              <TextInput
                style={styles.chatInput}
                placeholder="Ask anything..."
                placeholderTextColor="#999"
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSendMessage}
                returnKeyType="send"
                multiline
                autoFocus
              />

              <TouchableOpacity
                style={styles.chatSendButton}
                onPress={handleSendMessage}
                disabled={!inputText.trim()}
              >
                <Ionicons
                  name="send"
                  size={20}
                  color="#fff"
                />
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}


      </KeyboardAvoidingView>
    );
  };

  const renderTrackTab = () => {
    return (
      <View style={styles.trackContainer}>
        {items.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <View style={styles.emptyCard}>
              <Ionicons name="navigate-outline" size={48} color="#999" />
              <Text style={styles.emptyTitle}>No Items to Track</Text>
              <Text style={styles.emptySubtitle}>
                Add items first to start tracking them
              </Text>
            </View>
          </View>
        ) : (
          <ScrollView style={styles.trackList} contentContainerStyle={styles.trackListContent}>
            <Text style={styles.trackTitle}>Track Items</Text>
            {items.map((item) => (
              <View key={item.id} style={styles.trackCard}>
                <Image source={{ uri: item.imageUri }} style={styles.trackItemImage} contentFit="cover" />
                <View style={styles.trackItemInfo}>
                  <Text style={styles.trackItemName}>{item.name}</Text>
                  <Text style={styles.trackItemLocation}>
                    {item.location?.address || 'Location not available'}
                  </Text>
                  <View style={styles.trackActions}>
                    <TouchableOpacity
                      style={styles.trackActionButton}
                      onPress={() => handleTrackItem(item.id)}
                    >
                      <Ionicons name="navigate" size={16} color="#fff" />
                      <Text style={styles.trackActionText}>Track</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.logActionButton}
                      onPress={() => handleLogItem(item.id)}
                    >
                      <Ionicons name="create" size={16} color="#000" />
                      <Text style={styles.logActionText}>Log</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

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
          <TouchableOpacity style={styles.avatar} onPress={handleProfilePress}>
            <Ionicons name="person" size={24} color="#666" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {activeTab === 'ai-chat' && renderAIChatTab()}
        {activeTab === 'items' && renderItemsTab()}
        {activeTab === 'track' && renderTrackTab()}
      </Animated.View>

      {/* Floating Bottom Navigation */}
      <View style={styles.navContainer}>
        <View style={styles.bottomNav}>
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('ai-chat')}
          >
            <View style={[styles.navIconContainer, activeTab === 'ai-chat' && styles.navIconActive]}>
              <Ionicons
                name={activeTab === 'ai-chat' ? 'mic' : 'mic-outline'}
                size={24}
                color={activeTab === 'ai-chat' ? '#fff' : '#000'}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('items')}
          >
            <View style={[styles.navIconContainer, activeTab === 'items' && styles.navIconActive]}>
              <Ionicons
                name={activeTab === 'items' ? 'grid' : 'grid-outline'}
                size={24}
                color={activeTab === 'items' ? '#fff' : '#000'}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('track')}
          >
            <View style={[styles.navIconContainer, activeTab === 'track' && styles.navIconActive]}>
              <Ionicons
                name={activeTab === 'track' ? 'navigate' : 'navigate-outline'}
                size={24}
                color={activeTab === 'track' ? '#fff' : '#000'}
              />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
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
  content: {
    flex: 1,
    marginBottom: 100,
  },
  navContainer: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  bottomNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#ffffff',
    borderRadius: 50,
    paddingVertical: 12,
    paddingHorizontal: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    width: width * 0.75,
    maxWidth: 350,
    gap: 24,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  navIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  navIconActive: {
    backgroundColor: '#000',
  },
  itemsContainer: {
    flex: 1,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    width: '100%',
    maxWidth: 400,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  addItemButton: {
    backgroundColor: '#000',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  addItemButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  itemsList: {
    flex: 1,
  },
  itemsListContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  itemsTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 20,
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  itemCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  itemImage: {
    width: '100%',
    height: 120,
    backgroundColor: '#f5f5f5',
  },
  itemInfo: {
    padding: 12,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  priorityLow: {
    backgroundColor: '#E8F5E9',
  },
  priorityMedium: {
    backgroundColor: '#FFF3E0',
  },
  priorityHigh: {
    backgroundColor: '#FFEBEE',
  },
  priorityBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666',
  },
  floatingAddButton: {
    position: 'absolute',
    bottom: 20,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  imagePreviewContainer: {
    marginBottom: 24,
    borderRadius: 12,
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: 250,
    backgroundColor: '#f5f5f5',
  },
  formGroup: {
    marginBottom: 24,
  },
  formLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  formInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#000',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  priorityContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  priorityButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  priorityButtonActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },
  priorityButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  priorityButtonTextActive: {
    color: '#fff',
  },
  reminderContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  reminderButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  reminderButtonActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },
  reminderButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  reminderButtonTextActive: {
    color: '#fff',
  },
  timestampText: {
    fontSize: 14,
    color: '#666',
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
  },
  locationContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  mapPreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
  },
  addressText: {
    padding: 12,
    fontSize: 14,
    color: '#666',
    backgroundColor: '#f9f9f9',
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
    marginBottom: 40,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  saveButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#000',
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  aiChatContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  chatMessagesContainer: {
    flex: 1,
  },
  chatMessagesContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 20,
  },
  chatEmptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
    paddingBottom: 200,
  },
  chatEmptyIcon: {
    marginBottom: 20,
  },
  chatEmptyTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 12,
    textAlign: 'center',
  },
  chatEmptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  voiceTranscriptText: {
    fontSize: 20,
    color: '#000',
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 28,
    fontWeight: '500',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    marginBottom: 12,
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#000',
  },
  aiMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#f0f0f0',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userMessageText: {
    color: '#fff',
  },
  aiMessageText: {
    color: '#000',
  },
  chatInputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  chatInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 25,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  chatIconButton: {
    padding: 4,
  },
  chatInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    maxHeight: 100,
    paddingVertical: 4,
  },
  chatSendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomActionButtons: {
    position: 'absolute',
    bottom: 150,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  plusButtonWrapper: {
    position: 'absolute',
    left: 30,
  },
  voiceButtonWrapper: {
    // Center position (default)
  },
  voiceButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#f0f0f0',
  },
  voiceButtonActive: {
    backgroundColor: '#ffebee',
    borderColor: '#ff3b30',
  },
  floatingPlusButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  trackContainer: {
    flex: 1,
  },
  trackList: {
    flex: 1,
  },
  trackListContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  trackTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 20,
  },
  trackCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  trackItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
  },
  trackItemInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  trackItemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  trackItemLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  trackActions: {
    flexDirection: 'row',
    gap: 8,
  },
  trackActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  trackActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  logActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  logActionText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
});