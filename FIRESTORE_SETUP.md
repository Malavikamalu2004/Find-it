# Firebase Firestore Setup Instructions

## Security Rules

To enable users to save and read their items, you need to set up Firestore security rules in your Firebase Console.

### Steps:

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project: **find-it-2fddf**
3. Click on **Firestore Database** in the left sidebar
4. Click on the **Rules** tab
5. Replace the existing rules with the following:

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    // Items collection - users can only read/write their own items
    match /items/{itemId} {
      allow read: if request.auth != null && resource.data.userId == request.auth.uid;
      allow create: if request.auth != null && request.resource.data.userId == request.auth.uid;
      allow update, delete: if request.auth != null && resource.data.userId == request.auth.uid;
    }
    
    // Deny all other access
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

6. Click **Publish**

## What These Rules Do:

- **Read**: Users can only read items where `userId` matches their authenticated user ID
- **Create**: Users can only create items with their own user ID
- **Update/Delete**: Users can only modify or delete their own items
- **Security**: Prevents users from accessing other users' items

## Database Structure

Each item document in the `items` collection has the following structure:

```typescript
{
  name: string,              // Item name
  imageUri: string,          // Photo URI
  priority: 'low' | 'medium' | 'high',
  reminderFrequency: 'hourly' | 'daily' | 'weekly',
  timestamp: Timestamp,      // When item was created
  location: {
    latitude: number,
    longitude: number,
    address: string
  } | null,
  userId: string            // Owner's user ID
}
```

## Testing

After setting up the rules:
1. Restart your app
2. Add an item using the camera
3. The item should save to Firestore
4. You should see it appear in the Items tab
5. Check Firebase Console → Firestore Database to see the saved data

## Troubleshooting

### Issue: "Saving..." stuck / WebChannel transport errored

**Symptoms:**
- Button shows "Saving..." indefinitely
- Console shows: `WebChannelConnection RPC 'Write' stream transport errored`
- Items don't save to Firestore

**Solutions:**

1. **Check Firestore is enabled:**
   - Go to Firebase Console → Firestore Database
   - Click "Create database" if not already created
   - Choose "Start in test mode" (for development)
   - Select a location (closest to you)

2. **Verify security rules are published:**
   - Go to Firestore Database → Rules tab
   - Make sure the rules from above are published
   - Click "Publish" if needed

3. **Check internet connection:**
   - Firestore requires internet to sync
   - Try on a different network if issues persist

4. **Test mode rules (for development):**
   If you're still having issues, temporarily use test mode rules:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         allow read, write: if request.time < timestamp.date(2025, 12, 31);
       }
     }
   }
   ```
   **⚠️ WARNING:** This allows anyone to read/write. Only use for testing!

5. **Clear app cache:**
   - Stop the development server
   - Run: `rm -rf .expo node_modules/.cache`
   - Restart: `npm start`

### Issue: Items aren't saving

If items aren't saving:
- Check the console for error messages
- Verify you're logged in (user is not null)
- Ensure Firestore is enabled in Firebase Console
- Verify the security rules are published
- Check your internet connection

### Issue: Location not showing on map

If the map doesn't display:
- Verify the Google Maps API key is correct
- Enable "Maps Static API" in Google Cloud Console
- Check console for location permission errors
- Ensure location services are enabled on device
