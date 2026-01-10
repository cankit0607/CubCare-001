/**
 * Script to delete entire users collection from Firestore
 * 
 * WARNING: This will delete ALL user data!
 * Products, orders, chats, and storage are NOT affected.
 * 
 * Run this manually via Firebase Console:
 * 1. Go to Firebase Console → Firestore Database
 * 2. Click on "users" collection
 * 3. Select all documents
 * 4. Click "Delete" (or use batch delete)
 * 
 * OR use Firebase Admin SDK:
 * 
 * const admin = require('firebase-admin');
 * admin.initializeApp();
 * const db = admin.firestore();
 * 
 * async function deleteUsersCollection() {
 *   const usersRef = db.collection('users');
 *   const snapshot = await usersRef.get();
 *   
 *   const batch = db.batch();
 *   snapshot.docs.forEach((doc) => {
 *     batch.delete(doc.ref);
 *   });
 *   
 *   await batch.commit();
 *   console.log('✅ All users deleted');
 * }
 * 
 * deleteUsersCollection();
 */

console.log(`
========================================
DELETE USERS COLLECTION
========================================

MANUAL STEPS (Firebase Console):
1. Go to Firebase Console → Firestore Database
2. Navigate to "users" collection
3. Select ALL documents
4. Click "Delete" or use batch delete
5. Confirm deletion

OR use Firebase CLI:
firebase firestore:delete --all-collections users --yes

OR use this script with Firebase Admin SDK:
(See code above)

NOTE: This only deletes the "users" collection.
Products, orders, chats, and storage remain untouched.

========================================
`);


