/**
 * Script to create/update admin user for choudharyankit9952@gmail.com
 * 
 * This script helps you find and update the user in Firestore.
 * 
 * INSTRUCTIONS:
 * 
 * Option 1: Firebase Console (EASIEST)
 * 1. Go to Firebase Console → Firestore Database
 * 2. Navigate to "users" collection
 * 3. Find user document by email (search: choudharyankit9952@gmail.com)
 *    - If user hasn't signed up yet, they need to sign up first
 * 4. Update the document with:
 * 
 * {
 *   "email": "choudharyankit9952@gmail.com",
 *   "role": "admin",
 *   "isAdmin": true,
 *   "permissions": {
 *     "products": true,
 *     "orders": true,
 *     "users": true,
 *     "chat": true,
 *     "analytics": true
 *   }
 * }
 * 
 * Option 2: Firebase CLI
 * 
 * First, find the user's UID:
 * firebase firestore:query users --where email==choudharyankit9952@gmail.com
 * 
 * Then update (replace [USER_ID] with actual UID):
 * firebase firestore:update users/[USER_ID] --data '{"role":"admin","isAdmin":true,"permissions":{"products":true,"orders":true,"users":true,"chat":true,"analytics":true}}'
 * 
 * Option 3: Using this script (requires Firebase Admin SDK setup)
 * 
 * node scripts/create-admin-user.js
 */

const email = 'choudharyankit9952@gmail.com';

console.log(`
========================================
ADMIN ROLE SETUP
========================================

Email: ${email}

STEP 1: Ensure user has signed up
-----------------------------------
- User must create an account first
- Login at least once to create Firestore document

STEP 2: Update Firestore Document
-----------------------------------
Collection: users
Document ID: [user's UID from Firebase Auth]

Fields to add/update:
{
  "email": "${email}",
  "role": "admin",
  "isAdmin": true,
  "permissions": {
    "products": true,
    "orders": true,
    "users": true,
    "chat": true,
    "analytics": true
  }
}

STEP 3: Verify
-----------------------------------
- Logout and login again
- Should redirect to /admin/dashboard
- Admin Panel link should appear in navbar

========================================
`);

// If running with Firebase Admin SDK:
if (typeof require !== 'undefined') {
  try {
    const admin = require('firebase-admin');
    
    async function makeAdmin() {
      try {
        admin.initializeApp();
        const db = admin.firestore();
        
        // Find user by email
        const usersSnapshot = await db.collection('users')
          .where('email', '==', email)
          .limit(1)
          .get();
        
        if (usersSnapshot.empty) {
          console.log('❌ User not found in Firestore.');
          console.log('💡 User must sign up first, then run this script again.');
          return;
        }
        
        const userDoc = usersSnapshot.docs[0];
        const userId = userDoc.id;
        
        // Update to admin
        await db.collection('users').doc(userId).set({
          email: email,
          role: 'admin',
          isAdmin: true,
          permissions: {
            products: true,
            orders: true,
            users: true,
            chat: true,
            analytics: true
          },
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
        
        console.log('✅ User successfully made admin!');
        console.log(`User ID: ${userId}`);
        console.log(`Email: ${email}`);
        process.exit(0);
      } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
      }
    }
    
    makeAdmin();
  } catch (e) {
    // Firebase Admin not configured - show manual instructions
    console.log('\n💡 Firebase Admin SDK not configured. Use manual steps above.\n');
  }
}


