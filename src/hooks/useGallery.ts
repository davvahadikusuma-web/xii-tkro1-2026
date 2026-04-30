import React from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  getDocs, 
  startAfter, 
  QueryDocumentSnapshot,
  DocumentData
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { GalleryImage } from '@/types';

export function useGallery() {
  const [images, setImages] = React.useState<GalleryImage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [hasMore, setHasMore] = React.useState(true);
  const [lastDoc, setLastDoc] = React.useState<QueryDocumentSnapshot<DocumentData> | null>(null);

  const PAGE_SIZE = 8;

  const fetchGallery = async (isNext = false) => {
    try {
      setLoading(true);
      const galleryRef = collection(db, 'gallery');
      
      let q = query(galleryRef, orderBy('date', 'desc'), limit(PAGE_SIZE));

      if (isNext && lastDoc) {
        q = query(galleryRef, orderBy('date', 'desc'), startAfter(lastDoc), limit(PAGE_SIZE));
      }

      const snapshot = await getDocs(q);
      const newData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as GalleryImage[];
      
      setImages(prev => isNext ? [...prev, ...newData] : newData);
      setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
      setHasMore(snapshot.docs.length === PAGE_SIZE);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'gallery');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchGallery();
  }, []);

  return { images, loading, hasMore, loadMore: () => fetchGallery(true), refresh: () => fetchGallery(false) };
}
