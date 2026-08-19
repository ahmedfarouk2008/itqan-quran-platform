import React, { useMemo, useState } from 'react';
import { BookMarked, Search, ArrowRight, RefreshCw } from 'lucide-react';
import { useQuran, QuranSurah } from '../../hooks/useQuran';
import '../../styles/pages/quran.css';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const toArabicDigits = (n: number): string => String(n).split('').map((d) => ARABIC_DIGITS[Number(d)] ?? d).join('');

const QuranPage: React.FC = () => {
    const { surahs, isLoading, error, refresh } = useQuran();
    const [selectedSurahNumber, setSelectedSurahNumber] = useState<number | null>(null);
    const [search, setSearch] = useState('');

    const filteredSurahs = useMemo(() => {
        const term = search.trim();
        if (!term) return surahs;
        return surahs.filter((s) => s.name.includes(term) || s.englishName.toLowerCase().includes(term.toLowerCase()));
    }, [surahs, search]);

    const currentSurah: QuranSurah | null = surahs.find((s) => s.number === selectedSurahNumber) || null;

    // Al-Fatiha's own first ayah *is* the Basmalah, verbatim, in this same trusted
    // dataset — reusing it as the reference string (rather than typing the phrase
    // out by hand) means the split below can never introduce a transcription
    // mismatch of its own. Every other surah's uthmani text embeds this same
    // phrase as an unnumbered prefix on ayah 1 (except At-Tawbah, 9, which has
    // none at all) — standard mushaf layout gives it its own line rather than
    // running it into the first numbered ayah.
    //
    // Al-Fatiha's stored text carries a leading invisible BOM character (U+FEFF)
    // that no other surah's text has — invisible on screen, but it silently broke
    // every startsWith() comparison below until stripped here.
    const BOM_PATTERN = /^﻿/;
    const bismillah = surahs[0]?.ayahs[0]?.text.replace(BOM_PATTERN, '') || null;

    return (
        <div className="quran-page animate-fadeIn">
            <header className="page-header">
                <div>
                    <h1 className="page-title">
                        <BookMarked size={26} />
                        المصحف الشريف
                    </h1>
                    <p className="page-subtitle">
                        النص العثماني كاملاً — قراءة فقط، من نص Tanzil الموثّق عبر AlQuran Cloud
                    </p>
                </div>
            </header>

            {error ? (
                <div className="card card-body quran-error">
                    <p>{error.message}</p>
                    <button className="btn btn-primary" onClick={() => refresh()}>
                        <RefreshCw size={16} />
                        إعادة المحاولة
                    </button>
                </div>
            ) : isLoading ? (
                <div className="admin-empty-state">جاري تحميل المصحف...</div>
            ) : !currentSurah ? (
                <div className="card quran-surah-list">
                    <div className="quran-search">
                        <Search size={16} />
                        <input
                            type="text"
                            placeholder="ابحث عن سورة..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <ul className="quran-surah-grid">
                        {filteredSurahs.map((surah) => (
                            <li key={surah.number}>
                                <button className="quran-surah-item" onClick={() => setSelectedSurahNumber(surah.number)}>
                                    <span className="quran-surah-number">{toArabicDigits(surah.number)}</span>
                                    <span className="quran-surah-info">
                                        <span className="quran-surah-name">{surah.name}</span>
                                        <span className="quran-surah-meta">
                                            {surah.ayahs.length} آية · {surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : (
                <div className="card quran-reader">
                    <div className="quran-reader-header">
                        <button className="btn btn-outline btn-sm" onClick={() => setSelectedSurahNumber(null)}>
                            <ArrowRight size={16} />
                            كل السور
                        </button>
                        <div className="quran-reader-title">
                            <h2>{currentSurah.name}</h2>
                            <span className="quran-surah-meta">
                                {currentSurah.ayahs.length} آية · {currentSurah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}
                            </span>
                        </div>
                    </div>
                    <div className="quran-text" dir="rtl">
                        {currentSurah.ayahs.map((ayah) => {
                            const isOpeningAyah = ayah.numberInSurah === 1 && currentSurah.number !== 9;

                            // Al-Fatiha: ayah 1 *is* the Basmalah itself — keep its
                            // number, just give it its own line instead of running
                            // straight into ayah 2.
                            if (isOpeningAyah && currentSurah.number === 1) {
                                return (
                                    <p key={ayah.number} className="quran-bismillah">
                                        {ayah.text}
                                        <span className="quran-ayah-number">﴿{toArabicDigits(ayah.numberInSurah)}﴾</span>
                                    </p>
                                );
                            }

                            // Every other surah's text embeds the Basmalah as an
                            // unnumbered prefix on ayah 1 — split it onto its own
                            // line and number only the actual first ayah.
                            if (isOpeningAyah && bismillah && ayah.text.startsWith(bismillah)) {
                                const rest = ayah.text.slice(bismillah.length).trim();
                                return (
                                    <React.Fragment key={ayah.number}>
                                        <p className="quran-bismillah">{bismillah}</p>
                                        <span className="quran-ayah">
                                            {rest}
                                            <span className="quran-ayah-number">﴿{toArabicDigits(ayah.numberInSurah)}﴾</span>
                                        </span>
                                    </React.Fragment>
                                );
                            }

                            return (
                                <span key={ayah.number} className="quran-ayah">
                                    {ayah.text}
                                    <span className="quran-ayah-number">﴿{toArabicDigits(ayah.numberInSurah)}﴾</span>
                                </span>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export default React.memo(QuranPage);
