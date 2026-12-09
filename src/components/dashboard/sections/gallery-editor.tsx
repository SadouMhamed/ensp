"use client";

import { GALLERY_MAX_SLIDES } from "@/lib/validations/sections";
import {
  CardList,
  EditorCard,
  ImageField,
  SaveBar,
  TextAreaField,
  TextField,
  useSectionEditor,
  type SectionEditorProps,
} from "./editor-kit";

/** Home page "L'ENSP en images": heading + the photo cards of the carousel (add, remove, reorder). */
export function GalleryEditor(props: SectionEditorProps<"home_gallery">) {
  const editor = useSectionEditor("home_gallery", props);
  const c = editor.content;

  return (
    <div className="flex flex-col gap-4">
      <EditorCard title="Heading">
        <TextField
          label="Small label (badge)"
          value={c.eyebrow}
          max={80}
          onChange={(eyebrow) => editor.update({ eyebrow })}
        />
        <TextField
          label="Section title"
          value={c.title}
          max={160}
          onChange={(title) => editor.update({ title })}
        />
        <TextAreaField
          label="Description"
          value={c.description}
          max={400}
          rows={2}
          onChange={(description) => editor.update({ description })}
        />
      </EditorCard>

      <CardList
        items={c.slides}
        onChange={(slides) => editor.update({ slides })}
        itemName="Photo"
        min={1}
        max={GALLERY_MAX_SLIDES}
        create={() => ({ tag: "", title: "", description: "", image: null })}
      >
        {(slide, update) => (
          <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
            <ImageField
              value={slide.image}
              aspect="aspect-[4/3]"
              emptyHint="Choose a photo (required)"
              onChange={(image) => update({ image })}
            />
            <div className="flex flex-col gap-4">
              <TextField
                label="Label on the photo"
                value={slide.tag}
                max={60}
                placeholder="e.g. Forage"
                onChange={(tag) => update({ tag })}
              />
              <TextField
                label="Title"
                value={slide.title}
                max={120}
                placeholder="e.g. Au pied de nos appareils."
                onChange={(title) => update({ title })}
              />
              <TextAreaField
                label="Text"
                value={slide.description}
                max={400}
                rows={3}
                onChange={(description) => update({ description })}
              />
            </div>
          </div>
        )}
      </CardList>

      <SaveBar editor={editor} previewHref="/#galerie" />
    </div>
  );
}
