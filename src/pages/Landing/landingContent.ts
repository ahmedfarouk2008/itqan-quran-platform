// ==============================================
// بيانات صفحة البداية — عدّل هنا فقط
// أي قيمة null (أو قائمة فاضية) = القسم أو السطر الخاص بها لا يظهر للزائر.
// لا تكتب هنا رقماً أو وعداً غير حقيقي: الصفحة عامة.
// ==============================================

export type LandingContent = {
    /** رقم الواتساب بالصيغة الدولية أرقام فقط، مثال: '201001234567' */
    whatsapp: string | null;
    /** السعر الشهري بالجنيه لكل باقة — null يعرض «كلّمنا للسعر» على واتساب */
    prices: { plan_4: number | null; plan_8: number | null };
    /** الفئات التي نستقبلها، مثال: { title: 'للأطفال', description: 'من سن ٦ سنوات...' } */
    audiences: Array<{ title: string; description: string }>;
    /** خطوات اختيار المعلمين كما تحدث فعلاً */
    teacherSelection: Array<{ title: string; description: string }>;
};

export const landingContent: LandingContent = {
    whatsapp: '201557264324',
    prices: { plan_4: null, plan_8: null },
    audiences: [
        { title: 'للأطفال', description: 'من سن ٦ سنوات، مع معلم أو معلمة يتابع حفظ طفلك وحضوره جلسة بعد جلسة.' },
        { title: 'للكبار', description: 'في أي سن، سواء كنت تبدأ من أول سورة أو تريد تحسين تلاوتك وتجويدك.' },
    ],
    teacherSelection: [
        { title: 'معلمون مجازون', description: 'معلمونا ومعلماتنا حاصلون على إجازات في القرآن الكريم.' },
        { title: 'اختبارات قبل القبول', description: 'لا ينضم المعلم إلى المنصة إلا بعد اجتياز اختباراتنا.' },
    ],
};

export const whatsappUrl = (phone: string, message = 'السلام عليكم، أريد الاستفسار عن منصة إتقان') =>
    `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
