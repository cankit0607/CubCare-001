# Firebase Security Rules - Updated for Enterprise Features

## Firestore Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper function to check if user is authenticated
    function isAuthenticated() {
      return request.auth != null;
    }
    
    // Helper function to check if user is admin
    function isAdmin() {
      return isAuthenticated() && 
             get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // Helper function to check if user owns the resource
    function isOwner(userId) {
      return isAuthenticated() && request.auth.uid == userId;
    }

    // Users collection
    match /users/{userId} {
      // Users can read/write their own profile
      allow read, write: if isOwner(userId);
      // Admins can read all users
      allow read: if isAdmin();
    }

    // Products collection
    match /products/{productId} {
      // Everyone can read products
      allow read: if true;
      // Only admins can write
      allow write: if isAdmin();
    }

    // Orders collection
    match /orders/{orderId} {
      // Users can read their own orders
      allow read: if isAuthenticated() && 
                     resource.data.userId == request.auth.uid;
      // Users can create their own orders
      allow create: if isAuthenticated() && 
                       request.resource.data.userId == request.auth.uid;
      // Only admins can update orders (for status changes)
      allow update: if isAdmin();
      // Only admins can read all orders
      allow read: if isAdmin();
    }

    // Wishlists collection
    match /wishlists/{userId} {
      // Users can read/write their own wishlist
      allow read, write: if isOwner(userId);
    }

    // Addresses collection
    match /addresses/{userId} {
      // Users can read/write their own addresses
      allow read, write: if isOwner(userId);
    }

    // Payments collection
    match /payments/{userId} {
      // Users can read/write their own payment methods
      allow read, write: if isOwner(userId);
    }

    // Support chats collection
    match /supportChats/{userId} {
      // Users can read/write their own chats
      allow read, write: if isOwner(userId);
      // Admins can read all chats
      allow read: if isAdmin();
      
      // Messages subcollection
      match /messages/{messageId} {
        // Users can read/write their own messages
        allow read, write: if isOwner(userId);
        // Admins can read/write all messages
        allow read, write: if isAdmin();
      }
    }

    // Support tickets collection
    match /supportTickets/{ticketId} {
      // Users can read their own tickets
      allow read: if isAuthenticated() && 
                     resource.data.userId == request.auth.uid;
      // Users can create tickets
      allow create: if isAuthenticated() && 
                       request.resource.data.userId == request.auth.uid;
      // Only admins can update tickets
      allow update: if isAdmin();
      // Admins can read all tickets
      allow read: if isAdmin();
    }

    // Analytics collection (admin only)
    match /analytics/{document=**} {
      allow read, write: if isAdmin();
    }

    // Deny all other access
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
    // Profile photos / avatars
    match /avatars/{userId}/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Product images (admin only)
    match /products/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null && 
                      firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // Invoices (users can read their own, admins can read all)
    match /invoices/{orderId}.pdf {
      allow read: if request.auth != null && (
        // User owns the order
        firestore.get(/databases/(default)/documents/orders/$(orderId)).data.userId == request.auth.uid ||
        // User is admin
        firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin'
      );
      // Only Cloud Functions can write invoices
      allow write: if false;
    }
    
    // Deny all other access
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Important Notes

1. **Invoice Immutability**: Invoices can only be written by Cloud Functions, not directly by users or admins.

2. **GST Calculation**: GST values are calculated server-side only (in Cloud Functions or during order creation) to prevent manipulation.

3. **Analytics Access**: Analytics collection is admin-only to protect business metrics.

4. **Order Updates**: Only admins can update order status to prevent unauthorized changes.

5. **Invoice Access**: Users can only access invoices for their own orders. Admins can access all invoices.

