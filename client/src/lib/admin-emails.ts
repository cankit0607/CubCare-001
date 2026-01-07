/**
 * Admin email list - emails that should get admin role on signup
 * Add admin emails here (case-insensitive)
 */
export const ADMIN_EMAILS = [
  "admin@cubcare.com",
  "administrator@cubcare.com",
  "choudharyankit9952@gmail.com",
  // Add more admin emails as needed
];

/**
 * Check if an email should be assigned admin role
 */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.some((adminEmail) => 
    adminEmail.toLowerCase() === email.toLowerCase()
  );
}

