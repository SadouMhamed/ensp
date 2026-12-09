import { SqueezeCarousel } from "@/components/ui/carousel-squeeze";
import { getSection } from "@/server/queries/sections";
import { DarkStage } from "../dark-stage";
import { Container, SectionHeader } from "../section";

/**
 * 6. L'ENSP en images : galerie photo en carrousel « squeeze » (une grande photo
 * ouverte, les suivantes en colonnes de plus en plus fines).
 * Le fond passe au noir avec de légers halos orange (couleurs du logo) quand on arrive sur la section.
 * Contenu modifiable dans le tableau de bord (Website sections → Home: L'ENSP en images).
 */
export async function Gallery() {
  const { visible, content: g } = await getSection("home_gallery");
  const slides = g.slides.filter((s) => s.image);
  if (!visible || slides.length === 0) return null;

  return (
    <DarkStage id="galerie" className="scroll-mt-28 py-20 md:py-28">
      <Container className="flex flex-col gap-10">
        <SectionHeader
          badge={g.eyebrow}
          title={g.title}
          description={g.description || undefined}
        />
        <SqueezeCarousel
          label={g.title}
          previousLabel="Photo précédente"
          nextLabel="Photo suivante"
          height="clamp(200px, 40cqi, 420px)"
          gap="clamp(8px, 2cqi, 16px)"
          slides={slides.map((s) => ({
            id: s.id,
            title: s.title,
            description: s.description || undefined,
            image: s.image?.url,
            imageAlt: s.image?.alt,
            overlay: s.tag ? (
              <span className="text-sm font-medium tracking-tight text-white">
                {s.tag}
              </span>
            ) : undefined,
          }))}
        />
      </Container>
    </DarkStage>
  );
}
