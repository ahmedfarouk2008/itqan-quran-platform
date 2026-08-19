import { useState, useEffect, useCallback } from 'react';

// ==============================================
// Quran Hook - جلب المصحف الشريف كاملاً (نص عثماني)
// ==============================================
// The full text is fetched at runtime from AlQuran Cloud's public API rather than
// bundled/typed by hand, specifically so the app never risks a transcription
// error: the "quran-uthmani" edition mirrors the verified Tanzil.net text, the
// same source widely used by Quran.com and other established Quran apps.
// Cached in localStorage after the first successful fetch (~1.5MB of text) so
// repeat visits don't re-download the whole Quran.
const QURAN_API_URL = 'https://api.alquran.cloud/v1/quran/quran-uthmani';
const CACHE_KEY = 'itqan_quran_uthmani_v1';

export interface QuranAyah {
    number: number;
    numberInSurah: number;
    text: string;
}

export interface QuranSurah {
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation: string;
    revelationType: string;
    ayahs: QuranAyah[];
}

interface UseQuranReturn {
    surahs: QuranSurah[];
    isLoading: boolean;
    error: Error | null;
    refresh: () => Promise<void>;
}

const readCache = (): QuranSurah[] | null => {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        return raw ? (JSON.parse(raw) as QuranSurah[]) : null;
    } catch {
        return null;
    }
};

const writeCache = (surahs: QuranSurah[]): void => {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(surahs));
    } catch (err) {
        console.warn('Could not cache Quran text locally:', err);
    }
};

export const useQuran = (): UseQuranReturn => {
    const [surahs, setSurahs] = useState<QuranSurah[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const load = useCallback(async (forceRefresh = false) => {
        setIsLoading(true);
        setError(null);

        if (!forceRefresh) {
            const cached = readCache();
            if (cached && cached.length === 114) {
                setSurahs(cached);
                setIsLoading(false);
                return;
            }
        }

        try {
            const response = await fetch(QURAN_API_URL);
            if (!response.ok) {
                throw new Error('تعذّر الاتصال بمصدر النص القرآني. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
            }
            const json = await response.json();
            if (json.code !== 200 || !Array.isArray(json.data?.surahs) || json.data.surahs.length !== 114) {
                throw new Error('استجابة غير متوقعة من مصدر النص القرآني.');
            }
            const data = json.data.surahs as QuranSurah[];
            setSurahs(data);
            writeCache(data);
        } catch (err) {
            setError(err instanceof Error ? err : new Error('حدث خطأ أثناء تحميل المصحف'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    return {
        surahs,
        isLoading,
        error,
        refresh: () => load(true),
    };
};
