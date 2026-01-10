/**
 * Script to clear all client-side storage
 * 
 * Run this in browser console or add to app initialization:
 */

console.log(`
========================================
CLEAR CLIENT-SIDE STORAGE
========================================

Run this in browser console:

// Clear LocalStorage
localStorage.clear();

// Clear SessionStorage
sessionStorage.clear();

// Clear specific items
localStorage.removeItem('cubcare_cart');
localStorage.removeItem('firebase:authUser');
localStorage.removeItem('firebase:host:cubcare-4d81e.firebaseapp.com');

// Clear all indexedDB (if used)
// navigator.storage?.estimate().then(console.log);

// Reload page
window.location.reload();

========================================
`);


