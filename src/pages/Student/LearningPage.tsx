import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import StudentProgressCard from '../Shared/StudentProgressCard';
import '../../styles/pages/learning.css';

// ==============================================
// Learning Page - صفحة التعلّم (حفظ فقط)
// ==============================================

interface LearningPageProps {
  onNavigate: (tab: string) => void;
}

const noop = async () => ({ error: null });

const LearningPage: React.FC<LearningPageProps> = () => {
  const { profile } = useAuth();

  // Use profile data or defaults
  const data = {
    currentSurah: profile?.current_surah || 'لم يبدأ',
    memorizedAyahs: profile?.memorized_ayahs || 0, // Now represents Juz
  };

  return (
    <div className="learning-page animate-fadeIn">
      {/* Page Header */}
      <header className="page-header">
        <h1 className="page-title">الحفظ</h1>
        <p className="page-subtitle">تابع رحلتك في حفظ القرآن الكريم</p>
      </header>

      {/* Content */}
      <div className="learning-content">
        <div className="hifz-content">
          {/* Current Target Card */}
          <div className="current-target-card card">
            <div className="card-header">
              <h3>الهدف الحالي</h3>
              <span className="badge badge-hifz">حفظ</span>
            </div>
            <div className="card-body">
              <div className="surah-info">
                <h2 className="surah-name">سورة {data.currentSurah}</h2>
                <div className="ayah-range">
                  <span>الجزء الحالي: {data.memorizedAyahs}</span>
                </div>
              </div>

              {/* Progress Removed */}
            </div>
          </div>

        </div>

        {profile && (
          <StudentProgressCard
            student={profile}
            canManage={false}
            currentUserName={profile.name}
            onUpdateStudent={noop}
          />
        )}
      </div>
    </div>
  );
};

export default React.memo(LearningPage);
