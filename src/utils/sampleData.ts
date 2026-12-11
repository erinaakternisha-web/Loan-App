import { Borrower, FollowUpLog, Loan, LoanPackageAmount } from '../types/ledger';
import { addDaysISO, getTodayISO, toBengaliDigits } from './bengali';
import { applyPaymentToLoan, generateInstallments } from './loanMath';

function makeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makeAvatarSvg(initials: string, bg: string, fg: string): string {
  return makeSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <rect width="240" height="240" fill="${bg}"/>
      <circle cx="120" cy="96" r="42" fill="${fg}" fill-opacity="0.16"/>
      <path d="M52 212c0-38 30-62 68-62s68 24 68 62" fill="${fg}" fill-opacity="0.16"/>
      <text x="120" y="132" text-anchor="middle" font-family="sans-serif" font-size="52" font-weight="700" fill="${fg}">${initials}</text>
    </svg>`
  );
}

function makeNidSvg(side: 'front' | 'back', name: string, nidNumber: string): string {
  if (side === 'front') {
    return makeSvgDataUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
        <rect width="640" height="400" rx="20" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
        <rect x="0" y="0" width="640" height="72" rx="20" fill="#065F46"/>
        <rect x="0" y="48" width="640" height="24" fill="#065F46"/>
        <text x="320" y="42" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">জাতীয় পরিচয়পত্র (নমুনা সম্মুখ ভাগ)</text>
        <rect x="36" y="108" width="136" height="168" rx="10" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
        <circle cx="104" cy="172" r="28" fill="#64748B"/>
        <path d="M56 262c0-26 22-44 48-44s48 18 48 44" fill="#64748B"/>
        <text x="204" y="142" font-family="sans-serif" font-size="18" fill="#475569">নাম:</text>
        <text x="204" y="176" font-family="sans-serif" font-size="26" font-weight="700" fill="#0F172A">${name}</text>
        <text x="204" y="226" font-family="sans-serif" font-size="18" fill="#475569">NID নম্বর:</text>
        <text x="204" y="262" font-family="monospace" font-size="26" font-weight="700" fill="#065F46">${toBengaliDigits(nidNumber)}</text>
        <rect x="36" y="312" width="568" height="48" rx="8" fill="#EEF2F6"/>
        <text x="320" y="343" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#475569">নমুনা যাচাই দলিল — ব্যক্তিগত লেজার সংরক্ষণ</text>
      </svg>`
    );
  }
  return makeSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
      <rect width="640" height="400" rx="20" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
      <rect x="36" y="36" width="568" height="60" rx="8" fill="#1E293B"/>
      <text x="320" y="73" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="600" fill="#F8FAFC">জাতীয় পরিচয়পত্র (নমুনা পেছনের ভাগ)</text>
      <text x="48" y="146" font-family="sans-serif" font-size="18" fill="#334155">ঠিকানা: ঢাকা মহানগর, বাংলাদেশ (নমুনা)</text>
      <text x="48" y="184" font-family="sans-serif" font-size="18" fill="#334155">রক্তের গ্রুপ: B+  |  পরিচিতি: ${toBengaliDigits(nidNumber)}</text>
      <rect x="48" y="224" width="544" height="84" rx="8" fill="#E2E8F0"/>
      <g fill="#0F172A" opacity="0.75">
        <rect x="74" y="242" width="8" height="48"/><rect x="90" y="242" width="4" height="48"/>
        <rect x="102" y="242" width="12" height="48"/><rect x="122" y="242" width="6" height="48"/>
        <rect x="136" y="242" width="10" height="48"/><rect x="156" y="242" width="4" height="48"/>
        <rect x="168" y="242" width="14" height="48"/><rect x="192" y="242" width="6" height="48"/>
        <rect x="208" y="242" width="10" height="48"/><rect x="228" y="242" width="4" height="48"/>
        <rect x="242" y="242" width="12" height="48"/><rect x="266" y="242" width="8" height="48"/>
        <rect x="284" y="242" width="6" height="48"/><rect x="300" y="242" width="14" height="48"/>
        <rect x="324" y="242" width="4" height="48"/><rect x="338" y="242" width="10" height="48"/>
        <rect x="358" y="242" width="6" height="48"/><rect x="374" y="242" width="12" height="48"/>
        <rect x="396" y="242" width="4" height="48"/><rect x="410" y="242" width="10" height="48"/>
        <rect x="432" y="242" width="8" height="48"/><rect x="450" y="242" width="14" height="48"/>
        <rect x="476" y="242" width="6" height="48"/><rect x="492" y="242" width="10" height="48"/>
        <rect x="514" y="242" width="8" height="48"/><rect x="532" y="242" width="12" height="48"/>
      </g>
      <text x="320" y="356" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#64748B">নিরাপত্তা নথি — শুধুমাত্র মালিকের ব্যবহারের জন্য</text>
    </svg>`
  );
}

function makeChequeSvg(bankName: string, chequeNo: string, accountNo: string, holderName: string): string {
  return makeSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="320" viewBox="0 0 700 320">
      <rect width="700" height="320" rx="14" fill="#F0FDF4" stroke="#86EFAC" stroke-width="3"/>
      <rect x="24" y="24" width="652" height="54" rx="8" fill="#047857"/>
      <text x="44" y="58" font-family="sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${bankName}</text>
      <text x="656" y="57" text-anchor="end" font-family="monospace" font-size="18" fill="#D1FAE5">চেক নং: ${toBengaliDigits(chequeNo)}</text>
      <text x="36" y="124" font-family="sans-serif" font-size="18" fill="#334155">অ্যাকাউন্টধারী: <tspan font-weight="700" fill="#0F172A">${holderName}</tspan></text>
      <line x1="36" y1="176" x2="664" y2="176" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="6 4"/>
      <text x="36" y="220" font-family="sans-serif" font-size="17" fill="#475569">স্যালারি অ্যাকাউন্ট নম্বর:</text>
      <text x="36" y="252" font-family="monospace" font-size="22" font-weight="700" fill="#065F46">${toBengaliDigits(accountNo)}</text>
      <rect x="460" y="210" width="204" height="58" rx="8" fill="#FFFFFF" stroke="#CBD5E1"/>
      <text x="562" y="245" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#475569">জামানত চেক (নমুনা)</text>
    </svg>`
  );
}

