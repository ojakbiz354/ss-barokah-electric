/**
 * Tetapan utama SS Barokah Electrical Enterprise.
 * Semua maklumat di bawah boleh diubah terus melalui Portal Admin (#admin -> Tetapan / Profil).
 */
window.SS_BAROKAH_CONFIG = {
  business: {
    brandTop: 'SS BAROKAH',
    brandSub: 'ELECTRIC',
    companyName: 'SS Barokah Electrical Enterprise',
    contactName: 'SS BAROKAH ELECTRIC',
    phoneDisplay: '012-575 3177',
    phoneHref: '+60125753177',
    whatsappNumber: '60125753177',
    email: 'ssbarokahelectric@gmail.com',
    ratingText: '5.0 · 84 ulasan Google',
    areaHeadline: 'KLANG VALLEY',
    areaSummary: 'Elektrik, Aircond & Renovation Klang Valley',
    heroSubtitle: 'Anda memerlukan perkhidmatan elektrik? Sila hubungi SS BAROKAH ELECTRIC untuk dapatkan bantuan.',
    hoursLabel: 'SETIAP HARI',
    hoursDetail: '8 pagi hingga 10 malam. WhatsApp dulu untuk temujanji atau sebut harga percuma.',
    defaultWaMessage: 'Hi SS BAROKAH ELECTRIC, saya memerlukan bantuan perkhidmatan elektrik. Lokasi: ',
    bankName: 'Maybank',
    bankAccountName: 'SS Barokah Electrical Enterprise',
    bankAccountNo: '',
    ssmNo: '',
    managerRole: 'PENGURUSAN',
    signatureText: 'SS Barokah',
    managerName: 'SS BAROKAH ELECTRIC',
    address: 'Klang Valley, Selangor & Kuala Lumpur',
    logoIcon: 'bulb',
    logoCustom: ''
  },

  firebase: {
    apiKey: 'AIzaSyAFWsoabYZNuNxT6WrxM3L-nMpi0uejrKI',
    authDomain: 'ss-barokah-electric.firebaseapp.com',
    projectId: 'ss-barokah-electric',
    storageBucket: 'ss-barokah-electric.firebasestorage.app',
    messagingSenderId: '583410243138',
    appId: '1:583410243138:web:b2ea6913765016048dffdb',
    measurementId: 'G-485S1PNG1N'
  },

  defaultAdminEmail: 'admin@ssbarokah.com',
  defaultAdminPassword: 'admin123',

  ratingStats: {
    score: '5.0★',
    totalText: '84 ulasan di lokasi Google',
    breakdown: [
      { count: '50', label: 'ulasan · Shah Alam' },
      { count: '25', label: 'ulasan · Klang' },
      { count: '9', label: 'ulasan · Puchong & KL' }
    ]
  },

  switches: [
    {
      id: 'lampu-kipas',
      title: 'LAMPU & KIPAS',
      subtitle: 'pasang / baiki',
      label: 'Lampu & Kipas',
      category: 'Electrical'
    },
    {
      id: 'plug-wiring',
      title: 'PLUG & WIRING',
      subtitle: 'tambah / litar pintas',
      label: 'Plug Point & Wiring',
      category: 'Electrical'
    },
    {
      id: 'trip-db',
      title: 'TRIP / DB BOX',
      subtitle: 'MCB, fius, earthing',
      label: 'Trip / DB Box',
      category: 'Electrical'
    },
    {
      id: 'water-heater',
      title: 'WATER HEATER',
      subtitle: 'pemasangan & ujian',
      label: 'Water Heater',
      category: 'Electrical'
    },
    {
      id: 'aircond',
      title: 'AIRCOND',
      subtitle: 'servis & pasang',
      label: 'Aircond (Servis & Pasang)',
      category: 'Aircond'
    },
    {
      id: 'renovation',
      title: 'RENOVATION',
      subtitle: 'bina & ubah suai',
      label: 'Construction & Renovation',
      category: 'Construction & Renovation'
    },
    {
      id: 'lain-lain',
      title: 'LAIN-LAIN',
      subtitle: 'masalah elektrik / kerja lain',
      label: 'Lain-lain',
      category: 'Lain-lain',
      wide: true
    }
  ],

  services: [
    {
      num: '01',
      title: 'LAMPU & KIPAS SILING',
      tag: 'Electrical',
      switchId: 'lampu-kipas',
      desc: 'Pasang atau tukar kipas siling, lampu downlight, porch dan hiasan, sampai lampu kilang atau gudang.'
    },
    {
      num: '02',
      title: 'PLUG POINT & WIRING',
      tag: 'Electrical',
      switchId: 'plug-wiring',
      desc: 'Tambah atau tukar soket plug di rumah dan pejabat, cari punca litar pintas serta kerja pendawaian lengkap.'
    },
    {
      num: '03',
      title: 'DB BOX, TRIP & EARTHING',
      tag: 'Electrical',
      switchId: 'trip-db',
      desc: 'MCB atau RCCB rosak, elektrik selalu trip, naik taraf papan DB dan pemeriksaan keselamatan earthing.'
    },
    {
      num: '04',
      title: 'WATER HEATER',
      tag: 'Electrical',
      switchId: 'water-heater',
      desc: 'Pemasangan water heater di bilik air lengkap dengan suis keselamatan dan ujian bacaan earthing.'
    },
    {
      num: '05',
      title: 'AIRCOND · SERVIS & PASANG',
      tag: 'Aircond',
      switchId: 'aircond',
      desc: 'Pemasangan unit baru, buka dan pindah aircond, cucian biasa atau chemical wash serta tambah gas.'
    },
    {
      num: '06',
      title: 'CONSTRUCTION & RENOVATION',
      tag: 'Construction & Renovation',
      switchId: 'renovation',
      desc: 'Kerja binaan dan ubah suai rumah atau premis — plaster siling, sambung dapur, tandas, jubin dan kemasan.'
    }
  ],

  portfolio: [
    {
      id: 'proj-1',
      title: 'Papan DB',
      category: 'Electrical Works',
      month: '2026-12',
      image: 'images/kerja-db-board.jpg',
      caption: 'Pemasangan & susunan kemas papan DB 3-fasa dengan label litar lengkap.'
    },
    {
      id: 'proj-2',
      title: 'Kipas & lampu siling',
      category: 'Electrical Works',
      month: '2026-12',
      image: 'images/kipas-lampu-siling.jpg',
      caption: 'Pemasangan kipas siling dan lampu downlight LED ruang tamu rumah teres.'
    },
    {
      id: 'proj-3',
      title: 'Lampu gudang',
      category: 'Electrical Works',
      month: '2026-11',
      image: 'images/lampu-gudang.jpg',
      caption: 'Pemasangan lampu high-bay LED dan konduit industri untuk ruang gudang.'
    },
    {
      id: 'proj-4',
      title: 'Ujian earth',
      category: 'Electrical Works',
      month: '2026-11',
      image: 'images/ujian-earth.jpg',
      caption: 'Pemeriksaan rintangan earthing menggunakan meter digital bagi menjamin keselamatan.'
    },
    {
      id: 'proj-5',
      title: 'Servis & pasang aircond',
      category: 'Aircond',
      month: '2026-12',
      image: 'images/servis-aircond.jpg',
      caption: 'Pemasangan kemas unit split aircond dengan casing paip dan ujian suhu.'
    },
    {
      id: 'proj-6',
      title: 'Ubah suai & binaan',
      category: 'Construction & Renovation',
      month: '2026-11',
      image: 'images/kerja-renovation.jpg',
      caption: 'Kerja ubah suai dapur, plaster siling, pendawaian plug dan pemasangan jubin.'
    }
  ],

  reviews: [
    {
      id: 'rev-1',
      author: 'Sharon Alexander',
      location: 'Klang',
      month: '2026-12',
      rating: 5,
      text: 'Kerja sangat kemas dan pantas. Pasukan SS BAROKAH ELECTRIC terangkan punca elektrik trip dengan jelas sebelum tukar MCB. Harga pun berpatutan.'
    },
    {
      id: 'rev-2',
      author: 'Juliana Yahya',
      location: 'Shah Alam',
      month: '2026-12',
      rating: 5,
      text: 'Pasang kipas siling, downlight dan water heater satu rumah. Semua diuji siap bacaan earth. Memang puas hati dan menepati masa.'
    },
    {
      id: 'rev-3',
      author: 'CS Fun',
      location: 'Klang',
      month: '2026-12',
      rating: 5,
      text: 'Sangat profesional. Panggil SS BAROKAH ELECTRIC untuk baiki wiring dan pasang aircond bilik tidur — hasil kerja bersih, tak tinggalkan habuk.'
    },
    {
      id: 'rev-4',
      author: 'Zafeena Anis',
      location: 'Shah Alam',
      month: '2026-11',
      rating: 5,
      text: 'Mudah berurusan melalui WhatsApp. Terus dapat slot hari yang sama untuk tambah plug point dapur dan servis aircond.'
    },
    {
      id: 'rev-5',
      author: 'Zaini Zainalabidin',
      location: 'Klang',
      month: '2026-11',
      rating: 5,
      text: 'Sudah beberapa kali guna khidmat SS BAROKAH ELECTRIC untuk rumah dan kedai. Dari kerja DB box sampai ubah suai kecil, kualiti terbaik.'
    },
    {
      id: 'rev-6',
      author: 'Pai Pai Law',
      location: 'Puchong',
      month: '2026-10',
      rating: 5,
      text: 'Reliable team in Klang Valley. Fixed our warehouse lighting and checked all safety breakers thoroughly. Highly recommended.'
    }
  ],

  coverageAreas: [
    'Shah Alam',
    'Klang',
    'Puchong',
    'Subang Jaya',
    'Petaling Jaya',
    'Kuala Lumpur',
    'Telok Panglima Garang',
    'Damansara',
    'Cheras',
    'dan seluruh Klang Valley'
  ],

  quotePresets: [
    { short: 'Kipas Siling', desc: 'Pemasangan Kipas Siling (Baru / Tukar)', price: 85 },
    { short: 'Lampu LED', desc: 'Pemasangan Lampu Siling / Downlight LED', price: 35 },
    { short: 'Plug Point', desc: 'Tambah Plug Point 13A + Wiring Baru', price: 140 },
    { short: 'DB Box / MCB', desc: 'Pemeriksaan & Tukar MCB / ELCB DB Box', price: 150 },
    { short: 'Water Heater', desc: 'Pemasangan Water Heater + Ujian Earthing', price: 180 },
    { short: 'Troubleshooting', desc: 'Cari Punca Litar Pintas & Baiki Wiring', price: 120 },
    { short: 'Servis Aircond', desc: 'Servis Aircond Chemical Wash (1.0–1.5HP)', price: 150 },
    { short: 'Pasang Aircond', desc: 'Pemasangan Unit Aircond Baru (Upah & Copper)', price: 280 },
    { short: 'Renovation', desc: 'Kerja Construction & Renovation / Plaster Siling', price: 1500 }
  ],

  defaultTerms: {
    INVOICE: 'Bayaran penuh perlu dijelaskan dalam tempoh 7 hari selepas kerja siap. Waranti workmanship 30 hari untuk kerja pemasangan & pembaikan.',
    QUOTATION: 'Sebut harga ini sah selama 14 hari dari tarikh dikeluarkan. Deposit 50% diperlukan sebelum kerja dimulakan dan baki 50% selepas kerja selesai.'
  },

  seedDocuments: [
    {
      id: 'doc-seed-1',
      doc_type: 'INVOICE',
      doc_no: 'SSB-INV-2026-001',
      doc_date: '2026-12-23',
      client_name: 'EN AHMAD FAIZAL',
      client_phone: '019-345 6789',
      client_address: 'No 14, Jalan Anggerik Vanilla 31/93\nKota Kemuning, 40460 Shah Alam\nSelangor',
      site_title: 'RUMAH TERES 2 TINGKAT',
      site_phone: '019-345 6789',
      site_address: 'No 14, Jalan Anggerik Vanilla 31/93\nKota Kemuning, 40460 Shah Alam\nSelangor',
      items: [
        { desc: 'Pemeriksaan & Tukar MCB / ELCB DB Box', price: 150, qty: 1 },
        { desc: 'Pemasangan Kipas Siling (Baru / Tukar)', price: 85, qty: 2 },
        { desc: 'Servis Aircond Chemical Wash (1.0–1.5HP)', price: 150, qty: 2 }
      ],
      tax_pct: 0,
      discount_rm: 0,
      deposit_rm: 0,
      bank_name: 'Maybank',
      bank_account_no: '',
      bank_account_name: 'SS Barokah Electrical Enterprise',
      terms: 'Bayaran penuh perlu dijelaskan dalam tempoh 7 hari selepas kerja siap. Waranti workmanship 30 hari untuk kerja pemasangan & pembaikan.',
      signature_text: 'SS Barokah',
      manager_name: 'SS BAROKAH ELECTRIC'
    },
    {
      id: 'doc-seed-2',
      doc_type: 'QUOTATION',
      doc_no: 'SSB-QT-2026-001',
      doc_date: '2026-12-20',
      client_name: 'PN NURUL HUDA',
      client_phone: '017-821 4409',
      client_address: 'No 8, Jalan Kristal 7/76\nSeksyen 7, 40000 Shah Alam\nSelangor',
      site_title: 'KEDIAMAN SEMI-D',
      site_phone: '017-821 4409',
      site_address: 'No 8, Jalan Kristal 7/76\nSeksyen 7, 40000 Shah Alam\nSelangor',
      items: [
        { desc: 'Pemasangan Unit Aircond Baru (Upah & Copper)', price: 280, qty: 2 },
        { desc: 'Tambah Plug Point 13A + Wiring Baru', price: 140, qty: 3 }
      ],
      tax_pct: 0,
      discount_rm: 0,
      deposit_rm: 0,
      bank_name: 'Maybank',
      bank_account_no: '',
      bank_account_name: 'SS Barokah Electrical Enterprise',
      terms: 'Sebut harga ini sah selama 14 hari dari tarikh dikeluarkan. Deposit 50% diperlukan sebelum kerja dimulakan dan baki 50% selepas kerja selesai.',
      signature_text: 'SS Barokah',
      manager_name: 'SS BAROKAH ELECTRIC'
    }
  ]
};
