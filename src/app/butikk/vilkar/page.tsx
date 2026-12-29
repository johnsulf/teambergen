import { requireShopPage, shopMetadata } from "@/lib/shop/access";
import { LegalPage, type LegalSection } from "@/components/shop/legal-page";

const sections: LegalSection[] = [
  { id: "selger", title: "Selger" },
  { id: "betaling", title: "Priser og betaling" },
  { id: "levering", title: "Levering og henting" },
  { id: "angrerett", title: "Angrerett" },
  { id: "reklamasjon", title: "Feil og reklamasjon" },
  { id: "tvister", title: "Klage og tvister" },
];

export function generateMetadata() {
  return shopMetadata(() => ({
    title: "Salgsvilkår",
    alternates: { canonical: "/butikk/vilkar" },
  }));
}

export default async function TermsPage() {
  await requireShopPage();
  return <LegalPage title="Salgsvilkår" contentPrefix="vilkar" sections={sections} />;
}
