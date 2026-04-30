import React from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  getDocs, 
  startAfter, 
  QueryDocumentSnapshot,
  DocumentData,
  doc,
  getDoc
} from 'firebase/firestore';

export function useStudent(id: string | undefined) {
  const [student, setStudent] = React.useState<Student | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!id) return;

    const fetchStudent = async () => {
      try {
        setLoading(true);
        const docRef = doc(db, 'students', id);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setStudent({ ...docSnap.data(), id: docSnap.id } as Student);
        } else {
          setError('Siswa tidak ditemukan');
        }
      } catch (err: any) {
        handleFirestoreError(err, OperationType.GET, `students/${id}`);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchStudent();
  }, [id]);

  return { student, loading, error };
}
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { Student } from '@/types';

export function useStudents() {
  const [students, setStudents] = React.useState<Student[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [hasMore, setHasMore] = React.useState(true);
  const [lastDoc, setLastDoc] = React.useState<QueryDocumentSnapshot<DocumentData> | null>(null);

  const PAGE_SIZE = 12;

  const fetchStudents = async (isNext = false) => {
    try {
      setLoading(true);
      const studentsRef = collection(db, 'students');
      
      let q = query(studentsRef, orderBy('name', 'asc'), limit(PAGE_SIZE));

      if (isNext && lastDoc) {
        q = query(studentsRef, orderBy('name', 'asc'), startAfter(lastDoc), limit(PAGE_SIZE));
      }

      const snapshot = await getDocs(q);
      const newData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as Student[];
      
      setStudents(prev => isNext ? [...prev, ...newData] : newData);
      setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
      setHasMore(snapshot.docs.length === PAGE_SIZE);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'students');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchStudents();
  }, []);

  return {
    students,
    loading,
    hasMore,
    loadMore: () => fetchStudents(true),
    refresh: () => fetchStudents(false)
  };
}
