import { createContext, useContext } from 'react';
import type { SearchEngine } from '../search/search';
import type { CatalogIndex } from './types';

export interface Catalog {
  index: CatalogIndex;
  engine: SearchEngine;
}

export const CatalogContext = createContext<Catalog | null>(null);

export function useCatalog(): Catalog {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error('useCatalog needs a CatalogContext provider');
  return catalog;
}
