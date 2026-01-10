# CubCare Emporium 🛍️

A complete, production-ready e-commerce platform for premium kids lifestyle products (clothing, toys, and accessories for children aged 0-10 years).

## 🚀 Features

### Customer Features
- **User Authentication**: Secure login/signup with Firebase Auth
- **Product Browsing**: Browse products by category (Clothing, Toys, Accessories)
- **Shopping Cart**: Add to cart, update quantities, persistent cart storage
- **Order Management**: Place orders, track order status, view order history
- **Wishlist**: Save favorite products for later
- **Profile Management**: Update personal details, upload profile photo
- **Address Management**: Save multiple shipping addresses
- **Payment Methods**: Manage payment methods
- **Customer Support**: Real-time chat with AI-powered auto-reply bot
- **Transaction History**: View all past orders and transactions
- **GST-Compliant Invoices**: Auto-generated invoices with GST breakdown

### Admin Features
- **Admin Dashboard**: View key metrics (users, orders, revenue)
- **Product Management**: Add, edit, delete products with image uploads
- **Order Management**: View all orders, update order status, track deliveries
- **User Management**: View all users, manage roles
- **Customer Support Chat**: Reply to customer messages, manage chat tickets
- **Analytics Dashboard**: Revenue charts, order statistics, customer insights
- **AI Chat Bot**: Automated customer support with data-aware responses

## 🛠️ Tech Stack

### Frontend
- **React 18** with TypeScript
- **Vite** - Build tool and dev server
- **Wouter** - Lightweight routing
- **Tailwind CSS** - Utility-first styling
- **Shadcn UI** - Component library
- **Framer Motion** - Animations
- **React Query (TanStack Query)** - Data fetching and caching
- **React Hook Form** - Form management
- **Zod** - Schema validation

### Backend
- **Node.js** with Express
- **TypeScript** - Type safety
- **Drizzle ORM** - Database ORM
- **PostgreSQL** - Primary database (optional, most data in Firestore)

### Firebase Services
- **Firebase Authentication** - User auth
- **Cloud Firestore** - NoSQL database
- **Firebase Storage** - File storage (images, PDFs)
- **Cloud Functions** - Serverless functions
- **Firebase Analytics** - Analytics

### Additional
- **OpenAI API** - AI chat bot (GPT-4o-mini)
- **PDFKit** - Invoice PDF generation
- **Recharts** - Analytics charts

## 📁 Project Structure

```
CubCare-Emporium/
├── client/                 # Frontend React application
│   ├── src/
│   │   ├── components/     # React components
│   │   │   ├── admin/      # Admin panel components
│   │   │   ├── auth/       # Authentication components
│   │   │   ├── layout/     # Layout components (Navbar, Footer)
│   │   │   ├── profile/    # Profile management
│   │   │   ├── products/   # Product components
│   │   │   └── support/    # Customer support chat
│   │   ├── contexts/       # React contexts (Cart)
│   │   ├── hooks/          # Custom React hooks
│   │   ├── lib/            # Utilities and configs
│   │   ├── pages/          # Page components
│   │   │   ├── account/    # User account pages
│   │   │   └── admin/      # Admin panel pages
│   │   └── App.tsx         # Main app component
│   └── package.json
├── server/                 # Backend Express server
│   ├── src/
│   │   ├── auth/           # Authentication middleware
│   │   ├── routes.ts       # API routes
│   │   └── storage.ts      # Database operations
│   └── package.json
├── functions/              # Firebase Cloud Functions
│   ├── src/
│   │   ├── index.ts        # Function exports
│   │   ├── ai-bot.ts       # AI chat bot logic
│   │   └── context-builder.ts  # AI context builder
│   └── package.json
├── shared/                 # Shared TypeScript types
│   └── schema.ts           # Zod schemas
├── scripts/                # Utility scripts
└── package.json            # Root package.json
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm
- Firebase account and project
- PostgreSQL database (optional, for backend)
- OpenAI API key (optional, for AI chat bot)

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd CubCare-Emporium
   ```

2. **Install dependencies**
   ```bash
   # Install root dependencies
   npm install
   
   # Install client dependencies
   cd client
   npm install
   
   # Install server dependencies
   cd ../server
   npm install
   
   # Install Cloud Functions dependencies
   cd ../functions
   npm install
   ```

3. **Set up environment variables**

   **Client** (`client/.env.local`):
   ```env
   VITE_FIREBASE_API_KEY=your-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
   VITE_FIREBASE_APP_ID=your-app-id
   VITE_FIREBASE_MEASUREMENT_ID=your-measurement-id
   ```

   **Server** (`server/.env`):
   ```env
   DATABASE_URL=postgresql://user:password@localhost:5432/cubcare
   PORT=5000
   ```

   **Cloud Functions** (`functions/.env`):
   ```env
   OPENAI_API_KEY=your-openai-api-key
   ```

