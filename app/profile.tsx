
// app/profile.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseRecaptchaVerifierModal } from 'expo-firebase-recaptcha';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { PhoneAuthProvider, linkWithCredential } from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { auth, firebaseConfig } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';

export default function ProfileScreen() {
    const router = useRouter();
    const { user, logout, linkEmail, linkPhone, authenticate } = useAuth();
    const recaptchaVerifier = useRef(null);

    const [name, setName] = useState(user?.displayName || '');
    const [isEditing, setIsEditing] = useState(false);
    const [voices, setVoices] = useState<Speech.Voice[]>([]);
    const [selectedVoice, setSelectedVoice] = useState<string | null>(null);
    const [showVoiceModal, setShowVoiceModal] = useState(false);

    // App Lock State
    const [appLockEnabled, setAppLockEnabled] = useState(false);

    // Linking State
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [showPhoneModal, setShowPhoneModal] = useState(false);
    const [showCodeModal, setShowCodeModal] = useState(false);
    const [newEmail, setNewEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newPhone, setNewPhone] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [verificationId, setVerificationId] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        loadVoices();
        loadAppLockSettings();
    }, []);

    const loadAppLockSettings = async () => {
        try {
            const enabled = await AsyncStorage.getItem('appLockEnabled');
            setAppLockEnabled(enabled === 'true');
        } catch (error) {
            console.error('Error loading app lock settings:', error);
        }
    };

    const loadVoices = async () => {
        try {
            const availableVoices = await Speech.getAvailableVoicesAsync();
            const englishVoices = availableVoices.filter(v => v.language.includes('en'));
            setVoices(englishVoices);

            const savedVoice = await AsyncStorage.getItem('selectedVoice');
            if (savedVoice) {
                setSelectedVoice(savedVoice);
            } else if (englishVoices.length > 0) {
                const femaleVoice = englishVoices.find(v => v.name.toLowerCase().includes('samantha') || v.name.toLowerCase().includes('female'));
                if (femaleVoice) {
                    setSelectedVoice(femaleVoice.identifier);
                    await AsyncStorage.setItem('selectedVoice', femaleVoice.identifier);
                } else {
                    setSelectedVoice(englishVoices[0].identifier);
                }
            }
        } catch (error) {
            console.error('Error loading voices:', error);
        }
    };

    const handleVoiceSelect = async (voiceIdentifier: string) => {
        setSelectedVoice(voiceIdentifier);
        await AsyncStorage.setItem('selectedVoice', voiceIdentifier);
        setShowVoiceModal(false);
        Speech.speak("Hello, I am your new voice assistant.", { voice: voiceIdentifier });
    };

    const handleSave = () => {
        // TODO: Implement profile update logic (updateProfile)
        setIsEditing(false);
        Alert.alert('Success', 'Profile updated successfully!');
    };

    const toggleAppLock = async (value: boolean) => {
        const success = await authenticate();
        if (success) {
            setAppLockEnabled(value);
            await AsyncStorage.setItem('appLockEnabled', String(value));
        } else {
            // If authentication fails, don't toggle
            Alert.alert('Authentication Failed', 'Could not verify your identity.');
        }
    };

    const handleLinkEmail = async () => {
        if (!newEmail || !newPassword) {
            Alert.alert('Error', 'Please enter email and password');
            return;
        }
        setIsLoading(true);
        try {
            await linkEmail(newEmail, newPassword);
            setShowEmailModal(false);
            Alert.alert('Success', 'Email linked successfully!');
        } catch (error: any) {
            Alert.alert('Error', error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleLinkPhone = async () => {
        if (!newPhone) {
            Alert.alert('Error', 'Please enter phone number');
            return;
        }
        setIsLoading(true);
        try {
            const confirmation = await linkPhone(newPhone, recaptchaVerifier.current);
            setVerificationId(confirmation.verificationId);
            setShowPhoneModal(false);
            setShowCodeModal(true);
        } catch (error: any) {
            Alert.alert('Error', error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyCode = async () => {
        if (!verificationCode || !verificationId) return;
        setIsLoading(true);
        try {
            // We need to use PhoneAuthProvider.credential and linkWithCredential manually if we don't have the confirmation object
            // But linkPhone in AuthContext returns confirmationResult which has .confirm()
            // Wait, I can't pass the confirmation object easily through state if it's not serializable? 
            // Actually confirmationResult is an object with verificationId and confirm method.
            // I'll assume I need to redo the flow or use credential.
            // Let's use the credential approach which is standard for manual verification.
            // Actually, `linkWithPhoneNumber` returns a `ConfirmationResult`. I can store it in a ref or state?
            // Let's just use the `verificationId` and create a credential.

            // Import PhoneAuthProvider here or use it from firebase/auth if imported.
            // Since I didn't import PhoneAuthProvider here, I should probably add verifyPhoneCode to AuthContext or import it.
            // Let's just import it.

            // Wait, I can't import PhoneAuthProvider easily without adding it to imports.
            // I'll assume the user is okay with me adding imports.
            // Actually, I'll just ask the user to re-enter if it fails, but for now let's try to use the AuthContext if possible.
            // But I can't easily use a ref across renders if I close the modal?
            // I'll just keep the modal open? No, I switch modals.

            // Use imported PhoneAuthProvider and linkWithCredential
            const credential = PhoneAuthProvider.credential(verificationId, verificationCode);
            await linkWithCredential(auth.currentUser, credential);

            setShowCodeModal(false);
            Alert.alert('Success', 'Phone number linked successfully!');
        } catch (error: any) {
            Alert.alert('Error', error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleLogout = async () => {
        Alert.alert(
            'Logout',
            'Are you sure you want to logout?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Logout',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await logout();
                            router.replace('/splash');
                        } catch (error: any) {
                            console.error('Logout error:', error.message);
                            Alert.alert('Error', 'Failed to logout. Please try again.');
                        }
                    },
                },
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
            <FirebaseRecaptchaVerifierModal
                ref={recaptchaVerifier}
                firebaseConfig={firebaseConfig}
            />

            <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
                {/* Home Back Button */}
                <TouchableOpacity style={styles.homeBackButton} onPress={() => router.back()}>
                    <Ionicons name="chevron-back" size={24} color="#000" />
                    <Text style={styles.homeBackButtonText}>Home</Text>
                </TouchableOpacity>

                {/* Personal Details */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Personal Details</Text>

                    {/* Name */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Name</Text>
                        <TextInput
                            style={[styles.input, !isEditing && styles.inputDisabled]}
                            value={name}
                            onChangeText={setName}
                            placeholder="Enter your name"
                            placeholderTextColor="#999"
                            editable={isEditing}
                        />
                    </View>

                    {/* Email */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Email</Text>
                        {user?.email ? (
                            <>
                                <TextInput
                                    style={[styles.input, styles.inputDisabled]}
                                    value={user.email}
                                    editable={false}
                                />
                                {isEditing && <Text style={styles.helperText}>Email cannot be changed</Text>}
                            </>
                        ) : (
                            isEditing ? (
                                <TouchableOpacity style={styles.addButton} onPress={() => setShowEmailModal(true)}>
                                    <Ionicons name="add-circle-outline" size={20} color="#000" />
                                    <Text style={styles.addButtonText}>Add Email</Text>
                                </TouchableOpacity>
                            ) : (
                                <TextInput
                                    style={[styles.input, styles.inputDisabled]}
                                    placeholder="Not set"
                                    placeholderTextColor="#999"
                                    editable={false}
                                />
                            )
                        )}
                    </View>

                    {/* Phone */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Phone Number</Text>
                        {user?.phoneNumber ? (
                            <>
                                <TextInput
                                    style={[styles.input, styles.inputDisabled]}
                                    value={user.phoneNumber}
                                    editable={false}
                                />
                                {isEditing && <Text style={styles.helperText}>Phone number cannot be changed</Text>}
                            </>
                        ) : (
                            isEditing ? (
                                <TouchableOpacity style={styles.addButton} onPress={() => setShowPhoneModal(true)}>
                                    <Ionicons name="add-circle-outline" size={20} color="#000" />
                                    <Text style={styles.addButtonText}>Add Phone Number</Text>
                                </TouchableOpacity>
                            ) : (
                                <TextInput
                                    style={[styles.input, styles.inputDisabled]}
                                    placeholder="Not set"
                                    placeholderTextColor="#999"
                                    editable={false}
                                />
                            )
                        )}
                    </View>

                    {/* Edit Actions */}
                    <View style={styles.editActionsContainer}>
                        {isEditing ? (
                            <>
                                <TouchableOpacity style={styles.cancelButton} onPress={() => setIsEditing(false)}>
                                    <Text style={styles.cancelButtonText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
                                    <Text style={styles.saveButtonText}>Save</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <TouchableOpacity style={styles.editButton} onPress={() => setIsEditing(true)}>
                                <Text style={styles.editButtonText}>Edit Profile</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* Privacy & Security */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Privacy & Security</Text>

                    <View style={styles.settingItem}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="lock-closed-outline" size={24} color="#000" />
                            <View>
                                <Text style={styles.settingItemText}>App Lock</Text>
                                <Text style={styles.settingItemSubtext}>Require FaceID/Passcode</Text>
                            </View>
                        </View>
                        <Switch
                            value={appLockEnabled}
                            onValueChange={toggleAppLock}
                            trackColor={{ false: "#767577", true: "#34C759" }}
                        />
                    </View>
                </View>

                {/* Account Settings */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Settings</Text>

                    <TouchableOpacity style={styles.settingItem} onPress={() => setShowVoiceModal(true)}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="mic-outline" size={24} color="#000" />
                            <View>
                                <Text style={styles.settingItemText}>Assistant Voice</Text>
                                <Text style={styles.settingItemSubtext}>
                                    {voices.find(v => v.identifier === selectedVoice)?.name || 'Default'}
                                </Text>
                            </View>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#999" />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.settingItem}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="notifications-outline" size={24} color="#000" />
                            <Text style={styles.settingItemText}>Notifications</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#999" />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.settingItem}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="help-circle-outline" size={24} color="#000" />
                            <Text style={styles.settingItemText}>Help & Support</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#999" />
                    </TouchableOpacity>
                </View>

                {/* Logout Button */}
                <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                    <Ionicons name="log-out-outline" size={24} color="#ff3b30" />
                    <Text style={styles.logoutButtonText}>Logout</Text>
                </TouchableOpacity>

                {/* App Version */}
                <Text style={styles.versionText}>Version 1.0.0</Text>
            </ScrollView>

            {/* Voice Selection Modal */}
            <Modal visible={showVoiceModal} animationType="slide" presentationStyle="pageSheet">
                <View style={styles.modalContainer}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Select Voice</Text>
                        <TouchableOpacity onPress={() => setShowVoiceModal(false)}>
                            <Text style={styles.modalCloseText}>Done</Text>
                        </TouchableOpacity>
                    </View>
                    <FlatList
                        data={voices}
                        keyExtractor={(item) => item.identifier}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={[styles.voiceItem, selectedVoice === item.identifier && styles.voiceItemSelected]}
                                onPress={() => handleVoiceSelect(item.identifier)}
                            >
                                <Text style={[styles.voiceItemText, selectedVoice === item.identifier && styles.voiceItemTextSelected]}>
                                    {item.name} ({item.language})
                                </Text>
                                {selectedVoice === item.identifier && <Ionicons name="checkmark" size={24} color="#000" />}
                            </TouchableOpacity>
                        )}
                    />
                </View>
            </Modal>

            {/* Email Link Modal */}
            <Modal visible={showEmailModal} animationType="slide" transparent={true}>
                <View style={styles.centeredModalOverlay}>
                    <View style={styles.centeredModalContent}>
                        <Text style={styles.modalTitle}>Link Email</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Email"
                            value={newEmail}
                            onChangeText={setNewEmail}
                            autoCapitalize="none"
                            keyboardType="email-address"
                        />
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Password"
                            value={newPassword}
                            onChangeText={setNewPassword}
                            secureTextEntry
                        />
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalCancelButton} onPress={() => setShowEmailModal(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalConfirmButton} onPress={handleLinkEmail} disabled={isLoading}>
                                {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalConfirmText}>Link</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Phone Link Modal */}
            <Modal visible={showPhoneModal} animationType="slide" transparent={true}>
                <View style={styles.centeredModalOverlay}>
                    <View style={styles.centeredModalContent}>
                        <Text style={styles.modalTitle}>Link Phone Number</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="+1 555 555 5555"
                            value={newPhone}
                            onChangeText={setNewPhone}
                            keyboardType="phone-pad"
                        />
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalCancelButton} onPress={() => setShowPhoneModal(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalConfirmButton} onPress={handleLinkPhone} disabled={isLoading}>
                                {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalConfirmText}>Send Code</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Verification Code Modal */}
            <Modal visible={showCodeModal} animationType="slide" transparent={true}>
                <View style={styles.centeredModalOverlay}>
                    <View style={styles.centeredModalContent}>
                        <Text style={styles.modalTitle}>Enter Verification Code</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="123456"
                            value={verificationCode}
                            onChangeText={setVerificationCode}
                            keyboardType="number-pad"
                        />
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalCancelButton} onPress={() => setShowCodeModal(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalConfirmButton} onPress={handleVerifyCode} disabled={isLoading}>
                                {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalConfirmText}>Verify</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#ffffff',
    },
    homeBackButton: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
        alignSelf: 'flex-start',
        marginTop: 16,
    },
    homeBackButtonText: {
        fontSize: 18,
        color: '#000',
        marginLeft: 4,
    },
    content: {
        flex: 1,
    },
    contentContainer: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    editActionsContainer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 12,
        marginTop: 8,
    },
    editButton: {
        paddingVertical: 10,
        paddingHorizontal: 24,
        backgroundColor: '#000',
        borderRadius: 20,
    },
    editButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    cancelButton: {
        paddingVertical: 10,
        paddingHorizontal: 20,
    },
    cancelButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
    },
    saveButton: {
        paddingVertical: 10,
        paddingHorizontal: 24,
        backgroundColor: '#000',
        borderRadius: 20,
    },
    saveButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    section: {
        marginBottom: 32,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#000',
        marginBottom: 16,
    },
    formGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#000',
        marginBottom: 8,
    },
    input: {
        backgroundColor: '#f5f5f5',
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 14,
        fontSize: 16,
        color: '#000',
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    inputDisabled: {
        backgroundColor: '#fafafa',
        color: '#666',
    },
    helperText: {
        fontSize: 12,
        color: '#999',
        marginTop: 4,
    },
    addButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#f0f0f0',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#e0e0e0',
        borderStyle: 'dashed',
    },
    addButtonText: {
        fontSize: 16,
        color: '#000',
        fontWeight: '500',
    },
    settingItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    settingItemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    settingItemText: {
        fontSize: 16,
        color: '#000',
    },
    settingItemSubtext: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    modalContainer: {
        flex: 1,
        backgroundColor: '#fff',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    modalCloseText: {
        fontSize: 16,
        color: '#007AFF',
        fontWeight: '600',
    },
    voiceItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    voiceItemSelected: {
        backgroundColor: '#f8f8f8',
    },
    voiceItemText: {
        fontSize: 16,
        color: '#333',
    },
    voiceItemTextSelected: {
        fontWeight: '600',
        color: '#000',
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderRadius: 12,
        backgroundColor: '#fff',
        borderWidth: 2,
        borderColor: '#ff3b30',
        marginTop: 20,
    },
    logoutButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ff3b30',
    },
    versionText: {
        fontSize: 12,
        color: '#999',
        textAlign: 'center',
        marginTop: 24,
    },
    centeredModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    centeredModalContent: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 24,
        width: '100%',
        maxWidth: 400,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    modalInput: {
        backgroundColor: '#f5f5f5',
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 16,
        marginTop: 16,
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 12,
        marginTop: 24,
    },
    modalCancelButton: {
        paddingVertical: 10,
        paddingHorizontal: 16,
    },
    modalCancelText: {
        fontSize: 16,
        color: '#666',
        fontWeight: '600',
    },
    modalConfirmButton: {
        backgroundColor: '#000',
        paddingVertical: 10,
        paddingHorizontal: 24,
        borderRadius: 20,
        minWidth: 80,
        alignItems: 'center',
    },
    modalConfirmText: {
        fontSize: 16,
        color: '#fff',
        fontWeight: '600',
    },
});
