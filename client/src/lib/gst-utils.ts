/**
 * GST Calculation Utilities
 * Handles CGST, SGST, and IGST calculations based on state
 */

// Seller's state (configurable - should be set in environment or config)
export const SELLER_STATE = "Delhi"; // Default seller state

// Default GST rate (configurable)
export const DEFAULT_GST_RATE = 18; // 18%

export interface GSTBreakdown {
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
}

export interface GSTCalculationResult {
  subtotal: number;
  gst: GSTBreakdown;
  totalAmount: number;
}

/**
 * Calculate GST based on buyer and seller states
 * Same state → CGST + SGST (split equally)
 * Different state → IGST
 */
export function calculateGST(
  subtotal: number,
  buyerState: string | null | undefined,
  gstRate: number = DEFAULT_GST_RATE
): GSTCalculationResult {
  const normalizedBuyerState = buyerState?.trim().toLowerCase() || "";
  const normalizedSellerState = SELLER_STATE.trim().toLowerCase();

  // Calculate GST amount
  const gstAmount = (subtotal * gstRate) / 100;

  let gst: GSTBreakdown;

  if (
    normalizedBuyerState &&
    normalizedBuyerState === normalizedSellerState
  ) {
    // Same state: CGST + SGST (split equally)
    const halfGst = gstAmount / 2;
    gst = {
      cgst: halfGst,
      sgst: halfGst,
      igst: 0,
      totalGst: gstAmount,
    };
  } else {
    // Different state: IGST
    gst = {
      cgst: 0,
      sgst: 0,
      igst: gstAmount,
      totalGst: gstAmount,
    };
  }

  return {
    subtotal: Number(subtotal.toFixed(2)),
    gst: {
      cgst: Number(gst.cgst.toFixed(2)),
      sgst: Number(gst.sgst.toFixed(2)),
      igst: Number(gst.igst.toFixed(2)),
      totalGst: Number(gst.totalGst.toFixed(2)),
    },
    totalAmount: Number((subtotal + gst.totalGst).toFixed(2)),
  };
}

/**
 * Format GST amount for display
 */
export function formatGSTAmount(amount: number): string {
  return `₹${(amount / 100).toFixed(2)}`;
}


