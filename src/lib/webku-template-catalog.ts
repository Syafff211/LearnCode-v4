export const WEBKU_TEMPLATE_CATALOG = [
  { id: "portfolio", title: "Portofolio", description: "Karya, keahlian, dan kontak dalam satu halaman." },
  { id: "invitation", title: "Undangan", description: "Undangan acara responsif dengan detail waktu dan RSVP." },
  { id: "bio", title: "Link bio", description: "Satu halaman ringkas untuk profil dan tautan penting." },
  { id: "landing", title: "Landing page", description: "Hero, manfaat, dan ajakan bertindak untuk produk atau kegiatan." },
  { id: "class-profile", title: "Profil kelas", description: "Identitas kelas, agenda, mata pelajaran, dan kontak." },
] as const;

export type WebkuTemplateId = (typeof WEBKU_TEMPLATE_CATALOG)[number]["id"];
