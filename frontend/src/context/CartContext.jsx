import React, { createContext, useContext, useState, useMemo } from 'react';
<<<<<<< HEAD
=======
import { useToast } from '../components/ui/ToastProvider';
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03

const CartContext = createContext(null);

export function CartProvider({ children }) {
<<<<<<< HEAD
=======
  const toast = useToast();
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
  const [items, setItems] = useState([]);
  const [orderNotes, setOrderNotes] = useState('');

  const addToCart = (product, qty = 1, notes = '') => {
    if (!product.is_available) {
<<<<<<< HEAD
      alert(`Maaf, menu ${product.name} sedang habis.`);
=======
      toast.error(`Maaf, menu ${product.name} sedang habis.`);
>>>>>>> 0da1a5300e0ec4204f53649925235779da837b03
      return;
    }

    setItems((prevItems) => {
      const existingIndex = prevItems.findIndex((item) => item.product.id === product.id);
      if (existingIndex > -1) {
        const updated = [...prevItems];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + qty,
        };
        return updated;
      }
      return [...prevItems, { product, quantity: qty, notes }];
    });
  };

  const updateQuantity = (productId, qty) => {
    if (qty <= 0) {
      removeFromCart(productId);
      return;
    }
    setItems((prevItems) =>
      prevItems.map((item) =>
        item.product.id === productId ? { ...item, quantity: qty } : item
      )
    );
  };

  const updateNotes = (productId, notes) => {
    setItems((prevItems) =>
      prevItems.map((item) =>
        item.product.id === productId ? { ...item, notes } : item
      )
    );
  };

  const removeFromCart = (productId) => {
    setItems((prevItems) => prevItems.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setItems([]);
    setOrderNotes('');
  };

  const itemCount = useMemo(() => {
    return items.reduce((sum, item) => sum + item.quantity, 0);
  }, [items]);

  const total = useMemo(() => {
    return items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        orderNotes,
        setOrderNotes,
        addToCart,
        updateQuantity,
        updateNotes,
        removeFromCart,
        clearCart,
        itemCount,
        total,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
