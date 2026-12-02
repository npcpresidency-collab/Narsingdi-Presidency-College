/* =====================================================================
   Presidency News — site settings
   1) Paste your Supabase project values below (Project Settings > API).
      The "anon public" key is safe to publish; the database is protected
      by Row Level Security (see supabase/schema.sql).
   2) Leave both empty to run in DEMO mode (sample data, saved in this
      browser only) — useful for trying the admin panel locally.
   ===================================================================== */
window.PN_CONFIG = {
  SUPABASE_URL: "https://urjiphbtrbugrgplnbdj.supabase.co",
SUPABASE_ANON_KEY: "sb_publishable_YCf4rjE1ykL8G1Ikyu7RTQ_ZNwmohIR",
  STORAGE_BUCKET: "news-images",

  DEMO_ADMIN_PASSWORD: "admin123", // demo mode only; ignored once Supabase is configured

  SITE_NAME_BN: "প্রেসিডেন্সি নিউজ",
  SITE_NAME_EN: "Presidency News",
  TAGLINE: "নরসিংদী প্রেসিডেন্সি কলেজের সংবাদ মাধ্যম",
  COLLEGE_NAME: "নরসিংদী প্রেসিডেন্সি কলেজ",
  ESTABLISHED: "২০০৮",

  FOUNDER: {
    name: "ড. মো. মোয়াজ্জেম হোসেন",
    title: "প্রতিষ্ঠাতা চেয়ারম্যান",
    tagline: "স্বপ্নদ্রষ্টা ও প্রতিষ্ঠাতা চেয়ারম্যান",
    blurb: "তাঁর স্বপ্ন থেকেই ২০০৮ সালে যাত্রা শুরু করে নরসিংদী প্রেসিডেন্সি কলেজ — আজ হাজারো শিক্ষার্থীর ঠিকানা।",
    image: "assets/img/founder.png"
  },
  PRINCIPAL: {
    name: "কানিজ ফাতেমা",
    title: "অধ্যক্ষ",
    image: "assets/img/principal.png"
  },

  CONTACT: {
    address: "নরসিংদী",
    phone: "",
    email: "",
    facebook: "",   // full URL, e.g. "https://facebook.com/yourpage"
    youtube: ""
  }
};
