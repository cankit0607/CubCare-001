import * as admin from "firebase-admin";
import PDFDocument from "pdfkit";
import { SELLER_STATE } from "./config";

interface OrderData {
  userId: string;
  items: any[];
  subtotal: number;
  gst?: {
    cgst: number;
    sgst: number;
    igst: number;
    totalGst: number;
  };
  totalAmount: number;
  trackingId?: string;
  createdAt: any;
  shippingAddress?: any;
}

interface SellerInfo {
  name: string;
  address: string;
  city: string;
  state: string;
  gstin: string;
  phone: string;
  email: string;
}

// Seller information (should be configurable)
const SELLER_INFO: SellerInfo = {
  name: "CubCare Inc.",
  address: "123 Business Park",
  city: "New Delhi",
  state: SELLER_STATE,
  gstin: "29ABCDE1234F1Z5", // Example GSTIN
  phone: "+91-11-12345678",
  email: "info@cubcare.in",
};

export async function generateInvoicePDF(orderId: string, orderData: OrderData): Promise<string> {
  const db = admin.firestore();
  const storage = admin.storage();
  const bucket = storage.bucket();

  // Fetch user details
  const userDoc = await db.collection("users").doc(orderData.userId).get();
  const userData = userDoc.data();

  // Fetch default address
  let buyerAddress: any = null;
  try {
    const addressDoc = await db.collection("addresses").doc(orderData.userId).get();
    if (addressDoc.exists()) {
      const addresses = addressDoc.data()?.addresses || [];
      buyerAddress = addresses.find((addr: any) => addr.isDefault) || addresses[0];
    }
  } catch (error) {
    console.warn("Could not fetch buyer address:", error);
  }

  // Generate invoice number
  const invoiceNumber = `INV-${orderId.slice(0, 8).toUpperCase()}-${Date.now().toString().slice(-6)}`;
  const invoiceDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  // Create PDF
  const doc = new PDFDocument({ margin: 50, size: "A4" });
  const chunks: Buffer[] = [];

  doc.on("data", (chunk) => chunks.push(chunk));

  // Header
  doc.fontSize(24).font("Helvetica-Bold").text("TAX INVOICE", 50, 50);
  doc.fontSize(10).font("Helvetica").text(`Invoice No: ${invoiceNumber}`, 400, 55);
  doc.text(`Date: ${invoiceDate}`, 400, 70);
  doc.text(`Order ID: ${orderId}`, 400, 85);

  // Seller Details
  doc.fontSize(12).font("Helvetica-Bold").text("Sold By:", 50, 130);
  doc.fontSize(10).font("Helvetica");
  doc.text(SELLER_INFO.name, 50, 150);
  doc.text(SELLER_INFO.address, 50, 165);
  doc.text(`${SELLER_INFO.city}, ${SELLER_INFO.state}`, 50, 180);
  doc.text(`GSTIN: ${SELLER_INFO.gstin}`, 50, 195);
  doc.text(`Phone: ${SELLER_INFO.phone}`, 50, 210);
  doc.text(`Email: ${SELLER_INFO.email}`, 50, 225);

  // Buyer Details
  const buyerY = 130;
  doc.fontSize(12).font("Helvetica-Bold").text("Bill To:", 300, buyerY);
  doc.fontSize(10).font("Helvetica");
  const buyerName = userData?.name || userData?.displayName || "Customer";
  doc.text(buyerName, 300, buyerY + 20);
  if (buyerAddress) {
    doc.text(buyerAddress.addressLine1 || "", 300, buyerY + 35);
    if (buyerAddress.addressLine2) {
      doc.text(buyerAddress.addressLine2, 300, buyerY + 50);
    }
    doc.text(
      `${buyerAddress.city || ""}, ${buyerAddress.state || ""} - ${buyerAddress.zipCode || ""}`,
      300,
      buyerY + 65
    );
    doc.text(buyerAddress.country || "India", 300, buyerY + 80);
  }

  // Product Table Header
  const tableTop = 280;
  doc.fontSize(10).font("Helvetica-Bold");
  doc.text("S.No.", 50, tableTop);
  doc.text("Product Name", 100, tableTop);
  doc.text("Quantity", 350, tableTop);
  doc.text("Price", 400, tableTop);
  doc.text("Amount", 470, tableTop);

  // Product Rows
  let currentY = tableTop + 25;
  orderData.items.forEach((item, index) => {
    const itemPrice = Number(item.price) || 0;
    const itemQuantity = Number(item.quantity) || 0;
    const itemTotal = itemPrice * itemQuantity;

    doc.fontSize(9).font("Helvetica");
    doc.text(String(index + 1), 50, currentY);
    doc.text(item.name || "Product", 100, currentY, { width: 230 });
    doc.text(String(itemQuantity), 350, currentY);
    doc.text(`₹${(itemPrice / 100).toFixed(2)}`, 400, currentY);
    doc.text(`₹${(itemTotal / 100).toFixed(2)}`, 470, currentY);

    currentY += 20;
  });

  // Totals
  const totalsY = currentY + 20;
  doc.fontSize(10);
  doc.text("Subtotal:", 400, totalsY);
  doc.text(`₹${((orderData.subtotal || 0) / 100).toFixed(2)}`, 470, totalsY);

  if (orderData.gst) {
    const gst = orderData.gst;
    if (gst.cgst > 0) {
      doc.text("CGST (9%):", 400, totalsY + 15);
      doc.text(`₹${(gst.cgst / 100).toFixed(2)}`, 470, totalsY + 15);
      doc.text("SGST (9%):", 400, totalsY + 30);
      doc.text(`₹${(gst.sgst / 100).toFixed(2)}`, 470, totalsY + 30);
    } else if (gst.igst > 0) {
      doc.text("IGST (18%):", 400, totalsY + 15);
      doc.text(`₹${(gst.igst / 100).toFixed(2)}`, 470, totalsY + 15);
    }
    doc.font("Helvetica-Bold");
    doc.text("Total GST:", 400, totalsY + 45);
    doc.text(`₹${((gst.totalGst || 0) / 100).toFixed(2)}`, 470, totalsY + 45);
  }

  doc.fontSize(12).font("Helvetica-Bold");
  doc.text("Grand Total:", 400, totalsY + 70);
  doc.text(`₹${((orderData.totalAmount || 0) / 100).toFixed(2)}`, 470, totalsY + 70);

  // Footer
  const footerY = 700;
  doc.fontSize(8).font("Helvetica");
  doc.text("This is a system generated invoice", 50, footerY, { align: "center", width: 500 });

  // End PDF
  doc.end();

  // Wait for PDF to finish
  await new Promise<void>((resolve) => {
    doc.on("end", resolve);
  });

  const pdfBuffer = Buffer.concat(chunks);

  // Upload to Firebase Storage
  const fileName = `invoices/${orderId}.pdf`;
  const file = bucket.file(fileName);

  await file.save(pdfBuffer, {
    contentType: "application/pdf",
    metadata: {
      metadata: {
        orderId,
        invoiceNumber,
        generatedAt: new Date().toISOString(),
      },
    },
  });

  // Make file publicly accessible
  await file.makePublic();

  // Get public URL
  const publicUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;

  return publicUrl;
}


