# CubCare Mobile App

React Native mobile application for CubCare e-commerce platform.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure Firebase:
   - Copy Firebase config to `config/firebase.ts`
   - Update `google-services.json` (Android) and `GoogleService-Info.plist` (iOS)

3. Run the app:
```bash
npm start
# Then press 'a' for Android or 'i' for iOS
```

## Features

- ✅ Authentication (Login/Signup)
- ✅ Product Browsing
- ✅ Shopping Cart
- ✅ Order Management
- ✅ Invoice Download
- ✅ Wishlist
- ✅ Profile Management
- ✅ Support Chat
- ✅ Push Notifications

## Architecture

- React Native with Expo
- Firebase Authentication
- Firestore for data
- React Navigation for routing
- React Native Paper for UI components

## Development

The app uses the same Firestore collections as the web app:
- `users`
- `products`
- `orders`
- `wishlists`
- `supportChats`
- `addresses`