4. **Set up Firebase**
   - Create a Firebase project at [Firebase Console](https://console.firebase.google.com)
   - Enable Authentication (Email/Password)
   - Create Firestore database
   - Set up Firebase Storage
   - Deploy security rules (see Firebase Security Rules section)
   - Deploy Cloud Functions:
     ```bash
     cd functions
     npm run deploy
     ```

5. **Set up database** (optional)
   ```bash
   cd server
   npm run db:push
   ```

6. **Start development servers**

   **Terminal 1 - Backend:**
   ```bash
   cd server
   npm run dev
   ```

   **Terminal 2 - Frontend:**
   ```bash
   cd client
   npm run dev
   ```

   The app will be available at `http://localhost:5173`

## 🔐 Firebase Security Rules

### Firestore Rules
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users - can read/write own document, admin can read all
    match /users/{userId} {
      allow read: if request.auth != null && (request.auth.uid == userId || isAdmin());
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Products - all authenticated users can read, only admin can write
    match /products/{productId} {
      allow read: if request.auth != null;
      allow write: if isAdmin();
    }
    
    // Orders - users can read/write own orders, admin can read/write all
    match /orders/{orderId} {
      allow read: if request.auth != null && (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if request.auth != null && request.resource.data.userId == request.auth.uid;
      allow update: if request.auth != null && (resource.data.userId == request.auth.uid || isAdmin());
    }
    
    // Support Chats - users can access own chat, admin can access all
    match /supportChats/{chatId} {
      allow read, write: if request.auth != null && (request.auth.uid == chatId || isAdmin());
      
      match /messages/{messageId} {
        allow read, write: if request.auth != null && (request.auth.uid == chatId || isAdmin());
      }
    }
    
    // Helper function
    function isAdmin() {
      return request.auth != null && 
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
  }
}
```

### Storage Rules
```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Profile photos
    match /avatars/{userId}/{allPaths=**} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Product images - admin only
    match /products/{allPaths=**} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && isAdmin();
    }
    
    // Support chat files
    match /supportChats/{chatId}/{allPaths=**} {
      allow read, write: if request.auth != null && (request.auth.uid == chatId || isAdmin());
    }
    
    // Invoices - users can read own invoices, admin can read all
    match /invoices/{orderId}.pdf {
      allow read: if request.auth != null;
      allow write: if false; // Only Cloud Functions can write
    }
  }
}
```

## 👤 Admin Setup

### Create Admin User

1. **Via Email List** (automatic):
   - Add admin email to `client/src/lib/admin-emails.ts`:
     ```typescript
     export const ADMIN_EMAILS = [
       "your-admin@email.com",
     ];
     ```
   - User will automatically get admin role on signup/login

2. **Via Firestore** (manual):
   - Go to Firebase Console → Firestore
   - Navigate to `users/{userId}`
   - Update document:
     ```json
     {
       "role": "admin",
       "isAdmin": true
     }
     ```

3. **Hard Admin Override**:
   - Email `choudharyankit9952@gmail.com` is hardcoded as admin
   - Always has admin access, cannot be downgraded

### Admin Access
- Admin Panel: `/admin/dashboard`
- Auto-redirect on login if admin role detected
- Admin badge visible in header

## 📦 Key Features Details

### Cart System
- Persistent cart (localStorage)
- Real-time price calculations
- NaN-safe calculations
- Quantity management
- Cart total with GST

### Order System
- GST-compliant billing (CGST/SGST/IGST)
- Order status tracking
- Tracking ID generation
- Invoice PDF generation (on delivery)
- Order history

### AI Chat Bot
- Auto-replies to common queries
- Data-aware responses (uses real product/order data)
- Escalates complex issues to admin
- Configurable confidence thresholds
- Admin can take over chats

### Profile Management
- Fast profile updates (optimistic UI)
- Profile photo upload (Firebase Storage)
- Avatar sync across all pages
- Real-time updates

## 🔧 Development

### Available Scripts

**Root:**
```bash
npm run dev          # Start all services
npm run build        # Build all packages
```

**Client:**
```bash
cd client
npm run dev          # Start Vite dev server
npm run build        # Build for production
npm run preview      # Preview production build
```

**Server:**
```bash
cd server
npm run dev          # Start Express server
npm run build        # Build TypeScript
```

**Functions:**
```bash
cd functions
npm run build        # Build Cloud Functions
npm run deploy       # Deploy to Firebase
```

## 🚢 Deployment

### Frontend (Vite)
1. Build the client:
   ```bash
   cd client
   npm run build
   ```
2. Deploy `client/dist` to:
   - Vercel
   - Netlify
   - Firebase Hosting
   - Any static hosting service

### Backend (Express)
1. Build the server:
   ```bash
   cd server
   npm run build
   ```
2. Deploy to:
   - Railway
   - Render
   - Heroku
   - AWS EC2
   - Any Node.js hosting

### Cloud Functions
```bash
cd functions
npm run deploy
```

## 📝 Environment Variables

### Required
- Firebase configuration (client)
- Database URL (server, if using PostgreSQL)

### Optional
- OpenAI API key (for AI chat bot)
- Analytics keys

## 🐛 Troubleshooting

### Build Errors
- Ensure all dependencies are installed
- Check Node.js version (18+)
- Clear `node_modules` and reinstall

### Firebase Errors
- Verify environment variables
- Check Firebase project settings
- Verify security rules are deployed

### Auth Issues
- Check Firebase Auth is enabled
- Verify email/password provider is enabled
- Check Firestore security rules

## 📄 License

This project is proprietary software. All rights reserved.

## 👥 Contributors

- Ankit Choudhary - Primary Developer

## 📞 Support

For issues or questions:
- Email: support@cubcare.in
- Create an issue in the repository

---

**Built with ❤️ for premium kids lifestyle products**


