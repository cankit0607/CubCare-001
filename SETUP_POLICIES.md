# Setting Up Policies for AI Bot

## Firestore Structure

Create the following document in Firestore:

**Collection:** `policies`  
**Document ID:** `store`

**Fields:**
```json
{
  "shippingPolicy": "Standard shipping: 3-5 business days. Express shipping: 1-2 business days. Orders placed before 2 PM IST ship the same day.",
  "returnPolicy": "Returns accepted within 30 days of delivery. Items must be unused, unwashed, and in original packaging with tags attached.",
  "refundPolicy": "Refunds processed within 5-7 business days after return is received and inspected. Original payment method will be credited."
}
```

## How to Create:

1. Go to Firebase Console → Firestore Database
2. Click "Start collection" (if policies collection doesn't exist)
3. Collection ID: `policies`
4. Document ID: `store`
5. Add fields as shown above
6. Save

## AI Bot Usage:

The bot will automatically fetch these policies when users ask about:
- Shipping times
- Returns
- Refunds
- Delivery policies

The bot will use this real data to provide accurate answers!
