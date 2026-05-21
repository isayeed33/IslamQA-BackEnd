/**
 * Seed script — bootstraps the database with:
 *   - Admin + editor users (matching the mock credentials)
 *   - A root category tree (matching the admin mock data)
 *
 * Run: npm run db:seed
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱  Seeding database…");

  // ── Users ─────────────────────────────────────────────────────────────────
  const adminHash  = await bcrypt.hash("admin123",  12);
  const editorHash = await bcrypt.hash("editor123", 12);

  await prisma.user.upsert({
    where:  { email: "admin@islamqa.info" },
    update: {},
    create: { email: "admin@islamqa.info",  fullname: "Admin IslamQA",  passwordHash: adminHash,  role: "admin"  },
  });

  await prisma.user.upsert({
    where:  { email: "editor@islamqa.info" },
    update: {},
    create: { email: "editor@islamqa.info", fullname: "Editor IslamQA", passwordHash: editorHash, role: "editor" },
  });

  console.log("  ✓  Users created");

  // ── Root categories ────────────────────────────────────────────────────────
  const rootCategories = [
    { slug: "prayer",              icon: "🕌", name: "Prayer"            },
    { slug: "purification",        icon: "💧", name: "Purification"       },
    { slug: "fasting",             icon: "🌙", name: "Fasting"            },
    { slug: "zakat",               icon: "💰", name: "Zakat"              },
    { slug: "hajj-and-umrah",      icon: "🕋", name: "Hajj and Umrah"     },
    { slug: "quran-and-tafseer",   icon: "📖", name: "Quran & Tafseer"    },
    { slug: "halal-haram",         icon: "⚖️", name: "Halal & Haram"      },
    { slug: "marriage-family",     icon: "👪", name: "Marriage & Family"  },
    { slug: "financial-dealings",  icon: "🏦", name: "Financial Dealings" },
    { slug: "aqeedah-beliefs",     icon: "🌟", name: "Aqeedah & Beliefs"  },
  ];

  for (const cat of rootCategories) {
    await prisma.category.upsert({
      where:  { slug: cat.slug },
      update: {},
      create: {
        slug:  cat.slug,
        icon:  cat.icon,
        status: "published",
        translations: {
          create: [
            { languageCode: "en", name: cat.name, description: "" },
          ],
        },
      },
    });
  }

  console.log("  ✓  Categories created");
  console.log("\n✅  Seeding complete!\n");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