export function createSampleDataset(): {
  borrowers: Borrower[];
  loans: Loan[];
  followUps: FollowUpLog[];
} {
  const today = getTodayISO();
  const nowIso = new Date().toISOString();

  const borrowers: Borrower[] = [
    {
      id: 'brw_sample_1',
      fullName: 'মোঃ রফিকুল ইসলাম',
      phone: '01711-245890',
      guardianName: 'আব্দুল করিম (পিতা)',
      guardianPhone: '01715-884321',
      workplaceName: 'তিতাস গার্মেন্টস লিঃ, গাজীপুর',
      workplacePhone: '02-9261450',
      personalPin: '4821',
      nidNumber: '1988269451234',
      nidFrontImage: makeNidSvg('front', 'মোঃ রফিকুল ইসলাম', '1988269451234'),
      nidBackImage: makeNidSvg('back', 'মোঃ রফিকুল ইসলাম', '1988269451234'),
      profilePhoto: makeAvatarSvg('র', '#ECFDF5', '#065F46'),
      bankName: 'ডাচ-বাংলা ব্যাংক পিএলসি',
      bankBranch: 'গাজীপুর চৌরাস্তা শাখা',
      bankAccountNumber: '151.105.0049821',
      chequeNumber: 'DBBL-784512',
      chequeImage: makeChequeSvg('ডাচ-বাংলা ব্যাংক পিএলসি', 'DBBL-784512', '151.105.0049821', 'মোঃ রফিকুল ইসলাম'),
      tag: 'সময়মতো দেয়',
      notes: 'প্রতি মাসের ৫ তারিখে বেতন পান। ২ সপ্তাহের মেয়াদে ধার নিয়েছেন।',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'brw_sample_2',
      fullName: 'নাজমুল হাসান সোহেল',
      phone: '01819-632145',
      guardianName: 'শামসুল হক (পিতা)',
      guardianPhone: '01812-339104',
      workplaceName: 'স্টার নিটিং অ্যান্ড ডাইং, সাভার',
      workplacePhone: '01730-091122',
      personalPin: '9054',
      nidNumber: '1991334789012',
      nidFrontImage: makeNidSvg('front', 'নাজমুল হাসান সোহেল', '1991334789012'),
      nidBackImage: makeNidSvg('back', 'নাজমুল হাসান সোহেল', '1991334789012'),
      profilePhoto: makeAvatarSvg('ন', '#FEF3C7', '#92400E'),
      bankName: 'ইসলামী ব্যাংক বাংলাদেশ',
      bankBranch: 'সাভার বাজার শাখা',
      bankAccountNumber: '2050.214.02.0087412',
      chequeNumber: 'IBBL-332198',
      chequeImage: makeChequeSvg('ইসলামী ব্যাংক বাংলাদেশ', 'IBBL-332198', '2050.214.02.0087412', 'নাজমুল হাসান সোহেল'),
      tag: 'কড়া তাগাদা প্রয়োজন',
      notes: '৩ সপ্তাহ মেয়াদে ১০,০০০ টাকা নিয়েছেন। শেষ তারিখ পার হয়ে গেছে।',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'brw_sample_3',
      fullName: 'সালমা আক্তার',
      phone: '01914-775230',
      guardianName: 'জাকির হোসেন (স্বামী)',
      guardianPhone: '01911-502841',
      workplaceName: 'সানরাইজ ফার্মাসিউটিক্যালস, টঙ্গী',
      workplacePhone: '01755-610293',
      personalPin: '3176',
      nidNumber: '1993448120956',
      nidFrontImage: makeNidSvg('front', 'সালমা আক্তার', '1993448120956'),
      nidBackImage: makeNidSvg('back', 'সালমা আক্তার', '1993448120956'),
      profilePhoto: makeAvatarSvg('সা', '#EFF6FF', '#1D4ED8'),
      bankName: 'ব্র্যাক ব্যাংক পিএলসি',
      bankBranch: 'টঙ্গী কলেজ গেট শাখা',
      bankAccountNumber: '150920441289001',
      chequeNumber: 'BRAC-559041',
      chequeImage: makeChequeSvg('ব্র্যাক ব্যাংক পিএলসি', 'BRAC-559041', '150920441289001', 'সালমা আক্তার'),
      tag: 'দেরি করে',
      notes: '১ সপ্তাহ মেয়াদে ২,০০০ টাকা নিয়ে ১,৪০০ টাকা দিয়েছেন, বাকি ১,০০০ টাকা বাকি।',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'brw_sample_4',
      fullName: 'কামরুল ইসলাম বাবু',
      phone: '01674-901283',
      guardianName: 'হাবিবুর রহমান (পিতা)',
      guardianPhone: '01722-418902',
      workplaceName: 'মেঘনা ট্রান্সপোর্ট এজেন্সি',
      workplacePhone: '01844-119200',
      personalPin: '6620',
      nidNumber: '1986112938475',
      nidFrontImage: makeNidSvg('front', 'কামরুল ইসলাম বাবু', '1986112938475'),
      nidBackImage: makeNidSvg('back', 'কামরুল ইসলাম বাবু', '1986112938475'),
      profilePhoto: makeAvatarSvg('কা', '#F1F5F9', '#334155'),
      bankName: 'সিটি ব্যাংক পিএলসি',
      bankBranch: 'মিরপুর ১০ শাখা',
      bankAccountNumber: '2102948102931',
      chequeNumber: 'CITY-910244',
      chequeImage: makeChequeSvg('সিটি ব্যাংক পিএলসি', 'CITY-910244', '2102948102931', 'কামরুল ইসলাম বাবু'),
      tag: 'সময়মতো দেয়',
      notes: '৪ সপ্তাহের ১,০০০ টাকার লোন সম্পূর্ণ ১,৮০০ টাকায় পরিশোধ করেছেন।',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // Loan 1: ৳5,000 for 2 weeks -> total payable ৳7,000 (40% profit), due today
  const loan1Start = addDaysISO(today, -14);
  const loan1: Loan = {
    id: 'loan_sample_1',
    borrowerId: 'brw_sample_1',
    principal: 5000 as LoanPackageAmount,
    weeklyProfitRate: 0.2,
    tenureWeeks: 2,
    repaymentMode: 'end_of_term',
    startDate: loan1Start,
    installments: generateInstallments(5000, loan1Start, 2, 'end_of_term'),
    notes: '২ সপ্তাহ মেয়াদে ৫,০০০ টাকা — মোট পরিশোধযোগ্য ৭,০০০ টাকা',
    createdAt: nowIso,
  };

  // Loan 2: ৳10,000 started 31 days ago (past 4 weeks max -> overdue at ৳18,000, paid ৳6,000, remaining ৳12,000)
  const loan2Start = addDaysISO(today, -31);
  let loan2: Loan = {
    id: 'loan_sample_2',
    borrowerId: 'brw_sample_2',
    principal: 10000 as LoanPackageAmount,
    weeklyProfitRate: 0.2,
    tenureWeeks: 3,
    repaymentMode: 'end_of_term',
    startDate: loan2Start,
    installments: generateInstallments(10000, loan2Start, 3, 'end_of_term'),
    notes: '৪র্থ সপ্তাহ অতিক্রান্ত (মূলধন ১০,০০০ + ৮০% লাভ = ১৮,০০০ টাকা)',
    createdAt: nowIso,
  };
  loan2 = applyPaymentToLoan(loan2, 4, 6000, addDaysISO(today, -5), 'আংশিক ৬,০০০ টাকা জমা', today);

  // Loan 3: ৳2,000 started 10 days ago with 1-week plan -> rolled over to 2nd week automatically (৳2,800 total, ৳1,400 paid)
  const loan3Start = addDaysISO(today, -10);
  let loan3: Loan = {
    id: 'loan_sample_3',
    borrowerId: 'brw_sample_3',
    principal: 2000 as LoanPackageAmount,
    weeklyProfitRate: 0.2,
    tenureWeeks: 1,
    repaymentMode: 'end_of_term',
    startDate: loan3Start,
    installments: generateInstallments(2000, loan3Start, 1, 'end_of_term'),
    notes: '১ম সপ্তাহে পরিশোধ না করায় ২য় সপ্তাহ চলমান (মোট ২,৮০০ টাকা)',
    createdAt: nowIso,
  };
  loan3 = applyPaymentToLoan(loan3, 2, 1400, addDaysISO(today, -2), 'আংশিক ১,৪০০ টাকা জমা', today);

  // Loan 4: ৳1,000 for 4 weeks -> total payable ৳1,800 (80% profit), settled
  const loan4Start = addDaysISO(today, -32);
  let loan4: Loan = {
    id: 'loan_sample_4',
    borrowerId: 'brw_sample_4',
    principal: 1000 as LoanPackageAmount,
    weeklyProfitRate: 0.2,
    tenureWeeks: 4,
    repaymentMode: 'end_of_term',
    startDate: loan4Start,
    installments: generateInstallments(1000, loan4Start, 4, 'end_of_term'),
    notes: '৪ সপ্তাহ মেয়াদে ১,০০০ টাকা — মোট ১,৮০০ টাকা পরিশোধিত',
    createdAt: nowIso,
  };
  loan4 = applyPaymentToLoan(loan4, 4, 1800, addDaysISO(loan4Start, 28), '৪র্থ সপ্তাহে সম্পূর্ণ ১,৮০০ টাকা পরিশোধ');

  const followUps: FollowUpLog[] = [
    {
      id: 'flw_sample_1',
      borrowerId: 'brw_sample_2',
      loanId: 'loan_sample_2',
      type: 'ফোন কল',
      date: addDaysISO(today, -2),
      note: 'সোহেল ভাইকে কল দেওয়া হয়েছিল। ৪ সপ্তাহ অতিক্রান্ত হওয়ায় মোট ১৮,০০০ টাকার মধ্যে ৬,০০০ টাকা জমা দিয়েছেন, বাকি ১২,০০০ টাকা আগামীকাল দেবেন বলেছেন।',
      promisedDate: addDaysISO(today, 1),
      createdAt: nowIso,
    },
    {
      id: 'flw_sample_2',
      borrowerId: 'brw_sample_3',
      loanId: 'loan_sample_3',
      type: 'সরাসরি সাক্ষাৎ',
      date: addDaysISO(today, -2),
      note: 'টঙ্গী গেটে দেখা করে ১,৪০০ টাকা আদায় করা হয়েছে। ১ম সপ্তাহে শেষ না হওয়ায় ২য় সপ্তাহে মোট ২,৮০০ টাকার মধ্যে বাকি ১,৪০০ টাকা চলতি সপ্তাহে দেওয়ার কথা বলেছেন।',
      promisedDate: addDaysISO(today, 2),
      createdAt: nowIso,
    },
    {
      id: 'flw_sample_3',
      borrowerId: 'brw_sample_1',
      loanId: 'loan_sample_1',
      type: 'বার্তা / মেসেজ',
      date: today,
      note: 'আজ ২ সপ্তাহের মেয়াদ পূর্ণ হওয়ায় মোট ৭,০০০ টাকা পরিশোধের নির্ধারিত তারিখ মনে করিয়ে মেসেজ পাঠানো হয়েছে।',
      promisedDate: today,
      createdAt: nowIso,
    },
  ];

  return {
    borrowers,
    loans: [loan1, loan2, loan3, loan4],
    followUps,
  };
}
