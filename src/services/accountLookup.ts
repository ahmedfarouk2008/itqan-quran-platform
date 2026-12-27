import { deleteDoc, doc, getDoc } from 'firebase/firestore';
import { db, Profile } from '../lib/firebase';

// Frees a deleted account's phone/username login entries so they can be
// registered again. Existing entries can't be overwritten by another account
// (see firestore.rules). Best effort: the account itself is already deleted.
export const removeAccountLookups = async (account?: Profile): Promise<void> => {
    if (!account?.email) return;

    const paths: Array<[string, string]> = [];
    if (account.phone) paths.push(['phone_lookup', account.phone.trim()]);
    if (account.username) paths.push(['username_lookup', account.username.toLowerCase()]);

    for (const [collectionName, id] of paths) {
        try {
            const ref = doc(db, collectionName, id);
            const snap = await getDoc(ref);
            // A shared phone may belong to another account — leave that one alone.
            if (snap.exists() && snap.data().email === account.email) await deleteDoc(ref);
        } catch (err) {
            console.error(`Error removing ${collectionName} entry:`, err);
        }
    }
};
