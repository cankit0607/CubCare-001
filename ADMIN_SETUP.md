# Admin Panel Setup Guide

## Overview

The CubCare admin panel provides complete control over products, orders, and users. Access is restricted to users with `role === "admin"` in Firestore.

## Admin Access Setup

### Step 1: Set Admin Role in Firestore

1. Open Firebase Console → Firestore Database
2. Navigate to `users` collection
3. Find the user document (by UID)
4. Add or update the `role` field:
   ```json
   {
     "role": "admin"
   }
   ```

### Step 2: Verify Admin Access

1. Log in with the admin user account
2. Navigate to `/admin` or `/admin/dashboard`
3. You should see the admin panel

## Security Rules

### Firestore Rules

Update your Firestore security rules to include admin checks:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper function to check admin role
    function isAdmin() {
      return request.auth != null && 
             get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }

    // Users collection
    match /users/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if request.auth != null && request.auth.uid == userId;
      allow read, write: if isAdmin(); // Admins can read/write all users
    }

    // Products - Admin only write
    match /products/{productId} {
      allow read: if true; // Public read
      allow write: if isAdmin(); // Admin only write
    }

    // Orders - Users can read their own, admins can read all
    match /orders/{orderId} {
      allow read: if request.auth != null && 
                     (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if request.auth != null && 
                       request.resource.data.userId == request.auth.uid;
      allow update: if isAdmin(); // Only admins can update orders
    }

    // Messages - Users can read/write their own
    match /messages/{messageId} {
      allow read: if request.auth != null && 
                     (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if request.auth != null && 
                       request.resource.data.userId == request.auth.uid;
    }

    // Default deny
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### Storage Rules

Update Firebase Storage rules for product images:

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Helper function to check admin role
    function isAdmin() {
      return request.auth != null && 
             firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }

    // Product images - Admin only write
    match /products/{allPaths=**} {
      allow read: if true; // Public read
      allow write: if isAdmin(); // Admin only write
    }

    // User uploads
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

## Admin Routes

All admin routes are protected by `AdminGuard`:

- `/admin` - Redirects to `/admin/dashboard`
- `/admin/dashboard` - Dashboard with stats
- `/admin/products` - Product management (CRUD)
- `/admin/orders` - Order management (view, update status)
- `/admin/users` - User management (view, promote to admin)
- `/admin/settings` - Settings (placeholder)

## Features

### Dashboard
- Total users count
- Total orders count
- Total revenue (₹)
- Pending orders count
- Delivered orders count

### Product Management
- Create new products
- Edit existing products
- Delete products
- Upload product images to Firebase Storage
- Manage stock levels

### Order Management
- View all orders
- View order details
- Update order status:
  - pending → confirmed → shipped → delivered
  - Cancel orders
- Real-time status updates

### User Management
- View all users
- Promote users to admin
- Remove admin role from users

## Backend API Endpoints

All admin endpoints require authentication and admin role:

### Products
- `POST /api/admin/products` - Create product
- `PATCH /api/admin/products/:id` - Update product
- `DELETE /api/admin/products/:id` - Delete product

### Orders
- `GET /api/admin/orders` - Get all orders
- `PATCH /api/admin/orders/:id/status` - Update order status

### Users
- `GET /api/admin/users` - Get all users
- `PATCH /api/admin/users/:id/role` - Update user role

## Testing

1. Create a test user account
2. Set `role: "admin"` in Firestore for that user
3. Log in with that account
4. Navigate to `/admin/dashboard`
5. Test all CRUD operations

## Troubleshooting

### "Admin access required" error
- Verify `role === "admin"` in Firestore `users/{uid}` document
- Check that user is logged in
- Verify Firestore security rules allow reading user role

### Cannot upload product images
- Check Firebase Storage rules
- Verify admin role in Firestore
- Check Storage bucket permissions

### Orders not updating
- Verify admin role
- Check Firestore security rules for orders collection
- Ensure backend API is running

## Security Notes

⚠️ **IMPORTANT:**
- Admin role is checked on both frontend (route guard) and backend (API endpoints)
- Never trust frontend-only security checks
- Always verify admin role on the backend
- Keep Firestore security rules up to date
- Regularly audit admin users

