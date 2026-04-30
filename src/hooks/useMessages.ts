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
import { Message } from '@/types';

export function useMessages() {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [hasMore, setHasMore] = React.useState(true);
  const [lastDoc, setLastDoc] = React.useState<QueryDocumentSnapshot<DocumentData> | null>(null);

  const PAGE_SIZE = 10;

  const fetchMessages = async (isNext = false) => {
    try {
      setLoading(true);
      const messagesRef = collection(db, 'messages');
      
      let q = query(messagesRef, orderBy('createdAt', 'desc'), limit(PAGE_SIZE));

      if (isNext && lastDoc) {
        q = query(messagesRef, orderBy('createdAt', 'desc'), startAfter(lastDoc), limit(PAGE_SIZE));
      }

      const snapshot = await getDocs(q);
      const newData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as Message[];
      
      setMessages(prev => isNext ? [...prev, ...newData] : newData);
      setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
      setHasMore(snapshot.docs.length === PAGE_SIZE);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'messages');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchMessages();
  }, []);

  return { messages, loading, hasMore, loadMore: () => fetchMessages(true), refresh: () => fetchMessages(false) };
}
