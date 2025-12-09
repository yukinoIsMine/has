'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Search,
  ShoppingCart,
  Minus,
  Plus,
  Trash2,
  CreditCard,
  Banknote,
  Home
} from 'lucide-react';
import { useInventory } from '@/hooks/useInventory';
import { useCartStore } from '@/stores/cartStore';
import { Product, ProductCategory } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { CheckoutDialog } from '@/components/pos/CheckoutDialog';
import { Separator } from '@/components/ui/separator';

const categoryColors: Record<ProductCategory, string> = {
  food: 'bg-orange-500 hover:bg-orange-600',
  beverage: 'bg-blue-500 hover:bg-blue-600',
  alcohol: 'bg-purple-500 hover:bg-purple-600',
  service: 'bg-green-500 hover:bg-green-600',
  other: 'bg-gray-500 hover:bg-gray-600',
};

export default function POSPage() {
  const { products } = useInventory();
  const { items, addItem, updateQuantity, removeItem, clearCart, getTotal } = useCartStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>('all');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const categories: (ProductCategory | 'all')[] = ['all', 'food', 'beverage', 'alcohol', 'service', 'other'];

  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      const inStock = product.stock > 0;
      return matchesSearch && matchesCategory && inStock;
    });
  }, [products, searchQuery, selectedCategory]);

  const handleAddToCart = (product: Product) => {
    addItem({
      productId: product.id,
      name: product.name,
      quantity: 1,
      price: product.price,
      subtotal: product.price,
    });
  };

  const handleUpdateQuantity = (productId: string, change: number) => {
    const item = items.find(i => i.productId === productId);
    if (!item) return;
    
    const newQuantity = item.quantity + change;
    if (newQuantity <= 0) {
      removeItem(productId);
    } else {
      updateQuantity(productId, newQuantity);
    }
  };

  const total = getTotal();
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <DashboardLayout>
      <div className="h-[calc(100vh-5rem)] flex flex-col">
        {/* Header */}
        <div className="mb-4">
          <h1 className="text-3xl font-bold text-gray-900">Point of Sale</h1>
          <p className="text-gray-600 mt-1">Touch-friendly POS system with Charge to Room</p>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 overflow-hidden">
          {/* Products Section (Left - 2/3) */}
          <div className="lg:col-span-2 flex flex-col space-y-4 overflow-hidden">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-12 text-lg"
              />
            </div>

            {/* Category Buttons */}
            <div className="flex gap-2 overflow-x-auto pb-2">
              {categories.map((category) => (
                <Button
                  key={category}
                  variant={selectedCategory === category ? 'default' : 'outline'}
                  size="lg"
                  onClick={() => setSelectedCategory(category)}
                  className={`min-w-fit capitalize ${
                    selectedCategory === category && category !== 'all'
                      ? categoryColors[category as ProductCategory]
                      : ''
                  }`}
                >
                  {category === 'all' ? 'All' : category}
                </Button>
              ))}
            </div>

            {/* Products Grid */}
            <div className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredProducts.map((product) => (
                  <Card
                    key={product.id}
                    className="cursor-pointer hover:shadow-lg transition-shadow active:scale-95"
                    onClick={() => handleAddToCart(product)}
                  >
                    <CardContent className="p-4">
                      <div className="aspect-square bg-gray-100 rounded-lg mb-3 flex items-center justify-center">
                        <span className="text-4xl">
                          {product.category === 'food' ? '🍽️' :
                           product.category === 'beverage' ? '☕' :
                           product.category === 'alcohol' ? '🍷' :
                           product.category === 'service' ? '🛎️' : '📦'}
                        </span>
                      </div>
                      <h3 className="font-semibold text-sm line-clamp-2 mb-1">{product.name}</h3>
                      <p className="text-lg font-bold text-green-600">{formatCurrency(product.price)}</p>
                      <p className="text-xs text-gray-500">Stock: {product.stock}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              {filteredProducts.length === 0 && (
                <div className="flex items-center justify-center h-full">
                  <p className="text-gray-500">No products found</p>
                </div>
              )}
            </div>
          </div>

          {/* Cart Section (Right - 1/3) */}
          <div className="lg:col-span-1 flex flex-col">
            <Card className="flex-1 flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5" />
                    Cart ({itemCount})
                  </span>
                  {items.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearCart}
                      className="text-red-600 hover:text-red-700"
                    >
                      Clear
                    </Button>
                  )}
                </CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="flex-1 flex flex-col pt-4 overflow-hidden">
                {/* Cart Items */}
                <div className="flex-1 overflow-y-auto space-y-2 mb-4">
                  {items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400">
                      <ShoppingCart className="h-12 w-12 mb-2" />
                      <p>Cart is empty</p>
                    </div>
                  ) : (
                    items.map((item) => (
                      <div key={item.productId} className="bg-gray-50 p-3 rounded-lg">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-semibold text-sm flex-1">{item.name}</h4>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0 text-red-600"
                            onClick={() => removeItem(item.productId)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => handleUpdateQuantity(item.productId, -1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-8 text-center font-medium">{item.quantity}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => handleUpdateQuantity(item.productId, 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-500">{formatCurrency(item.price)} each</p>
                            <p className="font-bold">{formatCurrency(item.subtotal)}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Total and Checkout */}
                <div className="space-y-3 border-t pt-4">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold">Total:</span>
                    <span className="text-2xl font-bold text-green-600">{formatCurrency(total)}</span>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      size="lg"
                      variant="outline"
                      disabled={items.length === 0}
                      onClick={() => setCheckoutOpen(true)}
                      className="col-span-3"
                    >
                      <Banknote className="h-4 w-4 mr-2" />
                      Cash
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      disabled={items.length === 0}
                      onClick={() => setCheckoutOpen(true)}
                      className="col-span-3"
                    >
                      <CreditCard className="h-4 w-4 mr-2" />
                      Card
                    </Button>
                    <Button
                      size="lg"
                      variant="default"
                      disabled={items.length === 0}
                      onClick={() => setCheckoutOpen(true)}
                      className="col-span-3 bg-blue-600 hover:bg-blue-700"
                    >
                      <Home className="h-4 w-4 mr-2" />
                      Charge to Room
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Checkout Dialog */}
      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
      />
    </DashboardLayout>
  );
}
