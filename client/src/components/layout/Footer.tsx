import { Link } from "wouter";
import { Facebook, Instagram, Twitter, Mail, Phone, Clock } from "lucide-react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-8 lg:gap-12">
          
          {/* SECTION 1 - About CubCare */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="font-display text-2xl font-bold text-white">CubCare</h3>
            <p className="text-gray-300 text-sm leading-relaxed max-w-md">
              CubCare is a premium kids lifestyle brand offering thoughtfully curated clothing, toys, and accessories for children aged 0–10 years. Designed with safety, comfort, and joy in mind.
            </p>
          </div>

          {/* SECTION 2 - Shop */}
          <div>
            <h4 className="font-bold text-lg mb-4 text-white">Shop</h4>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/category/clothing" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Clothing
                </Link>
              </li>
              <li>
                <Link href="/category/accessories" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Accessories
                </Link>
              </li>
              <li>
                <Link href="/category/toys" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Toys
                </Link>
              </li>
              <li>
                <Link href="/products" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  New Arrivals
                </Link>
              </li>
            </ul>
          </div>

          {/* SECTION 3 - Customer */}
          <div>
            <h4 className="font-bold text-lg mb-4 text-white">Customer</h4>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/account/profile" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  My Account
                </Link>
              </li>
              <li>
                <Link href="/account/orders" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Order Status
                </Link>
              </li>
              <li>
                <Link href="/account/wishlist" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Wishlist
                </Link>
              </li>
              <li>
                <Link href="/account/track-order" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Track Order
                </Link>
              </li>
              <li>
                <Link href="/account/addresses" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Saved Addresses
                </Link>
              </li>
            </ul>
          </div>

          {/* SECTION 4 - Policies */}
          <div>
            <h4 className="font-bold text-lg mb-4 text-white">Policies</h4>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/shipping-policy" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link href="/returns" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Returns & Refunds
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-gray-300 hover:text-white transition-colors duration-200 hover:translate-x-1 inline-block">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>

          {/* SECTION 5 - Support */}
          <div>
            <h4 className="font-bold text-lg mb-4 text-white">Support</h4>
            <div className="space-y-3 text-sm text-gray-300">
              <div className="flex items-start gap-2">
                <Mail className="h-4 w-4 mt-0.5 flex-shrink-0 text-gray-400" />
                <a href="mailto:support@cubcare.in" className="hover:text-white transition-colors duration-200">
                  support@cubcare.in
                </a>
              </div>
              <div className="flex items-start gap-2">
                <Phone className="h-4 w-4 mt-0.5 flex-shrink-0 text-gray-400" />
                <a href="tel:+91-XXXXXXXXXX" className="hover:text-white transition-colors duration-200">
                  +91-XXXXXXXXXX
                </a>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="h-4 w-4 mt-0.5 flex-shrink-0 text-gray-400" />
                <span>
                  Mon–Sat | 10 AM – 7 PM IST
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 6 - Social Icons & Copyright */}
        <div className="border-t border-gray-700/50 mt-12 pt-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
            {/* Social Icons */}
            <div className="flex items-center gap-4">
              <a
                href="https://instagram.com/cubcare"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white/10 p-3 rounded-full hover:bg-white/20 transition-all duration-200 hover:scale-110 text-gray-300 hover:text-white"
                aria-label="Instagram"
              >
                <Instagram className="h-5 w-5" />
              </a>
              <a
                href="https://facebook.com/cubcare"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white/10 p-3 rounded-full hover:bg-white/20 transition-all duration-200 hover:scale-110 text-gray-300 hover:text-white"
                aria-label="Facebook"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href="https://twitter.com/cubcare"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white/10 p-3 rounded-full hover:bg-white/20 transition-all duration-200 hover:scale-110 text-gray-300 hover:text-white"
                aria-label="Twitter"
              >
                <Twitter className="h-5 w-5" />
              </a>
            </div>

            {/* SECTION 7 - Copyright */}
            <p className="text-sm text-gray-400 text-center sm:text-right">
              © 2026 CubCare Inc. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
