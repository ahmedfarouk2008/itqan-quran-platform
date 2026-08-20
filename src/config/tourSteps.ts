type Gender = 'male' | 'female' | null | undefined;

// Tour copy is conjugated for the viewer's own gender (2nd-person verbs like
// "تابعي"/"تابع") — falls back to the masculine form when gender isn't set,
// matching the convention in roleLabel.ts.
export const getStudentTourSteps = (gender: Gender) => {
    const isFemale = gender === 'female';

    return [
        {
            element: '#tour-student-welcome',
            popover: {
                title: 'مرحباً بك في إتقان',
                description: 'هذه لوحة التحكم الخاصة بك، حيث يمكنك متابعة تقدمك وجلساتك.',
                side: "bottom" as const,
                align: 'start' as const
            }
        },
        {
            element: '#tour-student-session',
            popover: {
                title: 'جلستك القادمة',
                description: 'هنا تظهر تفاصيل جلستك القادمة وزر الانضمام.',
                side: "bottom" as const,
                align: 'start' as const
            }
        },
        {
            element: '#tour-student-progress',
            popover: {
                title: 'تقدمك في الحفظ',
                description: isFemale
                    ? 'تابعي تقدمك في حفظ القرآن الكريم، السورة والآية الحالية.'
                    : 'تابع تقدمك في حفظ القرآن الكريم، السورة والآية الحالية.',
                side: "top" as const,
                align: 'start' as const
            }
        },
        {
            element: '#tour-student-latest-record',
            popover: {
                title: 'آخر سجل متابعة',
                description: isFemale
                    ? 'هنا تجدين تفاصيل آخر حصة وتقييم معلمك وملاحظاته.'
                    : 'هنا تجد تفاصيل آخر حصة وتقييم معلمك وملاحظاته.',
                side: "top" as const,
                align: 'start' as const
            }
        },
        {
            element: '.bottom-nav',
            popover: {
                title: 'التنقل السريع',
                description: isFemale
                    ? 'استخدمي الشريط السفلي للتنقل بين الصفحات المختلفة بسهولة.'
                    : 'استخدم الشريط السفلي للتنقل بين الصفحات المختلفة بسهولة.',
                side: "top" as const,
                align: 'center' as const
            }
        }
    ];
};

export const getTeacherTourSteps = (gender: Gender) => {
    const isFemale = gender === 'female';

    return [
        {
            element: '#tour-teacher-welcome',
            popover: {
                title: isFemale ? 'مرحباً بك يا معلمة' : 'مرحباً بك يا معلم',
                description: 'هذه لوحة التحكم الخاصة بك لإدارة الطلاب والجلسات.',
                side: "bottom" as const,
                align: 'start' as const
            }
        },
        {
            element: '#tour-teacher-stats',
            popover: {
                title: 'إحصائيات سريعة',
                description: 'نظرة عامة على عدد الطلاب والجلسات والتقييم.',
                side: "bottom" as const,
                align: 'start' as const
            }
        },
        {
            element: '#tour-teacher-upcoming',
            popover: {
                title: 'الجلسات القادمة',
                description: 'قائمة بجلساتك القادمة لليوم، يمكنك الانضمام منها مباشرة.',
                side: "left" as const,
                align: 'start' as const
            }
        },
        {
            element: '#tour-teacher-actions',
            popover: {
                title: 'إجراءات سريعة',
                description: isFemale
                    ? 'أزرار سريعة لإضافة طالب أو جدولة جلسة جديدة.'
                    : 'أزرار سريعة لإضافة طالب أو جدولة جلسة جديدة.',
                side: "top" as const,
                align: 'start' as const
            }
        },
        {
            element: '.bottom-nav',
            popover: {
                title: 'التنقل',
                description: isFemale
                    ? 'تنقلي بين الطلاب، الجلسات، والواجبات من هنا.'
                    : 'تنقل بين الطلاب، الجلسات، والواجبات من هنا.',
                side: "top" as const,
                align: 'center' as const
            }
        }
    ];
};
