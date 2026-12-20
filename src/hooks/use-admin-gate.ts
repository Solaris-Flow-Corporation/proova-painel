'use client';

import { useEffect, useMemo, useState } from 'react';
import { doc } from 'firebase/firestore';
import { useDoc, useFirestore, useUser } from '@/firebase';

/**
 * Porteiro das páginas do painel: confere o login e o `isAdmin` do usuário.
 * `verified` só fica true depois de confirmado como admin; use-o para ligar as consultas da página,
 * assim cada página lê do Firestore apenas o que ela mostra, e só depois de liberada.
 */
export function useAdminGate() {
  const db = useFirestore();
  const { user, loading: authLoading } = useUser();
  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user]);
  const { data: userData } = useDoc(userDocRef);

  const [verified, setVerified] = useState(false);
  useEffect(() => {
    if (userData?.isAdmin === true) {
      const timer = setTimeout(() => setVerified(true), 500);
      return () => clearTimeout(timer);
    }
    setVerified(false);
  }, [userData]);

  return {
    db,
    user,
    userData,
    verified,
    /** ainda descobrindo quem é o usuário: mostre o esqueleto */
    loading: authLoading || (!!user && !userData),
    /** terminou de carregar e não é admin: mostre notFound() */
    denied: !user || (!!userData && !userData.isAdmin),
  };
}
