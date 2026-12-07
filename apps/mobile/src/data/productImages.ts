import type { ImageSourcePropType } from 'react-native';
import type { Product } from '../types/catalog';

const images: Record<string, ImageSourcePropType> = {
  'product-elote-entero': require('../../assets/products/elote-entero.webp'),
  'product-elote-grande': require('../../assets/products/vaso-grande.webp'),
  'product-elote-mediano': require('../../assets/products/vaso-mediano.png'),
  'product-elote-chico': require('../../assets/products/vaso-chico.jpg'),
  'product-tostilocos': require('../../assets/products/tostitos.png'),
};

const tostitos = require('../../assets/products/tostitos.png') as ImageSourcePropType;
const cocaCola = require('../../assets/products/coca-cola.webp') as ImageSourcePropType;

export function imageForProduct(product: Product): ImageSourcePropType {
  if (product.category === 'bebida') return cocaCola;
  return images[product.id] ?? tostitos;
}
