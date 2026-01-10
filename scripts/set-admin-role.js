/**
 * Script to set admin role for choudharyankit9952@gmail.com
 * 
 * This script will:
 * 1. Find the user by email in Firestore
 * 2. Update their role to "admin" with full permissions
 * 
 * Run via Firebase CLI:
 * firebase firestore:update users/[USER_ID] --data '{"role":"admin","isAdmin":true,"permissions":{"products":true,"orders":true,"users":true,"chat":true,"analytics":true}}'
 * 
 * Or manually in Firebase Console:
 * 1. Go to Firestore Database
 * 2. Navigate to "users" collection
 * 3. Find user by email: choudharyankit9952@gmail.com
 * 4. Add/update fields:
 *    - role: "admin"
 *    - isAdmin: true
 *    - permissions: {
 *        products: true,
 *        orders: true,
 *        users: true,
 *        chat: true,
 *        analytics: true
 *      }
 */

console.log(`
========================================
ADMIN ROLE SETUP FOR:
choudharyankit9952@gmail.com
========================================

MANUAL STEPS (Firebase Console):

1. Go to Firebase Console → Firestore Database
2. Navigate to "users" collection
3. Search for document with email: "choudharyankit9952@gmail.com"
4. Update the document with:
   
   {
     "email": "choudharyankit9952@gmail.com",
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

5. If user document doesn't exist:
   - User must sign up first
   - Then update the document

ALTERNATIVE (Using Firebase CLI):

firebase firestore:update users/[USER_ID] \\
  --data '{
    "role":"admin",
    "isAdmin":true,
    "permissions":{
      "products":true,
      "orders":true,
      "users":true,
      "chat":true,
      "analytics":true
    }
  }'

NOTE: Replace [USER_ID] with the actual user's UID from Firestore.

========================================
`);


