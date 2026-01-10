/**
 * Script to make choudharyankit9952@gmail.com an admin
 * 
 * Run this script using Node.js:
 * node scripts/make-admin.js
 * 
 * Or manually create/update the Firestore document:
 * Collection: users
 * Document ID: [user's uid]
 * Fields:
 *   - email: "choudharyankit9952@gmail.com"
 *   - role: "admin"
 *   - isAdmin: true
 *   - permissions: { products: true, orders: true, users: true, chat: true, analytics: true }
 */

const admin = require('firebase-admin');

// Initialize Firebase Admin (you'll need service account key)
// For now, this is a reference script - you can also do this manually in Firebase Console

async function makeAdmin() {
  try {
    // Initialize Firebase Admin
    // admin.initializeApp({
    //   credential: admin.credential.cert('./path-to-service-account-key.json')
    // });

    const db = admin.firestore();
    const email = 'choudharyankit9952@gmail.com';

    // Find user by email
    const usersSnapshot = await db.collection('users')
      .where('email', '==', email)
      .limit(1)
      .get();

    if (usersSnapshot.empty) {
      console.log('❌ User not found. Please ensure the user has signed up first.');
      console.log('After signup, run this script again or manually update in Firestore.');
      return;
    }

    const userDoc = usersSnapshot.docs[0];
    const userId = userDoc.id;

    // Update user to admin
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
    console.log('Role: admin');
  } catch (error) {
    console.error('❌ Error making user admin:', error);
  }
}

// For manual execution
if (require.main === module) {
  makeAdmin();
}

module.exports = { makeAdmin };


