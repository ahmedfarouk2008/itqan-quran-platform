// Gendered Arabic role labels (طالب/طالبة, معلم/معلمة). Falls back to the
// masculine form when gender isn't set (legacy accounts created before the
// gender field existed).
export const getRoleLabel = (role: string, gender?: 'male' | 'female' | null): string => {
    const isFemale = gender === 'female';

    if (role === 'admin') return 'أدمن';
    if (role === 'teacher') return isFemale ? 'معلمة' : 'معلم';
    return isFemale ? 'طالبة' : 'طالب';
};
