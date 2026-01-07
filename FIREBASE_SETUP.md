# Firebase Setup Guide for CubCare

This document provides instructions for setting up Firebase for the CubCare project.

## Required Firebase Services

1. **Authentication**
   - Email/Password sign-in method must be enabled
   - Authorized domains must include `localhost` and `127.0.0.1`

2. **Firestore Database**
   - Create a Firestore database
   - Use security rules provided below

3. **Storage** (Optional)
   - Create a Storage bucket
   - Use security rules provided below

## Security Rules

### Firestore Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection - users can read/write their own data
    match /users/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Messages collection - users can read/write their own messages
    match /messages/{messageId} {
      allow read: if request.auth != null && resource.data.userId == request.auth.uid;
      allow create: if request.auth != null && request.resource.data.userId == request.auth.uid;
    }
    
    // Default deny all other access
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### Storage Security Rules

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // User uploads - users can upload/read their own files
    match /users/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Public read, authenticated write for product images
    match /products/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    
    // Default deny
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Environment Variables

1. Copy `.env.example` to `.env.local` in the `client/` directory:
   ```bash
   cd client
   cp .env.example .env.local
   ```

2. Fill in your Firebase credentials from the Firebase Console:
   - Go to Firebase Console → Project Settings → General
   - Scroll down to "Your apps" section
   - Copy the config values to `.env.local`

3. Required environment variables:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_MEASUREMENT_ID` (optional)

## Firebase Console Setup Steps

### 1. Enable Authentication
1. Go to Firebase Console → Authentication
2. Click "Get started" if not already enabled
3. Go to "Sign-in method" tab
4. Enable "Email/Password" provider
5. Click "Save"

### 2. Add Authorized Domains
1. Go to Authentication → Settings → Authorized domains
2. Click "Add domain"
3. Add: `localhost`
4. Add: `127.0.0.1`
5. Add your production domain when ready

### 3. Create Firestore Database
1. Go to Firebase Console → Firestore Database
2. Click "Create database"
3. Choose "Start in test mode" (then update rules using the rules above)
4. Choose a location (e.g., `us-central1`)
5. Click "Enable"

### 4. Create Storage Bucket (Optional)
1. Go to Firebase Console → Storage
2. Click "Get started"
3. Start in test mode (then update rules using the rules above)
4. Choose a location matching Firestore location
5. Click "Done"

### 5. Update Security Rules
1. Copy the Firestore rules above
2. Go to Firestore Database → Rules
3. Paste and publish
4. Copy the Storage rules above
5. Go to Storage → Rules
6. Paste and publish

## Testing

After setup, test the following:

1. **Signup**
   - Create a new account
   - Verify user is created in Authentication
   - Verify user data is saved to Firestore

2. **Login**
   - Sign in with created account
   - Verify session persists on page refresh

3. **Profile Update**
   - Update profile in My Account
   - Verify data saves to Firestore

4. **Check Console**
   - No Firebase errors should appear
   - All operations should succeed

## Troubleshooting

### "Permission denied" errors
- Check Firestore/Storage security rules
- Ensure user is authenticated
- Verify rules allow the operation

### "Configuration not found" errors
- Verify Email/Password is enabled in Authentication
- Check authorized domains include localhost
- Restart dev server after .env changes

### "Failed to fetch" errors
- Check network connection
- Verify Firebase services are enabled
- Check browser console for CORS errors

### User data not persisting
- Check Firestore rules allow write
- Verify Firestore database exists
- Check browser console for errors

