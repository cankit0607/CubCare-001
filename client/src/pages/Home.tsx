import { Link } from "wouter";
import { ArrowRight, Star } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ChatWidget } from "@/components/support/ChatWidget";

export default function Home() {
  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative h-[600px] md:h-[800px] flex items-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          {/* Unsplash: Happy kid playing with toys, warm lighting */}
          <img 
            src="https://images.unsplash.com/photo-1519689680058-324335c77eba?q=80&w=2070&auto=format&fit=crop" 
            alt="Happy child playing" 
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-primary/80 to-transparent" />
        </div>

        <div className="container relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-xl text-white space-y-6"
          >
            <h1 className="font-display text-5xl md:text-7xl font-bold leading-tight">
              Playful Style,<br />
              <span className="text-secondary">Premium Comfort.</span>
            </h1>
            <p className="text-lg md:text-xl text-white/90 font-light max-w-md">
              Discover our curated collection of luxury clothing and timeless toys designed for the little moments that matter.
            </p>
            <div className="pt-4 flex flex-col sm:flex-row gap-4">
              <Link href="/category/clothing">
                <Button size="lg" className="rounded-full px-8 text-lg h-14 bg-white text-primary hover:bg-secondary">
                  Shop Collection
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-display text-4xl font-bold text-primary mb-4">Shop by Category</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Explore our thoughtfully organized collections, each piece chosen for quality and charm.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Clothing Category */}
            <Link href="/category/clothing">
              <motion.div 
                whileHover={{ y: -10 }}
                className="group cursor-pointer relative aspect-[4/5] rounded-3xl overflow-hidden shadow-md"
              >
                {/* Unsplash: Stylish kids clothing rack or detail shot */}
                <img 
                  src="https://images.unsplash.com/photo-1514090458221-65bb69cf63e6?q=80&w=2070&auto=format&fit=crop" 
                  alt="Clothing" 
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/30 transition-colors" />
                <div className="absolute bottom-8 left-8 text-white">
                  <h3 className="font-display text-3xl font-bold mb-2">Clothing</h3>
                  <div className="flex items-center text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity transform translate-y-4 group-hover:translate-y-0 duration-300">
                    View Collection <ArrowRight className="ml-2 w-4 h-4" />
                  </div>
                </div>
              </motion.div>
            </Link>

            {/* Toys Category */}
            <Link href="/category/toys">
              <motion.div 
                whileHover={{ y: -10 }}
                className="group cursor-pointer relative aspect-[4/5] rounded-3xl overflow-hidden shadow-md"
              >
                {/* Unsplash: Wooden toys or premium plush */}
                <img 
                  src="https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?q=80&w=2070&auto=format&fit=crop" 
                  alt="Toys" 
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/30 transition-colors" />
                <div className="absolute bottom-8 left-8 text-white">
                  <h3 className="font-display text-3xl font-bold mb-2">Toys</h3>
                  <div className="flex items-center text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity transform translate-y-4 group-hover:translate-y-0 duration-300">
                    View Collection <ArrowRight className="ml-2 w-4 h-4" />
                  </div>
                </div>
              </motion.div>
            </Link>

            {/* Accessories Category */}
            <Link href="/category/accessories">
              <motion.div 
                whileHover={{ y: -10 }}
                className="group cursor-pointer relative aspect-[4/5] rounded-3xl overflow-hidden shadow-md"
              >
                {/* Unsplash: Kids hat or backpack */}
                <img 
                  src="https://images.unsplash.com/photo-1617331529322-6e273f324209?q=80&w=1974&auto=format&fit=crop" 
                  alt="Accessories" 
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/30 transition-colors" />
                <div className="absolute bottom-8 left-8 text-white">
                  <h3 className="font-display text-3xl font-bold mb-2">Accessories</h3>
                  <div className="flex items-center text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity transform translate-y-4 group-hover:translate-y-0 duration-300">
                    View Collection <ArrowRight className="ml-2 w-4 h-4" />
                  </div>
                </div>
              </motion.div>
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Banner */}
      <section className="py-24 bg-secondary/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center px-3 py-1 rounded-full bg-white text-primary text-xs font-bold uppercase tracking-wide">
                <Star className="w-3 h-3 mr-1 fill-current" /> Premium Quality
              </div>
              <h2 className="font-display text-4xl md:text-5xl font-bold text-primary leading-tight">
                Designed for comfort,<br />built for adventure.
              </h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                We believe that children's clothing should be as durable as it is beautiful. Our fabrics are sourced from the finest mills, ensuring softness against delicate skin while withstanding the rigors of playtime.
              </p>
              <div className="pt-4">
                <Link href="/about">
                  <Button variant="outline" className="rounded-full px-8 border-primary text-primary hover:bg-primary hover:text-white transition-all">
                    Our Story
                  </Button>
                </Link>
              </div>
            </div>
            <div className="relative">
              <div className="absolute -inset-4 bg-white/50 rounded-full blur-3xl z-0" />
              {/* Unsplash: Detailed shot of fabric texture or cute baby shoes */}
              <img 
                src="https://images.unsplash.com/photo-1522771753035-1a5b65196c73?q=80&w=2070&auto=format&fit=crop" 
                alt="Quality details" 
                className="relative z-10 rounded-3xl shadow-2xl rotate-2 hover:rotate-0 transition-transform duration-500"
              />
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <ChatWidget />
    </div>
  );
}
