# Firebase Security Rules - Complete (Chat + Invoices + Analytics)

## Firestore Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper functions
    function isAuthenticated() {
      return request.auth != null;
    }
    
    function isAdmin() {
      return isAuthenticated() && 
             get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    function isOwner(userId) {
      return isAuthenticated() && request.auth.uid == userId;
    }

    // Users collection
    match /users/{userId} {
      allow read, write: if isOwner(userId);
      allow read: if isAdmin();
    }

    // Products collection
    match /products/{productId} {
      allow read: if true;
      allow write: if isAdmin();
    }

    // Orders collection
    match /orders/{orderId} {
      allow read: if isAuthenticated() && 
                     (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if isAuthenticated() && 
                       request.resource.data.userId == request.auth.uid;
      allow update: if isAdmin();
    }

    // Wishlists collection
    match /wishlists/{userId} {
      allow read, write: if isOwner(userId);
    }

    // Addresses collection
    match /addresses/{userId} {
      allow read, write: if isOwner(userId);
    }

    // Payments collection
    match /payments/{userId} {
      allow read, write: if isOwner(userId);
    }

    // Support chats collection
    match /supportChats/{chatId} {
      // Users can read/write their own chats
      allow read, write: if isOwner(chatId);
      // Admins can read/write all chats
      allow read, write: if isAdmin();
      
      // Messages subcollection
      match /messages/{messageId} {
        // Users can read/write messages in their own chat
        allow read, write: if isOwner(chatId);
        // Admins can read/write all messages
        allow read, write: if isAdmin();
      }
    }

    // Support tickets collection
    match /supportTickets/{ticketId} {
      allow read: if isAuthenticated() && 
                     (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if isAuthenticated() && 
                       request.resource.data.userId == request.auth.uid;
      allow update: if isAdmin();
    }

    // Analytics collection (admin only)
    match /analytics/{document=**} {
      allow read, write: if isAdmin();
    }

    // Default deny
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

## Storage Rules

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Helper function to check if user is admin
    function isAdmin() {
      return request.auth != null && 
             firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }

    // Profile photos / avatars
    match /avatars/{userId}/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Product images (admin only write, public read)
    match /products/{allPaths=**} {
      allow read: if true;
      allow write: if isAdmin();
    }
    
    // Chat files - users can upload to their own chat, admins can upload to any
    match /supportChats/{chatId}/{allPaths=**} {
      allow read: if request.auth != null && (
        request.auth.uid == chatId || // User owns the chat
        isAdmin() // Admin can read all
      );
      allow write: if request.auth != null && (
        request.auth.uid == chatId || // User can upload to their own chat
        isAdmin() // Admin can upload to any chat
      );
    }
    
    // Invoices - users can read their own, admins can read all
    match /invoices/{orderId}.pdf {
      allow read: if request.auth != null && (
        // User owns the order
        firestore.get(/databases/(default)/documents/orders/$(orderId)).data.userId == request.auth.uid ||
        // User is admin
        isAdmin()
      );
      // Only Cloud Functions can write invoices
      allow write: if false;
    }
    
    // Default deny
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Important Notes

1. **Chat Files**: Users can upload files to their own chat directory. Admins can upload to any chat.

2. **Invoice Immutability**: Invoices can only be written by Cloud Functions.

3. **GST Calculation**: GST values are calculated server-side only.

4. **Analytics Access**: Analytics collection is admin-only.

5. **Order Updates**: Only admins can update order status.

6. **Chat Access**: Users can only access their own chat. Admins can access all chats.

