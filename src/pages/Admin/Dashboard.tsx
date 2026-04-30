import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, 
  Image as ImageIcon, 
  MessageSquare, 
  Settings, 
  Plus, 
  LogOut,
  Edit,
  Trash2,
  Check,
  X,
  Save,
  Camera
} from 'lucide-react';
import { Student, GalleryImage, Message } from '@/types';
import { MOCK_STUDENTS, MOCK_GALLERY } from '@/data/mock';
import { Button } from '@/components/ui/Button';
import { useNavigate } from 'react-router-dom';

import { db, auth, handleFirestoreError, OperationType } from '@/lib/firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  limit, 
  writeBatch
} from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { compressImageToBase64 } from '@/lib/storage';

export function AdminDashboard() {
  const [activeTab, setActiveTab] = React.useState('students');
  const [students, setStudents] = React.useState<Student[]>([]);
  const [editingStudent, setEditingStudent] = React.useState<Student | null>(null);
  const [isAdding, setIsAdding] = React.useState(false);
  
  const [gallery, setGallery] = React.useState<GalleryImage[]>([]);
  const [editingImage, setEditingImage] = React.useState<GalleryImage | null>(null);
  const [isAddingImage, setIsAddingImage] = React.useState(false);
  const [showPhotoPicker, setShowPhotoPicker] = React.useState(false);

  const [messages, setMessages] = React.useState<Message[]>([]);
  const [isUploading, setIsUploading] = React.useState(false);
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);

  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      // Students - limited to 50 for dashboard view to save quota
      const studentQuery = query(collection(db, 'students'), orderBy('name', 'asc'), limit(50));
      const studentSnapshot = await getDocs(studentQuery);
      setStudents(studentSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as Student[]);

      // Gallery - limited to 40
      const galleryQuery = query(collection(db, 'gallery'), orderBy('date', 'desc'), limit(40));
      const gallerySnapshot = await getDocs(galleryQuery);
      setGallery(gallerySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as GalleryImage[]);

      // Messages - limited to 30
      const messageQuery = query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(30));
      const messageSnapshot = await getDocs(messageQuery);
      setMessages(messageSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as Message[]);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'Dashboard Data');
    }
  };

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        navigate('/admin/login');
        return;
      }

      if (user.email !== 'davvahadikusuma@gmail.com') {
        alert('Akses ditolak. Email Anda tidak terdaftar sebagai admin.');
        signOut(auth);
        navigate('/admin/login');
        return;
      }

      localStorage.setItem('isAdminAuthenticated', 'true');
      fetchData();
    });

    return () => unsubscribe();
  }, [navigate]);

  const handleLogout = async () => {
    await signOut(auth);
    localStorage.removeItem('isAdminAuthenticated');
    navigate('/admin/login');
  };

  const handleDeleteStudent = async (id: string) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus data siswa ini?')) {
      try {
        await deleteDoc(doc(db, 'students', id));
        // Update local state to save quota (avoid re-fetch)
        setStudents(prev => prev.filter(s => s.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `students/${id}`);
      }
    }
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;

    try {
      setIsUploading(true);
      let photoUrl = editingStudent.photoUrl;

      if (pendingFile) {
        photoUrl = await compressImageToBase64(pendingFile);
      }

      const cleanData = {
        name: editingStudent.name || '',
        nickname: editingStudent.nickname || '',
        photoUrl: photoUrl || '',
        bio: editingStudent.bio || '',
        quotes: editingStudent.quotes || '',
        instagram: editingStudent.instagram || '',
      };
      
      await updateDoc(doc(db, 'students', editingStudent.id), cleanData);
      
      // Update local state
      setStudents(prev => prev.map(s => s.id === editingStudent.id ? { ...s, ...cleanData } : s));
      setEditingStudent(null);
      setPendingFile(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `students/${editingStudent.id}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) {
      console.error('No editingStudent data');
      return;
    }

    try {
      setIsUploading(true);
      console.log('Adding student...', editingStudent.name);
      let photoUrl = editingStudent.photoUrl;

      if (pendingFile) {
        photoUrl = await compressImageToBase64(pendingFile);
      }

      const cleanData = {
        name: editingStudent.name || '',
        nickname: editingStudent.nickname || '',
        photoUrl: photoUrl || '',
        bio: editingStudent.bio || '',
        quotes: editingStudent.quotes || '',
        instagram: editingStudent.instagram || '',
        createdAt: Date.now()
      };

      console.log('Sending data to Firestore branch students:', cleanData);
      const docRef = await addDoc(collection(db, 'students'), cleanData);
      console.log('Student added successfully with ID:', docRef.id);
      
      // Update local state
      setStudents(prev => [{ ...cleanData, id: docRef.id } as Student, ...prev]);
      setIsAdding(false);
      setEditingStudent(null);
      setPendingFile(null);
      alert('Siswa berhasil ditambahkan!');
    } catch (error) {
      console.error('Error adding student:', error);
      handleFirestoreError(error, OperationType.CREATE, 'students');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteImage = async (id: string) => {
    if (!id) {
      console.error('Cannot delete image: Missing ID');
      return;
    }
    
    if (window.confirm('Hapus foto ini dari galeri?')) {
      try {
        console.log('Deleting gallery image:', id);
        await deleteDoc(doc(db, 'gallery', id));
        // Update local state to avoid re-fetch and save quota
        setGallery(prev => prev.filter(img => img.id !== id));
        alert('Foto berhasil dihapus dari galeri.');
      } catch (error) {
        console.error('Error deleting image:', error);
        handleFirestoreError(error, OperationType.DELETE, `gallery/${id}`);
      }
    }
  };

  const handleUpdateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingImage || !editingImage.id) {
      console.error('Cannot update image: Missing editing data or ID');
      return;
    }

    try {
      setIsUploading(true);
      console.log('Updating gallery image info...', editingImage.id);
      let url = editingImage.url;

      if (pendingFile) {
        url = await compressImageToBase64(pendingFile);
      }

      const cleanData = {
        url: url || '',
        caption: editingImage.caption || '',
        date: editingImage.date || Date.now()
      };

      await updateDoc(doc(db, 'gallery', editingImage.id), cleanData);
      
      // Update local state
      setGallery(prev => prev.map(img => img.id === editingImage.id ? { ...img, ...cleanData } : img));
      
      // Reset state
      setEditingImage(null);
      setIsAddingImage(false);
      setPendingFile(null);
      alert('Informasi foto berhasil diperbarui!');
    } catch (error) {
      console.error('Error updating gallery image:', error);
      handleFirestoreError(error, OperationType.UPDATE, `gallery/${editingImage.id}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingImage) {
      console.error('No editingImage data');
      return;
    }

    try {
      setIsUploading(true);
      console.log('Adding gallery image...');
      let url = editingImage.url;

      if (pendingFile) {
        url = await compressImageToBase64(pendingFile);
      }

      const cleanData = {
        url: url || '',
        caption: editingImage.caption || '',
        date: Date.now()
      };

      console.log('Sending data to Firestore branch gallery:', cleanData);
      const docRef = await addDoc(collection(db, 'gallery'), cleanData);
      console.log('Gallery image added successfully with ID:', docRef.id);
      
      setGallery(prev => [{ ...cleanData, id: docRef.id } as GalleryImage, ...prev]);
      setIsAddingImage(false);
      setEditingImage(null);
      setPendingFile(null);
      alert('Foto berhasil ditambahkan ke galeri!');
    } catch (error) {
      console.error('Error adding gallery image:', error);
      handleFirestoreError(error, OperationType.CREATE, 'gallery');
    } finally {
      setIsUploading(false);
    }
  };

  const startAdding = () => {
    setEditingStudent({
      id: '',
      name: '',
      nickname: '',
      photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=2574&auto=format&fit=crop',
      bio: '',
      quotes: '',
      instagram: '',
      createdAt: Date.now()
    });
    setIsAdding(true);
  };

  const startAddingImage = () => {
    setEditingImage({
      id: '',
      url: '',
      caption: '',
      date: Date.now()
    });
    setIsAddingImage(true);
  };

  const handleApproveMessage = async (id: string) => {
    try {
      await updateDoc(doc(db, 'messages', id), { approved: true });
      setMessages(prev => prev.map(m => m.id === id ? { ...m, approved: true } : m));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `messages/${id}`);
    }
  };

  const handleRejectMessage = async (id: string) => {
    if (window.confirm('Hapus pesan ini?')) {
      try {
        await deleteDoc(doc(db, 'messages', id));
        setMessages(prev => prev.filter(m => m.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `messages/${id}`);
      }
    }
  };

  const clearAllData = async (collectionName: string) => {
    if (!window.confirm(`Hapus SEMUA data di koleksi ${collectionName}? Tindakan ini tidak bisa dibatalkan.`)) return;
    
    try {
      setIsUploading(true);
      const snapshot = await getDocs(query(collection(db, collectionName), limit(500)));
      const batch = writeBatch(db);
      
      snapshot.docs.forEach((d) => {
        batch.delete(d.ref);
      });

      await batch.commit();
      
      alert(`Berhasil menghapus data di ${collectionName}`);
      if (collectionName === 'students') setStudents([]);
      if (collectionName === 'gallery') setGallery([]);
      if (collectionName === 'messages') setMessages([]);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, collectionName);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSeedData = async () => {
    if (!window.confirm('Apakah Anda ingin mengunggah 36 data siswa awal ke database?')) return;
    
    try {
      setIsUploading(true);
      const batch = writeBatch(db);
      
      // Seed Students
      MOCK_STUDENTS.forEach((student) => {
        const studentRef = doc(collection(db, 'students'));
        const { id, ...data } = student;
        batch.set(studentRef, {
          ...data,
          createdAt: Date.now()
        });
      });

      // Seed Gallery
      MOCK_GALLERY.forEach((img) => {
        const imgRef = doc(collection(db, 'gallery'));
        const { id, ...data } = img;
        batch.set(imgRef, {
          ...data,
          date: Date.now()
        });
      });

      await batch.commit();
      alert('Berhasil mengunggah data awal (36 Siswa & Galeri)!');
      fetchData(); // Refresh current list
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'Seeding Data');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'student' | 'gallery') => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPendingFile(file);

    const reader = new FileReader();
    reader.onloadend = () => {
      const previewUrl = reader.result as string;
      if (type === 'student' && editingStudent) {
        setEditingStudent({ ...editingStudent, photoUrl: previewUrl });
      } else if (type === 'gallery' && editingImage) {
        setEditingImage({ ...editingImage, url: previewUrl });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-black min-h-screen pt-24 pb-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 border-b border-gold/10 pb-8">
          <div>
            <h1 className="text-4xl font-serif text-white mb-2">Dashboard Management</h1>
            <p className="text-white/40 text-sm tracking-widest uppercase flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> Sesi Aktif: Super Admin
            </p>
          </div>
          <div className="flex gap-4">
            <Button 
              variant="outline" 
              onClick={fetchData}
              className="border-gold/20 text-gold hover:bg-gold/10"
            >
              Refresh Data
            </Button>
            <Button 
              variant="ghost" 
              onClick={handleLogout}
              className="text-red-400 hover:text-red-500 hover:bg-red-500/10"
            >
              <LogOut size={16} className="mr-2" /> Keluar
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-12">
          {/* Sidebar Tabs */}
          <div className="lg:col-span-3">
            <div className="flex flex-col gap-2 sticky top-32">
              {[
                { id: 'students', label: 'Kelola Siswa', icon: Users },
                { id: 'gallery', label: 'Kelola Galeri', icon: ImageIcon },
                { id: 'messages', label: 'Moderasi Pesan', icon: MessageSquare },
                { id: 'settings', label: 'Pengaturan App', icon: Settings },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-4 px-6 py-4 text-sm uppercase tracking-widest transition-all ${
                    activeTab === tab.id 
                    ? 'bg-gold text-black font-semibold' 
                    : 'text-white/50 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <tab.icon size={18} />
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Main Content Area */}
          <div className="lg:col-span-9">
            {activeTab === 'students' && (
              <div className="space-y-8">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-serif text-gold">Daftar Siswa ({students.length})</h2>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => clearAllData('students')} disabled={isUploading} className="text-red-500 border-red-500/20 hover:bg-red-500/10">
                      {isUploading ? 'Menghapus...' : 'Hapus Semua'}
                    </Button>
                    <Button size="sm" onClick={startAdding}>
                      <Plus size={14} className="mr-2" /> Tambah Siswa
                    </Button>
                  </div>
                </div>
                
                <div className="grid gap-px bg-gold/10 border border-gold/10">
                  {students.map(student => (
                    <div key={student.id} className="bg-zinc-950 p-6 flex flex-col sm:flex-row items-center gap-6 group hover:bg-zinc-900 transition-colors">
                      <img src={student.photoUrl} className="w-16 h-16 object-cover border border-gold/10" alt={student.name} />
                      <div className="flex-grow text-center sm:text-left">
                        <h4 className="text-white font-medium">{student.name}</h4>
                        <p className="text-white/40 text-xs tracking-wider uppercase">Nick: {student.nickname}</p>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => setEditingStudent(student)}
                          className="p-2 text-white/30 hover:text-gold transition-colors"
                        >
                          <Edit size={16} />
                        </button>
                        <button 
                          onClick={() => handleDeleteStudent(student.id)}
                          className="p-2 text-white/30 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'gallery' && (
              <div className="space-y-8">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-serif text-gold">Kelola Galeri ({gallery.length})</h2>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => clearAllData('gallery')} disabled={isUploading} className="text-red-500 border-red-500/20 hover:bg-red-500/10">
                      {isUploading ? 'Menghapus...' : 'Hapus Semua'}
                    </Button>
                    <Button size="sm" onClick={startAddingImage}>
                      <Plus size={14} className="mr-2" /> Upload Foto
                    </Button>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                  {gallery.map(img => (
                    <div key={img.id} className="relative aspect-square border border-gold/10 group overflow-hidden bg-zinc-900">
                      <img src={img.url} className="w-full h-full object-cover transition-transform group-hover:scale-105" alt={img.caption} />
                      <div className="absolute inset-0 bg-black/40 md:bg-black/60 md:opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                        <button 
                          onClick={() => setEditingImage(img)}
                          className="p-3 bg-white text-black rounded-full hover:bg-gold transition-all transform hover:scale-110 shadow-lg"
                          title="Edit"
                        >
                          <Edit size={18} />
                        </button>
                        <button 
                          onClick={() => handleDeleteImage(img.id)}
                          className="p-3 bg-red-500 text-white rounded-full hover:bg-red-600 transition-all transform hover:scale-110 shadow-lg"
                          title="Hapus"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
                        <p className="text-[10px] text-white truncate uppercase tracking-widest">{img.caption}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'messages' && (
              <div className="space-y-8">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-serif text-gold">Antrean Moderasi</h2>
                  <div className="flex items-center gap-6">
                    <Button size="sm" variant="outline" onClick={() => clearAllData('messages')} disabled={isUploading} className="text-red-500 border-red-500/20 hover:bg-red-500/10">
                      {isUploading ? 'Menghapus...' : 'Hapus Semua'}
                    </Button>
                    <div className="flex gap-4 text-xs tracking-widest uppercase text-white/40">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500" /> Pending: {messages.filter(m => !m.approved).length}</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> Disetujui: {messages.filter(m => m.approved).length}</span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  {messages.length === 0 ? (
                    <div className="p-20 text-center border border-dashed border-white/10 text-white/20 italic">
                      Tidak ada pesan untuk dimoderasi.
                    </div>
                  ) : (
                    messages.map(msg => (
                      <div key={msg.id} className={`bg-zinc-950 p-8 border ${msg.approved ? 'border-green-500/20' : 'border-gold/10'} font-sans relative group transition-all`}>
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <span className="text-gold text-[10px] uppercase tracking-widest font-bold">Dari: {msg.author}</span>
                            <span className="block text-white/20 text-[8px] uppercase tracking-widest mt-1">
                              {new Date(msg.createdAt).toLocaleString('id-ID')}
                            </span>
                          </div>
                          <div className="flex gap-4">
                            {!msg.approved && (
                              <button 
                                onClick={() => handleApproveMessage(msg.id)}
                                className="text-green-500 flex items-center gap-1 text-[10px] uppercase tracking-widest hover:underline"
                              >
                                <Check size={14} /> Setujui
                              </button>
                            )}
                            <button 
                              onClick={() => handleRejectMessage(msg.id)}
                              className="text-red-500 flex items-center gap-1 text-[10px] uppercase tracking-widest hover:underline"
                            >
                              <X size={14} /> {msg.approved ? 'Hapus' : 'Tolak'}
                            </button>
                          </div>
                        </div>
                        <p className={`text-white/70 italic text-lg leading-relaxed font-serif ${!msg.approved ? 'opacity-100' : 'opacity-40 hover:opacity-100 transition-opacity'}`}>
                          "{msg.content}"
                        </p>
                        {msg.approved && (
                          <div className="absolute top-4 right-1/2 translate-x-1/2 pointer-events-none">
                            <span className="text-[8px] uppercase tracking-[0.3em] text-green-500/30 border border-green-500/20 px-2 py-1">Published</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-8 max-w-2xl">
                <h2 className="text-2xl font-serif text-gold">Pengaturan Aplikasi</h2>
                <div className="space-y-6">
                  <div className="p-6 bg-zinc-950 border border-gold/10">
                    <h3 className="text-white font-medium mb-4">Inisialisasi Data</h3>
                    <p className="text-white/40 text-sm mb-6">Gunakan ini jika database masih kosong untuk mengisi 36 data nama siswa sesuai absen.</p>
                    <Button 
                      onClick={handleSeedData}
                      disabled={isUploading}
                      className="w-full"
                    >
                      {isUploading ? 'Memproses...' : 'Unggah Data Siswa Awal'}
                    </Button>
                  </div>

                  <div className="p-6 bg-zinc-950 border border-gold/10">
                    <h3 className="text-white font-medium mb-4">Reset Database (Firestore)</h3>
                    <p className="text-white/40 text-sm mb-6">Menghapus semua data dari Firestore secara permanen.</p>
                    <div className="flex gap-4">
                      <Button 
                        variant="ghost" 
                        onClick={() => clearAllData('students')}
                        className="text-red-500 hover:bg-red-500/10 flex-grow"
                      >
                        Reset Siswa
                      </Button>
                      <Button 
                        variant="ghost" 
                        onClick={() => clearAllData('gallery')}
                        className="text-red-500 hover:bg-red-500/10 flex-grow"
                      >
                        Reset Galeri
                      </Button>
                      <Button 
                        variant="ghost" 
                        onClick={() => clearAllData('messages')}
                        className="text-red-500 hover:bg-red-500/10 flex-grow"
                      >
                        Reset Pesan
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit/Add Modals */}
      <AnimatePresence>
        {(editingStudent || isAdding) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { 
                if (showPhotoPicker) setShowPhotoPicker(false);
                else { setEditingStudent(null); setIsAdding(false); }
              }}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            />
            
            {!showPhotoPicker ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative w-full max-w-2xl bg-zinc-950 border border-gold/20 p-8 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-center mb-8 border-b border-gold/10 pb-4">
                  <h3 className="text-2xl font-serif text-gold">
                    {isAdding ? 'Tambah Siswa Baru' : 'Edit Data Siswa'}
                  </h3>
                  <button onClick={() => { setEditingStudent(null); setIsAdding(false); }} className="text-white/50 hover:text-white">
                    <X size={24} />
                  </button>
                </div>

                <form onSubmit={isAdding ? handleAddStudent : handleUpdateStudent} className="space-y-6">
                  <div className="flex flex-col md:flex-row gap-8">
                    <div className="w-32 h-32 relative group shrink-0">
                      <img 
                        src={editingStudent?.photoUrl} 
                        className="w-full h-full object-cover border border-gold/20 bg-zinc-900" 
                        alt="Preview"
                      />
                      <label className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <Camera size={24} className="text-gold" />
                        <input 
                          type="file" 
                          accept="image/*" 
                          className="hidden" 
                          onChange={(e) => handleFileUpload(e, 'student')}
                        />
                      </label>
                    </div>
                    <div className="flex-grow space-y-4">
                      <div>
                        <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Nama Lengkap</label>
                        <input 
                          type="text"
                          value={editingStudent?.name}
                          onChange={(e) => setEditingStudent(prev => prev ? {...prev, name: e.target.value} : null)}
                          className="w-full bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm transition-colors"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Nama Panggilan</label>
                        <input 
                          type="text"
                          value={editingStudent?.nickname}
                          onChange={(e) => setEditingStudent(prev => prev ? {...prev, nickname: e.target.value} : null)}
                          className="w-full bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm transition-colors"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Photo URL / File</label>
                      <div className="flex gap-2">
                        <input 
                          type="text"
                          value={editingStudent?.photoUrl}
                          onChange={(e) => setEditingStudent(prev => prev ? {...prev, photoUrl: e.target.value} : null)}
                          className="flex-grow bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm transition-colors"
                          placeholder="https://images.unsplash.com/..."
                        />
                        <label className="px-4 py-3 bg-gold/10 border border-gold/20 text-gold text-xs uppercase tracking-widest cursor-pointer hover:bg-gold hover:text-black transition-colors shrink-0">
                          Pilih File
                          <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={(e) => handleFileUpload(e, 'student')}
                          />
                        </label>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setShowPhotoPicker(true)}>Pilih Galeri</Button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Instagram Username</label>
                      <input 
                        type="text"
                        value={editingStudent?.instagram}
                        onChange={(e) => setEditingStudent(prev => prev ? {...prev, instagram: e.target.value} : null)}
                        className="w-full bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Biografi</label>
                      <textarea 
                        value={editingStudent?.bio}
                        onChange={(e) => setEditingStudent(prev => prev ? {...prev, bio: e.target.value} : null)}
                        className="w-full bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm min-h-[100px] transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Quotes / Kata Bijak</label>
                      <input 
                        type="text"
                        value={editingStudent?.quotes}
                        onChange={(e) => setEditingStudent(prev => prev ? {...prev, quotes: e.target.value} : null)}
                        className="w-full bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm transition-colors"
                      />
                    </div>
                  </div>

                  <div className="pt-6 border-t border-gold/10 flex gap-4">
                    <Button type="submit" className="flex-grow" disabled={isUploading}>
                      {isUploading ? (
                         <span className="flex items-center gap-2">
                           <motion.span 
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                            className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full"
                           />
                           Mengunggah...
                         </span>
                      ) : (
                        <>
                          <Save size={18} className="mr-2" /> 
                          {isAdding ? 'Simpan Siswa' : 'Update Data'}
                        </>
                      )}
                    </Button>
                    <Button 
                      type="button" 
                      variant="ghost" 
                      disabled={isUploading}
                      onClick={() => { setEditingStudent(null); setIsAdding(false); setPendingFile(null); }}
                      className="flex-grow"
                    >
                      Batal
                    </Button>
                  </div>
                </form>
              </motion.div>
            ) : (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative w-full max-w-4xl bg-zinc-950 border border-gold/20 p-8 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-center mb-8 border-b border-gold/10 pb-4">
                  <h3 className="text-2xl font-serif text-gold">Pilih Foto dari Galeri</h3>
                  <button onClick={() => setShowPhotoPicker(false)} className="text-white/50 hover:text-white">
                    <X size={24} />
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {gallery.map(img => (
                    <button
                      key={img.id}
                      onClick={() => {
                        setEditingStudent(prev => prev ? {...prev, photoUrl: img.url} : null);
                        setShowPhotoPicker(false);
                      }}
                      className="aspect-square border border-gold/10 overflow-hidden hover:border-gold transition-colors bg-zinc-900"
                    >
                      <img src={img.url} className="w-full h-full object-cover" alt="Gallery" />
                    </button>
                  ))}
                  {gallery.length === 0 && (
                    <p className="col-span-full text-center text-white/30 py-20 italic">Galeri kosong. Tambahkan foto di tab Galeri terlebih dahulu.</p>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        )}

        {(editingImage || isAddingImage) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setEditingImage(null); setIsAddingImage(false); }}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-xl bg-zinc-950 border border-gold/20 p-8"
            >
              <div className="flex justify-between items-center mb-8 border-b border-gold/10 pb-4">
                <h3 className="text-2xl font-serif text-gold">
                  {isAddingImage ? 'Tambah Foto Galeri' : 'Edit Info Foto'}
                </h3>
                <button onClick={() => { setEditingImage(null); setIsAddingImage(false); }} className="text-white/50 hover:text-white">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={isAddingImage ? handleAddImage : handleUpdateImage} className="space-y-6">
                <div className="aspect-video w-full bg-zinc-900 border border-gold/10 overflow-hidden mb-6 relative group">
                  {editingImage?.url ? (
                    <img src={editingImage.url} className="w-full h-full object-cover" alt="Preview" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white/20">
                      <ImageIcon size={48} className="mb-2" />
                      <p className="text-xs uppercase tracking-widest">Klik untuk pilih foto</p>
                    </div>
                  )}
                  <label className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                    <Camera size={32} className="text-gold" />
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      onChange={(e) => handleFileUpload(e, 'gallery')}
                    />
                  </label>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Pilih dari Perangkat atau Masukkan URL</label>
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        value={editingImage?.url}
                        onChange={(e) => setEditingImage(prev => prev ? {...prev, url: e.target.value} : null)}
                        className="flex-grow bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm transition-colors"
                        placeholder="https://images.unsplash.com/..."
                      />
                      <label className="px-4 py-3 bg-gold/10 border border-gold/20 text-gold text-xs uppercase tracking-widest cursor-pointer hover:bg-gold hover:text-black transition-colors shrink-0">
                        Pilih File
                        <input 
                          type="file" 
                          accept="image/*" 
                          className="hidden" 
                          onChange={(e) => handleFileUpload(e, 'gallery')}
                        />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-widest text-gold/60 mb-2">Keterangan (Caption)</label>
                    <input 
                      type="text"
                      value={editingImage?.caption}
                      onChange={(e) => setEditingImage(prev => prev ? {...prev, caption: e.target.value} : null)}
                      className="w-full bg-black border border-gold/20 p-3 text-white focus:border-gold outline-none text-sm transition-colors"
                      required
                    />
                  </div>
                </div>

                <div className="pt-6 border-t border-gold/10 flex gap-4">
                  <Button type="submit" className="flex-grow" disabled={isUploading}>
                    {isUploading ? (
                       <span className="flex items-center gap-2">
                         <motion.span 
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                          className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full"
                         />
                         Mengunggah...
                       </span>
                    ) : (
                      <>
                        <Save size={18} className="mr-2" /> 
                        {isAddingImage ? 'Simpan Foto' : 'Simpan Perubahan'}
                      </>
                    )}
                  </Button>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    disabled={isUploading}
                    onClick={() => { setEditingImage(null); setIsAddingImage(false); setPendingFile(null); }}
                    className="flex-grow"
                  >
                    Batal
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
