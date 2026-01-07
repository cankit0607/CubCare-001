# Firebase Security Rules - CubCare

## Firestore Security Rules

Copy and paste these rules into Firebase Console → Firestore Database → Rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper function to check if user is admin
    function isAdmin() {
      return request.auth != null && 
             get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }

    // Users collection
    match /users/{userId} {
      // Users can read/write their own document
      allow read, write: if request.auth != null && request.auth.uid == userId;
      // Admins can read/write all user documents
      allow read, write: if isAdmin();
    }

    // Orders collection
    match /orders/{orderId} {
      // Users can read their own orders
      allow read: if request.auth != null && 
                     (resource.data.userId == request.auth.uid || isAdmin());
      // Users can create their own orders
      allow create: if request.auth != null && 
                       request.resource.data.userId == request.auth.uid;
      // Only admins can update orders (status changes)
      allow update: if isAdmin();
    }

    // Messages collection - users can read/write their own messages
    match /messages/{messageId} {
      allow read: if request.auth != null && 
                     (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if request.auth != null && 
                       request.resource.data.userId == request.auth.uid;
    }

    // Products collection - public read, admin write
    match /products/{productId} {
      allow read: if true; // Public read
      allow write: if isAdmin(); // Admin only write
    }

    // Default deny all other access
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

## Storage Security Rules

Copy and paste these rules into Firebase Console → Storage → Rules:

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Helper function to check if user is admin
    function isAdmin() {
      return request.auth != null && 
             firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }

    // Profile photos - users can upload/read their own photos
    match /profilePhotos/{userId}.jpg {
      allow read: if true; // Public read for profile photos
      allow write: if request.auth != null && request.auth.uid == userId;
    }

    // Product images - admin only write, public read
    match /products/{allPaths=**} {
      allow read: if true; // Public read
      allow write: if isAdmin(); // Admin only write
    }

    // User uploads (other files)
    match /users/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    // Default deny
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Setup Instructions

1. **Firestore Rules:**
   - Go to Firebase Console → Firestore Database → Rules
   - Paste the Firestore rules above
   - Click "Publish"

2. **Storage Rules:**
   - Go to Firebase Console → Storage → Rules
   - Paste the Storage rules above
   - Click "Publish"

## Important Notes

- Rules are case-sensitive
- Always test rules in the Firebase Console Rules Playground
- Admin role is checked from Firestore `users/{uid}.role === "admin"`
- Users can only access their own data
- Admins can access all data
- Products are publicly readable but only admins can write

