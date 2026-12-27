import catalog from '../../../data/catalog.json';
export const studyCatalog = catalog;
export const studyEnabled = () => process.env.VERCEL_ENV === 'preview' ||
  (process.env.NODE_ENV === 'development' && process.env.ENABLE_LOCAL_DESIGN_PREVIEW === 'true');
