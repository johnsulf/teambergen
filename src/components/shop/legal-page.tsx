import { EditableText } from "@/components/cms/editable-text";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";

export interface LegalSection {
  /** Siste del av tekstnøkkelen i CMS-et. */
  id: string;
  title: string;
}

/** Side med faste overskrifter der redaktørene fyller inn teksten på siden. */
export function LegalPage({
  title,
  contentPrefix,
  sections,
}: {
  title: string;
  contentPrefix: string;
  sections: LegalSection[];
}) {
  return (
    <>
      <PageHeader title={title} />
      <Section>
        <div className="grid max-w-2xl gap-12">
          {sections.map((section) => (
            <section key={section.id}>
              <h2 className="mb-4 text-2xl font-bold tracking-tight">{section.title}</h2>
              <EditableText
                id={`${contentPrefix}.${section.id}`}
                label={`${title}: ${section.title}`}
                fallback="Teksten kommer."
                className="leading-relaxed text-muted-foreground"
                markdown
              />
            </section>
          ))}
        </div>
      </Section>
    </>
  );
}
