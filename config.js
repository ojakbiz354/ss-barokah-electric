/**
 * Tetapan utama SS Barokah Electrical Enterprise.
 * Ubah maklumat di bawah jika perlu, atau kemas kini terus melalui Portal Admin (#admin).
 */
window.SS_BAROKAH_CONFIG = {
  business: {
    brandTop: 'SS BAROKAH',
    brandSub: 'ELECTRIC',
    companyName: 'SS Barokah Electrical Enterprise',
    contactName: 'En Sulfan',
    phoneDisplay: '012-575 3177',
    phoneHref: '+60125753177',
    whatsappNumber: '60125753177',
    email: 'ssbarokahelectric@gmail.com',
    areaHeadline: 'KLANG VALLEY',
    areaSummary: 'Elektrik, Aircond & Renovation Klang Valley',
    hoursLabel: 'SETIAP HARI',
    hoursDetail: '8 pagi hingga 10 malam. WhatsApp dulu untuk temujanji atau sebut harga percuma.',
    defaultWaMessage: 'Hi En Sulfan, saya perlukan khidmat elektrik, aircond atau renovation. Lokasi: ',
    bankName: 'Maybank',
    bankAccountName: 'SS Barokah Electrical Enterprise',
    bankAccountNo: 'Kemaskini di Portal Admin',
    ssmNo: '',
    address: 'Klang Valley, Selangor & Kuala Lumpur'
  },

  /**
   * Pilihan sambungan Supabase (PERCUMA atas akaun pelanggan sendiri).
   * Biarkan kosong jika belum sambung — Portal Admin tetap berfungsi dalam mod simpanan tempatan (localStorage).
   */
  supabase: {
    url: '',
    anonKey: ''
  },

  /**
   * Kata laluan lalai untuk Portal Admin mod tempatan (boleh ditukar di dalam Portal Admin).
   */
  defaultAdminPin: 'barokah2026',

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
      category: 'Electrical',
      waText: 'Hi En Sulfan, saya nak pasang atau baiki lampu / kipas siling. Lokasi: '
    },
    {
      id: 'plug-wiring',
      title: 'PLUG & WIRING',
      subtitle: 'tambah / litar pintas',
      category: 'Electrical',
      waText: 'Hi En Sulfan, saya nak tambah plug point atau ada masalah wiring / litar pintas. Lokasi: '
    },
    {
      id: 'trip-db',
      title: 'TRIP / DB BOX',
      subtitle: 'MCB, fius, earthing',
      category: 'Electrical',
      waText: 'Hi En Sulfan, elektrik rumah / premis saya selalu trip atau ada masalah DB box. Lokasi: '
    },
    {
      id: 'water-heater',
      title: 'WATER HEATER',
      subtitle: 'pemasangan & ujian',
      category: 'Electrical',
      waText: 'Hi En Sulfan, saya nak pasang water heater termasuk ujian earthing. Lokasi: '
    },
    {
      id: 'aircond',
      title: 'AIRCOND',
      subtitle: 'servis & pasang',
      category: 'Aircond',
      waText: 'Hi En Sulfan, saya nak servis atau pasang aircond. Lokasi: '
    },
    {
      id: 'renovation',
      title: 'RENOVATION',
      subtitle: 'bina & ubah suai',
      category: 'Construction & Renovation',
      waText: 'Hi En Sulfan, saya berminat untuk kerja construction / renovation. Lokasi: '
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
      image: 'images/kerja-db-board.jpg',
      caption: 'Pemasangan & susunan kemas papan DB 3-fasa dengan label litar lengkap.'
    },
    {
      id: 'proj-2',
      title: 'Kipas & lampu siling',
      category: 'Electrical Works',
      image: 'images/kipas-lampu-siling.jpg',
      caption: 'Pemasangan kipas siling dan lampu downlight LED ruang tamu rumah teres.'
    },
    {
      id: 'proj-3',
      title: 'Lampu gudang',
      category: 'Electrical Works',
      image: 'images/lampu-gudang.jpg',
      caption: 'Pemasangan lampu high-bay LED dan konduit industri untuk ruang gudang.'
    },
    {
      id: 'proj-4',
      title: 'Ujian earth',
      category: 'Electrical Works',
      image: 'images/ujian-earth.jpg',
      caption: 'Pemeriksaan rintangan earthing menggunakan meter digital bagi menjamin keselamatan.'
    },
    {
      id: 'proj-5',
      title: 'Servis & pasang aircond',
      category: 'Aircond',
      image: 'images/servis-aircond.jpg',
      caption: 'Pemasangan kemas unit split aircond dengan casing paip dan ujian suhu.'
    },
    {
      id: 'proj-6',
      title: 'Ubah suai & binaan',
      category: 'Construction & Renovation',
      image: 'images/kerja-renovation.jpg',
      caption: 'Kerja ubah suai dapur, plaster siling, pendawaian plug dan pemasangan jubin.'
    }
  ],

  reviews: [
    {
      id: 'rev-1',
      author: 'Sharon Alexander',
      location: 'Klang',
      rating: 5,
      text: 'Kerja sangat kemas dan pantas. En Sulfan terangkan punca elektrik trip dengan jelas sebelum tukar MCB. Harga pun berpatutan.'
    },
    {
      id: 'rev-2',
      author: 'Juliana Yahya',
      location: 'Shah Alam',
      rating: 5,
      text: 'Pasang kipas siling, downlight dan water heater satu rumah. Semua diuji siap bacaan earth. Memang puas hati dan menepati masa.'
    },
    {
      id: 'rev-3',
      author: 'CS Fun',
      location: 'Klang',
      rating: 5,
      text: 'Sangat profesional. Panggil untuk baiki wiring dan pasang aircond bilik tidur — hasil kerja bersih, tak tinggalkan habuk.'
    },
    {
      id: 'rev-4',
      author: 'Zafeena Anis',
      location: 'Shah Alam',
      rating: 5,
      text: 'Mudah berurusan melalui WhatsApp. Terus dapat slot hari yang sama untuk tambah plug point dapur dan servis aircond.'
    },
    {
      id: 'rev-5',
      author: 'Zaini Zainalabidin',
      location: 'Klang',
      rating: 5,
      text: 'Sudah beberapa kali guna khidmat SS Barokah untuk rumah dan kedai. Dari kerja DB box sampai ubah suai kecil, kualiti terbaik.'
    },
    {
      id: 'rev-6',
      author: 'Pai Pai Law',
      location: 'Puchong',
      rating: 5,
      text: 'Reliable electrician in Klang Valley. Fixed our warehouse lighting and checked all safety breakers thoroughly. Highly recommended.'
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
    { label: 'Pasang Kipas Siling (per unit)', unitPrice: 90 },
    { label: 'Pasang Lampu Downlight / Siling (per unit)', unitPrice: 35 },
    { label: 'Tambah Plug Point 13A (per point)', unitPrice: 120 },
    { label: 'Troubleshoot Trip / Tukar MCB / RCCB', unitPrice: 180 },
    { label: 'Pasang Water Heater + Ujian Earthing', unitPrice: 160 },
    { label: 'Servis Aircond Chemical Wash (1.0–1.5HP)', unitPrice: 150 },
    { label: 'Pasang Aircond Baru (Upah & Copper 10ft)', unitPrice: 280 },
    { label: 'Kerja Renovation / Plaster Siling (Pakej)', unitPrice: 1500 }
  ]
};
